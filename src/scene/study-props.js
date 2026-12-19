// Atlas rectangles are in the original 1254px artwork. Positions are
// contact points on the desk, in the same world units as the monitor.
// Each object has its own depth and projected footprint.
const items = [
  ['speakers', 'right', [20, 674, 604, 1200], 1295, -395, 483, 440],
  ['plant', 'right', [18, 43, 609, 622], 875, -425, 648, 623],
  ['lamp', 'left', [101, 15, 626, 626], -900, -202, 694, 814],
  ['books', 'left', [634, 178, 1232, 565], -765, -77, 428, 245],
  ['disk', 'left', [638, 758, 1214, 1119], 688, 69, 242, 77],
  ['mug', 'left', [47, 696, 560, 1209], -1130, 75, 192, 194],
  ['mouse', 'right', [634, 689, 1237, 1168], 942, 168, 295, 138],
  ['cat', 'right', [640, 116, 1248, 536], 1165, 564, 524, 334],
];

export function props(layout) {
  return items.map(([name, atlas, crop, x, z, width, height]) => ({
    name,
    atlas,
    crop,
    x: layout.portrait && name === 'cat' ? 830 : x,
    y: layout.floor + (name === 'cat' ? 11 : 5),
    z,
    width,
    height,
  }));
}

export function propsMesh(quad, subjects, contact) {
  for (const item of subjects) {
    const { x, y, z, width, height, crop, atlas } = item;
    if (contact) {
      const span = (v) =>
        [-1, 1].map((u) => [x + u * width * 0.72, y - 5, z + v * width * 0.4, u, v]);
      quad(6, ...span(-1), ...span(1));
    } else {
      const [u0, v0, u1, v1] = crop;
      const span = (v, depth) => [
        [x - width / 2, depth, z, u0, v],
        [x + width / 2, depth, z, u1, v],
      ];
      quad(atlas === 'left' ? 4 : 5, ...span(v0, y - height), ...span(v1, y));
    }
  }
}
