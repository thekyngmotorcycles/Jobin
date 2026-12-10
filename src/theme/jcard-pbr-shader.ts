import {JCARD_PROFILE_METAL_THICKNESS} from "./jcard-material-finish.ts";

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

export const jcardPbrSkSL = `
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
uniform float live;
uniform float yaw;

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
 if (light.z <= 0. || (live>.5&&view.z<=0.)) return float3(0.);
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
   if(live>.5&&(row==1||row==3||row==5||col==1||col==3))continue;
   float x=live>.5?(float(col)+1.)/4.-.5:(float(col)+.5)/4.-.5;
   float y=live>.5?(float(row)+1.)/6.-.5:(float(row)+.5)/6.-.5;
   float3 key = float3(-.29,-.17,1.03)
    + x*float3(.49,-.17,0.) + y*float3(.68,1.36,0.);
   float3 offset=key-position;
   float range=dot(offset,offset);
   float3 direction=offset*inversesqrt(range);
   radiance += cavityVisibility(point,occlusionDepth,direction)*float3(1.85,1.77,1.63)*(live>.5?.782/6.:.782/24.)*direction.z/range
    * brdf(surfaceAxes(direction,tangent,bitangent,normal),view,alpha);
  }
 }
 for (int row=0; row<3; ++row) {
  for (int col=0; col<3; ++col) {
   if(live>.5&&(row!=1||col!=1))continue;
   float x=(float(col)+.5)/3.-.5, y=(float(row)+.5)/3.-.5;
   float3 offset=float3(.77,.31,.75)+float3(x*.74,y*1.13,0.)-position;
   float range=dot(offset,offset);
   float3 direction=offset*inversesqrt(range);
   radiance += cavityVisibility(point,occlusionDepth,direction)*float3(.55,.59,.65)*(live>.5?.8362:.8362/9.)*direction.z/range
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
 float3 liveView=normalize(float3(-sin(yaw),0.,cos(yaw)));
 if ((engraved>=3.5||live>.5) && cut.r<=0.) {
  half4 face=faceMap.eval(point);
  if(live>.5&&abs(yaw)>.001){
   float3 response=studioEnvironment(float3(-liveView.xy,liveView.z),roughness.y);
   float3 neutral=studioEnvironment(float3(0.,0.,1.),roughness.y);
   // Broad room reflection for the existing brushed plate. Detailed BRDF
   // evaluations are restricted to pixels in the engraving.
   face.rgb*=half3(clamp(sqrt(response/neutral),.84,1.16));
  }
  return face;
 }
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
 float3 camera=normalize(float3(.05,.08,2.2)-position);
 float3 toCamera=normalize(float3(camera.x*liveView.z+camera.z*liveView.x,camera.y,
  camera.z*liveView.z-camera.x*liveView.x));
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
 if(live>.5) return half4(mix(faceMap.eval(point).rgb,encoded,coverage),1.);
 return half4(encoded*coverage,coverage);
}
`;


// Specialize the shared program so low-end GPUs can strip the offline quadrature.
export const jcardLiveSkSL=jcardPbrSkSL.replace("uniform float live;","const float live=1.;");
