// The builder's defaults (urlbuilder.js) must stay valid options in CONFIG.js;
// otherwise a select shows blank while the old value is still sent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { UrlBuilder } from '../golden/abstract.mjs';

const ctx = {};
vm.runInNewContext(readFileSync(new URL('../../CONFIG.js', import.meta.url), 'utf8').replace(/^var /gm, 'this.'), ctx);
const OPTIONS = { fa: ctx.FA_OPTIONS, fb: ctx.FB_OPTIONS, fbs: ctx.FBS_OPTIONS };
// Keys whose CONFIG.js entry has a different name, or is free text rather than a list.
const RENAMED = { csize: 'csizes' };
const FREE_TEXT = { fa: ['datapacks', 'addoncards'], fb: ['blades'], fbs: ['blades'] };

for (const tab of ['fa', 'fb', 'fbs']) {
  test(`${tab} defaults are options in CONFIG.js`, () => {
    const d = UrlBuilder.defaults(tab);
    for (const [key, value] of Object.entries(d)) {
      if (value === null || Array.isArray(value) || FREE_TEXT[tab].includes(key)) continue;
      if (key === 'csize' && value === '') continue; // "not set" is the builder's own first option
      const list = OPTIONS[tab][RENAMED[key] ?? key];
      assert.ok(Array.isArray(list), `${tab}.${key} has no option list in CONFIG.js`);
      assert.ok(list.includes(value), `${tab}.${key} default "${value}" is not in CONFIG.js`);
    }
  });
}

test('free-text defaults match CONFIG.js', () => {
  assert.equal(UrlBuilder.defaults('fb').blades, ctx.FB_OPTIONS.blades);
  assert.equal(UrlBuilder.defaults('fbs').blades, ctx.FBS_OPTIONS.blades);
});

test('FlashArray models split into the X, XL, C, E and M families, none lost', () => {
  const fams = UrlBuilder.modelFamilies(ctx.FA_OPTIONS.model);
  assert.deepEqual(fams.map((f) => f.name), ['X', 'XL', 'C', 'E', 'M']);
  const all = ctx.FA_OPTIONS.model.filter((m) => !UrlBuilder.isGroupHeader(m));
  assert.deepEqual(fams.flatMap((f) => f.models), [...all]); // copy: CONFIG.js arrays come from another realm
  assert.equal(UrlBuilder.familyOf(ctx.FA_OPTIONS.model, 'fa-xl170r5'), 'XL');
  assert.equal(UrlBuilder.familyOf(ctx.FA_OPTIONS.model, 'fa-rc20'), 'C');
  assert.equal(UrlBuilder.familyOf(ctx.FA_OPTIONS.model, 'fa-nope'), null);
});
