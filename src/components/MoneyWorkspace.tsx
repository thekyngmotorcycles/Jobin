import {useState} from "react";
import {Text,View} from "react-native";
import {useIsFocused} from "@react-navigation/native";
import {Button,PageState,useUi} from "./ui";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {MONEY_ACCOUNT_LABELS,MONEY_UNAVAILABLE,MONEY_NAVIGATION,MONEY_DETAILS,type MoneyModuleId,type MoneyAccount,type MoneyDestination} from "../lib/money-workspace";

/** A single read-only semantic workspace, shared between mobile and future desktop composition.
 * Only the active module mounts. No new data source, subscriptions or payment actions. */
type Props={module:MoneyModuleId;account:MoneyAccount|null;onNavigate:(id:MoneyDestination)=>void};
export function MoneyWorkspace({module,account,onNavigate}:Props){
 const focused=useIsFocused();
 if(!focused)return null;
 if(!account)return <PageState kind="info" message="No se pudo verificar el ámbito de ingresos de tu cuenta." />;
 return <MoneyContent key={module+":"+account} module={module} account={account} onNavigate={onNavigate}/>;
}
function BalanceSummary({account,onWithdrawals}:{account:MoneyAccount;onWithdrawals:()=>void}){
 const {s}=useUi();
 return <View style={s.panel}>
  <Text accessibilityRole="header" style={s.h3}>{MONEY_ACCOUNT_LABELS[account]}</Text>
  <View style={{flexDirection:"row",flexWrap:"wrap",gap:12}}>
   <View style={{flex:1,minWidth:100,gap:4}}>
    <Text style={s.muted}>Saldo disponible</Text><Text accessibilityLabel="Saldo disponible: no disponible" style={s.h2}>{MONEY_UNAVAILABLE.available??"—"}</Text>
   </View>
   <View style={{flex:1,minWidth:100,gap:4}}>
    <Text style={s.muted}>Saldo pendiente</Text><Text accessibilityLabel="Saldo pendiente: no disponible" style={s.h2}>{MONEY_UNAVAILABLE.pending??"—"}</Text>
   </View>
  </View>
  <Text style={s.muted}>En preparación · Los saldos aún no están disponibles.</Text>
  <Button title="Retirar" disabled onPress={()=>{}}/>
  <SettingsMenuRow title="Ver retiros" icon="arrow-down-outline" onPress={onWithdrawals}/>
 </View>;
}
function Detail({title,message}:{title:string;message:string}){
 const {s}=useUi();
 return <View style={s.panel}>
  <Text accessibilityRole="header" style={s.h3}>{title}</Text>
  <PageState kind="info" title="En preparación" message={message}/>
 </View>;
}
function MoneyContent({module,account,onNavigate}:{module:MoneyModuleId;account:MoneyAccount;onNavigate:(id:MoneyDestination)=>void}){
 const {s}=useUi();
 const [history,setHistory]=useState(false);
 if(module==="income")return <View style={{gap:12}}>
  <BalanceSummary account={account} onWithdrawals={()=>onNavigate("withdrawals")}/>
  <View style={s.panel}>
   <SettingsMenuRow title="Movimientos" icon="list-outline" onPress={()=>setHistory(value=>!value)}/>
   {history&&<PageState kind="info" title="En preparación" message={MONEY_DETAILS.movements}/>}
   {MONEY_NAVIGATION.map(item=><SettingsMenuRow key={item.id} title={item.title} icon={item.icon} onPress={()=>onNavigate(item.id)}/>)}
  </View>
  <Text style={s.muted}>Los ingresos se mantienen separados por cuenta. Los presupuestos y los anuncios de JShop no son ingresos liquidados.</Text>
 </View>;
 return <View style={{gap:12}}>
  <View style={s.panel}>
   <Text style={s.muted}>{MONEY_ACCOUNT_LABELS[account]}</Text>
   <SettingsMenuRow title="Resumen de ingresos" icon="wallet-outline" onPress={()=>onNavigate("income")}/>
  </View>
  {module==="gifts"?<>
   <Detail title="Regalos recibidos" message={MONEY_DETAILS.gifts}/>
   <View style={s.panel}>
    <SettingsMenuRow title="Historial de regalos" icon="time-outline" onPress={()=>setHistory(value=>!value)}/>
    {history&&<PageState kind="info" message="Historial de regalos aún no disponible."/>}
   </View>
  </>:module==="agreements"?<>
   <Detail title="Acuerdos de colaboración" message={MONEY_DETAILS.agreements}/>
   <View style={s.panel}>
    <SettingsMenuRow title="Participación en ingresos" icon="document-outline" onPress={()=>setHistory(value=>!value)}/>
    {history&&<PageState kind="info" message="No hay información financiera disponible. La participación requiere un acuerdo autorizado."/>}
   </View>
  </>:<>
   <View style={s.panel}>
    <Text accessibilityRole="header" style={s.h3}>Saldo disponible</Text>
    <Text accessibilityLabel="Saldo disponible: no disponible" style={s.h2}>{MONEY_UNAVAILABLE.available??"—"}</Text>
    <Text style={s.muted}>{MONEY_DETAILS.withdrawals}</Text>
    <Button title="Solicitar retiro" disabled onPress={()=>{}}/>
   </View>
   <View style={s.panel}>
    <SettingsMenuRow title="Métodos de retiro" icon="card-outline" disabled onPress={()=>{}}/>
    <SettingsMenuRow title="Historial de retiros" icon="time-outline" onPress={()=>setHistory(value=>!value)}/>
    {history&&<PageState kind="info" message="Historial de retiros aún no disponible."/>}
   </View>
  </>}
  <Text style={s.muted}>No se realizarán cobros ni transferencias desde estas pantallas.</Text>
 </View>;
}
