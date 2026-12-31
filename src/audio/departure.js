// A glassy four-note call from the platform. The higher modes of the
// struck bar die away first, leaving the octave and a soft room reflection.
function chime(ctx, bus, start) {
  const wall = ctx.createDelay();
  wall.delayTime.value = 0.086;
  const echo = ctx.createGain();
  echo.gain.value = 0.16;
  wall.connect(echo).connect(bus);
  for (const [offset, hz] of [
    [0, 740],
    [0.27, 880],
    [0.43, 659],
    [0.81, 587],
  ]) {
    const t = start + offset;
    for (const [ratio, level, decay] of [
      [0.5, 0.032, 2.85],
      [1, 0.066, 2.6],
      [2.004, 0.022, 1.15],
      [3.85, 0.021, 0.39],
    ]) {
      const tone = ctx.createOscillator();
      tone.frequency.value = hz * ratio;
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0, t);
      amp.gain.linearRampToValueAtTime(level, t + 0.008);
      amp.gain.exponentialRampToValueAtTime(0.00001, t + decay);
      tone.connect(amp).connect(bus);
      amp.connect(wall);
      tone.start(t);
      tone.stop(t + decay);
    }
  }
}

// A single wheel hitting a rail joint. Cache the short, damped resonances
// for all the axles rather than scheduling an oscillator per impact.
function joint(ctx) {
  const buffer = ctx.createBuffer(1, 3600, 12000);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const t = i / buffer.sampleRate;
    const phase = 2 * Math.PI * t;
    samples[i] =
      Math.min(1, t * 800) *
      (0.078 * Math.sin(phase * 93) * Math.exp(-26 * t) +
        0.04 * Math.sin(phase * 371) * Math.exp(-41 * t) +
        0.023 * Math.sin(phase * 1186) * Math.exp(-26 * t) +
        0.18 * (Math.random() - 0.5) * Math.exp(-53 * t));
  }
  return buffer;
}

function wheels(ctx, bus, start) {
  const car = ctx.createGain();
  const pan = ctx.createStereoPanner();
  car.connect(pan).connect(bus);
  pan.pan.setValueAtTime(-0.7, start);
  pan.pan.linearRampToValueAtTime(0.71, start + 7.4);
  car.gain.setValueAtTime(0, start);
  car.gain.linearRampToValueAtTime(0.75, start + 4.8);
  car.gain.linearRampToValueAtTime(0.45, start + 6.6);
  car.gain.linearRampToValueAtTime(0, start + 10);

  const noise = ctx.createBuffer(1, 21600, 12000);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() - 0.5;
  const roll = ctx.createBufferSource();
  roll.buffer = noise;
  roll.loop = true;
  // The low rumble and the steel's thin ringing shift together as the
  // nearest car passes. Both come from a single short noise buffer.
  for (const [hz, q] of [
    [188, 1.5],
    [792, 98],
  ]) {
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = q;
    band.frequency.value = hz;
    band.frequency.setValueAtTime(hz, start + 3.5);
    band.frequency.linearRampToValueAtTime(hz * 0.91, start + 5.3);
    roll.connect(band).connect(car);
  }
  roll.start(start);
  roll.stop(start + 10);

  const hit = joint(ctx);
  for (let t = 1; t < 9; t += 0.92) {
    for (const axle of [0, 0.105, 0.62, 0.725]) {
      const strike = ctx.createBufferSource();
      strike.buffer = hit;
      strike.playbackRate.value = 1.09 - 0.016 * t - axle * 0.055;
      strike.connect(car);
      strike.start(start + t + axle);
    }
  }
}

export function departure(ctx, destination) {
  const bus = ctx.createGain();
  bus.connect(destination);
  const start = ctx.currentTime;
  chime(ctx, bus, start);
  wheels(ctx, bus, start);
  return () => {
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.009);
  };
}
