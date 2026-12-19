import { roomSize } from './study-mesh.js';
import { props } from './study-props.js';
import { eye, project } from './study-camera.js';

// The compositor can move cached textures in 3D without rasterizing the
// scene on the CPU every frame. Use the same world space and lens as GL.
const translate = (x, y, z) => `translate3d(${x}px,${y}px,${z}px)`;
const scale = (s) => `scale3d(${s},${s},${s})`;
const box = (w, h) => ({ width: `${w}px`, height: `${h}px` });

function backdrop(layout, layer) {
  const { width, height, anchor, edge } = roomSize(layout);
  const { floor } = layout;
  const wall = 1 + 560 / eye;
  const origin = floor - height * anchor;
  const back = floor / wall;
  const front = floor / (1 - edge / eye);
  // Use texture-sized backing layers. Only the projected area should be
  // large on screen, never an 8K offscreen bitmap of an entire wall.
  const unit = Math.min(1, 1520 / width, 1400 / height);
  const texture = { backgroundSize: `${width * unit}px ${height * unit}px` };
  layer('room', `${translate((-width * wall) / 2, origin * wall, -560)} ${scale(wall / unit)}`, {
    ...texture,
    ...box(width * unit, (back - origin) * unit + 2),
  });
  // Intersect the image's viewing rays with the horizontal tabletop.
  const slope = eye / floor;
  const desk = [
    1,
    0,
    0,
    0,
    0,
    1,
    slope,
    1 / floor,
    0,
    0,
    1,
    0,
    -width / 2,
    back,
    eye * (back / floor - 1),
    back / floor,
  ];
  const edges = 'linear-gradient(90deg,transparent,#000 12% 88%,transparent)';
  layer('room', `matrix3d(${desk}) ${scale(1 / unit)}`, {
    ...texture,
    ...box(width * unit, (front - back) * unit + 2),
    backgroundPosition: `0 ${(origin - back) * unit}px`,
    maskImage: edges,
  });
  const k = 1 - edge / eye;
  layer('', `${translate(-width * k, floor, edge)} ${scale(k / unit)}`, {
    ...box(width * unit * 2, height * unit),
    background: '#090405',
  });
  layer('room', `${translate((-width * k) / 2, floor, edge)} ${scale(k / unit)}`, {
    ...texture,
    ...box(width * unit, (height + origin - front) * unit),
    backgroundPosition: `0 ${(origin - front) * unit}px`,
    maskImage: `linear-gradient(black 55%,transparent),${edges}`,
    maskComposite: 'intersect',
  });
}

function shadow(layer, spot) {
  const { x, y, z, width } = spot;
  const size = width / 260;
  layer(
    '',
    `${translate(x - width * 0.77, y - 1, z - width * 0.45)} rotateX(90deg) scale(${size})`,
    {
      ...box(260 * 1.54, 260 * 0.9),
      background: 'radial-gradient(ellipse closest-side,#070108f8 23%,#0a0306d0 45%,transparent)',
    },
  );
}

function prop(layer, item) {
  const { x, y, z, width, height, atlas, crop } = item;
  const [u, v, right, bottom] = crop;
  const a = width / (right - u),
    b = height / (bottom - v);
  layer(atlas, translate(x - width / 2, y - height, z), {
    ...box(width, height),
    backgroundSize: `${1254 * a}px ${1254 * b}px`,
    backgroundPosition: `${-u * a}px ${-v * b}px`,
  });
}

function cabinet(layer, layout) {
  const { extra } = layout;
  const face = layer('', translate(-519, -356 - extra / 2, 0), { ...box(1038, 836 + extra) });
  const parts = [];
  function strip(top, size, y, span) {
    const node = document.createElement('div');
    const ratio = size / span;
    Object.assign(node.style, {
      ...box(1038, size),
      top: `${top}px`,
      backgroundSize: `1038px ${836 * ratio}px`,
      backgroundPosition: `0 ${-y * ratio}px`,
    });
    face.append(node);
    parts.push(node);
  }
  strip(0, 121, 0, 121);
  strip(120, 451 + extra, 120, 451);
  strip(570 + extra, 266, 570, 266);
  parts[0].style.clipPath = 'polygon(5% 1%,95% 1%,98% 25%,99% 100%,1.5% 100%,2% 25%)';
  parts[1].style.clipPath = 'polygon(1.5% 0,99% 0,99.4% 100%,.6% 100%)';
  parts[2].style.clipPath =
    'polygon(.6% 0,99.4% 0,99.4% 66%,98% 70%,96.5% 88%,93% 88%,93% 97%,87% 97%,87% 88%,12% 88%,12% 97%,7% 97%,7% 88%,3.3% 88%,1.5% 70%,.6% 66%)';
  const spill = document.createElement('div');
  Object.assign(spill.style, {
    top: '79px',
    left: '73px',
    width: '892px',
    height: `${564 + extra}px`,
    borderRadius: '9%',
  });
  face.append(spill);
  const led = document.createElement('div');
  Object.assign(led.style, {
    ...box(24, 24),
    left: '878px',
    top: 'auto',
    bottom: '115px',
    borderRadius: '50%',
    background: '#15190d',
  });
  face.append(led);
  const dials = [679, 752, 827].map((x) => {
    const dial = document.createElement('div');
    Object.assign(dial.style, {
      ...box(36, 36),
      left: `${x - 18}px`,
      top: 'auto',
      bottom: '108px',
      borderRadius: '50%',
      backgroundSize: '1038px 836px',
      backgroundPosition: `${18 - x}px -692px`,
    });
    face.append(dial);
    parts.push(dial);
    return dial;
  });
  let atlas;
  return (images, state) => {
    if (images.cabinet !== atlas) {
      atlas = images.cabinet;
      for (const node of parts) node.style.backgroundImage = `url("${atlas.src}")`;
    }
    led.hidden = state.on;
    const [r, g, b] = state.glow.map((c) => Math.round(c * 255));
    spill.style.boxShadow = state.on
      ? `0 0 32px 5px rgba(${r},${g},${b},${state.lamp ? 0.15 : 0.46})`
      : 'none';
    dials.forEach((node, i) => {
      node.style.transform = `rotate(${state.knobs[i]}rad)`;
    });
  };
}

