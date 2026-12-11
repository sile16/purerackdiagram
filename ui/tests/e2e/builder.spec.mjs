// Builder behaviour beyond URL building: controls, builders, chart, keyboard, layout, accessibility.
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { test, expect, mockApi, openBuilder } from './fixtures.mjs';
import { setField } from './drive.mjs';

const imgUrl = (page) => page.locator('#img_url').textContent();
async function generate(page) {
  await page.locator('#generate').click();
  await expect(page.locator('#toolbar-actions')).toBeVisible();
}

test('on load the form already follows the visibility rules', async ({ page }) => {
  await openBuilder(page);
  await expect(page.locator('[data-vis="fm_label"]')).toBeVisible();
  await expect(page.locator('[data-vis="protocol"]')).toBeHidden();
  await expect(page.locator('[data-vis="nl"]')).toBeHidden();
  await expect(page.locator('[data-note="fa.Connectivity"]')).toBeVisible();
});

test('family buttons filter the model list and pick a sensible model', async ({ page }) => {
  await mockApi(page);
  await openBuilder(page);
  const family = (f) => page.locator(`[data-field="fa.family"] [data-value="${f}"]`);
  const model = page.locator('[data-field="fa.model"] select');
  await expect(family('X')).toHaveAttribute('aria-checked', 'true');
  await expect(model).toHaveValue('fa-x70r5');
  expect(await model.locator('option').allTextContents()).toContain('fa-x90r4b');
  expect(await model.locator('option').allTextContents()).not.toContain('fa-xl170r5');

  await family('XL').click();
  await expect(model).toHaveValue('fa-xl170r5');
  expect(await model.locator('option').allTextContents()).toEqual(['fa-xl130r5', 'fa-xl170r5', 'fa-xl190r5', 'fa-xl130r1', 'fa-xl170r1']);
  await expect(page.locator('[data-vis="csize"]')).toBeHidden();

  await family('C').click();
  await expect(model).toHaveValue('fa-c70r5');
  await expect(page.locator('[data-vis="csize"]')).toBeVisible();
  await model.selectOption('fa-c90r4');
  await family('E').click();
  await family('C').click();
  await expect(model).toHaveValue('fa-c70r5');

  await page.locator('#generate').click();
  await expect(page.locator('#img_url')).toContainText('model=fa-c70r5&');
});

test('values of fields hidden by a face change are still sent, as in the old builder', async ({ page }) => {
  await mockApi(page);
  await openBuilder(page);
  await setField(page, 'fa.fm_label', 'FALSE');
  await setField(page, 'fa.face', 'back');
  await expect(page.locator('[data-vis="fm_label"]')).toBeHidden();
  await generate(page);
  expect(await imgUrl(page)).toContain('fm_label=FALSE');
});

test('add-on cards can be removed one at a time and cleared', async ({ page }) => {
  await mockApi(page);
  await openBuilder(page);
  await setField(page, 'fa.face', 'back');
  for (const c of ['2fc', 'sas', '4eth25']) await page.locator(`[data-card="${c}"]`).click();
  await page.getByRole('button', { name: 'Remove sas' }).click();
  await generate(page);
  expect(await imgUrl(page)).toMatch(/&addoncards=2fc,4eth25($|&)/);
  await page.getByRole('button', { name: 'Clear' }).click();
  await generate(page);
  expect(await imgUrl(page)).not.toContain('addoncards');
});

test('data pack builder: removing a pack or shelf updates the URL; switching back uses the text field', async ({ page }) => {
  await mockApi(page);
  await openBuilder(page);
  await page.locator('#toggle-datapacks-v2').click();
  await page.locator('#auto-update').uncheck();
  await page.locator('#fm-size').fill('75TB');
  await page.locator('#add-datapack').click();
  await page.locator('#add-shelf').click();
  await page.locator('#fm-size').fill('18.3TB');
  await page.locator('#add-datapack').click();
  await expect(page.locator('[data-field="fa.datapacks"]')).toBeHidden();
  await generate(page);
  expect(decodeURIComponent(await imgUrl(page))).toContain('datapacksv2=((datapacks:((fm_size:75TB,fm_count:10))),(datapacks:((fm_size:18.3TB,fm_count:10))))');
  await page.getByRole('button', { name: 'Remove shelf' }).click();
  await generate(page);
  expect(decodeURIComponent(await imgUrl(page))).toContain('datapacksv2=((datapacks:((fm_size:75TB,fm_count:10))))&');
  await page.getByRole('button', { name: 'Remove data pack' }).click();
  await generate(page);
  expect(decodeURIComponent(await imgUrl(page))).toContain('datapacksv2=((datapacks:()))&');
  await page.locator('#toggle-datapacks-v2').click();
  await expect(page.locator('[data-field="fa.datapacks"]')).toBeVisible();
  await generate(page);
  expect(await imgUrl(page)).toContain('&datapacks=366&');
});

