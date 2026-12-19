import { expect } from '@playwright/test';
import { DIST, collectErrors } from './page.js';

export async function start(page) {
  const errors = collectErrors(page);
  const requests = [];
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url());
  });
  await page.goto(`file://${DIST}`);
  await expect(page.locator('body.study.ready')).toHaveCount(1);
  return () => {
    expect(errors).toEqual([]);
    expect(requests).toEqual([]);
  };
}
export function button(page, name) {
  return page.getByRole('button', { name, exact: true });
}

// CI advertises SwiftShader, which normally exercises the compositor.
// For the WebGL goldens, give the same adapter a hardware-shaped context.
export async function exerciseWebGL(page) {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type !== 'webgl2') return getContext.call(this, type, ...args);
      const gl = getContext.call(this, type, { ...args[0], failIfMajorPerformanceCaveat: false });
      if (!gl) return null;
      const getExtension = gl.getExtension.bind(gl);
      gl.getExtension = (name) =>
        name === 'WEBGL_debug_renderer_info' ? null : getExtension(name);
      return gl;
    };
  });
}
