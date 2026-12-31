import { layeredStudy } from './layered-study.js';
import { renderStudy } from './study-renderer.js';
import { project, frame } from './study-camera.js';
import { roomSize } from './study-mesh.js';
import { horizon } from './horizon.js';
import { railway } from './crossing.js';
import { railcar } from './railcar.js';
import { flight } from './study-flight.js';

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

async function plates(resources) {
  const images = {};
  const keys = Object.keys(resources).filter((name) => typeof resources[name] === 'string');
  await Promise.all(
    keys.map(async (name) => {
      const image = new Image();
      image.src = resources[name];
      await image.decode();
      images[name] = image;
    }),
  );
  return images;
}

function place({ glass, hardware, rig }, layout, zoom) {
  const { w, center, scale, extra, width, height } = layout;
  Object.assign(glass.style, {
    width: `${width}px`,
    height: `${height}px`,
    left: `${(w - width) / 2}px`,
    top: `${center - height / 2}px`,
    clipPath: aperture(width, height, scale),
  });
  rig.style.transformOrigin = `50% ${center}px`;
  hardware.hidden = zoom;
  Object.assign(hardware.style, {
    left: `${w / 2}px`,
    top: `${center + (354 + extra / 2) * scale}px`,
    transform: `scale(${scale})`,
  });
}

function paintSize(canvas, w, h) {
  const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(4500000 / (w * h)));
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
}

// Software GL can take hundreds of milliseconds to repaint one frame.
// For those adapters let the compositor move cached surfaces directly.
function accelerated(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: true,
    failIfMajorPerformanceCaveat: true,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const adapter = info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
  if (/swiftshader|llvmpipe|software renderer|lavapipe/i.test(adapter)) return null;
  try {
    return renderStudy(gl);
  } catch {
    // A WebGL2 context can exist even if the shader cannot be linked.
    return null;
  }
}

export async function study(elements, resources) {
  const { canvas, glass, rig } = elements;
  const reflection = document.createElement('div');
  reflection.className = 'reflection';
  glass.append(reflection);
  const loading = plates(resources);
  let renderer = accelerated(canvas) ?? layeredStudy(canvas, rig);
  let [images] = await Promise.all([loading, document.fonts.load('700 14px Jet')]);
  const state = {
    car: railcar(false),
    train: -1,
    light: 1,
    lamp: true,
    on: true,
    knobs: [0, 0, 0],
    glow: [0.75, 0.58, 0.78],
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let zoom = false,
    layout,
    view,
    request = 0,
    last = 0;
  const offset = { x: 0, y: 0 },
    aim = { x: 0, y: 0 };
  const train = railway(elements, state, reduced, invalidate);
  const arc = flight(paint, () => {
    document.body.classList.remove('approaching');
    document.body.classList.add('ready');
  });
  function invalidate() {
    request ||= requestAnimationFrame(draw);
  }
  function paint(progress) {
    if (!layout) return;
    const distance = progress * train.travel;
    const pose = project(layout, distance, offset);
    const room = layout.portrait ? images.alcove : images.studio;
    renderer.draw(pose, { ...images, room }, state);
    rig.style.transform = distance === 1 ? '' : `matrix3d(${pose.dom})`;
    if (progress === 1)
      reflection.style.transform = `translate3d(${offset.x * 0.17}%, ${offset.y * 0.08}%, 0)`;
  }
  function draw(now) {
    request = 0;
    if (!layout) return;
    const follow = 1 - Math.exp(-Math.min(180, Math.max(0, now - last)) / 65);
    offset.x += (aim.x - offset.x) * follow;
    offset.y += (aim.y - offset.y) * follow;
    const light = Number(state.lamp);
    state.light += (light - state.light) * Math.min(follow, 0.33);
    if (Math.abs(state.light - light) < 0.005 || reduced.matches) state.light = light;
    else invalidate();
    last = now;
    if (train.update(now, view)) invalidate();
    paint(arc.position);
    if (Math.hypot(offset.x - aim.x, offset.y - aim.y) > 0.45) invalidate();
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    layout = frame(w, h, zoom, matchMedia('(pointer: coarse)').matches);
    place(elements, layout, zoom);
    if (!renderer.animate) paintSize(canvas, w, h);
    renderer.resize(layout);
    view = horizon(layout, roomSize(layout));
    train.update(performance.now(), view);
    arc.frame(renderer.animate, reduced.matches || zoom);
  }
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', (event) => {
    if (!arc.settled || reduced.matches || event.pointerType !== 'mouse' || zoom || !layout) return;
    aim.x = (event.clientX / layout.w - 0.5) * 76;
    aim.y = (event.clientY / layout.h - 0.5) * 45;
    invalidate();
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) arc.skip();
  });
  if (!renderer.animate)
    canvas.addEventListener(
      'webglcontextlost',
      () => {
        // Transfer the scene at its current pose, including an in-flight move.
        renderer = layeredStudy(canvas, rig);
        resize();
      },
      { once: true },
    );
  window.addEventListener('blur', arc.release);
  window.addEventListener(
    'pointerdown',
    (event) => {
      if (event.target.closest?.('button, .train')) arc.hold();
    },
    true,
  );
  for (const event of ['pointerup', 'pointercancel', 'keydown']) {
    window.addEventListener(event, arc.hurry, true);
  }
  resize();
  return {
    async refine(full) {
      images = await plates(full);
      paint(arc.position);
    },
    connect: arc.connect,
    train,
    zoom() {
      train.back(true);
      zoom = !zoom;
      aim.x = 0;
      aim.y = 0;
      resize();
      return zoom;
    },
    lamp() {
      state.lamp = !state.lamp;
      invalidate();
      return state.lamp;
    },
    power(on) {
      state.on = on;
      invalidate();
    },
    color(sky, accent) {
      const rgb = (hex) =>
        hex
          .slice(1)
          .match(/../g)
          .map((value) => parseInt(value, 16) / 255);
      const color = rgb(accent);
      state.glow = rgb(sky).map((value, i) => 0.56 * value + 0.44 * color[i]);
      invalidate();
    },
    adjust(i, value) {
      state.knobs[i] = value * 2.35;
      invalidate();
    },
  };
}
