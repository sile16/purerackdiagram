// Shared Playwright fixtures: the purerackdiagram API is mocked from saved
// responses, analytics are blocked, and any console error fails the test.
import { test as base, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const fixture = (name) => readFileSync(new URL(`../fixtures/${name}.json`, import.meta.url), 'utf8');
export const FIXTURE = {
  back: fixture('fa-x70r5-back'),
  front: fixture('fa-x70r5-front'),
  xlBack: fixture('fa-xl170r5-back'),
};
export const API_GLOB = '**/rackdiagram*\\?**';

/**
 * Mock the API. respond(url) returns a fixture body (string), an object to
 * send as JSON, or undefined for the default (rear x70r5 with ports).
 * Returns the list of requested API URLs.
 */
export async function mockApi(page, respond = () => undefined) {
  const calls = [];
  await page.route(/\/rackdiagram(-staging)?\?/, (route) => {
    const url = route.request().url();
    calls.push(url);
    let body = respond(url);
    if (body === undefined) body = FIXTURE.back;
    if (typeof body !== 'string') body = JSON.stringify(body);
    route.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body });
  });
  return calls;
}

// CDN scripts the pages load, served from node_modules (same versions) so tests never touch the network.
const nm = (p) => readFileSync(new URL(`../node_modules/${p}`, import.meta.url), 'utf8');
const CDN = [
  ['https://ajax.googleapis.com/ajax/libs/jquery/3.3.1/jquery.min.js', nm('jquery/dist/jquery.min.js')],
  ['https://cdn.jsdelivr.net/npm/js-yaml@4.1.0/dist/js-yaml.min.js', nm('js-yaml/dist/js-yaml.min.js')],
  ['https://cdn.jsdelivr.net/npm/@jsonurl/jsonurl@1.1.8', nm('@jsonurl/jsonurl/dist/jsonurl.min.js')],
];

export const test = base.extend({
  // Console errors matching these patterns are expected by the test (e.g. a deliberately failed request).
  allowedErrors: [[], { option: true }],
  page: async ({ page, allowedErrors }, use) => {
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    // Routes added later take precedence: the catch-all goes first.
    // Anything off-site that isn't stubbed below is a test bug: fail loudly instead of hitting the network.
    await page.context().route(/^https:\/\/(?!61fuj0h54e\.execute-api)/, (r) => {
      errors.push(`unexpected network request ${r.request().url()}`);
      r.abort();
    });
    await page.context().route(/googletagmanager\.com/, (r) => r.fulfill({ body: '' }));
    for (const [url, body] of CDN) await page.context().route(url, (r) => r.fulfill({ contentType: 'text/javascript', body }));
    await use(page);
    expect(errors.filter((e) => !allowedErrors.some((re) => re.test(e))), 'console errors').toEqual([]);
  },
});
export { expect };

/** Load the builder and wait until the form is built. */
export async function openBuilder(page) {
  await page.goto('/index.html');
  await page.locator('[data-field="fa.model"] select').waitFor();
}
