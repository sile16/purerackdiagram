// Share links, downloads, copy feedback and the viewer page.
import { test, expect, mockApi, openBuilder, FIXTURE } from './fixtures.mjs';
import { setField } from './drive.mjs';

const back = JSON.parse(FIXTURE.back);
const PROD = 'https://61fuj0h54e.execute-api.us-east-1.amazonaws.com/default/rackdiagram?';

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

async function generate(page) {
  await page.locator('#generate').click();
  await expect(page.locator('#toolbar-actions')).toBeVisible();
}

test('copy share link: viewer URL on the clipboard, visible confirmation, then reset', async ({ page, baseURL }) => {
  await mockApi(page);
  await openBuilder(page);
  await setField(page, 'fa.face', 'back');
  await generate(page);
  await page.locator('#copy-share').click();
  await expect(page.locator('#copy-share')).toHaveText('✓ Copied!');
  await expect(page.locator('.toast.success')).toContainText('Share link copied');
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  expect(clip).toBe(`${baseURL}/viewer.html?model=fa-x70r5&protocol=fc&face=back&datapacks=366&fm_label=TRUE&dp_label=TRUE`);
  await expect(page.locator('#copy-share')).toHaveText('Copy share link', { timeout: 4000 });
});

test('if the clipboard is blocked the link is shown to copy by hand', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('denied'));
  });
  await mockApi(page);
  await openBuilder(page);
  await generate(page);
  let shown = null;
  page.on('dialog', (d) => { shown = d.defaultValue(); d.dismiss(); });
  await page.locator('#copy-share').click();
  await expect.poll(() => shown).toContain('/viewer.html?model=fa-x70r5');
  await expect(page.locator('#copy-share')).toHaveText('Copy share link');
});

test('toolbar and link panel point at the API, Visio and viewer URLs', async ({ page, baseURL }) => {
  await mockApi(page);
  await openBuilder(page);
  await generate(page);
  const api = `${PROD}model=fa-x70r5&protocol=fc&face=front&datapacks=366&fm_label=TRUE&dp_label=TRUE`;
  await expect(page.locator('#dl-png')).toHaveAttribute('href', api);
  await expect(page.locator('#dl-vssx')).toHaveAttribute('href', api + '&vssx=True');
  await expect(page.locator('#visio_url')).toHaveText(api + '&vssx=True');
  await expect(page.locator('#open-viewer')).toHaveAttribute('href', `${baseURL}/viewer.html?model=fa-x70r5&protocol=fc&face=front&datapacks=366&fm_label=TRUE&dp_label=TRUE`);
  await expect(page.locator('#dl-individual')).toBeHidden();
  await expect(page.locator('#cable-rack')).toHaveAttribute('href', 'https://sile16.github.io/cablediagram/#prd=' + encodeURIComponent(api));
});

test('staging: API calls, share link and viewer all use staging', async ({ page, context }) => {
  const calls = await mockApi(page);
  await openBuilder(page);
  await page.locator('#env-seg [data-env="staging"]').click();
  await generate(page);
  expect(calls.at(-1)).toContain('/staging/rackdiagram-staging?');
  const share = await page.locator('#share_url').textContent();
  expect(share).toContain('env=staging');

  const viewer = await context.newPage();
  const viewerCalls = await mockApi(viewer);
  await viewer.goto(share);
  await expect(viewer.locator('#rack_wrapper')).toBeVisible();
  expect(viewerCalls[0]).toContain('/staging/rackdiagram-staging?');
  expect(viewerCalls[0]).not.toContain('env=');
});

test('viewer: summary matches the builder, hover works, flip changes only the face', async ({ page, context }) => {
  await mockApi(page);
  await openBuilder(page);
  await setField(page, 'fa.face', 'back');
  await page.locator('[data-card="2fc"]').click();
  await generate(page);
  const builderChips = await page.locator('#summary .chip').allTextContents();
  const share = await page.locator('#share_url').textContent();

  const viewer = await context.newPage();
  const calls = await mockApi(viewer, (url) => (url.includes('face=front') ? FIXTURE.front : undefined));
  await viewer.goto(share);
  await expect(viewer.locator('.port-hotspot')).toHaveCount(back.ports.length);
  expect(await viewer.locator('#config .chip').allTextContents()).toEqual(builderChips);

  const hs = viewer.locator('.port-hotspot').nth(3);
  const b = await hs.boundingBox();
  await viewer.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await expect(viewer.locator('.port-tooltip')).toContainText(`Name: ${back.ports[3].name}`);

  await expect(viewer.locator('#dl_png')).toHaveAttribute('href', calls[0].replace('&json=True', ''));
  await expect(viewer.locator('#dl_vssx')).toHaveAttribute('href', calls[0].replace('&json=True', '&vssx=True'));

  await viewer.locator('#flip_face').click();
  await expect(viewer.locator('#port_hint')).toContainText('front view has no ports');
  const before = new URL(share).searchParams;
  const after = new URL(viewer.url()).searchParams;
  before.set('face', 'front');
  expect([...after].sort()).toEqual([...before].sort());
});

test('viewer without a configuration explains what to do', async ({ page }) => {
  await page.goto('/viewer.html');
  await expect(page.locator('#status')).toContainText('No configuration in this link');
});
