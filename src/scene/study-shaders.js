export const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec2 atlas;
layout(location=2) in float surface;
uniform mat4 camera;
out vec3 world;
out vec2 pixel;
flat out int material;
void main(){
  world=position;
  pixel=atlas;
  material=int(surface);
  gl_Position=camera*vec4(position,1.);
}`;

export const fragment = `#version 300 es
precision highp float;
uniform sampler2D studio, cabinet, keyboard, deskLeft, deskRight, express;
uniform vec4 hole,crop;
uniform float train;
uniform vec4 line; // rail Y, car width and height, exit X
uniform vec4 room;
uniform vec3 knobs, glow;
uniform float floorY, lamp, power, focus;
in vec3 world;
in vec2 pixel;
flat in int material;
out vec4 color;
float shadow(vec2 p,vec2 size,float falloff){
  return exp(-length(max(abs(p)-size,0.))/falloff);
}
vec3 sunset(){
  vec3 sky=texture(studio,crop.xy+pixel*crop.zw,(.74+(1.-lamp)*.68)*smoothstep(.6,1.,focus)).rgb;
  float luma=dot(sky,vec3(.32,.53,.15));
  vec3 moon=vec3(.09,.22,.51)*luma+vec3(.28,.24,.18)*luma*luma;
  moon+=smoothstep(.67,.79,luma)*vec3(.58,.6,.56);
  sky=mix(moon,sky*vec3(.98,.91,.94),lamp);
  vec2 st=(pixel-vec2(train,line.x))/line.yz+1.;
  if(min(st.x,st.y)>=0. && max(st.x,st.y)<1.){
    vec4 car=texture(express,st);
    sky=sky*(1.-car.a)+car.rgb;
  }
  float glint=max(0.,1.-abs(st.x-.5)*2.);
  float row=abs(st.y-.55);
  sky+=vec3(.12,.06,.02)*glint*exp(-row*2.);
  // A broken ribbon of carriage lights on the water below the trestle.
  if(st.y>1.4 && glint>0.){
    float wave=sin(pixel.y*615.)*1.16+sin(pixel.y*337.)*.7;
    float rowLight=sin(pixel.y*956.+wave);
    float windows=sin(72.*st.x+wave*2.);
    sky+=vec3(.27,.126,.039)*glint*max(0.,windows+.18)*max(0.,rowLight)*exp(1.5-st.y);
  }
  return sky;
}
// The five bulbs in the station diagram stay on after dark.
// A relay follows the car along the branch as it passes outside.
vec3 relay(vec2 p, float block) {
  float radius=length(p);
  float activeBlock=1.-smoothstep(.18,.68,abs((train-line.w)/line.y-block));
  vec3 bulb=mix(vec3(.82,.13,.024)*(1.-lamp),vec3(.94,.73,.29),activeBlock);
  return bulb*(exp(-radius*.13)+activeBlock*.48*exp(-radius*.043));
}
vec3 den(){
  vec2 q=world.xy/(1.-world.z/1900.);
  vec2 uv=vec2(world.z < -559.?room.w:.5,room.z)+(q-vec2(0.,floorY))/room.xy;
  if(world.z < -559. && all(greaterThan(uv,hole.xy)) && all(lessThan(uv,hole.zw)))discard;
  // Keep the clock and signal lamps round on a panoramic display.
  // The window jamb anchors the panel in both projections.
  if(world.z < -559. && hole.x>.2 && uv.x<hole.x)
    uv.x=hole.x+(uv.x-hole.x)*max(1.,room.x/(2.*room.y));
  vec3 c=texture(studio,clamp(uv,.001,.999)).rgb;
  // The drawer fronts continue into shadow below the front of the desk.
  vec2 excess=max(abs(uv-.5)-.495,0.);
  c*=exp(-dot(excess,vec2(26.,15.)));
  vec2 desk=world.xz;
  float base=shadow(desk-vec2(12.,-152.),vec2(463.,169.),27.);
  float shade=shadow(desk-vec2(62.,-245.),vec2(446.,175.),138.);
  float keys=shadow(desk-vec2(10.,473.),vec2(550.,281.),45.);
  if(world.y>=floorY-.1){
    vec2 pool=(desk-vec2(-801.,112.))/vec2(415.,650.);
    float tungsten=exp(-dot(pool,pool));
    float spill=exp(-abs(desk.x)*.0025-abs(desk.y-145.)*.004);
    if(world.y<=floorY+.1){
      c*=.83+tungsten*lamp*vec3(1.35,1.,.54);
      c+=lamp*tungsten*vec3(.21,.099,.029)+glow*power*spill*.34;
    }
    c*=1.-max(.76*base+.22*shade,.86*keys);
  }
  vec3 night=vec3(.13,.24,.43)+.57*smoothstep(-420.,900.,q.x)*vec3(.23,.5,.85);
  c*=mix(night+vec3(.17,.055,.032),vec3(.98,.96,.95),lamp);
  if(world.z < -559. && hole.x>.2 && uv.x<.26 && uv.y<.275){
    vec2 at=uv*vec2(2000.,1000.);
    c+=relay(at-vec2(153.,144.),.3)+relay(at-vec2(217.,144.),1.);
    c+=relay(at-vec2(281.,144.),1.7)+relay(at-vec2(336.,174.),2.4);
    c+=relay(at-vec2(413.,189.),3.1);
  }
  return c;
}
vec2 dial(vec2 p,float x,float a){
 vec2 delta=p-vec2(x,710.);
 float angle=a*(1.-smoothstep(16.,19.,length(delta)));
 mat2 turn=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
 return p+turn*delta-delta;
}
vec3 front(){
  vec2 p=dial(dial(dial(pixel,679.,knobs.x),752.,knobs.y),827.,knobs.z);
  vec3 c=texture(cabinet,p/vec2(1038.,836.)).rgb;
  float left=smoothstep(330.,514.,-world.x);
  float rim=smoothstep(483.,514.,world.x);
  float warm=left*exp(-abs(p.y-318.)*.003);
  float vent=1.-smoothstep(700.,900.,p.y);
  float shift=max(c.b-c.r,0.);
  c+=shift*vec3(1.5,.2,-.88);
  c*=mix(vec3(.24,.33,.67)*(.71+.68*smoothstep(-470.,500.,world.x)),vec3(.86,.79,.8)+vec3(.26,.25,.18)*warm, lamp);
  c+=vec3(.17,.061,.011)*warm*lamp+vec3(.28,.106,.024)*rim*vent;
  c+=vec3(.18,.067,.024)*exp(-abs(p.y-13.)*.058)*smoothstep(150.,950.,p.x);
  if(train>0. && rim>0.){
    float passing=(train-line.w)/line.y;
    float bounce=exp(-abs(passing-.49)*2.5-abs(p.y-418.)*.008);
    c+=vec3(.45,.24,.07)*rim*bounce;
  }
  float led=length(p-vec2(890.,709.));
  c=mix(c,vec3(.10,.085,.04), (1.-power)*(1.-smoothstep(9.,14.,led)));
  vec2 d=abs(p-vec2(519.,356.))/vec2(442.,279.);
  // Rounded corners of the phosphor and the reflection of the
  // two panes left by the lamp in the dark, curved tube.
  float edge=abs(length(max(d-.84,0.))-.16);
  if(power==0. && max(d.x,d.y)<1.){
    vec2 a=(p-vec2(519.,356.))/vec2(442.,279.);
    vec2 uv=a*(1.+.16*dot(a,a));
    float band=uv.x-.16*uv.y;
    float panes=smoothstep(.026,.058,abs(band+.68))*(1.-smoothstep(.38,.54,abs(band+.67)));
    float stripe=smoothstep(-.72,-.66,uv.y)*(1.-smoothstep(.15,.36,uv.y));
    float spot=exp(-length((uv+vec2(.82,.25))*vec2(11.,8.)));
    c+=vec3(.075,.06,.082)*panes*stripe;
    c+=vec3(.48,.19,.035)*spot*lamp;
  }
  c+=power*(glow*mix(.32,.11,lamp)+vec3(.025,.025,.06))*exp(-edge*8.);
  c+=power*vec3(.14,.35,.04)*exp(-led*.085);
  return c;
}
vec3 plastic(){
  float side=clamp(-world.z/350.,0.,1.);
  float rib=smoothstep(.58,.68,cos(world.z*.39)) *
            (1.-smoothstep(.15,.17,abs(side-.63)));
  vec3 paint=mix(vec3(.24,.11,.06),vec3(.84,.45,.2),1.-side);
  return paint*(1.-.6*rib)*mix(.24,1.,lamp);
}
void main(){
  if(material==6){
     float shade=length(pixel);
     float strength=1.-smoothstep(.43,.97,shade);
     color=vec4(.016,.008,.019,.90)*strength;
     return;
  }

  if(material==4 || material==5 || material==8 || material==9){
    bool left=material==4||material==8;
    float dist=max(world.y-floorY,0.);
    float blur=material>=8?2.1+dist*.021:0.;
    vec4 prop=left?texture(deskLeft,pixel/1254.,blur):texture(deskRight,pixel/1254.,blur);
    vec3 night=left?vec3(.17,.22,.42):vec3(.28,.42,.7);
    float foot=exp(-abs(world.y-floorY)*.009);
    vec3 day=left?vec3(1.02,.97,.9):vec3(.86,.76,.76);
    prop.rgb*=mix(night,day,lamp)*(1.-.37*foot);
    prop.rgb+=vec3(.96,.22,-.9)*max(0.,prop.b-prop.r)*lamp;
    if(left && pixel.x<673. && pixel.y<865.){
      vec2 uv=(pixel-vec2(489.,300.))/vec2(152.,136.);
      float bulb=exp(-dot(uv,uv));
      prop.rgb+=prop.a*lamp*bulb*vec3(.48,.22,.11);
    }
    if(material>=8)prop*=.29*exp(-dist*.042);
    color=prop;
    return;
  }
  vec3 c;
  if(material==7)c=sunset();
  else if(material==0)c=den();
  else if(material==1)c=front();
  else if(material==2)c=plastic();
  else c=texture(keyboard,pixel/vec2(640.,167.),1.15*smoothstep(.6,1.,focus)).rgb*mix(vec3(.18,.26,.46),vec3(.94,.83,.8),lamp)+power*glow*.095*exp(-abs(world.z-200.)*.006);
  color=vec4(c,1.);
}`;
