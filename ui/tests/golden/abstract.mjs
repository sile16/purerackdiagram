// Turns an abstract golden state (states.mjs) into a full UrlBuilder state.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.JsonURL = require('@jsonurl/jsonurl');
export const UrlBuilder = require('../../urlbuilder.js');

export const ENDPOINTS = {
  prod: 'https://61fuj0h54e.execute-api.us-east-1.amazonaws.com/default/rackdiagram?',
  staging: 'https://61fuj0h54e.execute-api.us-east-1.amazonaws.com/staging/rackdiagram-staging?',
};

export function fullState(st) {
  const s = UrlBuilder.defaults(st.tab);
  Object.assign(s, st.fields ?? {});
  if (st.addoncards) s.addoncards = st.addoncards.join(',');
  for (const [slot, card] of Object.entries(st.pci ?? {})) s.pci[slot] = card;
  if (st.datapacksv2) s.datapacksv2 = st.datapacksv2.length ? st.datapacksv2 : UrlBuilder.emptyDatapacksV2();
  if (st.bladesv2) s.bladesv2 = st.bladesv2.length ? st.bladesv2 : UrlBuilder.emptyBladesV2();
  return s;
}

/** Visibility is only meaningful once the old UI ran show_hide_fields (model or face changed). */
export function comparableVisibility(st, names) {
  if (st.tab !== 'fa' || !st.fields || !('model' in st.fields || 'face' in st.fields)) return null;
  const set = new Set(names);
  return [...set].filter((n) => !/^pci\d$/.test(n) || set.has('pci')).sort();
}
