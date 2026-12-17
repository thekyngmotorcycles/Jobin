import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { Button, Chips, Grid, GridItem, Notice, PageFrame, PageState, useUi } from "../components/ui";
import { professionals } from "../lib/data";
import { filterByCity } from "../lib/domain";
import { useApp } from "../state/AppProvider";

export default function Services() {
  const {s,colors} = useUi();
  const { city, setCity } = useApp();
  const { professional } = useLocalSearchParams<{ professional?: string }>();
  const [notice, setNotice] = useState("");
  const visible = filterByCity(professionals, city);
  return <PageFrame kind="list">
    <View style={s.panel}>
      <Text style={s.tag}>DEMO</Text>
      <Text style={s.muted}>Datos de ejemplo. Los cambios se reinician al cerrar o recargar la app.</Text>
      <Text style={s.formLabel}>Filtrar por ciudad</Text>
      <Chips values={["Todas", "Miami", "Orlando"]} value={city} onChange={setCity} label="Filtrar por ciudad" />
    </View>
    {!!notice && <Notice text={notice} onClose={() => setNotice("")} />}
    {professional && !visible.some(p => p.id === professional) &&
      <PageState kind="info" message="El servicio seleccionado está en otra ciudad. Selecciona Todas para verlo." />}
    {visible.length === 0 && <PageState kind="empty" message="Sin servicios en esta ciudad." />}
    <Grid>{visible.map(person => <GridItem key={person.id}>
      <View style={[s.panel, professional === person.id && { borderColor: colors.ink, borderWidth: 2 }]}>
        <Text style={s.tag}>{person.tags[0]}{professional === person.id ? " · Seleccionado" : ""}</Text>
        <Text accessibilityRole="header" style={s.h3}>{person.service}</Text>
        <Text style={s.muted}>{person.name} · {person.city}</Text>
        <Text style={s.h3}>${person.price}<Text style={s.muted}> USD / sesión</Text></Text>
        <Text style={s.text}>Conoce al profesional antes de dar el siguiente paso.</Text>
        <Button title="Consultar disponibilidad" onPress={() => setNotice(person.service + ": $" + person.price + " USD. Vista previa: todavía no se crean reservas ni se realizan cobros.")} />
      </View>
    </GridItem>)}</Grid>
  </PageFrame>;
}
