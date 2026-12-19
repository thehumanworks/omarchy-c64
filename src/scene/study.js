import { staticStudy } from './static-study.js';
import * as THREE from '../../vendor/three.module.min.js';
import { createRenderer } from './renderer.js';
import { loadTexture } from './textures.js';

// Coordinates in the 1672 × 941 source plate. Stretch only the middle of the
// cabinet for portrait screens, keeping the badge and knob panel proportional.
const eye = 1900;
const clamp = (x) => Math.min(1, Math.max(0, x));
const ramp = (x, a, b) => clamp((x - a) / (b - a));
function depth(x, y) {
  const left = 1 - ramp(x, 305, 333),
    right = ramp(x, 1330, 1354);
  const rear = -460 * (left + right) * (1 - ramp(y, 640, 825));
  const lamp = left * 375 * (1 - ramp(y, 345, 380));
  const shelf = left * 360 * ramp(y, 515, 560);
  const plant = right * 340 * ramp(y, 260, 320);
  const keyboard = 275 * ramp(y, 838, 941);
  const lip =
    18 * ramp(x, 345, 370) * (1 - ramp(x, 1290, 1315)) * ramp(y, 35, 65) * (1 - ramp(y, 670, 703));
  return rear + lamp + shelf + plant + keyboard + lip;
}
function relief(extra, extent) {
  const mesh = new THREE.PlaneGeometry(1, 1, 180, 110);
  const { position, uv } = mesh.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = (uv.getX(i) - 0.5) * extent + 830;
    const y = (1 - uv.getY(i)) * 961 - 10;
    const z = depth(x, y);
    // Project back down each original camera ray at the reconstructed depth.
    const scale = 1 - z / eye;
    position.setXYZ(i, (x - 830) * scale, (365 - y + extra * (0.5 - ramp(y, 170, 565))) * scale, z);
    uv.setXY(i, x / 1672, 1 - y / 941);
  }
  return mesh;
}
const vertexShader = `
varying vec2 tex;
void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
const fragmentShader = `
varying vec2 tex;
uniform sampler2D plate, panorama;
uniform float lamp, sideStretch;
uniform float on;
uniform vec3 knobs;
uniform vec3 glow;
vec2 dial(vec2 p,float x,float a){
 vec2 d=p-vec2(x,719.);
 float theta=a*(1.-smoothstep(16.,19.,length(d)));
 mat2 turn=mat2(cos(theta),-sin(theta),sin(theta),cos(theta));
 return p+turn*d-d;
}
void main(){
 vec2 p=vec2(tex.x,1.-tex.y)*vec2(1672.,941.);
 p=dial(dial(dial(p,990.,knobs.x),1063.,knobs.y),1138.,knobs.z);
 vec3 c=texture2D(plate,vec2(p.x/1672.,1.-p.y/941.)).rgb;
 // Join the two source plates on the vertical seams outside the case.
 float x=p.x-830.;
 float wideX=sign(x)*(min(abs(x),560.)+max(0.,abs(x)-560.)*sideStretch);
 vec2 wide=vec2(.499+wideX/2822.,1.-p.y/941.);
 vec3 room=texture2D(panorama,wide).rgb;
 c=mix(c,room,smoothstep(512.,530.,abs(x)));
 // In the dark, the only light comes from the window and the CRT.
 vec3 moonlight=c*vec3(.17,.31,.56)*(.48+.68*smoothstep(-650.,800.,x));
 float shade=1.-smoothstep(60.,430.,length(p-vec2(120.,280.)));
 moonlight*=1.-.8*shade;
 c=mix(moonlight,c,lamp);
 float led=length(p-vec2(1201.,718.));
 c=mix(c,vec3(.10,.085,.04), (1.-on)*(1.-smoothstep(9.,14.,led)));
 vec2 d=abs(p-vec2(830.,365.))/vec2(442.,279.);
 float edge=abs(max(d.x,d.y)-1.);
 c+=on*(glow*mix(.42,.14,lamp)+vec3(.025,.025,.06))*exp(-edge*8.);
 c+=on*vec3(.14,.35,.04)*exp(-led*.085);
 float fade=1.-smoothstep(.42,.52,abs(wide.x-.5));
 gl_FragColor=vec4(c*fade,1.);
}
`;
// Trace one quarter of the aperture, then reflect its Bézier controls.
// The radii follow the cabinet scale, even on a tall portrait display.
function aperture(w, h, scale) {
  const r = (x, y) => `${x < 0 ? w + x * scale : x * scale} ${y < 0 ? h + y * scale : y * scale}`;
  return `path("M ${w / 2} 0
 C ${r(-237, 0)} ${r(-139, 9)} ${r(-70, 14)}
 Q ${r(-20, 18)} ${r(-13, 69)}
 C ${r(-1, 159)} ${r(-1, 207)} ${w} ${h / 2}
 C ${r(-1, -207)} ${r(-1, -159)} ${r(-13, -69)}
 Q ${r(-20, -18)} ${r(-70, -14)}
 C ${r(-139, -9)} ${r(-237, -0.01)} ${w / 2} ${h}
 C ${r(237, -0.01)} ${r(139, -9)} ${r(70, -14)}
 Q ${r(20, -18)} ${r(13, -69)}
 C ${r(1, -159)} ${r(1, -207)} 0 ${h / 2}
 C ${r(1, 207)} ${r(1, 159)} ${r(13, 69)}
 Q ${r(20, 18)} ${r(70, 14)}
 C ${r(139, 9)} ${r(237, 0)} ${w / 2} 0 Z")`.replaceAll('\n', ' ');
}

