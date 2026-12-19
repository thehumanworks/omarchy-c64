import { props, propsMesh } from './study-props.js';
import { eye } from './study-camera.js';

// The calibration photograph was taken at the final camera position.
// Project a reference point back along its original ray to place it in
// the room. This lets the desk meet the wall without a seam in the grain.
export function roomSize(layout) {
  const { portrait, w, h, scale, floor } = layout;
  const width = portrait ? Math.max(2270, (2.63 * w) / scale) : Math.max(4030, (2.22 * w) / scale);
  const height = portrait ? Math.max(3520, (h / scale) * 2.16) : Math.max(1980, (h / scale) * 2.03);
  const anchor = portrait ? 0.742 : 0.7;
  const front = portrait ? 0.926 : 0.908;
  const edge = eye * (1 - floor / (floor + (front - anchor) * height));
  return { width, height, anchor, edge };
}

// Edge of the 1038 × 836 case atlas. Each row describes a tapered
// horizontal section. Keep the badge, grille and top vents full-size
// when a portrait display needs a taller housing.
const shell = [
  [7, 56, 979, -105],
  [9, 48, 987, -94],
  [15, 41, 994, -69],
  [25, 31, 1006, -19],
  [30, 25, 1012, -6],
  [36, 22, 1017, 0],
  [45, 20, 1020, 0],
  [100, 17, 1024, 0],
  [120, 16, 1025, 0],
  [220, 11, 1029, 0],
  [366, 7, 1031, 0],
  [547, 5, 1032, 0],
  [570, 5, 1032, 0],
  [728, 5, 1032, 0],
  [741, 6, 1031, 0],
  [747, 9, 1028, 0],
  [752, 17, 1020, 0],
  [791, 29, 1008, 0],
  [798, 32, 1004, 0],
  [803, 39, 998, -5],
  [805, 81, 967, -8],
];

function cabinet(quad, extra) {
  const rows = shell.map(([y, left, right, z]) => {
    const rise = extra * (Math.min(1, Math.max(0, (y - 120) / 450)) - 0.5);
    const point = (x, depth) => [
      (x - 519) * (1 - depth / eye),
      (y - 356 + rise) * (1 - depth / eye),
      depth,
      x,
      y,
    ];
    return [point(left, z), point(right, z)];
  });
  // Back edge of the deep moulded housing. At the seated viewpoint
  // these faces are hidden behind the bezel.
  const back = ([x, y]) => [x * 0.96, y * 0.97, -350, 0, 0];
  for (let i = 1; i < rows.length; i++) {
    const [a, b] = rows[i - 1],
      [c, d] = rows[i];
    quad(2, back(a), a, back(c), c);
    quad(2, b, back(b), d, back(d));
  }
  quad(2, back(rows[0][0]), back(rows[0][1]), ...rows[0]);
  for (const x of [71, 908]) {
    const foot = (u, y) => [u - 519, y - 356 + extra / 2, 0, u, y];
    quad(1, foot(x, 803), foot(x + 60, 803), foot(x + 3, 827), foot(x + 57, 827));
  }
  for (let i = 1; i < rows.length; i++) quad(1, ...rows[i - 1], ...rows[i]);
}

function keyboard(quad, floor) {
  const rear = floor - 44;
  const front = floor - 33;
  // The sloped keyboard and its front lip are separate faces. The
  // nearer edge travels faster and disappears below the lens first.
  const a = [-553, rear, 200, 57, 6],
    b = [553, rear, 200, 585, 6];
  const c = [-553, front, 730, 4, 117],
    d = [553, front, 730, 634, 117];
  quad(3, a, b, c, d);
  quad(3, c, d, [-549, floor, 730, 10, 147], [549, floor, 730, 628, 147]);
}

export function studioMesh(layout) {
  const { floor, extra } = layout;
  const size = roomSize(layout);
  const { edge } = size;
  const data = [];
  const quad = (material, a, b, c, d) => {
    for (const point of [a, b, c, b, d, c]) data.push(...point, material);
  };
  const span = (y, z) => [
    [-8000, y, z, 0, 0],
    [8000, y, z, 0, 0],
  ];
  const wall = -560;
  quad(0, ...span(-8000, wall), ...span(floor, wall));
  quad(0, ...span(floor, wall), ...span(floor, edge));
  quad(0, ...span(floor, edge), ...span(8000, edge));
  const items = props(layout);
  propsMesh(quad, items, true);
  propsMesh(
    quad,
    items.filter((p) => p.z < 0),
  );
  cabinet(quad, extra);
  keyboard(quad, floor);
  propsMesh(
    quad,
    items.filter((p) => p.z >= 0),
  );
  return { vertices: new Float32Array(data), size };
}
