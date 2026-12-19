import { expect } from '@playwright/test';
import { DIST, collectErrors } from './page.js';

export async function start(page) {
  const errors = collectErrors(page);
  const requests = [];
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url());
  });
  await page.goto(`file://${DIST}`);
  await expect(page.locator('body')).toHaveClass(/study/);
  await page.locator('#loader').waitFor({ state: 'detached' });
  return () => {
    expect(errors).toEqual([]);
    expect(requests).toEqual([]);
  };
}
export function button(page, name) {
  return page.getByRole('button', { name, exact: true });
}
