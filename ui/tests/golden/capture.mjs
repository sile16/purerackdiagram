// Records the API URL the PRE-REVAMP builder (ui/index.html + purerackdiagram.js)
// produces for every state in states.mjs, plus FA field visibility.
// Run against the old UI only:  node golden/capture.mjs [uiRoot]
// uiRoot defaults to ../ (the working tree); point it at a `git worktree` of the
// baseline commit to re-capture after the old UI is gone.
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { serve } from '../serve.mjs';
import { STATES, FA_VISIBILITY_NAMES } from './states.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = resolve(process.argv[2] ?? join(here, '..', '..'));
const PORT = 47817;
const server = await serve(PORT, root);
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined });

// Old-UI element ids for each FA visibility name.
const VIS_IDS = { csize: 'csize', nl: 'fa_nl', protocol: 'protocol', fm_label: 'fa_fm_label', dp_label: 'fa_dp_label', bezel: 'fa_bezel',
  ports: 'ports', dc_power: 'fa_dc_power', mezz: 'mezz', addoncards: 'addoncards', pci: 'pci_dropdowns',
  pci4: 'pci_select_4', pci5: 'pci_select_5', pci6: 'pci_select_6', pci7: 'pci_select_7', pci8: 'pci_select_8' };

async function capture(state) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route(/googletagmanager\.com/, (r) => r.fulfill({ body: '' }));
  // Every API call fails fast: we only need the URL the form builds, and an error
  // response stops "individual" mode from navigating away.
  await page.route('**/rackdiagram?**', (r) =>
    r.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"error":"golden-capture"}' }));
  await page.goto(`http://127.0.0.1:${PORT}/index.html`);
  await page.waitForFunction(() => window.jQuery && document.querySelector('#fa_option_model select') && window.JsonURL);

  const result = await page.evaluate(async ({ st, VIS_IDS, FA_VISIBILITY_NAMES }) => {
    const $ = window.jQuery;
    const set = ($el, v, what) => {
      if (!$el.length) throw new Error('missing control ' + what);
      $el.val(String(v));
      if ($el.val() !== String(v)) throw new Error(`value ${v} not accepted by ${what}`);
      $el.trigger('change');
    };
    if (st.env === 'staging') {
      const r = document.querySelector('input[name="api-environment"][value="staging"]');
      r.checked = true;
      r.dispatchEvent(new Event('change'));
    }
    $('#option-tabs').tabs('option', 'active', { fa: 0, fb: 1, fbs: 2 }[st.tab]);
    for (const [k, v] of Object.entries(st.fields ?? {})) set($(`#${st.tab}_option_${k}`).find('select,input').first(), v, k);
    for (const card of st.addoncards ?? []) $(document.getElementById(card)).trigger('click');
    for (const [slot, card] of Object.entries(st.pci ?? {})) set($(`#pci_select_${slot} select`), card, 'pci' + slot);

    if (st.datapacksv2) {
      $('#toggle-datapacks-v2').trigger('click');
      for (let i = 1; i < st.datapacksv2.length; i++) $('#add-shelf').trigger('click');
      st.datapacksv2.forEach((shelf, i) => {
        for (const dp of shelf.datapacks) {
          $('#target-shelf').val(String(i));
          $('#fm-size').val(dp.fm_size);
          $('#fm-count').val(String(dp.fm_count));
          $('#dp-label').val(dp.dp_label ?? '');
          $('#fm-type').val(dp.fm_type ?? '');
          $('#first-slot').val(dp.first_slot ? String(dp.first_slot) : '');
          $('#add-datapack').trigger('click');
        }
      });
    }
    if (st.bladesv2) {
      $('#toggle-blades-v2').trigger('click');
      for (let i = 1; i < st.bladesv2.length; i++) $('#add-chassis').trigger('click');
      st.bladesv2.forEach((chassis, i) => {
        for (const b of chassis.blades) {
          $('#target-chassis').val(String(i));
          $('#fm-size-blade').val(b.fm_size);
          $('#blade-count').val(String(b.blade_count));
          $('#first-slot-blade').val(String(b.first_slot));
          $('#blade-form input[type="checkbox"]').prop('checked', false);
          for (const bay of b.bays) $('#bay-' + bay).prop('checked', true);
          $('#add-blade-config').trigger('click');
        }
      });
    }

    $('#img_url').empty();
    $('#display').trigger('click');
    for (let i = 0; i < 100 && !$('#img_url').text(); i++) await new Promise((r) => setTimeout(r, 20));
    const url = $('#img_url').text();
    if (!url) throw new Error('no URL produced');

    let visible;
    if (st.tab === 'fa') {
      visible = FA_VISIBILITY_NAMES.filter((n) => getComputedStyle(document.getElementById(VIS_IDS[n])).display !== 'none');
    }
    return { url, visible };
  }, { st: state, VIS_IDS, FA_VISIBILITY_NAMES });

  await page.close();
  if (errors.length) throw new Error(`${state.name}: page errors ${errors.join('; ')}`);
  return { name: state.name, ...result };
}

const out = [];
for (const st of STATES) {
  const r = await capture(st);
  out.push(r);
  console.log(r.name.padEnd(28), r.url.replace(/^https:\/\/[^?]+\?/, ''));
}
await browser.close();
server.close();
await writeFile(join(here, 'urls.json'), JSON.stringify(out, null, 2) + '\n');
console.log(`\nwrote ${out.length} golden URLs to golden/urls.json`);
