import type {ComponentProps} from "react";
import type {Ionicons} from "@expo/vector-icons";
export type CategoryGlyphName=ComponentProps<typeof Ionicons>["name"];
/** One stable sector-level symbol per live professional catalog category. */
export const CATEGORY_GLYPHS:Record<string,CategoryGlyphName>={
 agriculture:"leaf-outline",animals:"paw-outline",arts:"color-palette-outline",automotive:"car-sport-outline",
 aviation:"airplane-outline",beauty:"sparkles-outline",business:"briefcase-outline",climate:"snow-outline",
 commerce:"storefront-outline",construction:"hammer-outline",design:"brush-outline",education:"school-outline",
 engineering:"construct-outline",fashion:"shirt-outline",health:"medkit-outline",heavy_equipment:"build-outline",
 hospitality:"restaurant-outline",hotels:"bed-outline",industry:"settings-outline",legal:"scale-outline",
 logistics:"cube-outline",maintenance:"build-outline",maritime:"boat-outline",motorcycles:"bicycle-outline",
 railway:"train-outline",refrigeration:"snow-outline",security:"shield-checkmark-outline",
 sports:"fitness-outline",technology:"hardware-chip-outline",transport:"bus-outline"
};
export function categoryGlyph(code:string):CategoryGlyphName{return CATEGORY_GLYPHS[code]??"grid-outline";}

// Stable category identity; exact historical labels only. Live catalogue labels take priority.
export type CatalogCategory={code:string;label:string};
export function categoryKey(value:string){return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLocaleLowerCase("es");}
const CATEGORY_LABELS:Record<string,string>={
 agriculture:"Agricultura",animals:"Animales",arts:"Arte",automotive:"Automotriz",aviation:"Aviación",beauty:"Belleza",business:"Negocios",climate:"Climatización",commerce:"Comercio",construction:"Construcción",design:"Diseño",education:"Educación",engineering:"Ingeniería",fashion:"Moda",health:"Salud",heavy_equipment:"Maquinaria",hospitality:"Gastronomía",hotels:"Hotelería",industry:"Industria",legal:"Legal",logistics:"Logística",maintenance:"Mantenimiento",maritime:"Marítima",motorcycles:"Motocicletas",railway:"Ferroviaria",refrigeration:"Refrigeración",security:"Seguridad",sports:"Deportes",technology:"Tecnología",transport:"Transporte"
};
const EXACT_ALIASES:Record<string,string>={climatizacion:"climate",hvac:"climate","climatizacion hvac":"climate","aire acondicionado":"climate","motocicletas y vehiculos recreativos":"motorcycles","comercio y ventas":"commerce",ventas:"commerce","construccion y oficios":"construction","climatizacion y mantenimiento":"maintenance","automotriz y transporte":"transport","oficina y negocios":"business","gastronomia y hoteleria":"hospitality","belleza y cuidado personal":"beauty","arte y espectaculos · oficio profesional contratable":"arts","diseno y oficios creativos":"design","seguridad y servicio publico":"security","industria y campo":"industry","maritima y naval":"maritime","maquinaria pesada":"heavy_equipment","refrigeracion":"refrigeration"};
// Exact labels currently stored by the business editor from Supabase's public catalog.
const CATALOG_LONG_LABELS:Record<string,string>={
 "agricultura, ganaderia y pesca":"agriculture","salud y cuidado animal":"animals","arte y entretenimiento":"arts",
 "administracion, oficina y negocios":"business","diseno y comunicacion visual":"design",
 "educacion y formacion":"education","ingenieria y arquitectura":"engineering","moda, artesania y oficios textiles":"fashion",
 "industria y manufactura":"industry","logistica y almacenes":"logistics","mantenimiento y servicios generales":"maintenance",
 "deportes y actividad fisica":"sports","tecnologia e informatica":"technology","transporte y maquinaria":"transport",
};
export function resolveCategory(value:string,catalog:readonly CatalogCategory[]=[]){
 const key=categoryKey(value);
 const official=catalog.find(c=>categoryKey(c.code)===key||categoryKey(c.label)===key);
 const code=official?.code??(Object.hasOwn(CATEGORY_GLYPHS,key)?key:EXACT_ALIASES[key]??CATALOG_LONG_LABELS[key]??Object.keys(CATEGORY_LABELS).find(k=>categoryKey(CATEGORY_LABELS[k])===key));
 const label=official?.label??value.trim();
 return {code,label,shortLabel:code?CATEGORY_LABELS[code]??label:label,icon:categoryGlyph(code??""),motorcycle:code==="motorcycles"};
}

/** Stored business categories carry the catalog label; use the short label only past the limit. */
export function jcardCategoryLabel(value:string,catalog:readonly CatalogCategory[]=[]){
 const category=resolveCategory(value,catalog);
 if(category.code===categoryKey(category.label))return category.shortLabel;
 return Array.from(category.label.normalize("NFC")).length<=20?category.label:category.shortLabel;
}
