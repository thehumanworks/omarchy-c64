import assert from 'node:assert/strict';
import test from 'node:test';
import { crossing } from '../../../src/scene/crossing.js';
import { eye, frame, project } from '../../../src/scene/study-camera.js';
import { studioMesh } from '../../../src/scene/study-mesh.js';

test('the train leaves the tube during the pullback without reversing or disappearing early', () => {
  for (const portrait of [false, true]) {
    let previous = crossing(0, portrait);
    assert.equal(previous.travel, 1);
    assert.ok(previous.nose > previous.length && previous.nose < 1);
    for (let i = 1; i <= 120; i++) {
      const next = crossing(i / 20, portrait);
      assert.ok(next.nose >= previous.nose);
      assert.ok(next.travel <= previous.travel && next.travel >= 0);
      if (previous.nose <= 1 && next.nose > 1) {
        assert.ok(next.travel < 0.1, 'the room is visible when the train reaches the bezel');
        assert.ok(next.nose - next.length < 1, 'the rear carriage is still on screen');
      }
      previous = next;
    }
    assert.equal(previous.travel, 0);
    assert.ok(previous.nose - previous.length > 1, 'the final carriage clears the glass');
    const instant = crossing(Infinity, portrait);
    assert.equal(instant.travel, 0);
    assert.ok(instant.nose > 1 + instant.length, 'reduced motion clears the same carriage');
  }
});

// Normalized viewport coordinates, positive down. Measure the actual projection
// through the window because the sill and the railway have different depths.
function point(matrix, x, y, z) {
  const at = (i) => x * matrix[i] + y * matrix[i + 4] + z * matrix[i + 8] + matrix[i + 12];
  return { x: (1 + at(0) / at(3)) / 2, y: (1 - at(1) / at(3)) / 2 };
}

for (const [width, height, touch] of [
  [390, 844, true],
  [844, 390, true],
  [820, 960, true],
  [1440, 900, false],
  [2560, 800, false],
]) {
  test(`the train emerges from behind the monitor above the sill at ${width} × ${height}`, () => {
    const layout = frame(width, height, false, touch);
    const { size, view } = studioMesh(layout);
    const { world } = project(layout, 0);
    const windowZ = -560;
    const factor = 1 - windowZ / eye;
    const [left, top, right, bottom] = view.bounds;
    const pane = (u, v) =>
      point(
        world,
        (u - size.origin) * size.width * factor,
        (layout.floor + (v - size.anchor) * size.height) * factor,
        windowZ,
      );
    const rail = (u) =>
      point(world, view.x + u * view.width, view.y + view.track * view.height, view.z);
    // Right edge of the shell at the middle of the glass in the case atlas.
    const edge = point(world, 1031 - 519, 0, 0).x;
    const start = rail(view.exit);
    assert.ok(start.x < edge, 'the nose starts behind the monitor');
    assert.ok(rail(view.exit + view.length).x > edge, 'a carriage clears the bezel');
    assert.ok(rail(1).x >= 1, 'the track reaches the right edge');
    assert.ok(
      pane(left, bottom).x < edge && pane(right, bottom).x >= 1,
      'the window reaches the right edge',
    );
    for (const end of [start, rail(1)]) {
      assert.ok(
        end.y > Math.max(0, pane(left, top).y, pane(right, top).y),
        'the track stays below the lintel',
      );
      assert.ok(
        end.y < Math.min(1, pane(left, bottom).y, pane(right, bottom).y),
        'the wheels clear the sill',
      );
    }
  });
}
