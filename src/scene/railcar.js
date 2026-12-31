// One elevation for the two sides of the glass. Whole units are CRT pixels.
// The window print resolves finer details in the same livery and silhouettes.
export function railcar(pixel) {
  const canvas = document.createElement('canvas');
  canvas.width = pixel ? 144 : 912;
  canvas.height = canvas.width / 8;
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / 144, canvas.width / 144);
  const dark = '#17142b';
  const body = '#163443';
  const gold = '#ffc16b';
  const box = (color, x, y, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  function rounded(color, x, y, w, h) {
    if (!ctx.roundRect) return box(color, x, y, w, h);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.min(w, h) * 0.22);
    ctx.fill();
  }
  const paint = pixel ? box : rounded;
  function shade(y, h, ...colors) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
    return g;
  }
  const glow = shade(8, 4, '#fff7cd', '#ffac54', '#ffd986');
  function pane(x, w, rider) {
    box(dark, x - 1, 7, w + 2, 6);
    paint(pixel ? gold : glow, x, 8, w, 4);
    if (pixel) {
      box('#fff4b1', x, 8, w, 1);
      if (rider) {
        box('#482534', x + 1, 10, 1, 1);
        box('#482534', x, 11, 3, 1);
      }
    } else {
      if (rider) {
        rounded('#482534', x + 0.62, 9.35, 1.14, 1.36);
        rounded('#482534', x + 0.16, 10.53, 2.15, 1.85);
      }
      box('#682225', x, 9, w, 0.14);
      box(dark, x + w / 2, 8, 0.18, 4);
      box('#fff3b5', x, 11.9, w, 0.14);
    }
  }
  function undercarriage(x) {
    paint(dark, x, 15, 13, 2);
    for (const axle of [x + 1, x + 9]) {
      paint(dark, axle, 16, 3, 2);
      if (!pixel) {
        box('#63505c', axle + 0.5, 16.5, 1.5, 0.5);
        box('#482534', axle, 15.7, 3, 0.28);
      }
    }
    paint(dark, x + 1, 3, 10, 1.3);
    if (!pixel) for (let i = 0; i < 8; i++) box('#a47c71', x + 2 + i, 3.3, 0.4, 0.65);
  }
  function shell() {
    if (pixel) {
      box(dark, 1, 6, 70, 10);
      box(body, 2, 5, 68, 10);
      box('#faaf74', 3, 4, 66, 1);
      box('#884246', 2, 5, 68, 1);
      box(dark, 0, 9, 1, 6);
    } else {
      rounded(shade(4, 2, '#ffe5a5', '#b56b53', dark), 0.7, 4, 70.3, 8);
      rounded(shade(5, 10, dark, body, dark), 0.16, 5.8, 70.9, 10.2);
      box('#9e4d45', 1, 6, 69, 0.17);
      box('#ffd385', 1, 12.7, 69, 0.25);
      box('#684555', 1, 14.8, 69, 0.18);
      box('#ffcf92', 3, 5.8, 3, 0.8);
      box('#8d2f34', 63, 6, 6, 1.1);
      box('#ffd985', 64, 6.3, 4, 0.25);
      for (const x of [24, 31, 36, 41]) box(dark, x, 15, 4, 2.2);
    }
    box('#e66d3b', 1, 13, 69, 1);
  }
  // Draw the cabs back to back so each coupler faces the centre.
  function coach(leading) {
    undercarriage(7);
    undercarriage(50);
    box(dark, 24, 16, 22, 1);
    shell();
    for (const x of [8, 55]) {
      box(dark, x - 1, 7, 8, 9);
      box(body, x, 8, 6, 7);
      for (const door of [x, x + 4]) paint(pixel ? gold : glow, door, 8, 2, 4);
      box(dark, x + 3, 8, pixel ? 1 : 0.2, 7);
      if (!pixel) {
        box('#71505c', x, 15, 6, 0.2);
        box('#a47c71', x + 2.5, 12, 0.15, 1);
      }
    }
    pane(2, 4, leading);
    pane(64, 4, false);
    for (let i = 0; i < 6; i++) pane(17 + i * 6, 5, i === (leading ? 1 : 3) || i === 5);
    ctx.shadowColor = leading ? '#ffb033' : '#ff340e';
    ctx.shadowBlur = pixel ? 0 : 12;
    paint(leading ? '#ffffce' : '#ff3b2a', 0, 12, 2, 1);
    ctx.shadowBlur = 0;
  }
  box(dark, 69, 8, 6, 7);
  coach(false);
  ctx.translate(144, 0);
  ctx.scale(-1, 1);
  coach(true);
  // Diamond pantograph and contact shoe.
  if (pixel) {
    for (const x of [29, 34]) {
      box(dark, x, 1, 3, 1);
      box(dark, x === 29 ? 28 : 36, 2, 2, 1);
      box(dark, x, 3, 3, 1);
    }
  } else {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 0.47;
    ctx.beginPath();
    for (const [x, y] of [
      [33, 4],
      [28, 2],
      [33, 0.5],
      [38, 2],
      [33, 4],
    ])
      ctx.lineTo(x, y);
    ctx.stroke();
  }
  box(dark, 29, 0, 8, pixel ? 1 : 0.55);
  box(dark, 29, 4, 8, 1);
  return canvas;
}
