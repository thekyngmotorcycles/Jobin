import {JCARD_PROFILE_METAL_THICKNESS} from "../src/theme/jcard-material-finish.ts";

// Effective RGB optical constants for each approved finish. The tinted and
// coated finishes are calibrated looks, rather than measured alloy spectra.
export const conductors = {
 "metal-brushed-copper": {eta:[.24,.98,1.43], extinction:[3.63,1.87,1.64], roughness:[.115,.246], exposure:1.38, angle:-.22, seed:13},
 "metal-brushed-silver": {eta:[.14,.13,.16], extinction:[4.12,3.27,2.53], roughness:[.105,.22], exposure:1.03, angle:-.16, seed:8},
 "metal-graphite": {eta:[1.42,1.31,1.23], extinction:[1.72,1.78,1.86], roughness:[.16,.29], exposure:.22, angle:-.18, seed:9},
 "metal-titanium-gold": {eta:[.28,.58,1.38], extinction:[3.48,2.91,1.99], roughness:[.10,.23], exposure:1.15, angle:-.19, seed:10},
 "metal-black-satin": {eta:[1.72,1.67,1.62], extinction:[1.35,1.38,1.45], roughness:[.24,.36], exposure:.15, angle:-.14, seed:11},
 "metal-rose-gold": {eta:[.29,.87,.92], extinction:[3.55,2.15,2.13], roughness:[.12,.24], exposure:1.55, angle:-.24, seed:14},
};

