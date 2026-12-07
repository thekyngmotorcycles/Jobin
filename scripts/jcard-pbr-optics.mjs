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

float3 softboxes(float3 position, float3 view, float3 tangent, float3 bitangent, float3 normal, float2 alpha) {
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
   radiance += float3(1.85,1.77,1.63)*(.782/24.)*direction.z/range
    * brdf(surfaceAxes(direction,tangent,bitangent,normal),view,alpha);
  }
 }
 for (int row=0; row<3; ++row) {
  for (int col=0; col<3; ++col) {
   float x=(float(col)+.5)/3.-.5, y=(float(row)+.5)/3.-.5;
   float3 offset=float3(.77,.31,.75)+float3(x*.74,y*1.13,0.)-position;
   float range=dot(offset,offset);
   float3 direction=offset*inversesqrt(range);
   radiance += float3(.55,.59,.65)*(.8362/9.)*direction.z/range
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
 if (engraved>=4.5) return half4(edgeColor*(1.-cut.r),1.-cut.r);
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
 float coverage=engraved>.5?cut.r:1.;
 float2 alpha=roughness*(1.+.36*warp.x+.23*machined.x);
 if (engraved>1.5 && engraved<2.5) {
  // Laser oxidation changes the surface optics without displacing the metal.
  alpha=mix(alpha*1.65,float2(.24,.32),.38);
  slope*=.68;
 } else if (engraved>=3.5) {
  // A ray must pass both ends of the opening. A ray blocked by the far rim
  // sees a metal wall whose normal comes from the distance field of the SVG.
  const float thickness=4./232.;
  float2 ray=(card-float2(.05,.08))/2.2;
  float2 exitPoint=point+ray*thickness*size/float2(ASPECT,1.);
  float exitCoverage=cutMap.eval(exitPoint).r;
  coverage=1.-cut.r*exitCoverage;
  if(coverage<=0.) return half4(0.);
  float2 inward=float2(cutMap.eval(point+float2(1.,0.)).g-cutMap.eval(point-float2(1.,0.)).g,
    cutMap.eval(point+float2(0.,1.)).g-cutMap.eval(point-float2(0.,1.)).g);
  float2 wallNormal=inward/max(length(inward),.001);
  float wall=smoothstep(.07,.76,cut.g);
  height=-thickness*min(.83,cut.g*1.9);
  slope=mix(slope,-wallNormal*(.90+3.1*wall),smoothstep(.02,.8,cut.r));
  alpha=mix(alpha,float2(.18,.24),cut.r);
  ambientVisibility=1.-cut.r*(.33+.40*wall);
  keyVisibility=1.-cut.r*.56*wall;
 } else if (engraved>.5) {
  // G contains the recessed height field, B the local wall profile.
  float deep=step(2.5,engraved);
  float depth=mix(.0045,.0095,deep);
  float left=cutMap.eval(point-float2(1.,0.)).g, right=cutMap.eval(point+float2(1.,0.)).g;
  float up=cutMap.eval(point-float2(0.,1.)).g, down=cutMap.eval(point+float2(0.,1.)).g;
  float2 wallSlope=-depth*.5*float2((right-left)*size.x/ASPECT,(down-up)*size.y);
  height=-depth*cut.g;
  slope=slope*.55+wallSlope;
  alpha=mix(alpha*float2(1.46,1.25),float2(.16,.20),cut.b);
  float ahead=cutMap.eval(point+mix(float2(-3.,-4.),float2(-5.,-8.),deep)).g;
  float horizon=smoothstep(.17,.66,cut.g-ahead);
  keyVisibility=1.-.75*horizon;
  ambientVisibility=1.-.53*cut.g-.18*horizon;
  if(deep>.5){
   float nearSky=(cutMap.eval(point+float2(7.,0.)).g+cutMap.eval(point-float2(7.,0.)).g
    +cutMap.eval(point+float2(0.,7.)).g+cutMap.eval(point-float2(0.,7.)).g)*.25;
   float edgeBlock=max(0.,cut.g-nearSky);
   ambientVisibility=max(.13,ambientVisibility-.42*edgeBlock);
   alpha=mix(alpha*1.10,float2(.13,.19),cut.b);
  }
 }
 float3 position=float3(card,height);
 float3 normal=normalize(float3(-slope,1.));
 float3 brushAxis=float3(axis,0.);
 float3 tangent=normalize(brushAxis-normal*dot(brushAxis,normal));
 float3 bitangent=cross(normal,tangent);
 float3 toCamera=normalize(float3(.05,.08,2.2)-position);
 float3 view=surfaceAxes(toCamera,tangent,bitangent,normal);
 float3 reflection=reflect(-toCamera,normal);
 float3 linear=ambientVisibility*studioEnvironment(reflection,alpha.y)*conductorFresnel(clamp(view.z,0.,1.))
  + keyVisibility*softboxes(position,view,tangent,bitangent,normal,alpha);
 if(engraved>1.5&&engraved<2.5){
  // Absorption of an effective thin oxide film. Preserve the conductor and
  // its lighting response while the marked area broadens and attenuates peaks.
  float oxide=.69+.12*warp.x+.08*machined.x;
  linear*=oxide*float3(1.01,.92,.84);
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

export function makeCutMap(skia,coveragePng,detailsPng,width,height,technique) {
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
 for(let i=0;i<coverage.length;i++){
  const offset=i*4;
  const t=Math.min(1,Math.max(0,(distance[i]-.40)/4.8));
  const profile=t*t*(3-2*t);
  const tone=(.2126*detail[offset]+.7152*detail[offset+1]+.0722*detail[offset+2])/255;
  const normalizedDepth=profile*(.78+.20*(1-tone))+.14*coverage[i]/255*(1-profile);
  rgba[offset]=coverage[i];
  rgba[offset+1]=Math.round(255*(technique==="e1"?Math.min(1,distance[i]/8):normalizedDepth));
  rgba[offset+2]=Math.round(255*4*t*(1-t));
  rgba[offset+3]=255;
 }
 const image=skia.MakeImage(format,rgba,width*4);
 if(!image)throw Error("Skia could not allocate the cut height map");
 return {image,regions};
}
