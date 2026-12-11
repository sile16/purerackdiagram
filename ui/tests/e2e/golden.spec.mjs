// The redesigned builder must request exactly the URL the old builder did, for
// every configuration in golden/states.mjs, and show the same FA fields.
import { readFileSync } from 'node:fs';
import { test, expect, mockApi, openBuilder } from './fixtures.mjs';
import { STATES } from '../golden/states.mjs';
import { comparableVisibility } from '../golden/abstract.mjs';
import { applyState, visibleFaFields } from './drive.mjs';

const golden = new Map(JSON.parse(readFileSync(new URL('../golden/urls.json', import.meta.url))).map((g) => [g.name, g]));

for (const st of STATES) {
  test(`golden ${st.name}`, async ({ page }) => {
    const g = golden.get(st.name);
    // An error response keeps "individual" mode from navigating away.
    const calls = await mockApi(page, () => ({ error: 'mocked' }));
    await openBuilder(page);
    await applyState(page, st);

    const expectedVis = comparableVisibility(st, g.visible ?? []);
    if (expectedVis) expect(comparableVisibility(st, await visibleFaFields(page))).toEqual(expectedVis);

    calls.length = 0;
    await page.locator('#generate').click();
    await expect(page.locator('#stage-error')).toBeVisible();
    // On the wire the browser percent-encodes some characters (' becomes %27), so
    // compare requests after the same URL parsing; the link text must match exactly.
    expect(calls.at(-1)).toBe(new URL(g.url.replace('&individual', '') + '&json=True').href);
    await expect(page.locator('#img_url')).toHaveText(g.url);
  });
}
