// Viewer-only lab: no runtime account access. Copy the same immutable source textures and derive baseline optics from the product module.
import {mkdirSync,copyFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {jcardMaterialFinishes,materialInk,materialSurfaceVersion,JCARD_MATERIAL_METRICS} from '../src/theme/jcard-material-finish.ts';
const out=new URL('../dist/material-lab-data/',import.meta.url);
mkdirSync(out,{recursive:true});
const names={'paper-linen':'Paper Linen','paper-kraft':'Paper Kraft','plastic-frost-clear':'Frost Clear','plastic-gloss-white':'Gloss White','plastic-smoke-black':'Smoke Black','plastic-satin-blue':'Satin Blue','plastic-brushed-polymer':'Brushed Polymer','metal-brushed-silver':'Brushed Silver','metal-graphite':'Graphite Metal','metal-titanium-gold':'Titanium Gold','metal-black-satin':'Black Metal Satin','metal-gunmetal-edge':'Gunmetal Edge','metal-brushed-copper':'Brushed Copper','metal-rose-gold':'Rose Gold Metal'};
function item(id,material,file,name,experimental=false){
 const dest=file?.split('/').pop();
 if(file)copyFileSync(new URL('../assets/jcard/'+file,import.meta.url),new URL(dest,out));
 const inks=Object.fromEntries(['primary','secondary','icon','mark'].map(role=>[role,materialInk(experimental?'plastic-frost-clear':id,role)]));
 // Copper and Rose Gold intentionally have no optical glyph relief in the product.
 const flat=id==='metal-brushed-copper'||id==='metal-rose-gold';
 if(Object.values(inks).some(x=>!x)&&(!flat||Object.values(inks).some(Boolean)))throw Error('Missing ink: '+id);
 if(flat)for(const role of Object.keys(inks))inks[role]=inks[role]??null;
 return {id,name,...material,texture:dest?'/material-lab-data/'+dest:null,inks,experimental};
}
const materials=[
 item('paper-light',{family:'paper',base:'#F5EEE5',ink:'#242321',line:'#C6BFB2'},'paper-light.webp','Paper Light'),
 item('paper-dark',{family:'paper',base:'#403C38',ink:'#F5F1E9',line:'#746D65'},'paper-dark.webp','Paper Dark'),
 ...Object.entries(jcardMaterialFinishes).map(([id,m])=>item(id,m,'materials/v'+materialSurfaceVersion(id)+'-'+id+'-full.webp',names[id]||id)),
 item('experimental-clear',{family:'plastic',base:'#A9C9D0',ink:'#17343E',line:'#9EBBC5'},null,'Clear Plastic · prueba',true)
];
const source=process.env.VERCEL_GIT_COMMIT_SHA||execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
writeFileSync(new URL('catalog.json',out),JSON.stringify({source,metrics:JCARD_MATERIAL_METRICS,materials}));
console.log('Material lab:',materials.length,'specimens from',source.slice(0,8));