function keyboard(layer, layout) {
  const { floor } = layout;
  const k = (630 / 528 - 1) / 111;
  const dx = 1106 / 528;
  const dy = ((floor - 33) * (1 + 111 * k) - (floor - 44)) / 111;
  const dz = (730 * (1 + 111 * k) - 200) / 111;
  const face = [
    dx,
    0,
    0,
    0,
    0,
    dy,
    dz,
    k,
    0,
    0,
    1,
    0,
    -553 - 57 * dx,
    floor - 44 - 6 * dy,
    200 - 6 * dz,
    1 - 6 * k,
  ];
  layer('keyboard', `matrix3d(${face})`, {
    ...box(640, 167),
    backgroundSize: '640px 167px',
    clipPath: 'polygon(9% 3%,91% 3%,99% 71%,.8% 71%)',
  });
  layer('keyboard', translate(-553, floor - 34, 730), {
    ...box(1106, 34),
    borderRadius: '0 0 16px 16px',
    backgroundPosition: 'center -133px',
    backgroundSize: '1124px 189px',
  });
}

// Normalize the homography on each surface. WebKit can render without
// an accelerated compositor. Give it a projected origin even when it
// drops perspective after combining the CSS transforms.
function flatten(camera, local) {
  const m = camera.multiply(local);
  const f = 1 / m.m44;
  return `matrix3d(${m.m11 * f},${m.m12 * f},0,${m.m14 * f},${m.m21 * f},${m.m22 * f},0,${m.m24 * f},0,0,1,0,${m.m41 * f},${m.m42 * f},0,1)`;
}

// The DOM renderer animates the layers together on the compositor so
// parsing the large PC image can't separate the glass from its bezel.
function compositor(layout, motion, nodes, finish, time) {
  const count = Math.ceil(motion.duration / 60);
  const frames = Array.from({ length: count + 1 }, (_, index) => {
    const { position } = motion.at((index * motion.duration) / count);
    return new DOMMatrix(project(layout, position).dom);
  });
  const timing = { duration: motion.duration, fill: 'both' };
  const clips = nodes.map(({ node, local }) =>
    node.animate(
      { transform: frames.map((lens) => (local ? flatten(lens, local) : lens.toString())) },
      timing,
    ),
  );
  if (time !== undefined) for (const clip of clips) clip.startTime = time;
  clips[0].onfinish = finish;
  return {
    elapsed: () => clips[0].currentTime ?? 0,
    get time() {
      return document.timeline.currentTime ?? undefined;
    },
    stop() {
      for (const clip of clips) {
        clip.onfinish = null;
        clip.cancel();
      }
    },
  };
}

export function layeredStudy(canvas, rig) {
  const root = document.createElement('div');
  root.className = 'studio-layers';
  root.setAttribute('aria-hidden', 'true');
  canvas.after(root);
  canvas.style.visibility = 'hidden';
  let layers = [],
    details,
    frame;
  function layer(texture, local, style) {
    const node = document.createElement('div');
    Object.assign(node.style, style);
    root.append(node);
    layers.push({ texture, node, local });
    return node;
  }
  return {
    animate(motion, finish, time) {
      return compositor(frame, motion, [{ node: rig }, ...layers], finish, time);
    },
    resize(layout) {
      frame = layout;
      root.replaceChildren();
      layers = [];
      const { scale: s, w, center, floor } = layout;
      backdrop(layout, layer);
      const items = props(layout);
      for (const item of items) shadow(layer, { ...item, y: floor });
      shadow(layer, { x: 0, y: floor, z: -80, width: 1230 });
      shadow(layer, { x: 0, y: floor, z: 460, width: 1100 });
      for (const item of items.filter((p) => p.z < 0)) prop(layer, item);
      details = cabinet(layer, layout);
      keyboard(layer, layout);
      for (const item of items.filter((p) => p.z >= 0)) prop(layer, item);
      // Use painter's order, as in the GL pass. Intersecting planes in
      // a shared CSS 3D context can occlude a whole tile on mobile.
      for (const tile of layers) {
        tile.local = new DOMMatrix(`${scale(s)} ${tile.local}`);
        Object.assign(tile.node.style, { left: `${w / 2}px`, top: `${center}px` });
      }
    },
    draw(pose, images, state) {
      const camera = new DOMMatrix(pose.dom);
      for (const tile of layers) {
        const { texture, node, local } = tile;
        node.style.transform = flatten(camera, local);
        if (texture && tile.image !== images[texture]) {
          tile.image = images[texture];
          node.style.backgroundImage = `url("${tile.image.src}")`;
        }
      }
      root.classList.toggle('unlit', !state.lamp);
      details(images, state);
    },
  };
}