function frame(w, h, zoom) {
  // On a landscape phone frame the cabinet from its vents to its feet.
  // This leaves more lines for the shell and keeps the physical controls.
  const short = h < 480 && w > h * 1.25 && matchMedia('(pointer: coarse)').matches;
  const extent = zoom ? 580 : short ? 794 : 922;
  const scale = Math.min(w / (zoom ? 908 : 1010), h / extent);
  const extra = Math.max(0, h / scale - extent);
  const center = zoom ? h / 2 : h / 2 - (short ? 32 : 96) * scale;
  return { scale, extra, center, width: 882 * scale, height: (556 + extra) * scale };
}
export async function study(deps) {
  const { canvas, glass, hardware, resources } = deps;
  function place(w, h, zoom) {
    const layout = frame(w, h, zoom);
    const { width, height, center, scale, extra } = layout;
    Object.assign(glass.style, {
      width: `${width}px`,
      height: `${height}px`,
      left: `${(w - width) / 2}px`,
      top: `${center - height / 2}px`,
    });
    glass.style.clipPath = aperture(width, height, scale);
    hardware.style.setProperty('--rise', `${extra}px`);
    hardware.hidden = zoom;
    Object.assign(hardware.style, {
      left: `${w / 2}px`,
      top: `${center + (354 + extra / 2) * scale}px`,
      transform: `scale(${scale})`,
    });

    return layout;
  }
  if (!canvas.getContext('webgl2', { powerPreference: 'high-performance' }))
    return staticStudy(deps, place);

  const { renderer, scene, camera } = createRenderer(canvas);
  const [plate, panorama] = await Promise.all(
    [resources.study, resources.panorama].map((url) => loadTexture(renderer, url)),
  );
  plate.anisotropy = panorama.anisotropy = 1;
  const uniforms = {
    lamp: { value: 1 },
    panorama: { value: panorama },
    sideStretch: { value: 1 },
    plate: { value: plate },
    on: { value: 1 },
    glow: { value: new THREE.Color(0.24, 0.32, 0.94) },
    knobs: { value: new THREE.Vector3() },
  };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader });
  const body = new THREE.Mesh(undefined, material);
  scene.add(body);
  camera.far = 4000;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let zoom = false,
    layout,
    w,
    h,
    request,
    lastFrame = 0;
  const aim = new THREE.Vector2(),
    offset = new THREE.Vector2();
  function draw() {
    request = 0;
    const now = performance.now();
    offset.lerp(aim, 1 - Math.exp(-Math.min(180, now - lastFrame) / 65));
    lastFrame = now;
    const { scale, center } = layout;
    camera.position.set(offset.x, offset.y, eye);
    // Off-axis projection keeps the live desktop (z=0) optically fixed while
    // the shelf, lamp, keyboard and the lip of the tube shift at different rates.
    camera.setViewOffset(w, h, -offset.x * scale, h / 2 - center + offset.y * scale, w, h);
    renderer.render(scene, camera);
    glass.style.setProperty('--glint', `${14 + offset.x * 0.22}%`);
    if (offset.distanceTo(aim) > 0.45) invalidate();
  }
  function invalidate() {
    request ||= requestAnimationFrame(draw);
  }
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    layout = place(w, h, zoom);
    const { scale, extra } = layout;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(4500000 / (w * h))));
    renderer.setSize(w, h, false);
    camera.fov = (360 / Math.PI) * Math.atan(h / (2 * scale * eye));
    uniforms.sideStretch.value = Math.min(1, 835 / Math.max(1, w / scale / 2 - 560));
    body.geometry.dispose();
    body.geometry = relief(extra, Math.max(1710, w / scale + 100));
    draw();
  }
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', (event) => {
    if (reduced.matches || event.pointerType !== 'mouse' || zoom) return;
    aim.set((event.clientX / w - 0.5) * 76, (0.5 - event.clientY / h) * 45);
    invalidate();
  });
  canvas.addEventListener('webglcontextrestored', resize);
  resize();
  return {
    zoom() {
      zoom = !zoom;
      aim.set(0, 0);
      resize();
      return zoom;
    },
    lamp() {
      uniforms.lamp.value = 1 - uniforms.lamp.value;
      invalidate();
      return Boolean(uniforms.lamp.value);
    },
    power(on) {
      uniforms.on.value = Number(on);
      invalidate();
    },
    color(hex) {
      uniforms.glow.value.set(hex);
      invalidate();
    },
    adjust(i, value) {
      uniforms.knobs.value.setComponent(i, value * 2.35);
      invalidate();
    },
  };
}
