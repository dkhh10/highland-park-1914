/**
 * Writes world/layout/generated/env_instances.json from world/layout/plant.json.
 * The Blender build script and the glTF packer read this file; the runtime can either read
 * it or call expandEnvInstances() itself (same code). Run: npx tsx world/tools/expand_instances.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validatePlant, loadPlant } from '../src/layout';
import { expandEnvInstances } from '../src/instances';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const raw = JSON.parse(readFileSync(join(root, 'world/layout/plant.json'), 'utf8'));
const v = validatePlant(raw);
for (const w of v.warnings) console.warn(`warning: ${w}`);
const plant = loadPlant(raw);
const set = expandEnvInstances(plant);
const out = join(root, 'world/layout/generated/env_instances.json');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(set, null, 0).replace(/\],"/g, '],\n"') + '\n');
const share = v.counts.estimate / (v.counts.estimate + v.counts.sourced);
console.log(`plant.json: ${v.counts.sourced} sourced numbers, ${v.counts.estimate} estimated (${(share * 100).toFixed(1)} % estimated)`);
for (const [id, list] of Object.entries(set.assets)) console.log(`${id}: ${list.length} instances`);
console.log(`wrote ${out}`);
