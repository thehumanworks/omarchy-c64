import { glide, path } from './study-camera.js';

function webgl(motion, paint, finish, time) {
  let previous = time;
  let elapsed = 0;
  let frame;
  function tick(now) {
    if (previous !== undefined) elapsed += Math.max(0, Math.min(66, now - previous));
    previous = now;
    if (elapsed >= motion.duration) return finish();
    paint(motion.at(elapsed).position);
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
  return {
    elapsed: () => elapsed,
    get time() {
      return previous;
    },
    stop: () => cancelAnimationFrame(frame),
  };
}

const seated = { duration: 0, at: () => ({ position: 1, velocity: 0 }) };

export function flight(paint, land) {
  let motion = glide();
  let elapsed = 0;
  let moving;
  let connected = false;
  let landed = false;
  let quick = false;
  let held = false;
  let animate;

  function sample() {
    return motion.at(elapsed + (moving?.elapsed() ?? 0));
  }
  // Both drivers use the document timeline. Preserve the last presented
  // timestamp as well as the pose so a replan never repeats a frame.
  function latch() {
    if (!moving) return;
    const time = moving.time;
    elapsed = Math.min(motion.duration, elapsed + moving.elapsed());
    moving.stop();
    moving = null;
    return time;
  }
  function notify() {
    if (!connected || landed) return;
    landed = true;
    land();
  }
  function finish() {
    latch();
    elapsed = motion.duration;
    const { position } = sample();
    paint(position);
    if (position === 1) {
      motion = seated;
      elapsed = 0;
      notify();
    }
  }
  function skip() {
    latch();
    held = false;
    motion = seated;
    finish();
  }
  function run(time) {
    if (elapsed >= motion.duration) return finish();
    paint(sample().position);
    if (held) return;
    const segment = { duration: motion.duration - elapsed, at: (ms) => motion.at(elapsed + ms) };
    moving = animate ? animate(segment, finish, time) : webgl(segment, paint, finish, time);
  }
  function settle() {
    const time = latch();
    const now = sample();
    const left = 1 - now.position;
    if (left < 0.00005) return skip();
    // Match speed at the splice. A direct gesture takes precedence over
    // the automatic camera, even before the rest of the file is here.
    const duration = quick
      ? 190 + 380 * left
      : Math.min(1000 + 1620 * left, 250 + 5000 * Math.sqrt(left));
    motion = path(now, 1, duration);
    elapsed = 0;
    run(time);
  }
  function hurry() {
    if (motion === seated || (!held && quick)) return;
    held = false;
    quick = true;
    settle();
  }
  return {
    get settled() {
      return motion === seated;
    },
    get position() {
      return sample().position;
    },
    frame(driver, instant) {
      const time = latch();
      animate = driver;
      if (instant) return skip();
      run(time);
    },
    connect(ready) {
      connected = true;
      if (motion === seated) notify();
      else
        ready.then(() => {
          if (!quick && motion !== seated) settle();
        });
    },
    hold() {
      if (motion === seated) return;
      latch();
      held = true;
      paint(sample().position);
    },
    release() {
      if (held) hurry();
    },
    hurry,
    skip,
  };
}
