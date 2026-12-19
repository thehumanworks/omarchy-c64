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
uniform sampler2D studio, cabinet, keyboard, deskLeft, deskRight;
uniform vec3 room, knobs, glow;
uniform float floorY, lamp, power, focus;
in vec3 world;
in vec2 pixel;
flat in int material;
out vec4 color;
float shadow(vec2 p,vec2 size,float falloff){
  return exp(-length(max(abs(p)-size,0.))/falloff);
}
vec3 den(){
  vec2 q=world.xy/(1.-world.z/1900.);
  vec2 uv=vec2(.5,room.z)+(q-vec2(0.,floorY))/room.xy;
  vec3 c=texture(studio,clamp(uv,.001,.999)).rgb;
  // The drawer fronts continue into shadow below the front of the desk.
  vec2 excess=max(abs(uv-.5)-.495,0.);
  c*=exp(-dot(excess,vec2(26.,15.)));
  vec2 desk=world.xz;
  float base=shadow(desk-vec2(12.,-152.),vec2(463.,169.),27.);
  float shade=shadow(desk-vec2(62.,-245.),vec2(446.,175.),138.);
  float keys=shadow(desk-vec2(10.,473.),vec2(550.,281.),45.);
  if(world.y>=floorY-.1)c*=1.-max(.74*base+.23*shade,.86*keys);
  vec3 night=vec3(.13,.24,.43)+.57*smoothstep(-420.,900.,q.x)*vec3(.23,.5,.85);
  return c*mix(night,vec3(.95,.96,1.),lamp);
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
  c*=mix(vec3(.2,.3,.55)*(.47+.71*smoothstep(-470.,500.,world.x)),vec3(1.),lamp);
  float led=length(p-vec2(890.,709.));
  c=mix(c,vec3(.10,.085,.04), (1.-power)*(1.-smoothstep(9.,14.,led)));
  vec2 d=abs(p-vec2(519.,356.))/vec2(442.,279.);
  float edge=abs(max(d.x,d.y)-1.);
  c+=power*(glow*mix(.42,.14,lamp)+vec3(.025,.025,.06))*exp(-edge*8.);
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
  if(material==4 || material==5){
    vec4 prop=material==4?texture(deskLeft,pixel/1254.):texture(deskRight,pixel/1254.);
    vec3 night=material==4?vec3(.065,.125,.23):vec3(.2,.35,.63);
    prop.rgb*=mix(night,material==4?vec3(1.,.97,.9):vec3(.78,.84,.95),lamp);
    color=prop;
    return;
  }
  vec3 c;
  if(material==0)c=den();
  else if(material==1)c=front();
  else if(material==2)c=plastic();
  else c=texture(keyboard,pixel/vec2(640.,167.),2.05*smoothstep(.6,1.,focus)).rgb*mix(vec3(.15,.23,.39),vec3(1.),lamp);
  color=vec4(c,1.);
}`;