const shaderSource = `
uniform shader cutMap;
uniform shader faceMap;
uniform float2 size;
uniform float3 eta;
uniform float3 extinction;
uniform float2 roughness;
uniform float exposure;
uniform float angle;
uniform float seed;
uniform float engraved;
uniform float3 edgeColor;

const float PI = 3.14159265;
const float ASPECT = 370. / 232.;
const float HIVE_DEPTH = 2.35 / 232.;
const float SHEET_DEPTH = ${JCARD_PROFILE_METAL_THICKNESS}. / 232.;

float hash(float2 cell) {
 cell = fract(cell * float2(.1031, .11369) + seed * .0743);
 cell += dot(cell, cell.yx + 19.19);
 return fract((cell.x + cell.y) * cell.x);
}

// Value noise with analytical derivatives. The derivatives are used as
// physical slopes, never added as color modulation.
float3 heightNoise(float2 uv, float2 frequency, float phase) {
 float2 at = uv * frequency + phase;
 float2 i = floor(at), t = fract(at);
 float2 s = t*t*(3.-2.*t), ds = 6.*t*(1.-t);
 float a = hash(i), b = hash(i+float2(1.,0.));
 float c = hash(i+float2(0.,1.)), d = hash(i+1.);
 float ab = mix(a,b,s.x), cd = mix(c,d,s.x);
 return float3(mix(ab,cd,s.y)-.5,
  mix(b-a,d-c,s.y)*ds.x*frequency.x,
  (cd-ab)*ds.y*frequency.y);
}

float3 conductorFresnel(float cosTheta) {
 float cos2 = cosTheta*cosTheta;
 float sin2 = 1.-cos2;
 float3 eta2 = eta*eta, k2 = extinction*extinction;
 float3 delta = eta2-k2-sin2;
 float3 apb = sqrt(delta*delta+4.*eta2*k2);
 float3 a = sqrt(max(.5*(apb+delta),0.));
 float3 t1 = apb+cos2, t2 = 2.*cosTheta*a;
 float3 rs = (t1-t2)/(t1+t2);
 float3 t3 = cos2*apb+sin2*sin2, t4 = t2*sin2;
 float3 rp = rs*(t3-t4)/max(t3+t4,1e-5);
 return .5*(rp+rs);
}

float3 brdf(float3 light, float3 view, float2 alpha) {
 if (light.z <= 0.) return float3(0.);
 float3 halfVector = normalize(light+view);
 float3 ellipsoid = float3(halfVector.xy/alpha, halfVector.z);
 float squaredLength = dot(ellipsoid,ellipsoid);
 float distribution = 1./(PI*alpha.x*alpha.y*squaredLength*squaredLength);
 // Height-correlated Smith G2 divided by 4 * N.V * N.L.
 float smithV = length(float3(alpha*view.xy, view.z));
 float smithL = length(float3(alpha*light.xy, light.z));
 float visibility = .5/max(light.z*smithV+view.z*smithL,1e-5);
 return conductorFresnel(clamp(dot(view,halfVector),0.,1.))*distribution*visibility*light.z;
}

float3 surfaceAxes(float3 direction, float3 tangent, float3 bitangent, float3 normal) {
 return float3(dot(tangent,direction),dot(bitangent,direction),dot(normal,direction));
}

float hiveDepth(float2 point) {
 return cutMap.eval(point).g*HIVE_DEPTH;
}

float cavityVisibility(float2 point, float depth, float3 direction) {
 if(depth<=0.)return 1.;
 float2 travel=direction.xy/max(direction.z,.12)*depth*size/float2(ASPECT,1.);
 float clearance=1.;
 for(int i=1;i<=3;++i){
  float stepAlong=float(i)*.24;
  float inside=depth*(1.-stepAlong)-hiveDepth(point+travel*stepAlong);
  clearance=min(clearance,1.-smoothstep(.00028,.00145,-inside));
 }
 return clearance;
}

float3 softboxes(float3 position, float3 view, float3 tangent, float3 bitangent, float3 normal, float2 alpha,
 float2 point,float occlusionDepth) {
 float3 radiance = float3(0.);
 // Midpoint quadrature over a rotated strip softbox and a gentler rim panel.
 // The cosine at the emitter and inverse squared distance convert its area to solid angle.
 for (int row=0; row<6; ++row) {
  for (int col=0; col<4; ++col) {
   float x=(float(col)+.5)/4.-.5, y=(float(row)+.5)/6.-.5;
   float3 key = float3(-.29,-.17,1.03)
    + x*float3(.49,-.17,0.) + y*float3(.68,1.36,0.);
   float3 offset=key-position;
   float range=dot(offset,offset);
   float3 direction=offset*inversesqrt(range);
   radiance += cavityVisibility(point,occlusionDepth,direction)*float3(1.85,1.77,1.63)*(.782/24.)*direction.z/range
    * brdf(surfaceAxes(direction,tangent,bitangent,normal),view,alpha);
  }
 }
 for (int row=0; row<3; ++row) {
  for (int col=0; col<3; ++col) {
   float x=(float(col)+.5)/3.-.5, y=(float(row)+.5)/3.-.5;
   float3 offset=float3(.77,.31,.75)+float3(x*.74,y*1.13,0.)-position;
   float range=dot(offset,offset);
   float3 direction=offset*inversesqrt(range);
   radiance += cavityVisibility(point,occlusionDepth,direction)*float3(.55,.59,.65)*(.8362/9.)*direction.z/range
    * brdf(surfaceAxes(direction,tangent,bitangent,normal),view,alpha);
  }
 }
 return radiance;
}

float3 studioEnvironment(float3 ray, float spread) {
 // Low-frequency environment radiance approximated by broad, filtered lobes.
 float bounce=pow(max(dot(ray,normalize(float3(-.1,.85,.62))),0.),mix(6.,2.,spread));
 float overhead=pow(max(dot(ray,normalize(float3(-.3,-.75,.62))),0.),3.);
 return float3(.235,.25,.265)+bounce*float3(.16,.152,.14)+overhead*float3(.20,.205,.22);
}

float3 encodeSrgb(float3 linear) {
 return mix(12.92*linear,1.055*pow(linear,float3(1./2.4))-.055,step(float3(.0031308),linear));
}

half4 main(float2 point) {
 float4 cut = cutMap.eval(point);
 // B1 and G remain sparse overlays. E1 replaces the surface and backplate.
 if (engraved>=4.5) {
  float bore=cut.r*smoothstep(.045,.27,cut.g);
  return half4(edgeColor*(1.-bore),1.-bore);
 }
 if (engraved>=3.5 && cut.r<=0.) return faceMap.eval(point);
 if (engraved>.5 && cut.r<=0.) return half4(0.);
 float2 uv = point/size;
 float2 card = (uv-.5)*float2(ASPECT,1.);
 float2 axis = float2(cos(angle),sin(angle)), crossAxis = float2(-axis.y,axis.x);
 float2 brush = float2(dot(card,axis),dot(card,crossAxis));
 // Long cuts, intermittent fine ridges, and a little tool chatter.
 float3 warp = heightNoise(brush,float2(4.2,8.1),31.);
 float3 scored = heightNoise(brush,float2(17.,362.),7.);
 float3 chatter = heightNoise(brush,float2(83.,610.),17.);
 float3 machined = heightNoise(brush,float2(33.,163.),54.);
 float2 slopes = .00185*warp.yz + .00024*scored.yz*(.85+warp.x) + .000060*chatter.yz;
 float2 slope = axis*slopes.x + crossAxis*slopes.y;
 float height=0.;
 float ambientVisibility=1.;
 float keyVisibility=1.;
 float occlusionDepth=0.;
 float laserDose=0.;
 float formedWall=0.;
 float coverage=engraved>.5?cut.r:1.;
 float2 alpha=roughness*(1.+.36*warp.x+.23*machined.x);
 if (engraved>1.5 && engraved<2.5) {
  // The low-energy fringe retains the original brush. In the track
  // the pulse changes the microfacets and deposits an absorbing oxide.
  laserDose=cut.b;
  float3 pulse=heightNoise(card,float2(126.,155.),113.);
  slope=slope*(1.-.32*laserDose)+pulse.yz*(.00035*laserDose);
  alpha=mix(alpha,alpha*float2(2.35,1.64)+.028*pulse.x,laserDose);
 } else if (engraved>=3.5) {
  // A small countersink is carved inside the approved mouth. The inner
  // cylindrical bore is alpha and is occluded by the exit plane on rotation.
  // The studio camera sits slightly above the card. Even face-on, the
  // ray clips the far wall before reaching the exit; the mouth stays exact.
  float throatDistance=min(cut.g,cutMap.eval(point+float2(0.,1.1)).g);
  float bore=smoothstep(.11,.37,throatDistance);
  coverage=1.-cut.r*bore;
  if(coverage<=0.) return half4(0.);
  float2 inward=float2(cutMap.eval(point+float2(1.5,0.)).g-cutMap.eval(point-float2(1.5,0.)).g,
    cutMap.eval(point+float2(0.,1.5)).g-cutMap.eval(point-float2(0.,1.5)).g);
  float2 wallNormal=inward/max(length(inward),.001);
  float throat=smoothstep(.07,.36,cut.g);
  height=-SHEET_DEPTH*(.05+.53*throat);
  slope=mix(slope,-wallNormal*mix(.58,2.4,throat),smoothstep(.02,.85,cut.r));
  formedWall=cut.r*(1.-throat);
  alpha=mix(alpha,roughness*float2(1.32,1.14),cut.r);
  ambientVisibility=mix(1.,mix(.52,.14,throat),cut.r);
  keyVisibility=mix(1.,mix(.92,.24,throat),cut.r);
 } else if (engraved>2.5) {
  // Per-cell CNC profile. Height, slope and tool finish come from the
  // polygon geometry. No pigment from the SVG is used to shade the floor.
  occlusionDepth=hiveDepth(point);
  height=-occlusionDepth;
  float2 tangentRise=float2(hiveDepth(point+float2(1.,0.))-hiveDepth(point-float2(1.,0.)),
    hiveDepth(point+float2(0.,1.))-hiveDepth(point-float2(0.,1.)));
  float floorWeight=smoothstep(.60,.98,cut.g);
  float3 routing=heightNoise(card,float2(82.,240.),77.);
  slope=-.5*tangentRise*size/float2(ASPECT,1.) + slope*.22
   + axis*routing.y*.00042 + crossAxis*routing.z*.00067;
  formedWall=smoothstep(.17,1.2,length(tangentRise)*size.y)
   *(1.-smoothstep(.58,.97,cut.g));
  alpha=mix(roughness*float2(.78,.77),roughness*float2(1.95,1.43),floorWeight)
   *(1.+.38*routing.x);
  float ring=occlusionDepth*2.1*size.y;
  float unblocked=0.;
  for(int i=0;i<6;++i){
   float azimuth=float(i)*PI/3.;
   float neighbour=hiveDepth(point+ring*float2(cos(azimuth),sin(azimuth)));
   unblocked+=smoothstep(.0,.005,neighbour-occlusionDepth*.54);
  }
  float contact=cut.b*smoothstep(.56,.97,cut.g);
  ambientVisibility=mix(1.,.34+.40*unblocked/6.-.16*contact,smoothstep(0.,.93,cut.g));
 } else if (engraved>.5) {
  float depth=.0045;
  float left=cutMap.eval(point-float2(1.,0.)).g, right=cutMap.eval(point+float2(1.,0.)).g;
  float up=cutMap.eval(point-float2(0.,1.)).g, down=cutMap.eval(point+float2(0.,1.)).g;
  float2 wallSlope=-depth*.5*float2((right-left)*size.x/ASPECT,(down-up)*size.y);
  height=-depth*cut.g;
  slope=slope*.55+wallSlope;
  alpha=mix(alpha*float2(1.46,1.25),float2(.16,.20),cut.b);
  float ahead=cutMap.eval(point+float2(-3.,-4.)).g;
  float horizon=smoothstep(.17,.66,cut.g-ahead);
  keyVisibility=1.-.75*horizon;
  ambientVisibility=1.-.53*cut.g-.18*horizon;
 }
 float3 position=float3(card,height);
 float3 normal=normalize(float3(-slope,1.));
 float3 brushAxis=float3(axis,0.);
 float3 tangent=normalize(brushAxis-normal*dot(brushAxis,normal));
 float3 bitangent=cross(normal,tangent);
 float3 toCamera=normalize(float3(.05,.08,2.2)-position);
 float3 view=surfaceAxes(toCamera,tangent,bitangent,normal);
 float3 reflection=reflect(-toCamera,normal);
 float3 fresnel=conductorFresnel(clamp(view.z,0.,1.));
 float3 room=studioEnvironment(reflection,alpha.y);
 float3 direct=softboxes(position,view,tangent,bitangent,normal,alpha,point,occlusionDepth);
 float3 linear=ambientVisibility*room*fresnel+keyVisibility*direct;
 if(formedWall>0.){
  // Grazing reflected light from the pale studio wall. The exposed lip
  // picks up a directional reflection while the lower wall loses its view.
  float reflectedPanel=pow(max(0.,dot(reflection,normalize(float3(-.54,-.77,.32)))),mix(15.,7.,alpha.y));
  linear+=formedWall*ambientVisibility*reflectedPanel*fresnel*float3(1.65,1.56,1.48);
 }
 if(laserDose>0.){
  // Effective Beer–Lambert absorption over the incident and exiting paths.
  // The coated dark finishes have less headroom for an absorptive track.
  float coating=mix(.37,1.,smoothstep(.23,.83,dot(fresnel,float3(.213,.715,.072))));
  float film=laserDose*(.58+.29*machined.x)*coating;
  float pathLength=1.+.33/max(view.z,.35);
  float3 absorption=float3(.80,1.05,1.27)+.15*eta;
  linear=linear*exp(-absorption*film*pathLength)
   + room*(.055*laserDose)*mix(float3(.75,.70,.62),fresnel,.55);
 }
 // Exposure and a smooth shoulder in linear light preserve local contrast.
 float3 encoded=encodeSrgb(1.-exp(-linear*exposure));
 if(engraved>=3.5){
  float uncut=1.-cut.r, wallCoverage=coverage-uncut;
  return half4(faceMap.eval(point).rgb*uncut+encoded*wallCoverage,coverage);
 }
 return half4(encoded*coverage,coverage);
}
`;

const techniques={b1:2,g:3,e1:4,backing:5};
export function makePbrRenderer(skia) {
 const effect=skia.RuntimeEffect.Make(shaderSource, error=>{throw Error(error);});
 if (!effect) throw Error("Skia could not compile the conductor shader");
 const empty=skia.Shader.MakeColor(skia.Color(0,0,0,1),skia.ColorSpace.SRGB);
 return {
  render(material,width,height,map,technique,face,edgeColor=[0,0,0]) {
   const {eta,extinction,roughness,exposure,angle,seed}=material;
   const sampled=map?.image.makeShaderOptions(skia.TileMode.Clamp,skia.TileMode.Clamp,skia.FilterMode.Nearest,skia.MipmapMode.None);
   const faceShader=face?.makeShaderOptions(skia.TileMode.Clamp,skia.TileMode.Clamp,skia.FilterMode.Linear,skia.MipmapMode.None,
    skia.Matrix.scaled(width/face.width(),height/face.height()));
   const shader=effect.makeShaderWithChildren(
    [width,height,...eta,...extinction,...roughness,exposure,angle,seed,techniques[technique]??(map?1:0),...edgeColor],[sampled??empty,faceShader??empty]);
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
