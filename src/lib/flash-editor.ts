export const FLASH_EDITOR_TOOLS=[
 {id:"trim",label:"Recortar",description:"Selecciona el inicio y el final del fragmento. La línea de tiempo actual permite revisar el original; el recorte efectivo aún no está integrado."},
 {id:"text",label:"Texto",description:"Añade texto y subtítulos al fragmento cuando el motor de edición esté disponible."},
 {id:"audio",label:"Audio",description:"Ajusta el audio del fragmento cuando el motor de edición esté disponible."},
 {id:"cover",label:"Portada",description:"Selecciona la imagen de portada cuando esté disponible la extracción de fotogramas."},
] as const;
export type MediaEditorTool=typeof FLASH_EDITOR_TOOLS[number]["id"];
export function editorPreviewHeight(width:number,height:number):number{
 const w=Number.isFinite(width)?Math.max(0,width):320;
 const h=Number.isFinite(height)?Math.max(0,height):600;
 return Math.round(Math.max(160,Math.min(460,w*1.2,h*.46)));
}
