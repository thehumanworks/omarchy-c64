// Each cutout has its own depth, base offset and contact patch. Atlas
// coordinates use a 1254px square at both streaming resolutions.
const items = [
  ['lamp', 'left', [10, 10, 672, 856], -922, -266, 620, 815, -0.16, 0.54],
  ['flowers', 'right', [8, 8, 548, 929], 728, -280, 297, 521, -0.01, 0.29],
  ['cap', 'right', [576, 40, 1236, 422], -1290, -147, 436, 252, 0, 0.78],
  ['books', 'left', [10, 881, 988, 1238], -773, -62, 440, 165, 0.03, 0.96],
  ['cup', 'left', [789, 386, 1229, 823], -1044, 225, 172, 171, 0, 0.59],
  ['disk', 'left', [715, 20, 1229, 342], 729, 58, 213, 95, 0, 0.96],
  ['mouse', 'right', [12, 936, 392, 1238], 955, 208, 254, 132, 0, 0.95],
  ['cat', 'right', [581, 480, 1234, 934], 1154, 530, 502, 323, -0.035, 0.9],
];

export function props(layout) {
  return items.map(([name, atlas, crop, x, z, width, height, offset, base]) => {
    const center = layout.portrait && name === 'cat' ? 875 : x;
    const floor = layout.floor;
    const y = floor + ({ cat: 20, disk: 5, mouse: 5, books: 14 }[name] ?? 2);
    return {
      name,
      atlas,
      crop,
      x: center,
      y,
      z,
      width,
      height,
      contact: { x: center + offset * width, y: floor, z, width: width * base },
    };
  });
}

export function propsMesh(quad, subjects, contact) {
  for (const item of subjects) {
    if (contact) {
      const { x, y, z, width } = item.contact;
      if (item.name !== 'cat') {
        const [u, v, r, b] = item.crop;
        const h = Math.min(item.height * 0.85, 85);
        const mirror = (dy) =>
          [
            [-1, u],
            [1, r],
          ].map(([side, s]) => [
            item.x + (side * item.width) / 2,
            item.y + dy,
            z,
            s,
            b - ((b - v) * dy) / item.height,
          ]);
        quad(item.atlas === 'left' ? 8 : 9, ...mirror(0), ...mirror(h));
      }
      const span = (v) => [-1, 1].map((u) => [x + u * width * 0.83, y, z + v * width * 0.49, u, v]);
      quad(6, ...span(-1), ...span(1));
    } else {
      const { x, y, z, width, height, crop, atlas } = item;
      const [u0, v0, u1, v1] = crop;
      const span = (v, depth) => [
        [x - width / 2, depth, z, u0, v],
        [x + width / 2, depth, z, u1, v],
      ];

      const material = atlas === 'left' ? 4 : 5;

      quad(material, ...span(v0, y - height), ...span(v1, y));
    }
  }
}
