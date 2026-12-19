// WCAG relative luminance in linear sRGB. Resolve these colours once in the
// build so changing themes costs no extra work on the phone.
const rgb = (hex) =>
  hex
    .slice(1)
    .match(/../g)
    .map((byte) => parseInt(byte, 16));
function luminance(hex) {
  const [red, green, blue] = rgb(hex).map((byte) => {
    const value = byte / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrast(a, b) {
  const x = luminance(a) + 0.05;
  const y = luminance(b) + 0.05;
  return Math.max(x / y, y / x);
}

// Keep each Omarchy colour when it already works. Otherwise move toward
// the theme's own foreground in 5% steps until a small label is readable.
function legible(color, foreground, surfaces) {
  const start = rgb(color);
  const end = rgb(foreground);
  for (let step = 0; step < 20; step++) {
    const bytes = start.map((value, i) => Math.round(value + ((end[i] - value) * step) / 20));
    const candidate = `#${Buffer.from(bytes).toString('hex')}`;
    if (surfaces.every((bg) => contrast(candidate, bg) >= 4.5)) return candidate;
  }
  return foreground;
}

export function touchColors(theme) {
  const key = theme.lighter_background;
  return {
    touch_accent: legible(theme.accent, theme.bright_foreground, [
      key,
      theme.background,
      theme.selection,
    ]),
    touch_red: legible(theme.red, theme.bright_foreground, [key]),
  };
}
