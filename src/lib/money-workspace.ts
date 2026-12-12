import {panelAccess,type PanelIdentity,type PanelScope} from "./panel-workspace.ts";

/** Visual phase: no ledger, balance, payment or eligibility API. */
export const MONEY_MODULES=["income","gifts","agreements","withdrawals"] as const;
export type MoneyModuleId=typeof MONEY_MODULES[number];
export type MoneyDestination=MoneyModuleId|"statistics";
export type MoneyAccount="personal"|"company";
export function isMoneyModule(id:unknown):id is MoneyModuleId{
 return typeof id==="string"&&MONEY_MODULES.some(value=>value===id);
}
/** Company identity requires a verified organization belonging to the same authenticated account. */
export function moneyAccount(data:PanelIdentity|null,scope:PanelScope|null):MoneyAccount|null{
 const access=panelAccess(data,scope);
 if(!access)return null;
 if(access.accountType==="company")return access.company?"company":null;
 return access.accountType==="personal"?"personal":null;
}
export const MONEY_ACCOUNT_LABELS:Record<MoneyAccount,string>={personal:"Ingresos personales",company:"Ingresos de la empresa"};
/** Missing values are never represented as zero, in any currency. */
export const MONEY_UNAVAILABLE={available:null,pending:null,movements:null,gifts:null,agreements:null,withdrawals:null,currency:null} as const;
export const MONEY_NAVIGATION=[
 {id:"gifts",title:"Regalos",icon:"gift-outline"},
 {id:"agreements",title:"Acuerdos comerciales",icon:"document-text-outline"},
 {id:"statistics",title:"Estadísticas",icon:"stats-chart-outline"}
] as const;
export const MONEY_DETAILS={
 movements:"Los movimientos y sus estados se mostrarán cuando exista un registro financiero verificado.",
 gifts:"Solo regalos de Lives y Flashes elegibles. El saldo de regalos del comprador no es dinero retirable.",
 agreements:"Los acuerdos de colaboración requieren aceptación de las partes y permisos específicos. No se han activado repartos de ingresos.",
 withdrawals:"Los métodos, requisitos y movimientos de retiro estarán disponibles al integrar el sistema de pagos."
} as const;
