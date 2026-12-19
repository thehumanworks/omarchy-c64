/** A finger drag over the tube, dispatched through CDP so it is a real touch. */
export async function swipe(page, from, dy, steps = 8) {
  const cdp = await page.context().newCDPSession(page);
  const at = (y) => [{ x: from.x, y, radiusX: 6, radiusY: 6, force: 1, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(from.y) });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: at(Math.round(from.y + (dy * i) / steps)),
    });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}
