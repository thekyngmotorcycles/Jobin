import {jcardPbrSkSL} from "../src/theme/jcard-pbr-shader.ts";
export {conductors} from "../src/theme/jcard-pbr-shader.ts";

const techniques={b1:2,g:3,e1:4,backing:5};
export function makePbrRenderer(skia) {
 const effect=skia.RuntimeEffect.Make(jcardPbrSkSL, error=>{throw Error(error);});
 if (!effect) throw Error("Skia could not compile the conductor shader");
 const empty=skia.Shader.MakeColor(skia.Color(0,0,0,1),skia.ColorSpace.SRGB);
 return {
  render(material,width,height,map,technique,face,edgeColor=[0,0,0]) {
   const {eta,extinction,roughness,exposure,angle,seed}=material;
   const sampled=map?.image.makeShaderOptions(skia.TileMode.Clamp,skia.TileMode.Clamp,skia.FilterMode.Nearest,skia.MipmapMode.None);
   const faceShader=face?.makeShaderOptions(skia.TileMode.Clamp,skia.TileMode.Clamp,skia.FilterMode.Linear,skia.MipmapMode.None,
    skia.Matrix.scaled(width/face.width(),height/face.height()));
   const shader=effect.makeShaderWithChildren(
    [width,height,...eta,...extinction,...roughness,exposure,angle,seed,techniques[technique]??(map?1:0),...edgeColor,0,0],[sampled??empty,faceShader??empty]);
   const surface=skia.MakeSurface(width,height);
   if (!surface) {
    shader.delete();
    sampled?.delete();
    faceShader?.delete();
    throw Error("Skia could not allocate the conductor surface");
   }
   const paint=new skia.Paint();
   try {
    paint.setShader(shader);
    const canvas=surface.getCanvas();
    if(technique==="backing")canvas.drawPaint(paint);
    else if(face){
     paint.setShader(null);
     canvas.drawImageRectOptions(face,skia.XYWHRect(0,0,face.width(),face.height()),skia.XYWHRect(0,0,width,height),
      skia.FilterMode.Linear,skia.MipmapMode.None,paint);
     paint.setShader(shader);
     paint.setBlendMode(skia.BlendMode.Src);
     for(const rectangle of map.regions)canvas.drawRect(rectangle,paint);
    }else if(map){
     for(const rectangle of map.regions)canvas.drawRect(rectangle,paint);
    }else canvas.drawPaint(paint);
    surface.flush();
    const image=surface.makeImageSnapshot();
    try {
     const png=image.encodeToBytes(skia.ImageFormat.PNG);
     if (!png) throw Error("Skia could not encode the conductor surface");
     return png;
    } finally { image.delete(); }
   } finally {
    paint.delete();
    surface.delete();
    shader.delete();
    sampled?.delete();
    faceShader?.delete();
   }
  },
  delete() { empty.delete();effect.delete(); },
 };
}

// Distance to the approved silhouette, in supersampled raster pixels. Keep
// fractional boundary coverage separately so shading cannot expand the shape.
function innerDistance(coverage,width,height) {
 const distance=new Float32Array(width*height);
 for(let i=0;i<distance.length;i++)distance[i]=coverage[i]<128?0:width+height;
 const diagonal=Math.SQRT2;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=y*width+x;
  if(x>0)distance[i]=Math.min(distance[i],distance[i-1]+1);
  if(y>0){
   distance[i]=Math.min(distance[i],distance[i-width]+1);
   if(x>0)distance[i]=Math.min(distance[i],distance[i-width-1]+diagonal);
   if(x+1<width)distance[i]=Math.min(distance[i],distance[i-width+1]+diagonal);
  }
 }
 for(let y=height-1;y>=0;y--)for(let x=width-1;x>=0;x--){
  const i=y*width+x;
  if(x+1<width)distance[i]=Math.min(distance[i],distance[i+1]+1);
  if(y+1<height){
   distance[i]=Math.min(distance[i],distance[i+width]+1);
   if(x>0)distance[i]=Math.min(distance[i],distance[i+width-1]+diagonal);
   if(x+1<width)distance[i]=Math.min(distance[i],distance[i+width+1]+diagonal);
  }
 }
 return distance;
}

