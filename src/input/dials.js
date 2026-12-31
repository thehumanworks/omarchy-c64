// ARIA sliders supply keyboard and screen-reader semantics. Pointer travel
// along either axis turns the corresponding dial in the scene shader.
export function dials({ hardware, glass, scene, toggle }) {
  const values = [0, 0, 0];
  const meter = document.createElement('output');
  meter.className = 'meter';
  glass.append(meter);
  let timer;
  function show(i, name, amount) {
    const v = Math.max(-100, Math.min(100, amount));
    values[i] = v;
    scene.adjust(i, v / 100);
    glass.style.filter = `brightness(${1 + values[0] * 0.005}) contrast(${1 + values[1] * 0.005}) saturate(${1 + values[2] * 0.01})`;
    meter.textContent = `${name}  ${Math.round(50 + v / 2)}%`;
    meter.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => {
      meter.hidden = true;
    }, 1200);
    return v;
  }
  function add(name, i) {
    const knob = document.createElement('button');
    knob.title = `${name} · Drag to adjust · Double-click to reset`;
    knob.setAttribute('role', 'slider');
    knob.setAttribute('aria-label', name);
    knob.setAttribute('aria-valuenow', '50');
    knob.style.left = `${[160, 233, 308][i] - 34}px`;
    function turn(value) {
      const n = show(i, name, value);
      knob.setAttribute('aria-valuenow', Math.round(50 + n / 2));
    }
    knob.onpointerdown = (e) => {
      knob.setPointerCapture(e.pointerId);
      const initial = values[i];
      knob.onpointermove = (move) => {
        const next = initial + move.clientX - e.clientX + e.clientY - move.clientY;
        // The centre detent of the 1702's colour control.
        turn(i === 2 && Math.abs(next) <= 3 ? 0 : next);
      };
    };
    knob.onlostpointercapture = () => {
      knob.onpointermove = null;
    };
    knob.ondblclick = () => turn(0);
    knob.onkeydown = (e) => {
      const step = {
        ArrowLeft: -5,
        ArrowDown: -5,
        ArrowRight: 5,
        ArrowUp: 5,
        Home: -200,
        End: 200,
      }[e.key];
      if (step) {
        e.preventDefault();
        turn(values[i] + step);
      }
    };
    hardware.append(knob);
  }
  ['Brightness', 'Contrast', 'Colour'].forEach(add);
  const power = document.createElement('button');
  power.title = 'Monitor power';
  power.style.left = '400px';
  power.onclick = toggle;
  hardware.append(power);
}
