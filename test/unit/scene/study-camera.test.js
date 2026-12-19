import assert from 'node:assert/strict';
import test from 'node:test';
import { frame, glide, path, project } from '../../../src/scene/study-camera.js';
import { flight } from '../../../src/scene/study-flight.js';

function near(a, b) {
  assert.ok(Math.abs(a - b) < 1e-7, `${a} should be close to ${b}`);
}

function point(matrix, x, y, z) {
  const at = (i) => x * matrix[i] + y * matrix[i + 4] + z * matrix[i + 8] + matrix[i + 12];
  return [at(0) / at(3), at(1) / at(3)];
}

for (const [w, h, touch] of [
  [393, 668, true],
  [844, 390, true],
  [1024, 1024, false],
  [1440, 900, false],
  [2560, 800, false],
]) {
  test(`the glass and meshes share one optical path at ${w} × ${h}`, () => {
    const layout = frame(w, h, false, touch);
    const { scale, center } = layout;
    let width = 0;
    for (let i = 0; i <= 100; i++) {
      const pose = project(layout, i / 100);
      const { world, dom } = pose;
      for (const [x, y, z] of [
        [-441, -278 - layout.extra / 2, 0],
        [441, 278 + layout.extra / 2, 0],
        [160, 354, 0],
        [553, layout.floor - 33, 730],
        [-900, 0, -202],
      ]) {
        const [dx, dy] = point(dom, x * scale, y * scale, z * scale);
        const [gx, gy] = point(world, x, y, z);
        near(dx + w / 2, ((1 + gx) * w) / 2);
        near(dy + center, ((1 - gy) * h) / 2);
        if (i === 100 && z === 0) {
          near(dx, x * scale);
          near(dy, y * scale);
        }
      }
      const span = point(dom, 441 * scale, 0, 0)[0] - point(dom, -441 * scale, 0, 0)[0];
      if (!i) assert.ok(span < layout.width * 0.6);
      assert.ok(span > width);
      width = span;
    }
    near(width, layout.width);
    const mouse = project(layout, 1, { x: 38, y: 24 });
    near(point(mouse.dom, 441, 278, 0)[0], 441);
    near(point(mouse.dom, 441, 278, 0)[1], 278);
  });
}

test('a faster finish preserves velocity, never backs up and rests exactly at the CRT', () => {
  const first = glide();
  assert.equal(first.at(0).position, 0);
  assert.ok(first.at(3000).position > 0.75);
  for (const ms of [0, 250, 1200, 2350, 3600, 5000, 6500, 7200]) {
    const start = first.at(ms);
    const finish = path(start, 1, 1050);
    near(finish.at(0).position, start.position);
    if (ms < 5000) near(finish.at(0).velocity, start.velocity);
    let last = start.position;
    for (let t = 1; t < finish.duration; t++) {
      const { position, velocity } = finish.at(t);
      assert.ok(position >= last && position <= 1 && velocity >= -1e-12);
      last = position;
    }
    assert.deepEqual(finish.at(1100), { position: 1, velocity: 0 });
  }
});

// An injectable presentation clock makes these tests independent of GPU speed.
function fixture() {
  let elapsed = 0;
  let clip;
  let arrivals = 0;
  const arc = flight(
    () => {},
    () => {
      arrivals++;
    },
  );
  const start = (segment, finish) => {
    elapsed = 0;
    clip = { segment, finish };
    return {
      elapsed: () => elapsed,
      stop() {
        clip = null;
      },
    };
  };
  arc.frame(start, false);
  return {
    arc,
    start,
    advance(ms) {
      if (clip) elapsed += ms;
    },
    finish() {
      clip.finish();
    },
    get duration() {
      return clip?.segment.duration;
    },
    get arrivals() {
      return arrivals;
    },
  };
}

test('resizing and guest readiness replan from the current viewpoint', async () => {
  const f = fixture();
  f.advance(900);
  const moving = f.arc.position;
  f.arc.frame(f.start, false);
  near(f.arc.position, moving);
  const remaining = f.duration;
  f.arc.connect(Promise.resolve());
  await Promise.resolve();
  near(f.arc.position, moving);
  assert.ok(f.duration < remaining);
  f.finish();
  assert.equal(f.arrivals, 1);
  assert.equal(f.arc.position, 1);
  f.arc.frame(f.start, false);
  assert.equal(f.arrivals, 1);
});

test('hold the target under a pointer, then honor a deliberate early arrival', () => {
  const f = fixture();
  f.advance(1440);
  f.arc.hold();
  const paused = f.arc.position;
  f.advance(1200);
  near(f.arc.position, paused);
  f.arc.hurry();
  near(f.arc.position, paused);
  assert.ok(f.duration < 600);
  f.finish();
  assert.equal(f.arc.position, 1);
  assert.equal(f.arrivals, 0);
  f.arc.connect(Promise.resolve());
  assert.equal(f.arrivals, 1);
});

test('reduced motion cancels any remaining travel, including a held gesture', () => {
  const f = fixture();
  f.arc.connect(Promise.resolve());
  f.advance(715);
  f.arc.hold();
  f.arc.skip();
  f.arc.hurry();
  assert.equal(f.arc.position, 1);
  assert.equal(f.duration, undefined);
  assert.equal(f.arrivals, 1);
});

test('a slow guest cannot time out the landing or lock out an early visitor', async () => {
  const f = fixture();
  let complete;
  const ready = new Promise((resolve) => {
    complete = resolve;
  });
  f.arc.connect(ready);
  f.finish();
  const waiting = f.arc.position;
  assert.ok(waiting > 0.99 && waiting < 1);
  assert.equal(f.arc.settled, false);
  assert.equal(f.arrivals, 0);
  complete();
  await ready;
  near(f.arc.position, waiting);
  f.finish();
  assert.equal(f.arc.settled, true);
  assert.equal(f.arrivals, 1);

  const visitor = fixture();
  visitor.arc.connect(new Promise(() => {}));
  visitor.finish();
  visitor.arc.hurry();
  assert.ok(visitor.duration < 300);
  visitor.finish();
  assert.equal(visitor.arrivals, 1);
});

test('the first WebGL frame after the shell signal keeps moving at the existing speed', async (t) => {
  let next, position;
  globalThis.requestAnimationFrame = (fn) => {
    next = fn;
    return 1;
  };
  globalThis.cancelAnimationFrame = () => {
    next = null;
  };
  t.after(() => {
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  });
  const arc = flight(
    (p) => {
      position = p;
    },
    () => {},
  );
  arc.frame(null, false);
  next(100);
  next(116);
  const from = position;
  next(132);
  const before = position;
  arc.connect(Promise.resolve());
  await Promise.resolve();
  near(position, before);
  next(148);
  const speed = (position - before) / (before - from);
  assert.ok(speed > 0.9 && speed < 1.2, `unexpected speed ratio ${speed}`);
});
