// Refreshes the saved API responses used to mock purerackdiagram in e2e tests.
// Run: npm run fixtures:update   (needs network access to the prod API)
import { writeFile } from 'node:fs/promises';
import { ENDPOINTS } from '../golden/abstract.mjs';

export const FIXTURES = {
  'fa-x70r5-back': 'model=fa-x70r5&protocol=fc&face=back&datapacks=63&fm_label=TRUE&dp_label=TRUE',
  'fa-x70r5-front': 'model=fa-x70r5&protocol=fc&face=front&datapacks=63&fm_label=TRUE&dp_label=TRUE',
  'fa-xl170r5-back': 'model=fa-xl170r5&protocol=eth&face=back&datapacks=63&fm_label=TRUE&dp_label=TRUE',
};

for (const [name, q] of Object.entries(FIXTURES)) {
  const res = await fetch(`${ENDPOINTS.prod}${q}&json=True`);
  const json = await res.json();
  if (json.error) throw new Error(`${name}: ${json.error}`);
  await writeFile(new URL(`${name}.json`, import.meta.url), JSON.stringify(json));
  console.log(name, json.image_type, `${json.ports.length} ports`, `${Math.round(JSON.stringify(json).length / 1024)} KB`);
}
