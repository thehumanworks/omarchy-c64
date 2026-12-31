// World units match the original cabinet photograph. The glass is the
// XY plane, Y points down and positive Z comes out of the screen.
export const eye = 1900;
// At this viewport ratio the unzoomed aperture reaches 1.15:1.
// The two wallpaper crops have different rails and pixel scales.
export const verticalScreen = '(max-aspect-ratio: 8/9)';

export function frame(w, h, zoom, touch) {
  const short = h < 480 && w > h * 1.25 && touch;
  const extent = zoom ? 580 : short ? 794 : !touch && w / h > 1.26 && h >= 700 ? 1050 : 922;
  const scale = Math.min(w / (zoom ? 908 : 1010), h / extent);
  const extra = Math.max(0, h / scale - extent);
  const center = zoom ? h / 2 : h / 2 - (short ? 32 : 82) * scale;
  const portrait = w / h < 0.94;
  return {
    w,
    h,
    portrait,
    scale,
    extra,
    center,
    width: 882 * scale,
    height: (556 + extra) * scale,
    floor: 472 + extra / 2,
  };
}

// Use one pinhole camera for every mesh and for the live HTML. Heading
// and pitch straighten as the lens approaches the face of the CRT. At
// rest a small off-axis shift lets the viewer look around the desk
// without moving text, controls or the pointer's target on the glass.
export function project(layout, travel, look = { x: 0, y: 0 }) {
  const { w, h, scale, center, portrait } = layout;
  const away = 1 - travel;
  const far = portrait ? 0.49 : Math.max(0.405, Math.min(0.565, 0.461 + (w / h - 1.6) * 0.062));
  const ratio = far + (1 - far) * travel;
  const yaw = (portrait ? -0.087 : -0.175) * away;
  const pitch = -(portrait ? 0.132 : 0.126) * away;
  const sy = Math.sin(yaw),
    cy = Math.cos(yaw),
    sp = Math.sin(pitch),
    cp = Math.cos(pitch);
  const right = [cy, 0, -sy - look.x / eye];
  const down = [-sy * sp, cp, -cy * sp - look.y / eye];
  const normal = [sy * cp, sp, cy * cp];
  const x = w * (0.5 + away * (portrait ? -0.009 : -0.036));
  const y = center + (h * (portrait ? 0.543 : 0.526) - center) * away;
  const inv = ratio / eye;
  const world = [];
  const dom = [];
  for (let i = 0; i < 3; i++) {
    const q = -normal[i] * inv;
    world.push(
      (2 * (scale * ratio * right[i] + x * q)) / w - q,
      q - (2 * (scale * ratio * down[i] + y * q)) / h,
      0,
      q,
    );
    dom.push(
      ratio * right[i] + ((x - w / 2) * q) / scale,
      ratio * down[i] + ((y - center) * q) / scale,
      Number(i === 2),
      q / scale,
    );
  }
  world.push((2 * x) / w - 1, 1 - (2 * y) / h, 0, 1);
  dom.push(x - w / 2, y - center, 0, 1);
  return { world, dom, ratio };
}

// Cubic Hermite motion. Replanning from the current position and
// velocity keeps the camera continuous when the application becomes
// available, including partway through a long download.
export function path(start, end, duration) {
  const delta = end - start.position;
  const tangent = Math.min(start.velocity * duration, delta * 3);
  function at(ms) {
    if (ms >= duration) return { position: end, velocity: 0 };
    const t = Math.max(0, ms) / duration;
    const u = 1 - t;
    return {
      position: start.position + delta * t * t * (1 + 2 * u) + tangent * t * u * u,
      velocity: (6 * delta * t * u + tangent * u * (1 - 3 * t)) / duration,
    };
  }
  return { at, duration };
}

// Critically damped travel approaches, but never reaches, the final
// pose. Only the shell signal (or an explicit gesture) starts the landing.
// Stop spending frames once the remaining movement is subpixel at 1080p.
export function glide() {
  const duration = 9600;
  function at(ms) {
    const t = Math.max(0, Math.min(duration, ms));
    const decay = Math.exp(-0.0009 * t);
    return {
      position: 1 - (1 + 0.0008 * t) * decay,
      velocity: (0.0001 + 0.00000072 * t) * decay,
    };
  }
  return { at, duration };
}
