import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STATES } from '../golden/states.mjs';
import { UrlBuilder, ENDPOINTS, fullState, comparableVisibility } from '../golden/abstract.mjs';

const golden = JSON.parse(readFileSync(new URL('../golden/urls.json', import.meta.url)));
const byName = new Map(golden.map((g) => [g.name, g]));

test('every state has a golden URL', () => {
  assert.deepEqual(STATES.map((s) => s.name).sort(), [...byName.keys()].sort());
});

for (const st of STATES) {
  test(`URL matches the old builder: ${st.name}`, () => {
    const url = UrlBuilder.apiUrl(ENDPOINTS[st.env ?? 'prod'], st.tab, fullState(st));
    assert.equal(url, byName.get(st.name).url);
  });

  const expected = comparableVisibility(st, byName.get(st.name).visible ?? []);
  if (expected) {
    test(`visible fields match the old builder: ${st.name}`, () => {
      assert.deepEqual(comparableVisibility(st, UrlBuilder.visibleFields(fullState(st))), expected);
    });
  }
}

test('group headers are never sent as values', () => {
  const s = UrlBuilder.defaults('fa');
  s.csize = 'Legacy Sizes:';
  assert.ok(!UrlBuilder.query('fa', s).includes('csize'));
});
