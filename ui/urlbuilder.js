"use strict";

// Builds purerackdiagram API query strings from a plain form state, and decides
// which FlashArray fields the form shows. No DOM access: the builder page
// (builder.js) collects state from the form, and ui/tests checks these
// functions against URLs recorded from the pre-revamp builder
// (ui/tests/golden/urls.json).
//
// The output must stay byte-for-byte compatible with the old builder,
// including its quirks: parameters are appended in a fixed order, values are
// not URL-encoded (except datapacksv2 / bladesv2), "individual" is a bare
// flag, and fields hidden in the form still send their values.
var UrlBuilder = (function () {

  var FA_DEFAULTS = {
    model: 'fa-x70r5',
    protocol: 'fc',
    face: 'front',
    datapacks: '366',
    datapacksv2: null,
    csize: '',
    bezel: '',
    direction: '',
    fm_label: 'TRUE',
    dp_label: 'TRUE',
    dc_power: '',
    addoncards: '',
    pci: ['', '', '', '', '', '', '', '', ''],
    ports: '',
    mezz: '',
    individual: '',
    chassis_gen: '',
    nl: ''
  };

  var FB_DEFAULTS = {
    chassis: '1',
    face: 'front',
    blades: '17:0-14,52:15-129',
    direction: 'up',
    xfm: '',
    efm: '',
    xfm_face: '',
    ports: '',
    xfm_model: '',
    individual: ''
  };

  var FBS_DEFAULTS = {
    model: 'fb-s200r2',
    face: 'front',
    blades: '18',
    bladesv2: null,
    dfm_count: '1',
    dfm_size: '24',
    direction: '',
    xfm: '',
    xfm_face: '',
    bezel: 'FALSE',
    ports: '',
    xfm_model: '',
    individual: ''
  };

  /** Empty advanced-builder data, as the builders start. */
  function emptyDatapacksV2() { return [{ datapacks: [] }]; }
  function emptyBladesV2() { return [{ gen: '1', blades: [] }]; }

  /** Header entries in CONFIG.js option lists ("X Arrays:", "Current Sizes:") label groups; they are not values. */
  function isGroupHeader(value) {
    return typeof value === 'string' && /:$/.test(value);
  }

  function jsonUrl() {
    // A global in the browser (CDN script); tests set globalThis.JsonURL.
    if (typeof JsonURL !== 'undefined') return JsonURL;
    throw new Error('jsonurl library not loaded');
  }

  function opt(name, value) {
    return value ? '&' + name + '=' + value : '';
  }

  function faQuery(s) {
    var q = 'model=' + s.model + '&protocol=' + s.protocol + '&face=' + s.face;
    if (s.datapacksv2) {
      q += '&datapacksv2=' + encodeURIComponent(jsonUrl().stringify(s.datapacksv2));
    } else {
      q += '&datapacks=' + s.datapacks;
    }
    q += opt('bezel', s.bezel);
    q += opt('direction', s.direction);
    q += opt('fm_label', s.fm_label);
    q += opt('dp_label', s.dp_label);
    q += opt('dc_power', s.dc_power);
    q += opt('addoncards', s.addoncards);
    if (s.csize && !isGroupHeader(s.csize)) q += '&csize=' + s.csize;
    for (var i = 0; i < s.pci.length; i++) q += opt('pci' + i, s.pci[i]);
    q += opt('ports', s.ports);
    q += opt('mezz', s.mezz);
    if (s.individual) q += '&individual';
    q += opt('chassis_gen', s.chassis_gen);
    q += opt('nl', s.nl);
    return q;
  }

  function fbQuery(s) {
    var q = 'model=fb&chassis=' + s.chassis + '&face=' + s.face + '&blades=' + s.blades;
    q += opt('direction', s.direction);
    q += opt('xfm', s.xfm);
    q += opt('efm', s.efm);
    q += opt('xfm_face', s.xfm_face);
    q += opt('ports', s.ports);
    q += opt('xfm_model', s.xfm_model);
    if (s.individual) q += '&individual';
    return q;
  }

  function fbsQuery(s) {
    var q = 'model=' + s.model + '&face=' + s.face;
    if (s.bladesv2) {
      q += '&bladesv2=' + encodeURIComponent(jsonUrl().stringify(s.bladesv2));
    } else {
      q += '&no_of_blades=' + s.blades;
    }
    q += '&no_of_drives_per_blade=' + s.dfm_count + '&drive_size=' + s.dfm_size;
    q += opt('direction', s.direction);
    q += opt('xfm', s.xfm);
    q += opt('xfm_face', s.xfm_face);
    q += opt('bezel', s.bezel);
    q += opt('ports', s.ports);
    q += opt('xfm_model', s.xfm_model);
    if (s.individual) q += '&individual';
    return q;
  }

  /** Query string (no leading "?") for one product tab's state. */
  function query(tab, state) {
    if (tab === 'fa') return faQuery(state);
    if (tab === 'fb') return fbQuery(state);
    if (tab === 'fbs') return fbsQuery(state);
    throw new Error('unknown tab ' + tab);
  }

  /** Full API URL. endpoint ends with "?" as in CONFIG.js. */
  function apiUrl(endpoint, tab, state) {
    return endpoint + query(tab, state);
  }

  /**
   * Which optional FlashArray fields are shown, by name. Mirrors the old
   * show_hide_fields() exactly, including its case-sensitive "e" test (so
   * fa-Er1b keeps the mezz field). pci4..pci8 only matter while "pci" is shown.
   */
  function visibleFields(s) {
    var v = {};
    var model = s.model;
    if (model.indexOf('fa-c') !== -1) {
      v.csize = true;
    }
    if (s.face === 'front') {
      v.fm_label = v.dp_label = v.bezel = true;
    } else {
      // The old code hid mezz for //C, but the back-face branch always showed it
      // again; only the XL / r4 / "e" rules below hide it on the back.
      v.dc_power = v.nl = v.protocol = v.addoncards = v.pci = v.ports = v.mezz = true;
      if (model.indexOf('fa-xl') !== -1) {
        v.mezz = false;
        v.pci4 = v.pci5 = v.pci6 = v.pci7 = v.pci8 = true;
      } else if (model.indexOf('r4') !== -1 || model.indexOf('e') !== -1) {
        v.mezz = false;
        v.pci4 = true;
      }
    }
    return Object.keys(v).filter(function (k) { return v[k]; });
  }

  /**
   * Split a CONFIG.js model list into its families using the group headers
   * ("X Arrays:" -> "X"). Returns [{ name, models: [...] }] in list order.
   */
  function modelFamilies(list) {
    var families = [];
    list.forEach(function (v) {
      if (isGroupHeader(v)) families.push({ name: v.replace(/( Arrays)?:$/, ''), models: [] });
      else if (families.length) families[families.length - 1].models.push(v);
      else families.push({ name: '', models: [v] });
    });
    return families;
  }

  /** Name of the family a model belongs to, or null. */
  function familyOf(list, model) {
    var fams = modelFamilies(list);
    for (var i = 0; i < fams.length; i++) if (fams[i].models.indexOf(model) !== -1) return fams[i].name;
    return null;
  }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function defaults(tab) {
    return clone(tab === 'fa' ? FA_DEFAULTS : tab === 'fb' ? FB_DEFAULTS : FBS_DEFAULTS);
  }

  var api = {
    defaults: defaults,
    query: query,
    apiUrl: apiUrl,
    visibleFields: visibleFields,
    isGroupHeader: isGroupHeader,
    emptyDatapacksV2: emptyDatapacksV2,
    emptyBladesV2: emptyBladesV2,
    modelFamilies: modelFamilies,
    familyOf: familyOf
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  return api;
})();