function hiveEdges(cells,viewBox,width,height) {
 const [x,y,boxWidth,boxHeight]=viewBox;
 const scale=Math.min(width/boxWidth,height/boxHeight);
 const dx=(width-boxWidth*scale)/2-x*scale;
 const dy=(height-boxHeight*scale)/2-y*scale;
 return cells.map(points=>points.map(([startX,startY],index)=>{
  const [endX,endY]=points[(index+1)%points.length];
  const length=Math.hypot(endX-startX,endY-startY);
  return [-(endY-startY)/length,(endX-startX)/length,startX*scale+dx,startY*scale+dy];
 }));
}

function hiveDistance(cells,x,y,outerDistance) {
 let distance=outerDistance;
 for(const edges of cells){
  let cellDistance=Infinity;
  for(const [normalX,normalY,startX,startY] of edges){
   cellDistance=Math.min(cellDistance,(x-startX)*normalX+(y-startY)*normalY);
  }
  // Each pocket keeps its own shoulder where the approved outlines overlap.
  distance=Math.min(distance,Math.abs(cellDistance+.85));
 }
 return distance;
}

const smoothUnit=value=>{
 const t=Math.min(1,Math.max(0,value));
 return t*t*(3-2*t);
};

export function makeCutMap(skia,coveragePng,detailsPng,width,height,technique,{viewBox,cells}={}) {
 const format={width,height,colorType:skia.ColorType.RGBA_8888,
  alphaType:skia.AlphaType.Unpremul,colorSpace:skia.ColorSpace.SRGB};
 function read(png) {
  const image=skia.MakeImageFromEncoded(png);
  if(!image)throw Error("Unable to decode engraving mask");
  try {
   if(image.width()!==width||image.height()!==height)throw Error("Unexpected engraving mask footprint");
   const result=image.readPixels(0,0,format);
   if(!(result instanceof Uint8Array))throw Error("Unable to read engraving mask");
   return result;
  } finally { image.delete(); }
 }
 const rgba=read(coveragePng), detail=read(detailsPng);
 const coverage=new Uint8Array(width*height);
 const tile=12, columns=Math.ceil(width/tile), rows=Math.ceil(height/tile);
 const occupied=new Uint8Array(columns*rows);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=y*width+x;
  coverage[i]=rgba[i*4+3];
  if(coverage[i])occupied[Math.floor(y/tile)*columns+Math.floor(x/tile)]=1;
 }
 // Sparse engraving coverage avoids evaluating the BRDF on transparent tiles.
 const regions=[];
 for(let y=0;y<rows;y++){
  let x=0;
  while(x<columns){
   if(!occupied[y*columns+x]){x++;continue;}
   const start=x;
   do{x++;}while(x<columns&&occupied[y*columns+x]);
   regions.push(skia.LTRBRect(start*tile,y*tile,Math.min(x*tile,width),Math.min((y+1)*tile,height)));
  }
 }
 const distance=innerDistance(coverage,width,height);
 const pockets=cells?.length?hiveEdges(cells,viewBox,width,height):[];
 for(let i=0;i<coverage.length;i++){
  const offset=i*4;
  const t=Math.min(1,Math.max(0,(distance[i]-.40)/4.8));
  const profile=t*t*(3-2*t);
  const tone=(.2126*detail[offset]+.7152*detail[offset+1]+.0722*detail[offset+2])/255;
  const normalizedDepth=profile*(.78+.20*(1-tone))+.14*coverage[i]/255*(1-profile);
  let heightValue=normalizedDepth, finishValue=4*t*(1-t);
  if(technique==="b1"){
   heightValue=0;
   // The parallel trace in the original artwork represents the heat fringe.
   // Its lighter source tone controls dose only, without painting that color.
   finishValue=(.28+.72*smoothUnit((.91-tone)/.45))*(.78+.22*smoothUnit(distance[i]-1.));
  }else if(technique==="g"){
   const d=coverage[i]?hiveDistance(pockets,i%width+.5,Math.floor(i/width)+.5,distance[i]):0;
   heightValue=.19*smoothUnit((d-.30)/1.65)+.81*smoothUnit((d-1.)/4.2);
   finishValue=smoothUnit((d-2.7)/1.8)*(1-smoothUnit((d-5.2)/2.25));
  }else if(technique==="e1"){
   heightValue=Math.min(1,distance[i]/8);
  }
  rgba[offset]=coverage[i];
  rgba[offset+1]=Math.round(255*heightValue);
  rgba[offset+2]=Math.round(255*finishValue);
  rgba[offset+3]=255;
 }
 const image=skia.MakeImage(format,rgba,width*4);
 if(!image)throw Error("Skia could not allocate the cut height map");
 return {image,regions};
}
