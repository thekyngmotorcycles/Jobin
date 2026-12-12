import {CATEGORY_TEMPLATES,knownCategory,type CategoryCode} from "./adaptive-catalog.ts";
import {QUOTE_MAX_LINES,QUOTE_UNITS,type QuoteLine,type QuoteUnit} from "./manual-quote.ts";
export type TemplateItem={label:string;unit:QuoteUnit;showPrice?:boolean};
export type QuoteTemplate={id:string;name:string;items:TemplateItem[];warranty:boolean;conditions:boolean};
export type TemplateSeed={lines:QuoteLine[];warrantyPending:boolean;conditionsPending:boolean};
export const MAX_TEMPLATES=24;
export const CATEGORY_LABELS:Record<CategoryCode,string>={
 business:"Administración y negocios",agriculture:"Agricultura y pesca",arts:"Arte y entretenimiento",automotive:"Automotriz",aviation:"Aviación",beauty:"Belleza",climate:"Climatización HVAC",commerce:"Comercio y ventas",construction:"Construcción y oficios",sports:"Deportes",design:"Diseño",education:"Educación",railway:"Ferroviaria",hospitality:"Gastronomía",hotels:"Hotelería y turismo",industry:"Industria",engineering:"Ingeniería y arquitectura",logistics:"Logística",maintenance:"Mantenimiento",heavy_equipment:"Maquinaria pesada",maritime:"Marítima",fashion:"Moda y artesanía",motorcycles:"Motocicletas",refrigeration:"Refrigeración",health:"Salud",animals:"Cuidado animal",security:"Seguridad y servicio público",legal:"Servicios legales",technology:"Tecnología",transport:"Transporte"
};
const item=(label:string,unit:QuoteUnit="servicio"):TemplateItem=>({label,unit});
const template=(id:string,name:string,items:TemplateItem[],warranty=false,conditions=true):QuoteTemplate=>({id,name,items,warranty,conditions});
const installation=template("hvac-install","Instalación HVAC",[
 item("Unidad interior","unidad"),item("Unidad exterior","unidad"),item("Termostato compatible","unidad"),item("Base o soporte","unidad"),item("Materiales de instalación"),item("Instalación"),item("Puesta en marcha"),item("Plan de mantenimiento","mes")
],true);
const technical=template("technical","Instalación o reparación",[item("Evaluación"),item("Equipo o repuesto","unidad"),item("Materiales"),item("Trabajo"),item("Pruebas finales")],true);
const professional=template("professional","Servicio profesional",[item("Consulta","consulta"),item("Servicio principal","proyecto"),item("Revisión"),item("Gastos autorizados")]);
const creative=template("creative","Encargo creativo",[item("Concepto"),item("Producción","proyecto"),item("Entregables"),item("Revisiones"),item("Derechos de uso")]);
const event=template("event","Evento",[item("Presentación","evento"),item("Preparación"),item("Traslado","viaje"),item("Equipamiento")]);
const sessions=template("sessions","Paquete de sesiones",[item("Evaluación inicial","consulta"),item("Sesiones","sesión"),item("Seguimiento")]);
const plans=template("plans","Plan periódico",[item("Servicio periódico","mes"),item("Seguimiento"),item("Extras")]);
const commercial=template("commercial","Servicio o paquete",[item("Servicio principal"),item("Paquete","paquete"),item("Extras")]);
const transport=template("transport","Traslado",[item("Viaje","viaje"),item("Distancia","km"),item("Servicios adicionales")]);
export function copyTemplate(t:QuoteTemplate):QuoteTemplate{return {...t,items:t.items.map(x=>({...x}))};}
export function suggestedQuoteTemplates(code:string):QuoteTemplate[]{
 if(!knownCategory(code)||code==="security")return [];
 const keys:readonly string[]=CATEGORY_TEMPLATES[code];
 const options=code==="climate"||code==="refrigeration"?[installation,technical,plans]:
  keys.includes("materials")?[technical,plans]:keys.includes("creative")?[creative,event]:
  keys.includes("sessions")?[sessions,plans]:keys.includes("trips")?[transport]:
  keys.includes("projects")?[professional]:[commercial,event];
 return options.map(copyTemplate);
}
export function validTemplate(t:QuoteTemplate){
 return !!t.name.trim()&&t.name.trim().length<=64&&t.items.length>0&&t.items.length<=QUOTE_MAX_LINES&&
 t.items.every(x=>!!x.label.trim()&&x.label.trim().length<=160&&QUOTE_UNITS.includes(x.unit));
}
/** Suggestions describe structure only. No quantities, prices, scope or coverage inferred. */
export function templateSeed(t:QuoteTemplate):TemplateSeed|null{
 if(!validTemplate(t))return null;
 return {lines:t.items.map((x,i)=>({id:i+1,description:x.label.trim(),unit:x.unit,quantity:"",price:"",showPrice:x.showPrice===true})),warrantyPending:t.warranty,conditionsPending:t.conditions};
}
