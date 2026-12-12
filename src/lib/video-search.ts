/** Contextual media search. No data source, permissions or inferred location. */
export const SEARCH_KINDS=["Todo","Profesionales","Personas","Empresas","Flashes","Streams","JAcademy"] as const;
export type SearchKind=typeof SEARCH_KINDS[number];
export function searchKindForMode(mode:unknown):SearchKind{
 return mode==="live"?"Streams":mode==="flash"?"Flashes":mode==="academy"?"JAcademy":"Todo";
}
export function isMediaSearchKind(kind:SearchKind):boolean{
 return kind==="Flashes"||kind==="Streams"||kind==="JAcademy";
}
export function searchKindLabel(kind:SearchKind){return kind==="Streams"?"En vivo":kind;}
export function searchPlaceholder(kind:SearchKind){
 return kind==="Flashes"?"Buscar Flashes":kind==="Streams"?"Buscar transmisiones":kind==="JAcademy"?"Buscar cursos":"Buscar personas, negocios o profesiones";
}
export function normalizeMediaText(value:string){return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();}
export function hasLocalCity(city:string){const key=normalizeMediaText(city);return !!key&&key!=="todas";}
export function matchesMediaCity(candidate:string|undefined,city:string){return hasLocalCity(city)&&!!candidate&&normalizeMediaText(candidate)===normalizeMediaText(city);}
const ignored=new Set(["buscar","busco","quiero","ver","en","de","del","el","la","los","las","un","una","video","videos","flash","flashes","live","stream","streams","transmision","transmisiones"]);
const aliases:Record<string,readonly string[]>={barbero:["barber"],barbera:["barber"],disenador:["designer"],disenadora:["designer"],entrenador:["trainer"],entrenadora:["trainer"]};
export function mediaQueryMatches(query:string,fields:readonly (string|undefined)[]){
 const text=normalizeMediaText(fields.filter(Boolean).join(" "));
 const terms=normalizeMediaText(query).split(" ").filter(x=>x&&!ignored.has(x));
 return terms.every(term=>text.includes(term)||(aliases[term]??[]).some(alias=>text.includes(alias)));
}
/** No authorized catalogue yet. Never synthesize courses. */
export function academySearchResults(_query:string):readonly never[]{return [];}
export function emptyMediaSearchMessage(kind:SearchKind){
 return kind==="JAcademy"?"No se encontraron cursos. El catálogo de JAcademy aún no está disponible.":kind==="Streams"?"No se encontraron transmisiones.":"No se encontraron Flashes.";
}
export function emptyVideoFeedMessage(tab:"Following"|"Local"|"Para ti",city:string,format:"Flashes"|"transmisiones"){
 if(tab==="Local"&&!hasLocalCity(city))return "No hay una ciudad seleccionada para mostrar contenido local.";
 if(tab==="Local")return "No hay "+format+" en la ciudad seleccionada.";
 if(tab==="Following")return "No hay "+format+" de las cuentas que sigues.";
 return "No hay "+format+" disponibles.";
}
