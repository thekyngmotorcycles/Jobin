import { Text, View } from "react-native";
import { Button, Chips, Grid, GridItem, PageFrame, PageState, useUi } from "../components/ui";
import { guilds } from "../lib/data";
import { filterByCity } from "../lib/domain";
import { useApp } from "../state/AppProvider";

export default function Communities() {
  const { s } = useUi();
  const { city, setCity, joined, toggleJoined } = useApp();
  const communities = filterByCity(guilds, city);
  return <PageFrame kind="list">
    <Text style={s.tag}>DEMO</Text>
    <Text style={s.muted}>Datos de ejemplo. Los cambios se reinician al cerrar o recargar la app.</Text>
    <Chips values={["Todas", "Miami", "Orlando"]} value={city} onChange={setCity} label="Filtrar por ciudad" />
    {communities.length === 0 ? <PageState kind="empty" title="No hay comunidades en esta ciudad" /> :
      <Grid>{communities.map(guild => <GridItem key={guild.name}>
        <View style={s.panel}>
          <Text accessibilityRole="header" style={s.h3}>{guild.name}</Text>
          <Text style={s.muted}>{guild.city} · {guild.members} miembros demo</Text>
          <Text style={s.text}>{guild.description}</Text>
          <Button secondary selected={joined.includes(guild.name)} title={joined.includes(guild.name) ? "Salir de la comunidad demo" : "Unirme en demo"}
            onPress={() => toggleJoined(guild.name)} />
        </View>
      </GridItem>)}</Grid>}
  </PageFrame>;
}
