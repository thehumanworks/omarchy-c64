// Keep the Linux guest usable when WebGL2 has been disabled. Draw three
// horizontal slices so the controls stay put under the same projected DOM.
export async function staticStudy({ canvas, resources }, place) {
  const photo = new Image();
  photo.src = resources.panorama;
  await photo.decode();
  const ctx = canvas.getContext('2d');
  let zoom = false;
  let power = true;
  let lamp = true;
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const { center, scale, extra } = place(w, h, zoom);
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    ctx.translate(w / 2, center - (365 + extra / 2) * scale);
    ctx.scale(scale, scale);
    const width = (photo.width * 941) / photo.height;
    function strip(start, end, y, height) {
      ctx.drawImage(
        photo,
        0,
        (start * photo.height) / 941,
        photo.width,
        ((end - start) * photo.height) / 941,
        -width * 0.499,
        y,
        width,
        height + 0.5,
      );
    }
    strip(0, 170, 0, 170);
    strip(170, 565, 170, 395 + extra);
    strip(565, 941, 565 + extra, 376);
    if (!power) {
      ctx.fillStyle = '#1d1d18';
      ctx.beginPath();
      ctx.arc(373, 718 + extra, 14, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
  window.addEventListener('resize', resize);
  resize();
  return {
    zoom() {
      zoom = !zoom;
      resize();
      return zoom;
    },
    lamp() {
      lamp = !lamp;
      canvas.style.filter = lamp ? '' : 'brightness(.3) saturate(.5)';
      return lamp;
    },
    power(on) {
      power = on;
      resize();
    },
    color() {},
    adjust() {},
  };
}
