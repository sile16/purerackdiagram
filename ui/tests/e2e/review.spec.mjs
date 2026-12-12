// Regression tests for issues found in code review.
import { test, expect, mockApi, openBuilder, FIXTURE } from './fixtures.mjs';
import { setField } from './drive.mjs';

test('after the form changes, toolbar actions are disabled until the diagram is updated', async ({ page }) => {
  await mockApi(page);
  await openBuilder(page);
  await setField(page, 'fa.face', 'back');
  await page.locator('#generate').click();
  await expect(page.locator('#toolbar-actions')).toBeVisible();
  await expect(page.locator('#copy-share')).toBeEnabled();

  await setField(page, 'fa.model', 'fa-xl170r5');
  await expect(page.locator('#stale-hint')).toBeVisible();
  await expect(page.locator('#copy-share')).toBeDisabled();
  for (const id of ['#dl-vssx', '#dl-png', '#open-viewer', '#cable-rack']) await expect(page.locator(id)).toHaveAttribute('aria-disabled', 'true');

  // Changing back to what is on screen re-enables them; so does updating.
  await setField(page, 'fa.model', 'fa-x70r5');
  await expect(page.locator('#copy-share')).toBeEnabled();
  await setField(page, 'fa.model', 'fa-xl170r5');
  await page.locator('#env-seg [data-env="staging"]').click();
  await page.locator('#generate').click();
  await expect(page.locator('#stale-hint')).toBeHidden();
  await expect(page.locator('#copy-share')).toBeEnabled();
  await expect(page.locator('#dl-vssx')).toHaveAttribute('href', /staging.*model=fa-xl170r5.*&vssx=True$/);
});

test('a superseded request that fails late does not replace the newer diagram', async ({ page }) => {
  // Hold the FIRST image decode (the data: URL fetch in RackViewer.imageSrc) until
  // told to fail, so request 1 fails only after request 2 is already on screen.
  await page.addInitScript(() => {
    const realFetch = window.fetch;
    let first = true;
    window.__failFirstImage = null;
    window.fetch = (input, init) => {
      if (String(input).startsWith('data:image/png') && first) {
        first = false;
        return new Promise((_, reject) => { window.__failFirstImage = () => reject(new Error('decode failed')); });
      }
      return realFetch(input, init);
    };
  });
  await mockApi(page);
  await openBuilder(page);
  // Auto-update in the data pack builder starts overlapping requests.
  await page.locator('#toggle-datapacks-v2').click();
  await page.waitForFunction(() => window.__failFirstImage);
  await page.locator('#fm-size').fill('75TB');
  await page.locator('#add-datapack').click();
  await expect(page.locator('#rack-wrap')).toBeVisible();
  await page.evaluate(() => window.__failFirstImage());
  await page.waitForTimeout(300);
  await expect(page.locator('#stage-error')).toBeHidden();
  await expect(page.locator('#rack-wrap')).toBeVisible();
  await expect(page.locator('#toolbar-actions')).toBeVisible();
});

test('an image that cannot be shown clears the previous toolbar and port list', async ({ page }) => {
  let bad = false;
  await mockApi(page, () => (bad ? { image_type: 'bogus', ports: [] } : undefined));
  await openBuilder(page);
  await setField(page, 'fa.face', 'back');
  await page.locator('#generate').click();
  await expect(page.locator('#ports-details')).toBeVisible();
  bad = true;
  await page.locator('#generate').click();
  await expect(page.locator('#stage-error')).toContainText('Unknown image type');
  await expect(page.locator('#toolbar-actions')).toBeHidden();
  await expect(page.locator('#ports-details')).toBeHidden();
  await expect(page.locator('#json-details')).toBeHidden();
});

test.describe(() => {
  test.use({ allowedErrors: [/status of 50[24]/] });

  test('gateway errors show the status instead of a connection or image-type message', async ({ page }) => {
    await page.route(/\/rackdiagram\?/, (r) =>
      r.fulfill({ status: 504, contentType: 'application/json', body: '{"message":"Endpoint request timed out"}' }));
    await openBuilder(page);
    await page.locator('#generate').click();
    await expect(page.locator('#stage-error')).toHaveText(
      'The diagram service returned an error (HTTP 504): Endpoint request timed out. Try again in a moment.');
  });

  test('viewer reports gateway errors the same way, including non-JSON bodies', async ({ page }) => {
    await page.route(/\/rackdiagram\?/, (r) => r.fulfill({ status: 502, contentType: 'text/html', body: '<html>Bad Gateway</html>' }));
    await page.goto('/viewer.html?model=fa-x70r5&face=back');
    await expect(page.locator('#status')).toHaveText('The diagram service returned an error (HTTP 502). Try again in a moment.');
  });
});

test('replaced diagram images are released', async ({ page }) => {
  await page.addInitScript(() => {
    window.__revoked = [];
    const orig = URL.revokeObjectURL;
    URL.revokeObjectURL = (u) => { window.__revoked.push(u); orig(u); };
  });
  await mockApi(page);
  await openBuilder(page);
  await page.locator('#generate').click();
  await expect(page.locator('#rack-wrap')).toBeVisible();
  const first = await page.locator('#rack-img').getAttribute('src');
  await page.locator('#generate').click();
  await expect.poll(() => page.evaluate(() => window.__revoked)).toContain(first);
});