test('data pack builder with auto-update regenerates on every change', async ({ page }) => {
  const calls = await mockApi(page);
  await openBuilder(page);
  await page.locator('#toggle-datapacks-v2').click();
  await expect.poll(() => calls.length).toBe(1);
  await page.locator('#fm-size').fill('75TB');
  await page.locator('#add-datapack').click();
  await expect.poll(() => calls.length).toBe(2);
});

test('blade builder refuses incomplete entries without changing the URL', async ({ page }) => {
  await mockApi(page);
  await openBuilder(page);
  await page.locator('#product-tabs [data-tab="fbs"]').click();
  await page.locator('#toggle-blades-v2').click();
  await page.locator('#auto-update-blades').uncheck();
  await expect(page.locator('[data-field="fbs.blades"]')).toBeHidden();
  await expect(page.locator('[data-field="fbs.dfm_size"]')).toBeHidden();
  await page.locator('#fm-size-blade').fill('48TB');
  await page.locator('#add-blade-config').click();
  await expect(page.locator('.toast.error')).toHaveText('Select at least one bay.');
  await generate(page);
  expect(decodeURIComponent(await imgUrl(page))).toContain("bladesv2=((gen:'1',blades:()))&");
});

test('data pack chart opens, filters, sorts and closes with Escape', async ({ page }) => {
  await openBuilder(page);
  await page.locator('#datapack-chart').click();
  const dialog = page.getByRole('dialog', { name: 'Data pack chart' });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('tbody tr').first()).toBeVisible();
  await dialog.getByRole('tab', { name: 'Shelf data packs' }).click();
  await dialog.locator('[data-value="sas"]').click();
  await expect(dialog.locator('tbody tr').first()).toBeVisible();
  await dialog.locator('th', { hasText: 'DP size (TB)' }).click();
  const sizes = (await dialog.locator('tbody tr td:first-child').allTextContents()).map(parseFloat);
  expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('keyboard: Ctrl/Cmd+Enter generates; arrow keys move between tabs and segment options', async ({ page }) => {
  const calls = await mockApi(page);
  await openBuilder(page);
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect.poll(() => calls.length).toBe(1);
  await page.locator('#tab-fa').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#tab-fb')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#panel-fb')).toBeVisible();
  await page.locator('[data-field="fb.face"] [data-value="front"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-field="fb.face"] [data-value="back"]')).toHaveAttribute('aria-checked', 'true');
});

test('the generate button says "Update diagram" once a diagram is shown', async ({ page }) => {
  await mockApi(page);
  await openBuilder(page);
  await expect(page.locator('#generate')).toHaveText('Generate diagram');
  // It sits in the toolbar above the diagram, before the share and download actions.
  const gen = await page.locator('#generate').boundingBox();
  expect(gen.y + gen.height).toBeLessThanOrEqual((await page.locator('#stage').boundingBox()).y);
  await expect(page.locator('#toolbar > *').first()).toHaveId('generate');
  await generate(page);
  await expect(page.locator('#generate')).toHaveText('Update diagram');
});

test('narrow screens stack the layout without horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 900 });
  await mockApi(page);
  await openBuilder(page);
  await generate(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('no serious accessibility violations in the builder or viewer', async ({ page }) => {
  await mockApi(page);
  await openBuilder(page);
  await setField(page, 'fa.face', 'back');
  await generate(page);
  for (const url of [null, '/viewer.html?model=fa-x70r5&protocol=fc&face=back&datapacks=63']) {
    if (url) {
      await page.goto(url);
      await page.locator('.port-hotspot').first().waitFor();
    }
    const results = await new AxeBuilder({ page }).analyze();
    const bad = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
    expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
  }
});

test('all local assets carry the same cache-busting version on both pages', async () => {
  const versions = new Set();
  for (const page of ['index.html', 'viewer.html']) {
    const html = readFileSync(new URL(`../../${page}`, import.meta.url), 'utf8');
    const local = [...html.matchAll(/(?:src|href)="([a-z]+\.(?:js|css))(\?v=([^"]+))?"/g)];
    expect(local.length).toBeGreaterThan(1);
    for (const m of local) {
      expect(m[3], `${page}: ${m[1]} has no ?v=`).toBeTruthy();
      versions.add(m[3]);
    }
  }
  expect([...versions]).toHaveLength(1);
});

test('live API smoke test @live', async ({ page }) => {
  await openBuilder(page);
  await setField(page, 'fa.face', 'back');
  await page.locator('#generate').click();
  await expect(page.locator('.port-hotspot').first()).toBeVisible({ timeout: 30000 });
});
