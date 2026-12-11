// Not a test: writes screenshots for review when SCREENS=1.
import { test, mockApi, openBuilder, FIXTURE } from './fixtures.mjs';
import { setField } from './drive.mjs';
test.skip(!process.env.SCREENS, 'screenshots only on request');
const out = process.env.SCREENS_DIR ?? 'test-results/screens';

test('builder screenshots', async ({ page }) => {
  await mockApi(page);
  await openBuilder(page);
  await page.screenshot({ path: `${out}/1-empty.png` });
  await setField(page, 'fa.face', 'back');
  await page.locator('#generate').click();
  await page.locator('.port-hotspot').first().waitFor();
  const box = await page.locator('.port-hotspot').nth(5).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.screenshot({ path: `${out}/2-back-hover.png` });
  await setField(page, 'fa.model', 'fa-xl170r5');
  for (const c of ['2fc', '4eth25']) await page.locator(`[data-card="${c}"]`).click();
  await page.locator('[data-vis="addoncards"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${out}/3-connectivity.png` });
  await page.locator('#toggle-datapacks-v2').scrollIntoViewIfNeeded();
  await page.locator('#toggle-datapacks-v2').click();
  await page.locator('#auto-update').uncheck();
  await page.locator('#fm-size').fill('75TB');
  await page.locator('#add-datapack').click();
  await page.locator('#add-shelf').click();
  await page.locator('#dp-builder').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${out}/4-dp-builder.png` });
  await page.locator('#datapack-chart').click();
  await page.getByRole('dialog').locator('tbody tr').first().waitFor();
  await page.screenshot({ path: `${out}/5-chart.png` });
  await page.keyboard.press('Escape');
  await page.locator('#product-tabs [data-tab="fbs"]').click();
  await page.locator('#env-seg [data-env="staging"]').click();
  await page.screenshot({ path: `${out}/6-fbs-staging.png` });
  await page.locator('#product-tabs [data-tab="fb"]').click();
  await mockApi(page, () => ({ error: 'Invalid blades specification "17:0-14,52"' }));
  await page.locator('#generate').click();
  await page.locator('#stage-error').waitFor();
  await page.screenshot({ path: `${out}/7-fb-error.png` });
});

test('mobile and viewer screenshots', async ({ page }) => {
  await mockApi(page, (u) => (u.includes('face=front') ? FIXTURE.front : undefined));
  await page.setViewportSize({ width: 420, height: 900 });
  await openBuilder(page);
  await page.screenshot({ path: `${out}/8-mobile.png` });
  await page.setViewportSize({ width: 1300, height: 900 });
  await page.goto('/viewer.html?model=fa-x70r5&protocol=fc&face=back&datapacks=63&fm_label=TRUE&dp_label=TRUE');
  await page.locator('.port-hotspot').first().waitFor();
  const box = await page.locator('.port-hotspot').nth(2).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.screenshot({ path: `${out}/9-viewer.png` });
});
