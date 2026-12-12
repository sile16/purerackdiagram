"use strict";

// The builder page (index.html). The form is generated from the schemas below
// and only collects state; URLs come from urlbuilder.js and port hover, share
// links and summaries from rackviewer.js.
//
// Test hooks: every control sits in an element with data-field="<tab>.<key>",
// fields that can be hidden carry data-vis="<name>" (names from
// UrlBuilder.visibleFields), and add-on card buttons carry data-card="<id>".

(function () {

  // ---------- Option labels ----------
  var LABELS = {
    '': 'Default', TRUE: 'Yes', FALSE: 'No', front: 'Front', back: 'Back', up: 'Up', down: 'Down',
    fc: 'FC', eth: 'Ethernet', bezel: 'Bezel', efm110: 'EFM-110', efm310: 'EFM-310'
  };
  function labelFor(v, overrides) {
    if (overrides && Object.prototype.hasOwnProperty.call(overrides, v)) return overrides[v];
    return Object.prototype.hasOwnProperty.call(LABELS, v) ? LABELS[v] : v;
  }
  // Show "Default / No / Yes" in that order whatever order CONFIG.js lists them in.
  function triad(values) {
    var order = ['', 'FALSE', 'TRUE'];
    return values.slice().sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
  }

  var ADDON_CARDS = [
    ['2fc', '2-port FC', 'FA-XCR4-CNTRL-FC32 2-Port'],
    ['4fc', '4-port FC', 'FA-XCR4-CNTRL-FC32 4-Port'],
    ['2ethbaset', '2-port 10GBASE-T', 'FA-CNTRL-10GBaseT 2-Port'],
    ['2eth25', '2-port 10/25G Ethernet', 'FA-XCR4-25G-iSCSI/TCP 2-Port'],
    ['2eth25roce', '2-port 10/25G RoCE', 'FA-XCR4-25G-iSCSI/ROCE 2-Port'],
    ['4eth25', '4-port 10/25G Ethernet', 'FA-25G-ETH/TCP 4-Port'],
    ['4eth25roce', '4-port 10/25G RoCE', 'FA-XCR4-25G-iSCSI/ROCE 4-Port'],
    ['2eth40', '2-port 40G Ethernet', 'FA-CNTRL-40G-iSCSI 2-Port'],
    ['2eth100', '2-port 100G Ethernet', 'FA-100G-ETH/TCP 2-Port'],
    ['2eth100roce', '2-port 100G RoCE', 'FA-XCR4-100G-iSCSI/ROCE 2-Port'],
    ['2eth200roce', '2-port 200G RoCE', 'FA-XL-200G Ethernet/RoCE 2-Port CX7'],
    ['sas', 'SAS expander', 'FA-XR2-SAS 4-Port HBA UPG']
  ];

  // ---------- Form schemas ----------
  // Field: { key, label, type: select|seg|text|static, options, labels, hint, vis, half }
  // Section: { title, fields } or { title, custom: fn(tab) }.
  function schemas() {
    return {
      fa: [
        { title: 'System', fields: [
          { key: 'model', label: 'Model', type: 'family-select', options: FA_OPTIONS.model,
            // Model picked when switching family, if the current one isn't in it.
            preferred: { X: 'fa-x70r5', XL: 'fa-xl170r5', C: 'fa-c70r5', E: 'fa-Er1b', M: 'fa-m70r2' } },
          { key: 'csize', label: '//C capacity (deprecated)', type: 'select', options: [''].concat(FA_OPTIONS.csizes), labels: { '': 'Not set' },
            vis: 'csize', hint: 'Deprecated and no longer updated. Use data packs instead.' },
          { key: 'chassis_gen', label: 'Chassis generation', type: 'seg', options: FA_OPTIONS.chassis_gen, labels: { 1: 'Gen 1', 2: 'Gen 2' }, half: true },
          { key: 'nl', label: 'No LOM', type: 'seg', options: triad(FA_OPTIONS.nl), vis: 'nl', half: true,
            hint: 'Back image without LOM ports (eth0–3). //X and //C R5 only.' }
        ] },
        { title: 'Data packs', custom: datapacksSection },
        { title: 'View', fields: [
          { key: 'face', label: 'Face', type: 'seg', options: FA_OPTIONS.face, half: true },
          { key: 'direction', label: 'Direction', type: 'seg', options: FA_OPTIONS.direction, half: true },
          { key: 'fm_label', label: 'FlashModule labels', type: 'seg', options: triad(FA_OPTIONS.fm_label), vis: 'fm_label', half: true },
          { key: 'dp_label', label: 'Data pack labels', type: 'seg', options: triad(FA_OPTIONS.dp_label), vis: 'dp_label', half: true },
          { key: 'bezel', label: 'Bezel', type: 'seg', options: triad(FA_OPTIONS.bezel), vis: 'bezel', half: true },
          { key: 'ports', label: 'Port icons', type: 'seg', options: triad(FA_OPTIONS.ports), vis: 'ports', half: true }
        ] },
        { title: 'Connectivity', note: 'Set Face to Back to choose the protocol, cards and PCI slots.', fields: [
          { key: 'protocol', label: 'Default cards', type: 'seg', options: FA_OPTIONS.protocol, vis: 'protocol' },
          { key: 'mezz', label: 'Mezzanine', type: 'seg', options: FA_OPTIONS.mezz, vis: 'mezz' },
          { key: 'dc_power', label: 'DC power', type: 'seg', options: FA_OPTIONS.dc_power, labels: { 1300: '1300 W', 2000: '2000 W' }, vis: 'dc_power' }
        ], custom: connectivityExtras },
        { title: 'Output', fields: [
          { key: 'individual', label: 'Individual components', type: 'seg', options: FA_OPTIONS.individual, labels: { '': 'No', TRUE: 'Yes' },
            hint: 'Also downloads each component as its own image.' }
        ] }
      ],
      fb: [
        { title: 'System', fields: [
          { key: '_model', label: 'Model', type: 'static', text: 'FlashBlade (Gen1)' },
          { key: 'chassis', label: 'Chassis', type: 'select', options: FB_OPTIONS.chassis },
          { key: 'blades', label: 'Blades', type: 'text',
            hint: 'Format <size>:<first>-<last>, blade numbers 0–149. Example: 17:0-14,52:15-29 is one chassis of 17 TB blades and one of 52 TB.' }
        ] },
        { title: 'View', fields: [
          { key: 'face', label: 'Face', type: 'seg', options: FB_OPTIONS.face, half: true },
          { key: 'direction', label: 'Direction', type: 'seg', options: FB_OPTIONS.direction, half: true },
          { key: 'ports', label: 'Port icons', type: 'seg', options: triad(FB_OPTIONS.ports) }
        ] },
        { title: 'Fabric modules', fields: [
          { key: 'xfm', label: 'XFM', type: 'seg', options: triad(FB_OPTIONS.xfm), half: true },
          { key: 'xfm_model', label: 'XFM model', type: 'seg', options: FB_OPTIONS.xfm_model, half: true },
          { key: 'xfm_face', label: 'XFM face', type: 'seg', options: FB_OPTIONS.xfm_face },
          { key: 'efm', label: 'EFM model', type: 'seg', options: FB_OPTIONS.efm }
        ] },
        { title: 'Output', fields: [
          { key: 'individual', label: 'Individual components', type: 'seg', options: FB_OPTIONS.individual, labels: { '': 'No', TRUE: 'Yes' },
            hint: 'Also downloads each component as its own image.' }
        ] }
      ],
      fbs: [
        { title: 'System', fields: [
          { key: 'model', label: 'Model', type: 'select', options: FBS_OPTIONS.model }
        ], custom: bladesSection },
        { title: 'View', fields: [
          { key: 'face', label: 'Face', type: 'seg', options: FBS_OPTIONS.face, half: true },
          { key: 'bezel', label: 'Bezel', type: 'seg', options: triad(FBS_OPTIONS.bezel), half: true },
          { key: 'direction', label: 'Direction', type: 'seg', options: FBS_OPTIONS.direction, half: true },
          { key: 'ports', label: 'Port icons', type: 'seg', options: triad(FBS_OPTIONS.ports), half: true }
        ] },
        { title: 'Fabric modules', fields: [
          { key: 'xfm', label: 'XFM', type: 'seg', options: triad(FBS_OPTIONS.xfm), half: true },
          { key: 'xfm_model', label: 'XFM model', type: 'seg', options: FBS_OPTIONS.xfm_model, half: true },
          { key: 'xfm_face', label: 'XFM face', type: 'seg', options: FBS_OPTIONS.xfm_face }
        ] },
        { title: 'Output', fields: [
          { key: 'individual', label: 'Individual components', type: 'seg', options: FBS_OPTIONS.individual, labels: { '': 'No', TRUE: 'Yes' },
            hint: 'Also downloads each component as its own image.' }
        ] }
      ]
    };
  }

  // ---------- State ----------
  var state = {
    tab: 'fa',
    env: 'prod',
    fa: UrlBuilder.defaults('fa'),
    fb: UrlBuilder.defaults('fb'),
    fbs: UrlBuilder.defaults('fbs')
  };
  // Advanced builder data survives switching the builder off and on again.
  var dpData = UrlBuilder.emptyDatapacksV2();
  var bladeData = UrlBuilder.emptyBladesV2();
  var current = null;     // { url, query } of the diagram on screen
  var requestId = 0;

  // ---------- DOM helpers ----------
  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    for (var k in attrs || {}) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'text') el.textContent = v;
      else if (k === 'class') el.className = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    [].concat(children || []).forEach(function (c) {
      if (c != null) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return el;
  }
  function $id(id) { return document.getElementById(id); }
  function toast(kind, text) { RackViewer.toast(kind, text); }

  function changed() {
    applyVisibility();
    renderSummary();
    syncStale();
  }

  /**
   * The toolbar acts on the diagram on screen. Once the form (or environment)
   * no longer matches it, disable the actions until the diagram is updated, so
   * a download or share link can never be for a different config than shown.
   */
  function syncStale() {
    if (!current) return;
    var stale = UrlBuilder.apiUrl(API_ENDPOINT, state.tab, state[state.tab]) !== current.url;
    $id('generate').textContent = 'Update diagram';
    $id('toolbar').classList.toggle('stale', stale);
    $id('copy-share').disabled = stale;
    ['open-viewer', 'cable-rack', 'dl-png', 'dl-vssx', 'dl-individual'].forEach(function (id) {
      var a = $id(id);
      if (stale) a.setAttribute('aria-disabled', 'true'); else a.removeAttribute('aria-disabled');
      a.tabIndex = stale ? -1 : 0;
    });
    $id('stale-hint').hidden = !stale;
    $id('port-hint').hidden = stale || $id('port-hint').classList.contains('no-ports');
  }

  // ---------- Field rendering ----------
  function selectControl(tab, f, id) {
    var sel = h('select', { class: 'select', id: id });
    var group = null;
    f.options.forEach(function (v) {
      if (UrlBuilder.isGroupHeader(v)) {
        group = h('optgroup', { label: v.replace(/:$/, '') });
        sel.appendChild(group);
        return;
      }
      (group || sel).appendChild(h('option', { value: v, text: labelFor(v, f.labels) }));
    });
    var get = f.get || function () { return state[tab][f.key]; };
    var set = f.set || function (v) { state[tab][f.key] = v; };
    sel.value = get();
    sel.addEventListener('change', function () { set(sel.value); changed(); });
    return sel;
  }

  function segControl(tab, f, labelId) {
    var seg = h('div', { class: 'seg', role: 'radiogroup', 'aria-labelledby': labelId });
    f.options.forEach(function (v) {
      var b = h('button', { type: 'button', role: 'radio', 'data-value': v, text: labelFor(v, f.labels) });
      b.addEventListener('click', function () {
        state[tab][f.key] = v;
        syncSeg(seg, v);
        changed();
      });
      seg.appendChild(b);
    });
    syncSeg(seg, state[tab][f.key]);
    seg.addEventListener('keydown', segKeys);
    return seg;
  }
  function syncSeg(seg, value) {
    [].forEach.call(seg.children, function (b) {
      var on = b.getAttribute('data-value') === value;
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
  }
  function segKeys(e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    var buttons = [].slice.call(e.currentTarget.children);
    var i = buttons.indexOf(document.activeElement);
    var next = buttons[(i + (e.key === 'ArrowRight' ? 1 : buttons.length - 1)) % buttons.length];
    next.focus();
    next.click();
    e.preventDefault();
  }

  /**
   * Family buttons (X, XL, C, E, M from the CONFIG.js group headers) plus a
   * model select listing only that family. The family is a filter only; it is
   * not sent to the API.
   */
  function familySelectEl(tab, f) {
    var families = UrlBuilder.modelFamilies(f.options);
    var family = UrlBuilder.familyOf(f.options, state[tab][f.key]) || families[0].name;
    var id = tab + '-' + f.key;
    var sel = h('select', { class: 'select', id: id });
    var seg = h('div', { class: 'seg', role: 'radiogroup', 'aria-labelledby': id + '-family-label' });

    function fill() {
      var fam = families.filter(function (x) { return x.name === family; })[0];
      sel.textContent = '';
      fam.models.forEach(function (m) { sel.appendChild(h('option', { value: m, text: m })); });
      sel.value = state[tab][f.key];
      syncSeg(seg, family);
    }
    families.forEach(function (fam) {
      seg.appendChild(h('button', { type: 'button', role: 'radio', 'data-value': fam.name, text: fam.name, title: fam.name + ' arrays',
        onclick: function () {
          family = fam.name;
          if (fam.models.indexOf(state[tab][f.key]) === -1) {
            var pick = f.preferred && f.preferred[fam.name];
            state[tab][f.key] = fam.models.indexOf(pick) !== -1 ? pick : fam.models[0];
          }
          fill();
          changed();
        } }));
    });
    seg.addEventListener('keydown', segKeys);
    sel.addEventListener('change', function () { state[tab][f.key] = sel.value; changed(); });
    fill();

    var frag = document.createDocumentFragment();
    frag.appendChild(h('div', { class: 'field', 'data-field': tab + '.family' }, [
      h('span', { class: 'field-label', id: id + '-family-label', text: 'Family' }), seg]));
    frag.appendChild(h('div', { class: 'field', 'data-field': tab + '.' + f.key }, [
      h('label', { class: 'field-label', for: id, text: f.label }), sel]));
    return frag;
  }

  function fieldEl(tab, f) {
    if (f.type === 'family-select') return familySelectEl(tab, f);
    var id = tab + '-' + f.key;
    var labelId = id + '-label';
    var control;
    if (f.type === 'select') control = selectControl(tab, f, id);
    else if (f.type === 'seg') control = segControl(tab, f, labelId);
    else if (f.type === 'static') control = h('div', { class: 'input', style: 'display:flex;align-items:center;background:var(--panel-2)', text: f.text });
    else {
      control = h('input', { class: 'input', id: id, type: 'text', value: state[tab][f.key] });
      control.addEventListener('input', function () { state[tab][f.key] = control.value; changed(); });
    }
    return h('div', { class: 'field', 'data-field': tab + '.' + f.key, 'data-vis': f.vis || null }, [
      h(f.type === 'seg' || f.type === 'static' ? 'span' : 'label', { class: 'field-label', id: labelId, for: f.type === 'seg' ? null : id, text: f.label }),
      control,
      f.hint ? h('div', { class: 'hint', text: f.hint }) : null
    ]);
  }

  function fieldsEl(tab, fields) {
    var frag = document.createDocumentFragment();
    var grid = null;
    fields.forEach(function (f) {
      var el = fieldEl(tab, f);
      // Segmented controls with 3+ options need a full row to show their labels.
      var half = f.half && !(f.type === 'seg' && f.options.length > 2);
      if (half) {
        if (!grid) { grid = h('div', { class: 'grid-2' }); frag.appendChild(grid); }
        grid.appendChild(el);
        if (grid.children.length === 2) grid = null;
      } else {
        grid = null;
        frag.appendChild(el);
      }
    });
    return frag;
  }

  function renderForms() {
    var all = schemas();
    ['fa', 'fb', 'fbs'].forEach(function (tab) {
      var panel = $id('panel-' + tab);
      all[tab].forEach(function (sec, i) {
        var section = h('section', { class: 'section' }, [
          h('h3', {}, [h('span', { class: 'num', text: String(i + 1) }), sec.title])
        ]);
        if (sec.note) section.appendChild(h('div', { class: 'hint section-note', 'data-note': tab + '.' + sec.title, text: sec.note }));
        if (sec.fields) section.appendChild(fieldsEl(tab, sec.fields));
        if (sec.custom) section.appendChild(sec.custom(tab));
        panel.appendChild(section);
      });
    });
  }

  // ---------- FlashArray: data packs ----------
  function datapacksSection() {
    var wrap = h('div');
    var text = fieldEl('fa', { key: 'datapacks', label: 'Data packs', type: 'text',
      hint: 'Format <dp>/<dp>-<dp>/<dp>: the first two are the chassis, then each shelf. Use 127 for wide DPs and 3 or 6 for SCM. ' +
            'DPs over 18 modules must be split, e.g. 10/10 or 10/14. SAS packs and shelves use decimal labels to tell them apart from DFMs.' });
    text.setAttribute('data-v1', 'datapacks');
    wrap.appendChild(text);

    var builder = h('div', { class: 'builder-box', id: 'dp-builder', hidden: true });
    builder.appendChild(h('div', { id: 'dp-shelves' }));
    builder.appendChild(h('div', { class: 'grid-2' }, [
      h('div', { class: 'field' }, [h('label', { class: 'field-label', for: 'fm-size', text: 'FM size *' }),
        h('input', { class: 'input', id: 'fm-size', list: 'fm-sizes', placeholder: 'e.g. 75TB' })]),
      h('div', { class: 'field' }, [h('label', { class: 'field-label', for: 'fm-count', text: 'FM count *' }),
        h('input', { class: 'input', id: 'fm-count', type: 'number', min: '1', value: '10' })])
    ]));
    builder.appendChild(h('datalist', { id: 'fm-sizes' }, ['750GB', '1TB', '1.1TB', '2TB', '2.2TB', '9.1TB', '18.3TB', '37.5TB', '75TB', '150TB', '1 PB', '6 PB', 'Blank']
      .map(function (v) { return h('option', { value: v }); })));
    builder.appendChild(h('div', { class: 'grid-3' }, [
      h('div', { class: 'field' }, [h('label', { class: 'field-label', for: 'dp-label', text: 'DP label' }),
        h('input', { class: 'input', id: 'dp-label', placeholder: 'Auto' })]),
      h('div', { class: 'field' }, [h('label', { class: 'field-label', for: 'fm-type', text: 'FM type' }),
        h('select', { class: 'select', id: 'fm-type' }, [['', 'Auto'], ['nvme', 'nvme'], ['nvme-qlc', 'nvme-qlc'], ['scm', 'scm'], ['blank', 'blank']]
          .map(function (o) { return h('option', { value: o[0], text: o[1] }); }))]),
      h('div', { class: 'field' }, [h('label', { class: 'field-label', for: 'first-slot', text: 'First slot' }),
        h('input', { class: 'input', id: 'first-slot', type: 'number', placeholder: 'Auto' })])
    ]));
    builder.appendChild(h('div', { class: 'field' }, [h('label', { class: 'field-label', for: 'target-shelf', text: 'Add to' }),
      h('select', { class: 'select', id: 'target-shelf' })]));
    builder.appendChild(h('div', { class: 'btn-row' }, [
      h('button', { type: 'button', class: 'btn small primary', id: 'add-datapack', text: 'Add data pack', onclick: addDatapack }),
      h('button', { type: 'button', class: 'btn small', id: 'add-shelf', text: 'Add shelf', onclick: addShelf }),
      h('label', { class: 'inline-check' }, [h('input', { type: 'checkbox', id: 'auto-update', checked: true }), 'Update diagram automatically'])
    ]));
    wrap.appendChild(builder);

    wrap.appendChild(h('div', { class: 'btn-row', style: 'margin-bottom:10px' }, [
      h('button', { type: 'button', class: 'btn small', id: 'toggle-datapacks-v2', text: 'Advanced data pack builder', onclick: toggleDatapacksV2 }),
      h('button', { type: 'button', class: 'btn small ghost', id: 'datapack-chart', text: 'Data pack chart', onclick: openDatapackChart })
    ]));
    return wrap;
  }

  function toggleDatapacksV2() {
    var on = !state.fa.datapacksv2;
    state.fa.datapacksv2 = on ? dpData : null;
    $id('dp-builder').hidden = !on;
    $id('toggle-datapacks-v2').textContent = on ? 'Use simple data packs field' : 'Advanced data pack builder';
    renderShelves();
    changed();
    if (on) autoUpdate('auto-update');
  }

  function shelfName(i) { return i === 0 ? 'Chassis' : 'Shelf ' + (i - 1); }

  function renderShelves() {
    var box = $id('dp-shelves');
    box.textContent = '';
    dpData.forEach(function (shelf, i) {
      var g = h('div', { class: 'builder-group' }, [h('h4', {}, [shelfName(i),
        i > 0 ? h('button', { type: 'button', class: 'btn small ghost', text: 'Remove shelf', onclick: function () { removeShelf(i); } }) : null])]);
      if (!shelf.datapacks.length) g.appendChild(h('p', { class: 'builder-empty', text: 'No data packs' }));
      shelf.datapacks.forEach(function (dp, j) {
        var label = (dp.dp_label ? dp.dp_label + ' – ' : '') + dp.fm_count + ' × ' + dp.fm_size + ' (' + (dp.fm_type || 'auto') + ')' +
          (dp.first_slot ? ', slot ' + dp.first_slot : '');
        g.appendChild(h('div', { class: 'builder-item' }, [h('span', { text: label }),
          h('button', { type: 'button', class: 'btn small ghost', 'aria-label': 'Remove data pack', text: '✕', onclick: function () { removeDatapack(i, j); } })]));
      });
      box.appendChild(g);
    });
    var target = $id('target-shelf');
    var keep = target.value;
    target.textContent = '';
    dpData.forEach(function (_, i) { target.appendChild(h('option', { value: String(i), text: shelfName(i) })); });
    target.value = keep && Number(keep) < dpData.length ? keep : String(dpData.length - 1);
  }

  function addDatapack() {
    var fmSize = $id('fm-size').value.trim();
    var fmCount = parseInt($id('fm-count').value, 10);
    if (!fmSize || !fmCount) { toast('error', 'Enter an FM size and FM count.'); return; }
    // Key order matters: it is part of the encoded URL.
    var dp = { fm_size: fmSize, fm_count: fmCount };
    var label = $id('dp-label').value.trim();
    if (label) dp.dp_label = $id('dp-label').value;
    var type = $id('fm-type').value;
    if (type) dp.fm_type = type;
    var slot = $id('first-slot').value;
    if (slot) dp.first_slot = parseInt(slot, 10);
    dpData[parseInt($id('target-shelf').value, 10)].datapacks.push(dp);
    $id('dp-label').value = '';
    $id('fm-size').value = '';
    $id('fm-count').value = '10';
    $id('first-slot').value = '';
    dpChanged();
  }
  function addShelf() {
    dpData.push({ datapacks: [] });
    renderShelves();
    $id('target-shelf').value = String(dpData.length - 1);
    dpChanged();
  }
  function removeShelf(i) {
    dpData.splice(i, 1);
    renderShelves();
    $id('target-shelf').value = String(dpData.length - 1);
    dpChanged();
  }
  function removeDatapack(i, j) {
    dpData[i].datapacks.splice(j, 1);
    dpChanged();
  }
  function dpChanged() {
    renderShelves();
    changed();
    autoUpdate('auto-update');
  }

  function autoUpdate(checkboxId) {
    if ($id(checkboxId).checked) generate();
  }

  // ---------- FlashArray: cards and PCI ----------
  function connectivityExtras() {
    var frag = document.createDocumentFragment();
    var picker = h('div', { class: 'card-picker' }, ADDON_CARDS.map(function (c) {
      return h('button', { type: 'button', 'data-card': c[0], title: 'Add ' + c[1], onclick: function () { addCard(c[0]); } },
        [h('span', { class: 'plus', text: '+' }), h('span', { class: 'card-text' }, [h('span', { text: c[1] }), h('span', { class: 'sku', text: c[2] })])]);
    }));
    frag.appendChild(h('div', { class: 'field', 'data-field': 'fa.addoncards', 'data-vis': 'addoncards' }, [
      h('span', { class: 'field-label', text: 'Add-on cards' }),
      h('div', { class: 'hint', text: 'Added in order, on top of the cards this model ships with.' }),
      h('div', { class: 'chips added-cards', id: 'added-cards' }),
      picker
    ]));

    var slots = h('div', { class: 'grid-3' });
    for (var i = 0; i < 9; i++) {
      var id = 'fa-pci' + i;
      // PCI values live in state.fa.pci[], not state.fa.pciN.
      var sel = selectControl('fa', {
        key: 'pci' + i, type: 'select', options: [''].concat(FA_OPTIONS.addoncards),
        get: (function (slot) { return function () { return state.fa.pci[slot]; }; })(i),
        set: (function (slot) { return function (v) { state.fa.pci[slot] = v; }; })(i)
      }, id);
      slots.appendChild(h('div', { class: 'field', 'data-field': 'fa.pci' + i, 'data-vis': i >= 4 ? 'pci' + i : null }, [
        h('label', { class: 'field-label', for: id, text: 'Slot ' + i }), sel]));
    }
    frag.appendChild(h('div', { class: 'field', 'data-vis': 'pci' }, [
      h('span', { class: 'field-label', text: 'PCI slot overrides' }),
      h('div', { class: 'hint', text: 'Overrides the default and add-on cards in that slot.' }),
      slots
    ]));
    return frag;
  }

  function cardList() { return state.fa.addoncards ? state.fa.addoncards.split(',') : []; }
  function addCard(id) {
    state.fa.addoncards = cardList().concat(id).join(',');
    renderCards();
    changed();
  }
  function removeCard(i) {
    var list = cardList();
    list.splice(i, 1);
    state.fa.addoncards = list.join(',');
    renderCards();
    changed();
  }
  function renderCards() {
    var box = $id('added-cards');
    box.textContent = '';
    var list = cardList();
    if (!list.length) box.appendChild(h('span', { class: 'hint', text: 'None added' }));
    list.forEach(function (id, i) {
      box.appendChild(h('span', { class: 'chip' }, [id,
        h('button', { type: 'button', 'aria-label': 'Remove ' + id, text: '×', onclick: function () { removeCard(i); } })]));
    });
    if (list.length > 1) {
      box.appendChild(h('button', { type: 'button', class: 'btn small ghost', text: 'Clear', onclick: function () {
        state.fa.addoncards = ''; renderCards(); changed();
      } }));
    }
  }

  // ---------- FlashBlade //S //E: blades ----------
  function bladesSection() {
    var wrap = h('div');
    var simple = fieldsEl('fbs', [
      { key: 'blades', label: 'Blades', type: 'text', hint: 'Number of blades, 0–100.' },
      { key: 'dfm_size', label: 'DFM size (TB)', type: 'select', options: FBS_OPTIONS.dfm_size, half: true },
      { key: 'dfm_count', label: 'DFMs per blade', type: 'seg', options: FBS_OPTIONS.dfm_count, half: true }
    ]);
    [].forEach.call(simple.querySelectorAll('[data-field]'), function (el) { el.setAttribute('data-v1', 'blades'); });
    wrap.appendChild(simple);

    var builder = h('div', { class: 'builder-box', id: 'blade-builder', hidden: true });
    builder.appendChild(h('p', { class: 'hint', style: 'margin:0 0 8px', text: 'Each chassis has up to 10 blade slots.' }));
    builder.appendChild(h('div', { id: 'blade-chassis' }));
    builder.appendChild(h('div', { class: 'grid-2' }, [
      h('div', { class: 'field' }, [h('label', { class: 'field-label', for: 'fm-size-blade', text: 'FM size *' }),
        h('input', { class: 'input', id: 'fm-size-blade', list: 'fm-sizes-blade', placeholder: 'e.g. 48TB' })]),
      h('div', { class: 'field' }, [h('label', { class: 'field-label', for: 'blade-count', text: 'Blade count *' }),
        h('input', { class: 'input', id: 'blade-count', type: 'number', min: '1', value: '1' })])
    ]));
    builder.appendChild(h('datalist', { id: 'fm-sizes-blade' }, ['24TB', '37.5TB', '48TB', '75TB', '150TB']
      .map(function (v) { return h('option', { value: v }); })));
    builder.appendChild(h('div', { class: 'grid-2' }, [
      h('div', { class: 'field' }, [h('span', { class: 'field-label', text: 'FM bays *' }),
        h('div', { class: 'checks' }, [1, 2, 3, 4].map(function (n) {
          return h('label', {}, [h('input', { type: 'checkbox', id: 'bay-' + n, value: String(n) }), 'Bay ' + n]);
        }))]),
      h('div', { class: 'field' }, [h('label', { class: 'field-label', for: 'first-slot-blade', text: 'First slot' }),
        h('input', { class: 'input', id: 'first-slot-blade', type: 'number', min: '1', max: '10', value: '1' })])
    ]));
    builder.appendChild(h('div', { class: 'field' }, [h('label', { class: 'field-label', for: 'target-chassis', text: 'Add to' }),
      h('select', { class: 'select', id: 'target-chassis' })]));
    builder.appendChild(h('div', { class: 'btn-row' }, [
      h('button', { type: 'button', class: 'btn small primary', id: 'add-blade-config', text: 'Add blades', onclick: addBlades }),
      h('button', { type: 'button', class: 'btn small', id: 'add-chassis', text: 'Add chassis', onclick: addChassis }),
      h('label', { class: 'inline-check' }, [h('input', { type: 'checkbox', id: 'auto-update-blades', checked: true }), 'Update diagram automatically'])
    ]));
    wrap.appendChild(builder);
    wrap.appendChild(h('div', { class: 'btn-row', style: 'margin-bottom:10px' }, [
      h('button', { type: 'button', class: 'btn small', id: 'toggle-blades-v2', text: 'Advanced blade builder', onclick: toggleBladesV2 })
    ]));
    return wrap;
  }

  function toggleBladesV2() {
    var on = !state.fbs.bladesv2;
    state.fbs.bladesv2 = on ? bladeData : null;
    $id('blade-builder').hidden = !on;
    $id('toggle-blades-v2').textContent = on ? 'Use simple blade fields' : 'Advanced blade builder';
    renderChassis();
    changed();
    if (on) autoUpdate('auto-update-blades');
  }

  function renderChassis() {
    var box = $id('blade-chassis');
    box.textContent = '';
    bladeData.forEach(function (ch, i) {
      var g = h('div', { class: 'builder-group' }, [h('h4', {}, ['Chassis ' + i,
        i > 0 ? h('button', { type: 'button', class: 'btn small ghost', text: 'Remove chassis', onclick: function () { removeChassis(i); } }) : null])]);
      if (!ch.blades.length) g.appendChild(h('p', { class: 'builder-empty', text: 'No blades' }));
      ch.blades.forEach(function (b, j) {
        g.appendChild(h('div', { class: 'builder-item' }, [
          h('span', { text: b.blade_count + ' × ' + b.fm_size + ', bays ' + b.bays.join(', ') + ', from slot ' + b.first_slot }),
          h('button', { type: 'button', class: 'btn small ghost', 'aria-label': 'Remove blades', text: '✕', onclick: function () { removeBlades(i, j); } })]));
      });
      box.appendChild(g);
    });
    var target = $id('target-chassis');
    var keep = target.value;
    target.textContent = '';
    bladeData.forEach(function (_, i) { target.appendChild(h('option', { value: String(i), text: 'Chassis ' + i })); });
    target.value = keep && Number(keep) < bladeData.length ? keep : String(bladeData.length - 1);
  }

  function addBlades() {
    var fmSize = $id('fm-size-blade').value.trim();
    var count = parseInt($id('blade-count').value, 10);
    var first = parseInt($id('first-slot-blade').value, 10);
    var bays = [1, 2, 3, 4].filter(function (n) { return $id('bay-' + n).checked; });
    if (!fmSize) { toast('error', 'Enter an FM size.'); return; }
    if (!bays.length) { toast('error', 'Select at least one bay.'); return; }
    if (isNaN(count) || count < 1) { toast('error', 'Blade count must be at least 1.'); return; }
    if (isNaN(first) || first < 1 || first > 10) { toast('error', 'First slot must be between 1 and 10.'); return; }
    // Key order matters: it is part of the encoded URL.
    bladeData[parseInt($id('target-chassis').value, 10)].blades.push(
      { bays: bays, fm_size: fmSize, blade_count: count, first_slot: first, blade_model: 'fb-s200r2' });
    $id('fm-size-blade').value = '';
    $id('blade-count').value = '1';
    $id('first-slot-blade').value = '1';
    [1, 2, 3, 4].forEach(function (n) { $id('bay-' + n).checked = false; });
    bladesChanged();
  }
  function addChassis() {
    bladeData.push({ gen: '1', blades: [] });
    renderChassis();
    $id('target-chassis').value = String(bladeData.length - 1);
    bladesChanged();
  }
  function removeChassis(i) {
    bladeData.splice(i, 1);
    renderChassis();
    $id('target-chassis').value = String(bladeData.length - 1);
    bladesChanged();
  }
  function removeBlades(i, j) {
    bladeData[i].blades.splice(j, 1);
    bladesChanged();
  }
  function bladesChanged() {
    renderChassis();
    changed();
    autoUpdate('auto-update-blades');
  }

  // ---------- Visibility ----------
  function applyVisibility() {
    var fa = new Set(UrlBuilder.visibleFields(state.fa));
    [].forEach.call(document.querySelectorAll('#panel-fa [data-vis]'), function (el) {
      el.hidden = !fa.has(el.getAttribute('data-vis'));
    });
    [].forEach.call(document.querySelectorAll('#panel-fa [data-v1]'), function (el) { el.hidden = !!state.fa.datapacksv2; });
    [].forEach.call(document.querySelectorAll('#panel-fbs [data-v1]'), function (el) { el.hidden = !!state.fbs.bladesv2; });
    var note = document.querySelector('[data-note="fa.Connectivity"]');
    if (note) note.hidden = state.fa.face !== 'front';
    // A grid row whose fields are all hidden takes no space.
    [].forEach.call(document.querySelectorAll('.left .grid-2'), function (g) {
      g.hidden = [].every.call(g.children, function (c) { return c.hidden; });
    });
  }

  // ---------- Tabs and environment ----------
  function selectTab(tab, focus) {
    state.tab = tab;
    [].forEach.call(document.querySelectorAll('#product-tabs .tab'), function (t) {
      var on = t.getAttribute('data-tab') === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
      $id('panel-' + t.getAttribute('data-tab')).hidden = !on;
    });
    changed();
  }

  function setEnv(env) {
    state.env = env;
    API_ENDPOINT = env === 'staging' ? API_ENDPOINT_STAGING : API_ENDPOINT_PROD;
    [].forEach.call($id('env-seg').children, function (b) {
      b.setAttribute('aria-checked', b.getAttribute('data-env') === env ? 'true' : 'false');
    });
    syncStale();
  }

  function renderSummary() {
    RackViewer.renderSummary($id('summary'), new URLSearchParams(UrlBuilder.query(state.tab, state[state.tab])));
  }

  // ---------- Generate ----------
  function setStage(mode, message) {
    $id('stage-empty').hidden = mode !== 'empty';
    $id('stage-error').hidden = mode !== 'error';
    $id('rack-wrap').hidden = mode !== 'image';
    if (mode === 'error') $id('stage-error').textContent = message;
  }

  function setLink(id, href) {
    var a = $id(id);
    a.href = href;
    a.textContent = href;
  }

  async function generate() {
    var tab = state.tab;
    var url = UrlBuilder.apiUrl(API_ENDPOINT, tab, state[tab]);
    var id = ++requestId;
    var shareUrl = RackViewer.shareUrl(url, API_ENDPOINT, state.env);
    var individual = !!state[tab].individual;

    current = { url: url, share: shareUrl };
    syncStale();
    $id('stage-loading').hidden = false;
    $id('generate').disabled = true;

    setLink('img_url', url);
    setLink('visio_url', url + '&vssx=True');
    setLink('share_url', shareUrl);
    $id('dl-png').href = url;
    $id('dl-vssx').href = url + '&vssx=True';
    $id('open-viewer').href = shareUrl;
    // Cable Diagram reads the system from the production API only.
    $id('cable-rack').href = CABLE_DIAGRAM_URL + '#prd=' + encodeURIComponent(url);
    $id('cable-rack').hidden = state.env === 'staging';
    $id('dl-individual').href = url;
    $id('dl-individual').hidden = !individual;
    $id('links-details').hidden = false;

    function done() {
      $id('stage-loading').hidden = true;
      $id('generate').disabled = false;
    }
    // Any failure: show it and clear everything that described the previous diagram.
    function fail(message) {
      RackViewer.renderPorts($($id('rack-wrap')), $id('rack-img'), []);
      setStage('error', message);
      $id('toolbar-actions').hidden = true;
      $id('port-hint').classList.add('no-ports');
      syncStale();
      $id('ports-details').hidden = true;
      $id('json-details').hidden = true;
      done();
    }

    var diagram;
    try {
      diagram = await RackViewer.fetchDiagram(url.replace('&individual', '') + '&json=True');
    } catch (e) {
      diagram = { error: e.message };
    }
    if (id !== requestId) return;
    if (diagram.error) { fail(diagram.error); return; }

    var src;
    try {
      src = await RackViewer.imageSrc(diagram);
    } catch (e) {
      if (id === requestId) fail(e.message);
      return;
    }
    delete diagram.image;
    if (id !== requestId) { RackViewer.releaseImageSrc(src); return; }

    var img = $id('rack-img');
    var previous = img.getAttribute('src');
    img.onload = function () {
      if (id !== requestId) return;
      if (previous && previous !== src) RackViewer.releaseImageSrc(previous);
      setStage('image');
      RackViewer.renderPorts($($id('rack-wrap')), img, diagram.ports);
      done();
      if (individual) setTimeout(function () { location.href = url; }, 100);
    };
    img.onerror = function () {
      if (id !== requestId) return;
      fail('The diagram image could not be loaded.');
    };
    img.src = src;

    var ports = diagram.ports || [];
    $id('toolbar-actions').hidden = false;
    // With no ports (front views) there is nothing to hover, so no hint.
    $id('port-hint').classList.toggle('no-ports', !ports.length);
    syncStale();
    RackViewer.renderPortTable($id('port-rows'), ports);
    $id('port-count').textContent = ports.length;
    $id('ports-details').hidden = !ports.length;
    $id('img_info').textContent = JSON.stringify(diagram, null, 2);
    $id('json-details').hidden = false;
  }

  // ---------- Share and copy ----------
  async function copyShare() {
    if (!current) return;
    var btn = $id('copy-share');
    if (await RackViewer.copyText(current.share)) {
      btn.classList.remove('primary');
      btn.classList.add('success');
      btn.textContent = '✓ Copied!';
      toast('success', 'Share link copied. Anyone with it can view this diagram with port details.');
      clearTimeout(copyShare.timer);
      copyShare.timer = setTimeout(function () {
        btn.classList.remove('success');
        btn.classList.add('primary');
        btn.textContent = 'Copy share link';
      }, 2500);
    }
  }

  // ---------- Data pack chart ----------
  var chartData = null;
  async function openDatapackChart() {
    if (!chartData) {
      try {
        var tuple = new jsyaml.Type('tag:yaml.org,2002:python/tuple', { kind: 'sequence', construct: function (d) { return d; } });
        var data = jsyaml.load(await (await fetch('config.yaml')).text(), { schema: jsyaml.DEFAULT_SCHEMA.extend([tuple]) });
        var rows = function (dict) { return Object.keys(dict).map(function (k) { return dict[k].concat(k); }); };
        chartData = {
          Chassis: rows(data.chassis_dp_size_lookup).concat(rows(data.qlc_chassis_dp_size_lookup)),
          Shelf: rows(data.shelf_dp_size_lookup).concat(rows(data.qlc_shelf_dp_size_lookup))
        };
      } catch (e) {
        toast('error', 'Could not load the data pack chart.');
        return;
      }
    }
    var where = 'Chassis';
    var category = 'nvme';
    var categories = ['nvme', 'scm', 'nvme-qlc', 'sas', 'blank'];
    var body = h('div', { class: 'modal-body' });
    var whereTabs = h('div', { class: 'tabs', role: 'tablist', style: 'padding-left:0' });
    var catSeg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Module type', style: 'margin:10px 0' });

    function draw() {
      [].forEach.call(whereTabs.children, function (t) { t.setAttribute('aria-selected', t.textContent.indexOf(where) === 0 ? 'true' : 'false'); });
      syncSeg(catSeg, category);
      var list = chartData[where].filter(function (r) { return r[1] === category; });
      var tbody = h('tbody', {}, list.map(function (r) {
        return h('tr', {}, [r[4], r[2], r[0], r[3]].map(function (v) { return h('td', { text: String(v) }); }));
      }));
      var cols = ['DP size (TB)', 'Module count', 'Module size', 'DP label'];
      var table = h('table', { class: 'data' }, [h('thead', {}, [h('tr', {}, cols.map(function (c, i) {
        return h('th', { class: 'sortable', title: 'Sort', text: c, onclick: function () { sortTable(table, i); } });
      }))]), tbody]);
      var old = body.querySelector('table, .builder-empty');
      if (old) old.remove();
      body.appendChild(list.length ? table : h('p', { class: 'builder-empty', text: 'No data packs of this type.' }));
    }
    ['Chassis', 'Shelf'].forEach(function (w) {
      whereTabs.appendChild(h('button', { type: 'button', class: 'tab', role: 'tab', text: w + ' data packs', onclick: function () { where = w; draw(); } }));
    });
    categories.forEach(function (c) {
      catSeg.appendChild(h('button', { type: 'button', role: 'radio', 'data-value': c, text: c, onclick: function () { category = c; draw(); } }));
    });
    body.appendChild(whereTabs);
    body.appendChild(catSeg);
    draw();
    RackViewer.modal('Data pack chart', body);
  }

  function sortTable(table, col) {
    var th = table.tHead.rows[0].cells[col];
    var asc = th.getAttribute('data-sort') !== 'asc';
    [].forEach.call(table.tHead.rows[0].cells, function (c) { c.removeAttribute('data-sort'); c.textContent = c.textContent.replace(/ [↑↓]$/, ''); });
    th.setAttribute('data-sort', asc ? 'asc' : 'desc');
    th.textContent += asc ? ' ↑' : ' ↓';
    var rows = [].slice.call(table.tBodies[0].rows);
    rows.sort(function (a, b) {
      var x = parseFloat(a.cells[col].textContent), y = parseFloat(b.cells[col].textContent);
      if (isNaN(x) || isNaN(y)) return 0;
      return asc ? x - y : y - x;
    });
    rows.forEach(function (r) { table.tBodies[0].appendChild(r); });
  }

  // ---------- Start ----------
  document.addEventListener('DOMContentLoaded', function () {
    renderForms();
    renderCards();
    renderShelves();
    renderChassis();

    [].forEach.call(document.querySelectorAll('#product-tabs .tab'), function (t) {
      t.addEventListener('click', function () { selectTab(t.getAttribute('data-tab')); });
    });
    $id('product-tabs').addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      var tabs = ['fa', 'fb', 'fbs'];
      var i = tabs.indexOf(state.tab);
      selectTab(tabs[(i + (e.key === 'ArrowRight' ? 1 : 2)) % 3], true);
    });
    [].forEach.call($id('env-seg').children, function (b) {
      b.addEventListener('click', function () { setEnv(b.getAttribute('data-env')); });
    });

    $id('generate').addEventListener('click', generate);
    $id('copy-share').addEventListener('click', copyShare);
    [].forEach.call(document.querySelectorAll('[data-copy]'), function (b) {
      b.addEventListener('click', async function () {
        if (await RackViewer.copyText($id(b.getAttribute('data-copy')).textContent)) toast('success', 'Copied to clipboard.');
      });
    });
    var mac = /Mac|iPhone|iPad/.test(navigator.platform);
    $id('generate').title = 'Generate the diagram (' + (mac ? '⌘' : 'Ctrl') + '+Enter)';
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !$id('generate').disabled) { e.preventDefault(); generate(); }
    });

    selectTab('fa');
    setEnv('prod');
  });
})();
