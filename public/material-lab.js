'use strict';
const $=id=>document.getElementById(id);
const storageKey='jobin:material-lab:v1';
const defs=[
 ['depth','Profundidad',0,2.5,.05,' dp',1],
 ['widthEdge','Ancho de bisel',.1,1.8,.05,' dp',.55],
 ['light','Intensidad de luz',0,100,1,'%',85],
 ['shadow','Intensidad de sombra',0,100,1,'%',85],
 ['angle','Dirección de luz',0,360,5,'°',270],
 ['softness','Suavidad de borde',0,.6,.05,' dp',.05],
 ['texture','Textura visible',0,100,1,'%',100],
 ['brightness','Brillo superficial',70,130,1,'%',100],
 ['radius','Radio de esquinas',6,20,1,' dp',11],
 ['thickness','Grosor del canto',0,5,.25,' dp',3],
 ['opacity','Opacidad de superficie',15,100,1,'%',100]
];
const clamp=(v,min,max,fallback)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Number(v))):fallback;
const hex=(v,f)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:f;
const rgba=(c)=>{const m=c.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);return m?{color:'rgb('+m[1]+','+m[2]+','+m[3]+')',alpha:m[4]===undefined?1:Number(m[4])}:{color:'#ffffff',alpha:1}};
const lum=h=>{const rgb=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]};
const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
let data,settings,view='after',saved={},frame=0;
function readSaved(){try{const p=JSON.parse(localStorage.getItem(storageKey)||'{}');return p&&typeof p==='object'&&!Array.isArray(p)?p:{}}catch{return {}}}
function persist(){try{localStorage.setItem(storageKey,JSON.stringify(saved));return true}catch{return false}}
function material(){return data.materials.find(x=>x.id===$('material').value)||data.materials[0]}
function defaults(m){return Object.fromEntries([...defs.map(([key,,,,,,v])=>[key,v]),['depth',m.inks.secondary?.depth??0],['radius',data.metrics.radius],['thickness',data.metrics.depth],['ink',m.ink],['base',m.base],['mode',m.inks.secondary?'auto':'flat'],['opacity',m.experimental?40:100]])}
function validate(s,m){const d=defaults(m);return {...Object.fromEntries(defs.map(([k,,min,max,,,])=>[k,clamp(s?.[k],min,max,d[k])])),ink:hex(s?.ink,d.ink),base:hex(s?.base,d.base),mode:['auto','raised','inset','flat'].includes(s?.mode)?s.mode:'auto'}}
function sync(){for(const [k,,,,step,unit] of defs){$(k).value=settings[k];$('out-'+k).textContent=Number(settings[k]).toFixed(step<1?2:0)+unit;}$('ink').value=settings.ink;$('base').value=settings.base;$('mode').value=settings.mode;queue()}
function queue(){if(frame)cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{frame=0;render()})}
function flood(color,opacity,mask,id){return '<feFlood flood-color="'+color+'" flood-opacity="'+opacity+'" result="'+id+'c"/><feComposite in="'+id+'c" in2="'+mask+'" operator="in" result="'+id+'"/>'}
function filter(id,ink,s){
 if(s.mode==='flat'||s.depth===0||(!ink&&s.mode==='auto'))return '';
 // A flat product baseline stays flat; only explicit lab experiments use existing silver optics.
 ink=ink??data.materials.find(x=>x.id==='metal-brushed-silver').inks.secondary;
 const raised=s.mode==='auto'?ink.raised:s.mode==='raised';
 const depth=s.depth*ink.depth/(material().inks.secondary?.depth||ink.depth);
 const rad=s.angle*Math.PI/180,dx=Math.cos(rad)*depth,dy=Math.sin(rad)*depth;
 const hi=rgba(ink.raised?ink.top:ink.bottom),lo=rgba(ink.raised?ink.bottom:ink.top);
 const light=hi.alpha*s.light/100,shade=lo.alpha*s.shadow/100;
 const parts=['<filter id="'+id+'" x="-20%" y="-55%" width="140%" height="210%" color-interpolation-filters="sRGB">'];
 if(raised){
  parts.push('<feMorphology in="SourceAlpha" operator="dilate" radius="'+s.widthEdge+'" result="expanded"/>',
  '<feOffset in="expanded" dx="'+(-dx)+'" dy="'+(-dy)+'" result="down"/><feComposite in="down" in2="SourceAlpha" operator="out" result="lower"/>',
  '<feOffset in="expanded" dx="'+dx+'" dy="'+dy+'" result="up"/><feComposite in="up" in2="SourceAlpha" operator="out" result="upper"/>',
  flood(lo.color,shade,'lower','shadow'),flood(hi.color,light,'upper','highlight'),
  '<feMerge><feMergeNode in="shadow"/><feMergeNode in="highlight"/><feMergeNode in="SourceGraphic"/></feMerge>');
 }else{
  const offset=Math.max(s.widthEdge,depth*.65),ux=Math.cos(rad)*offset,uy=Math.sin(rad)*offset;
  parts.push('<feOffset in="SourceAlpha" dx="'+(-ux)+'" dy="'+(-uy)+'" result="down"/><feComposite in="SourceAlpha" in2="down" operator="out" result="topEdge"/>',
  '<feOffset in="SourceAlpha" dx="'+ux+'" dy="'+uy+'" result="up"/><feComposite in="SourceAlpha" in2="up" operator="out" result="bottomEdge"/>',
  '<feGaussianBlur in="topEdge" stdDeviation="'+s.softness+'" result="topBlur"/><feGaussianBlur in="bottomEdge" stdDeviation="'+s.softness+'" result="bottomBlur"/>',
  '<feComposite in="topBlur" in2="SourceAlpha" operator="in" result="topInside"/><feComposite in="bottomBlur" in2="SourceAlpha" operator="in" result="bottomInside"/>',
  flood(lo.color,shade,'topInside','shadow'),flood(hi.color,light,'bottomInside','highlight'),
  '<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="shadow"/><feMergeNode in="highlight"/></feMerge>');
 }
 return parts.join('')+'</filter>';
}
function specimen(m,s,baseline,prefix){
 const screen=Number($('width').value),w=screen-32,h=226,face=$('face').value;
 const x=w/2,edge=16,r=s.radius,portrait=Math.max(60,Math.min(86,Math.round(w*.24))),title=face==='personal'?'Alex Rivera':'Clima Demo',titleX=face==='personal'?edge+portrait+10:edge;
 const defsOut=['<clipPath id="'+prefix+'clip"><rect width="'+w+'" height="'+h+'" rx="'+r+'"/></clipPath>','<pattern id="'+prefix+'grid" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M0 0H18V18" fill="none" stroke="#7d91a0" opacity=".25"/></pattern>','<linearGradient id="'+prefix+'glass" x2="1" y2="1"><stop stop-color="#e5fcff" stop-opacity=".72"/><stop offset=".36" stop-color="#a3cee0" stop-opacity=".12"/><stop offset=".85" stop-color="#527b90" stop-opacity=".10"/><stop offset="1" stop-color="#e1fcff" stop-opacity=".55"/></linearGradient>'];
 if(!baseline)for(const role of ['primary','secondary','icon','mark'])defsOut.push(filter(prefix+role,m.inks[role],s));
 function paint(content,role='secondary'){
  if(baseline){const a=m.inks[role];if(!a)return '<g color="'+s.ink+'">'+content+'</g>';const up=a.depth*(a.raised?.54:.72),down=a.depth*(a.raised?.92:.59);return '<g color="'+a.top+'" transform="translate(0 '+(-up)+')">'+content+'</g><g color="'+a.bottom+'" transform="translate('+(a.raised?.19:0)+' '+down+')">'+content+'</g><g color="'+s.ink+'">'+content+'</g>'}
  const use=s.mode!=='flat'&&s.depth>0&&(s.mode!=='auto'||Boolean(m.inks[role]));
  return '<g color="'+s.ink+'"'+(use?' filter="url(#'+prefix+role+')"':'')+'>'+content+'</g>';
 }
 function txt(t,xx,yy,size,weight=400,anchor='start',role='secondary'){return paint('<text x="'+xx+'" y="'+yy+'" font-size="'+size+'" font-weight="'+weight+'" text-anchor="'+anchor+'" fill="currentColor">'+t+'</text>',role)}
 function icon(path,xx,yy){return paint('<g transform="translate('+xx+' '+yy+')" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></g>','icon')}
 const items=[];
 const glass=m.experimental||s.opacity<100;
 if(glass)items.push('<rect width="'+w+'" height="'+h+'" fill="url(#'+prefix+'grid)"/>');
 items.push('<rect y="'+s.thickness+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+(glass?'#8ba9b5':m.line)+'" opacity="'+(glass?.52:.9)+'"/>',
 '<g clip-path="url(#'+prefix+'clip)"><rect width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+s.base+'" opacity="'+s.opacity/100+'"/>');
 if(m.texture&&!m.experimental){items.push('<image href="'+m.texture+'" width="'+w+'" height="'+h+'" preserveAspectRatio="none" opacity="'+(s.texture/100*s.opacity/100)+'" style="filter:brightness('+s.brightness/100+')"/>')}
 if(glass)items.push('<rect width="'+w+'" height="'+h+'" fill="url(#'+prefix+'glass)"/>');
 items.push('</g><rect x=".75" y=".75" width="'+(w-1.5)+'" height="'+(h-1.5)+'" rx="'+Math.max(1,r-.75)+'" fill="none" stroke="#ffffff" stroke-opacity=".4" stroke-width="1.5"/>');
 const py=face==='personal'?edge:w-edge-portrait;
 items.push('<rect x="'+py+'" y="-13" width="'+portrait+'" height="'+portrait+'" rx="12" fill="'+m.line+'" stroke="#ffffff" stroke-opacity=".5"/>');
 if(face==='personal')items.push('<g transform="translate('+py+' -13)"><circle cx="'+portrait/2+'" cy="'+portrait*.32+'" r="'+portrait*.17+'" fill="#c0c7cb"/><path d="M6 '+(portrait-8)+' V'+portrait*.72+' Q'+portrait/2+' '+portrait*.38+' '+(portrait-6)+' '+portrait*.72+' V'+(portrait-8)+'Z" fill="#303a42"/></g>');
 else items.push('<g transform="translate('+(py+portrait/2-12)+' '+(portrait/2-24)+')" fill="none" stroke="#eff1e5" stroke-width="2"><path d="M12 0V24M0 12H24M3.5 3.5l17 17M20.5 3.5l-17 17"/></g>');
 items.push(txt(title,titleX,24,16,700,'start','primary'),txt(face==='personal'?'@alex_demo':'Climatización',titleX,43,12));
 const badgeX=titleX+(face==='personal'?101:94);
 items.push(paint('<path d="M'+badgeX+' 12l6 3.5v7l-6 3.5-6-3.5v-7z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray=".8 2.4" stroke-linecap="round"/>','mark'));
 if(face==='personal'){
  items.push(txt('Técnico especializado',x,88,14,600,'middle'),
   txt('2 Seguidores',x/2,124,12,500,'middle'),txt('2 Contactos',x*1.5,124,12,500,'middle'),
   paint('<path d="M'+x+' 109v22 M'+x+' 155v48" stroke="currentColor" opacity=".55"/>','mark'),
   txt('5+',x/2,177,22,700,'middle','primary'),txt('Años de experiencia',x/2,193,10,400,'middle'),
   '<circle cx="'+x*1.5+'" cy="168" r="3" fill="#61bda4"/>',txt('Disponible',x*1.5,193,12,500,'middle'));
 }else{
  items.push(txt('☆☆☆☆☆  0.0 (Sin reseñas)',edge,84,12,500),
   paint('<path d="M16 96H'+(w-16)+'" stroke="currentColor" opacity=".32"/>','mark'),
   icon('M1 2h15v11H1z M1 2l7.5 6L16 2',16,111),txt('contacto@example.test',44,123,12),
   icon('M2 1l4 4-3 3q3 6 8 7l3-3 4 4-3 3Q2 15 0 4z',16,147),
   txt('ESP',44,148,9),txt('ENG',x+10,148,9),txt('000 000 0000',44,162,11),txt('000 000 0000',x+10,162,11),
   icon('M8 19Q-4 5 4 1Q8 -1 12 1Q20 5 8 19z M8 4a3 3 0 1 0 .01 0',16,186),txt('123 Calle de ejemplo',44,201,12));
 }
 return '<div class="specimen" style="--frame:'+w+'px"><small>'+(baseline?'Actual · parámetros del motor':'Prueba · ajuste experimental')+'</small><svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -17 '+(w+8)+' '+(h+28)+'" aria-label="Muestra de '+(face==='personal'?'JCard personal':'JCard negocio')+'"><defs>'+defsOut.join('')+'</defs>'+items.join('')+'</svg></div>';
}
function render(){const m=material(),d=defaults(m);$('stage').className=$('theme').value+(view==='both'?' comparing':'');const original=specimen(m,{...d,opacity:m.experimental?40:100},true,'a-');const candidate=specimen(m,settings,false,'b-');$('stage').innerHTML=view==='before'?original:view==='both'?original+candidate:candidate;const ratio=contrast(settings.ink,settings.base);$('contrast').textContent='Contraste nominal tinta/superficie: '+ratio.toFixed(2)+':1 · '+(ratio>=4.5?'referencia ≥ 4.5:1':'revisar texto pequeño')+'. No mide reflejos ni transparencia.'}
function savedOptions(){const select=$('saved');select.replaceChildren(new Option('Elegir ajuste',''));for(const m of data.materials)if(saved[m.id])select.add(new Option(m.name,m.id))}
function choose(id){$('material').value=id;settings=validate(saved[id]?.settings,material());sync()}
function exportConfig(){return {schema:1,source:data.source,material:material().id,face:$('face').value,screenWidth:Number($('width').value),theme:$('theme').value,settings:{...settings},contrastNominal:Number(contrast(settings.ink,settings.base).toFixed(2))}}
async function init(){
 const res=await fetch('/material-lab-data/catalog.json',{cache:'no-cache'});if(!res.ok)throw Error('No se pudo cargar el catálogo');data=await res.json();
 saved=readSaved();for(const m of data.materials)$('material').add(new Option(m.name,m.id));
 for(const [k,label,min,max,step,unit] of defs){const wrap=document.createElement('div');wrap.className='control';const l=document.createElement('label');l.htmlFor=k;l.textContent=label;const out=document.createElement('output');out.id='out-'+k;l.append(out);const input=document.createElement('input');Object.assign(input,{type:'range',id:k,min:String(min),max:String(max),step:String(step)});input.addEventListener('input',()=>{settings[k]=Number(input.value);out.textContent=settings[k]+unit;queue()});wrap.append(l,input);$('sliders').append(wrap)}
 $('material').addEventListener('change',()=>choose($('material').value));
 for(const k of ['face','width','theme'])$(k).addEventListener('change',queue);
 $('mode').addEventListener('change',()=>{settings.mode=$('mode').value;queue()});
 for(const k of ['ink','base'])$(k).addEventListener('input',()=>{settings[k]=$(k).value;queue()});
 for(const id of ['before','after','both'])$(id).addEventListener('click',()=>{view=id;for(const k of ['before','after','both'])$(k).setAttribute('aria-pressed',String(k===id));queue()});
 $('reset').addEventListener('click',()=>{settings=defaults(material());sync();$('feedback').textContent='Ajuste original restaurado.'});
 $('save').addEventListener('click',()=>{saved[material().id]=exportConfig();const ok=persist();savedOptions();$('saved').value=material().id;$('feedback').textContent=ok?'Guardado en este navegador.':'Guardado solo en esta sesión; copia la configuración.'});
 $('saved').addEventListener('change',()=>{if($('saved').value)choose($('saved').value)});
 $('remove').addEventListener('click',()=>{const id=$('saved').value;if(!id)return;delete saved[id];persist();savedOptions();$('feedback').textContent='Ajuste eliminado.'});
 $('export').addEventListener('click',async()=>{const json=JSON.stringify(exportConfig(),null,2);$('result').hidden=false;$('result').value=json;try{await navigator.clipboard.writeText(json);$('feedback').textContent='Configuración copiada.'}catch{$('result').focus();$('result').select();$('feedback').textContent='Selecciona y copia el texto de configuración.'}});
 savedOptions();choose('metal-graphite');$('status').textContent='Motor base: '+data.source.slice(0,8)+' · '+data.materials.length+' muestras';$('workspace').hidden=false;
}
init().catch(e=>{$('status').textContent='No se pudo abrir el laboratorio: '+e.message});
