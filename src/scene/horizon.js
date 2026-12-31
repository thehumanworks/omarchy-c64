import { eye } from './study-camera.js';

// The window rectangle doubles as the landscape atlas. The view through
// the hole sits well beyond the desk, with the rail line in its own local
// coordinates. Both renderers use this calibration, including after resize.
export function horizon(layout, room) {
  const { portrait, w, scale, floor } = layout;
  const bounds = portrait ? [0.079, 0.174, 0.977, 0.622] : [0.297, 0.03, 1, 0.617];
  const [u, v, r, b] = bounds;
  const span = w / scale;
  const z = portrait ? -940 : -2400;
  const k = 1 - z / eye;
  const height = portrait ? room.height * 0.485 : Math.max(1350, span * 0.391);
  const width = portrait ? height * 1.478 : height * 3.936;
  const left = portrait ? 671 - width * 0.818 : Math.max(632, span * 0.29 + 168) - width * 0.54;
  const top = portrait ? floor - room.height * 0.552 : -height * 0.67 + 130;
  const exit = ((portrait ? 430 : 452) - left) / width;
  return {
    bounds,
    z,
    portrait,
    span,
    exit,
    width: k * width,
    height: k * height,
    x: k * left,
    y: k * top,
    crop: [u + 0.002, v + 0.003, r - u - 0.005, b - v - 0.006],
    track: 0.67,
    length: portrait ? 0.18 : 0.095,
  };
}

export function maple({ portrait, span }) {
  const width = portrait ? 1710 : Math.max(2300, span * 1.38);
  const bottom = portrait ? -1130 : -466;
  const z = -880;
  return { x: portrait ? 131 : 592, y: bottom - width / 3, z, width, height: width / 3 };
}

export function seascape(quad, view) {
  const { x, y, z, width, height } = view;
  const corner = (u, v) => [x + width * u, y + height * v, z, u, v];
  quad(7, corner(0, 0), corner(1, 0), corner(0, 1), corner(1, 1));
  const branch = maple(view);
  const tip = (i, j) => [
    branch.x + i * branch.width,
    branch.y + j * branch.height,
    branch.z,
    407 + i * 836,
    961 + j * 279,
  ];
  quad(5, tip(0, 0), tip(1, 0), tip(0, 1), tip(1, 1));
}
