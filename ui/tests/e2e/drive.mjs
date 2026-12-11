// Drives the new builder through an abstract golden state (golden/states.mjs)
// using its real controls, the way a user would.
export async function setField(page, field, value) {
  if (field === 'fa.model') {
    // The model list only shows one family at a time: pick the family first.
    const family = await page.evaluate((m) => UrlBuilder.familyOf(FA_OPTIONS.model, m), value);
    await page.locator(`[data-field="fa.family"] [data-value="${family}"]`).click();
  }
  const wrap = page.locator(`[data-field="${field}"]`);
  if (await wrap.locator('select').count()) return wrap.locator('select').selectOption(String(value));
  if (await wrap.locator('.seg').count()) return wrap.locator(`.seg [data-value="${value}"]`).click();
  return wrap.locator('input').fill(String(value));
}

export async function applyState(page, st) {
  if (st.env === 'staging') await page.locator('#env-seg [data-env="staging"]').click();
  await page.locator(`#product-tabs [data-tab="${st.tab}"]`).click();
  for (const [k, v] of Object.entries(st.fields ?? {})) await setField(page, `${st.tab}.${k}`, v);
  for (const card of st.addoncards ?? []) await page.locator(`[data-card="${card}"]`).click();
  for (const [slot, card] of Object.entries(st.pci ?? {})) await setField(page, `fa.pci${slot}`, card);

  if (st.datapacksv2) {
    await page.locator('#toggle-datapacks-v2').click();
    await page.locator('#auto-update').uncheck();
    for (let i = 1; i < st.datapacksv2.length; i++) await page.locator('#add-shelf').click();
    for (const [i, shelf] of st.datapacksv2.entries()) {
      for (const dp of shelf.datapacks) {
        await page.locator('#target-shelf').selectOption(String(i));
        await page.locator('#fm-size').fill(dp.fm_size);
        await page.locator('#fm-count').fill(String(dp.fm_count));
        await page.locator('#dp-label').fill(dp.dp_label ?? '');
        await page.locator('#fm-type').selectOption(dp.fm_type ?? '');
        await page.locator('#first-slot').fill(dp.first_slot ? String(dp.first_slot) : '');
        await page.locator('#add-datapack').click();
      }
    }
  }
  if (st.bladesv2) {
    await page.locator('#toggle-blades-v2').click();
    await page.locator('#auto-update-blades').uncheck();
    for (let i = 1; i < st.bladesv2.length; i++) await page.locator('#add-chassis').click();
    for (const [i, chassis] of st.bladesv2.entries()) {
      for (const b of chassis.blades) {
        await page.locator('#target-chassis').selectOption(String(i));
        await page.locator('#fm-size-blade').fill(b.fm_size);
        await page.locator('#blade-count').fill(String(b.blade_count));
        await page.locator('#first-slot-blade').fill(String(b.first_slot));
        for (const bay of b.bays) await page.locator(`#bay-${bay}`).check();
        await page.locator('#add-blade-config').click();
      }
    }
  }
}

/** Names of FA fields currently shown (data-vis), as the golden visibility records them. */
export function visibleFaFields(page) {
  return page.$$eval('#panel-fa [data-vis]', (els) => els.filter((e) => e.checkVisibility()).map((e) => e.getAttribute('data-vis')));
}
