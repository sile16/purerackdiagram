// The configuration matrix for the URL golden tests.
//
// Each state is an abstract description of the builder form:
//   tab:     'fa' | 'fb' | 'fbs'
//   env:     'staging' to select the staging API (default prod)
//   fields:  option values by CONFIG.js key, applied in order (model before face)
//   addoncards:   add-on card quick buttons clicked, in order (FA)
//   pci:          { slotIndex: card } PCI slot overrides (FA)
//   datapacksv2:  shelves built with the advanced datapack builder (FA), or [] for "builder on, nothing added"
//   bladesv2:     chassis built with the advanced blade builder (FBS)
//
// golden/capture.mjs drives the pre-revamp builder through these states and
// records the API URL it produced; the tests require the new UI to match.

const dpQlc = { fm_size: '37.5TB', fm_count: 10, dp_label: '375', fm_type: 'nvme-qlc', first_slot: 10 };

export const STATES = [
  // ---------- FlashArray: models x faces ----------
  { name: 'fa-defaults', tab: 'fa' },
  { name: 'fa-x70r5-back-fc', tab: 'fa', fields: { model: 'fa-x70r5', face: 'back', protocol: 'fc' } },
  { name: 'fa-x70r5-back-eth', tab: 'fa', fields: { model: 'fa-x70r5', face: 'back', protocol: 'eth' } },
  { name: 'fa-x70r4-front', tab: 'fa', fields: { model: 'fa-x70r4', face: 'front' } },
  { name: 'fa-x70r4-back', tab: 'fa', fields: { model: 'fa-x70r4', face: 'back' } },
  { name: 'fa-x20r4b-back', tab: 'fa', fields: { model: 'fa-x20r4b', face: 'back' } },
  { name: 'fa-x90r3-back', tab: 'fa', fields: { model: 'fa-x90r3', face: 'back' } },
  { name: 'fa-xl170r5-front', tab: 'fa', fields: { model: 'fa-xl170r5', face: 'front' } },
  { name: 'fa-xl170r5-back', tab: 'fa', fields: { model: 'fa-xl170r5', face: 'back' } },
  { name: 'fa-xl130r5-front', tab: 'fa', fields: { model: 'fa-xl130r5', face: 'front' } },
  { name: 'fa-c50r5-back-csize', tab: 'fa', fields: { model: 'fa-c50r5', face: 'back', csize: '366' } },
  { name: 'fa-c70r5-front-csize', tab: 'fa', fields: { model: 'fa-c70r5', face: 'front', csize: '1154' } },
  { name: 'fa-c70r4-back', tab: 'fa', fields: { model: 'fa-c70r4', face: 'back' } },
  { name: 'fa-Er1b-front', tab: 'fa', fields: { model: 'fa-Er1b', face: 'front' } },
  { name: 'fa-Er1b-back', tab: 'fa', fields: { model: 'fa-Er1b', face: 'back' } },
  { name: 'fa-m70r2-back', tab: 'fa', fields: { model: 'fa-m70r2', face: 'back' } },
  { name: 'fa-rx20-back', tab: 'fa', fields: { model: 'fa-rx20', face: 'back' } },
  { name: 'fa-rc20-back', tab: 'fa', fields: { model: 'fa-rc20', face: 'back' } },

  // ---------- FlashArray: datapacks ----------
  { name: 'fa-datapacks-text', tab: 'fa', fields: { model: 'fa-x70r5', face: 'front', datapacks: '63/63-45/91' } },
  { name: 'fa-datapacks-empty', tab: 'fa', fields: { datapacks: '' } },
  { name: 'fa-datapacksv2-empty', tab: 'fa', fields: { model: 'fa-x70r5', face: 'front' }, datapacksv2: [] },
  {
    name: 'fa-datapacksv2-2shelves',
    tab: 'fa',
    fields: { model: 'fa-x70r5', face: 'front' },
    datapacksv2: [{ datapacks: [{ fm_size: '75TB', fm_count: 10 }, dpQlc] }, { datapacks: [{ fm_size: '18.3TB', fm_count: 14 }] }],
  },

  // ---------- FlashArray: cards ----------
  { name: 'fa-addoncards', tab: 'fa', fields: { model: 'fa-x70r5', face: 'back' }, addoncards: ['2fc', '4eth25', '2eth100roce'] },
  { name: 'fa-addoncards-all', tab: 'fa', fields: { model: 'fa-xl170r5', face: 'back' },
    addoncards: ['2fc', '4fc', '2ethbaset', '2eth25', '2eth25roce', '4eth25', '4eth25roce', '2eth40', '2eth100', '2eth100roce', '2eth200roce', 'sas'] },
  { name: 'fa-pci-xl', tab: 'fa', fields: { model: 'fa-xl170r5', face: 'back' }, pci: { 0: '4fc', 4: '2eth100', 8: 'sas' } },
  { name: 'fa-pci-r4', tab: 'fa', fields: { model: 'fa-x70r4', face: 'back' }, pci: { 4: 'dca' } },
  { name: 'fa-pci-and-addon', tab: 'fa', fields: { model: 'fa-x70r5', face: 'back' }, pci: { 1: 'blank' }, addoncards: ['sas'] },

  // ---------- FlashArray: every other option non-default ----------
  { name: 'fa-bezel', tab: 'fa', fields: { face: 'front', bezel: 'TRUE' } },
  { name: 'fa-bezel-false', tab: 'fa', fields: { face: 'front', bezel: 'FALSE' } },
  { name: 'fa-direction-up', tab: 'fa', fields: { direction: 'up' } },
  { name: 'fa-direction-down', tab: 'fa', fields: { direction: 'down' } },
  { name: 'fa-labels-off', tab: 'fa', fields: { fm_label: 'FALSE', dp_label: 'FALSE' } },
  { name: 'fa-labels-default', tab: 'fa', fields: { fm_label: '', dp_label: '' } },
  { name: 'fa-dc-true', tab: 'fa', fields: { face: 'back', dc_power: 'TRUE' } },
  { name: 'fa-dc-1300', tab: 'fa', fields: { face: 'back', dc_power: '1300' } },
  { name: 'fa-dc-2000', tab: 'fa', fields: { face: 'back', dc_power: '2000' } },
  { name: 'fa-chassis-gen-1', tab: 'fa', fields: { model: 'fa-c20', chassis_gen: '1' } },
  { name: 'fa-chassis-gen-2', tab: 'fa', fields: { chassis_gen: '2' } },
  { name: 'fa-nl', tab: 'fa', fields: { model: 'fa-x20r5', face: 'back', protocol: 'eth', nl: 'TRUE' } },
  { name: 'fa-nl-false', tab: 'fa', fields: { face: 'back', nl: 'FALSE' } },
  { name: 'fa-mezz-smezz', tab: 'fa', fields: { model: 'fa-x70r3', face: 'back', mezz: 'smezz' } },
  { name: 'fa-mezz-emezz', tab: 'fa', fields: { model: 'fa-x70r3', face: 'back', mezz: 'emezz' } },
  { name: 'fa-ports', tab: 'fa', fields: { face: 'back', ports: 'TRUE' } },
  { name: 'fa-ports-false', tab: 'fa', fields: { face: 'back', ports: 'FALSE' } },
  { name: 'fa-individual', tab: 'fa', fields: { face: 'back', individual: 'TRUE' } },
  { name: 'fa-staging', tab: 'fa', env: 'staging', fields: { face: 'back' } },
  { name: 'fa-staging-datapacksv2', tab: 'fa', env: 'staging', datapacksv2: [{ datapacks: [dpQlc] }] },

  // ---------- FlashBlade Gen1 ----------
  { name: 'fb-defaults', tab: 'fb' },
  { name: 'fb-chassis3-back', tab: 'fb', fields: { chassis: '3', face: 'back', blades: '17:0-14,52:15-29' } },
  { name: 'fb-xfm', tab: 'fb', fields: { chassis: '2', face: 'back', xfm: 'TRUE', xfm_model: '8400', xfm_face: 'back' } },
  { name: 'fb-xfm-bezel', tab: 'fb', fields: { xfm: 'TRUE', xfm_model: '3200e', xfm_face: 'bezel' } },
  { name: 'fb-xfm-false', tab: 'fb', fields: { xfm: 'FALSE' } },
  { name: 'fb-efm310-down', tab: 'fb', fields: { face: 'back', efm: 'efm310', direction: 'down' } },
  { name: 'fb-efm110', tab: 'fb', fields: { efm: 'efm110' } },
  { name: 'fb-ports', tab: 'fb', fields: { face: 'back', ports: 'TRUE' } },
  { name: 'fb-individual', tab: 'fb', fields: { individual: 'TRUE' } },
  { name: 'fb-staging', tab: 'fb', env: 'staging', fields: { chassis: '10' } },

  // ---------- FlashBlade //S //E ----------
  { name: 'fbs-defaults', tab: 'fbs' },
  { name: 'fbs-s500r2-back', tab: 'fbs', fields: { model: 'fb-s500r2', face: 'back' } },
  { name: 'fbs-s100r1-front', tab: 'fbs', fields: { model: 'fb-s100r1', face: 'front' } },
  { name: 'fbs-er1-back', tab: 'fbs', fields: { model: 'fb-er1', face: 'back' } },
  { name: 'fbs-s200r1-back', tab: 'fbs', fields: { model: 'fb-s200r1', face: 'back' } },
  { name: 'fbs-s500r1-front', tab: 'fbs', fields: { model: 'fb-s500r1', face: 'front' } },
  { name: 'fbs-er2-back', tab: 'fbs', fields: { model: 'fb-er2', face: 'back' } },
  { name: 'fbs-e-front', tab: 'fbs', fields: { model: 'fb-e', face: 'front' } },
  { name: 'fbs-blades-dfm', tab: 'fbs', fields: { blades: '10', dfm_count: '2', dfm_size: '48' } },
  { name: 'fbs-dfm-37', tab: 'fbs', fields: { dfm_count: '4', dfm_size: '37.5' } },
  { name: 'fbs-bezel', tab: 'fbs', fields: { face: 'front', bezel: 'TRUE' } },
  { name: 'fbs-xfm', tab: 'fbs', fields: { face: 'back', xfm: 'TRUE', xfm_model: '3200e', xfm_face: 'front' } },
  { name: 'fbs-direction-ports', tab: 'fbs', fields: { face: 'back', direction: 'up', ports: 'TRUE' } },
  { name: 'fbs-individual', tab: 'fbs', fields: { individual: 'TRUE' } },
  { name: 'fbs-bladesv2-empty', tab: 'fbs', bladesv2: [] },
  {
    name: 'fbs-bladesv2-2chassis',
    tab: 'fbs',
    fields: { model: 'fb-s200r2', face: 'back' },
    bladesv2: [
      { gen: '1', blades: [{ bays: [1, 2], fm_size: '48TB', blade_count: 5, first_slot: 1, blade_model: 'fb-s200r2' }] },
      { gen: '1', blades: [{ bays: [1, 2, 3, 4], fm_size: '75TB', blade_count: 10, first_slot: 1, blade_model: 'fb-s200r2' },
                          { bays: [3], fm_size: '24TB', blade_count: 2, first_slot: 9, blade_model: 'fb-s200r2' }] },
    ],
  },
  { name: 'fbs-staging', tab: 'fbs', env: 'staging', fields: { model: 'fb-s500r2' } },
];

/** FA field visibility names recorded by the capture and returned by visibleFields(). */
export const FA_VISIBILITY_NAMES = ['csize', 'nl', 'protocol', 'fm_label', 'dp_label', 'bezel', 'ports', 'dc_power', 'mezz', 'addoncards', 'pci',
  'pci4', 'pci5', 'pci6', 'pci7', 'pci8'];
