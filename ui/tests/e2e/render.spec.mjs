// Generating a diagram: image, port hover, error and loading states.
import { test, expect, mockApi, openBuilder, FIXTURE } from './fixtures.mjs';

const back = JSON.parse(FIXTURE.back);
const front = JSON.parse(FIXTURE.front);

async function generateBack(page) {
  await page.locator('[data-field="fa.face"] [data-value="back"]').click();
  await page.locator('#generate').click();
  await expect(page.locator('.port-hotspot')).toHaveCount(back.ports.length);
}

async function hotspotRects(page) {
  return page.$$eval('.port-hotspot', (els) => els.map((e) => e.getBoundingClientRect().toJSON()));
}
function overlaps(rects) {
  let n = 0;
  for (let i = 0; i < rects.length; i++)
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i], b = rects[j];
      if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) n++;
    }
  return n;
}

test('back view: one hotspot per port, none overlapping at any width, tooltip on real hover', async ({ page }) => {
  await mockApi(page);
  await openBuilder(page);
  await generateBack(page);
  await expect(page.locator('#toolbar-actions')).toBeVisible();
  await expect(page.locator('#port-hint')).toHaveText('Hover over a port to see its details.');
  await expect(page.locator('#port-count')).toHaveText(String(back.ports.length));

  for (const width of [1400, 900, 600]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(100);
    expect(overlaps(await hotspotRects(page)), `overlaps at ${width}px`).toBe(0);
  }
  await page.setViewportSize({ width: 1400, height: 900 });

  for (const i of [0, 7, back.ports.length - 1]) {
    const hs = page.locator('.port-hotspot').nth(i);
    await hs.scrollIntoViewIfNeeded();
    const b = await hs.boundingBox();
    await page.mouse.move(b.x - 30, b.y - 30);
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await expect(page.locator('.port-tooltip')).toBeVisible();
    await expect(page.locator('.port-tooltip')).toContainText(`Name: ${back.ports[i].name}`);
  }
});

test('hotspots stay centred on their ports after a resize', async ({ page }) => {
  await mockApi(page);
  await openBuilder(page);
  await generateBack(page);
  for (const width of [1400, 1000]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(100);
    const img = await page.locator('#rack-img').boundingBox();
    const natural = await page.locator('#rack-img').evaluate((i) => [i.naturalWidth, i.naturalHeight]);
    for (const i of [0, 10, 20]) {
      const b = await page.locator('.port-hotspot').nth(i).boundingBox();
      const [lx, ly] = back.ports[i].loc;
      expect(Math.abs(b.x + b.width / 2 - (img.x + (lx / natural[0]) * img.width))).toBeLessThan(1.5);
      expect(Math.abs(b.y + b.height / 2 - (img.y + (ly / natural[1]) * img.height))).toBeLessThan(1.5);
    }
  }
});

test('front view: no hotspots, no hover hint and no port list', async ({ page }) => {
  await mockApi(page, () => FIXTURE.front);
  await openBuilder(page);
  await page.locator('#generate').click();
  await expect(page.locator('#rack-wrap')).toBeVisible();
  await expect(page.locator('.port-hotspot')).toHaveCount(0);
  await expect(page.locator('#port-hint')).toBeHidden();
  await expect(page.locator('#copy-share')).toBeEnabled();
  await expect(page.locator('#ports-details')).toBeHidden();
});

test('image_type "link" responses render', async ({ page }) => {
  await mockApi(page, () => ({ ...front, image_type: 'link', image: `data:image/png;base64,${front.image}` }));
  await openBuilder(page);
  await page.locator('#generate').click();
  await expect(page.locator('#rack-wrap')).toBeVisible();
  expect(await page.locator('#rack-img').evaluate((i) => i.naturalWidth)).toBeGreaterThan(100);
});

test('an API error replaces the previous diagram and its hotspots', async ({ page }) => {
  let fail = false;
  await mockApi(page, () => (fail ? { error: 'Unknown model fa-nope' } : undefined));
  await openBuilder(page);
  await generateBack(page);
  fail = true;
  await page.locator('#generate').click();
  await expect(page.locator('#stage-error')).toHaveText('Unknown model fa-nope');
  await expect(page.locator('#rack-wrap')).toBeHidden();
  await expect(page.locator('.port-hotspot')).toHaveCount(0);
  await expect(page.locator('#toolbar-actions')).toBeHidden();
});

test.describe(() => {
  test.use({ allowedErrors: [/ERR_FAILED/] });
  test('a network failure shows an error instead of hanging', async ({ page }) => {
  await page.route(/\/rackdiagram\?/, (r) => r.abort());
  await openBuilder(page);
  await page.locator('#generate').click();
  await expect(page.locator('#stage-error')).toContainText('Could not reach the diagram service');
  await expect(page.locator('#generate')).toBeEnabled();
  });
});

test('shows a loading state and blocks double submits while the API is working', async ({ page }) => {
  let release;
  const gate = new Promise((r) => (release = r));
  await page.route(/\/rackdiagram\?/, async (r) => {
    await gate;
    r.fulfill({ contentType: 'application/json', body: FIXTURE.front });
  });
  await openBuilder(page);
  await page.locator('#generate').click();
  await expect(page.locator('#stage-loading')).toBeVisible();
  await expect(page.locator('#generate')).toBeDisabled();
  release();
  await expect(page.locator('#stage-loading')).toBeHidden();
  await expect(page.locator('#generate')).toBeEnabled();
});

test('individual mode starts the component download after the image shows', async ({ page }) => {
  await mockApi(page, () => FIXTURE.front);
  // Answer the component download with 204 so the browser stays on the page.
  await page.route(/&individual$/, (r) => r.fulfill({ status: 204, body: '' }));
  await openBuilder(page);
  await page.locator('[data-field="fa.individual"] [data-value="TRUE"]').click();
  const nav = page.waitForRequest((r) => r.url().includes('&individual') && !r.url().includes('json=True'));
  await page.locator('#generate').click();
  expect((await nav).url()).toMatch(/&individual$/);
  await expect(page.locator('#share_url')).not.toContainText('individual');
  await expect(page.locator('#dl-individual')).toBeVisible();
});
