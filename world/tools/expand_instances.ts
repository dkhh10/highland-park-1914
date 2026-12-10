/**
 * Writes build/assets/env/env_instances.json from world/layout/plant.json and
 * build/assets/env/dressing_instances.json from world/layout/dressing_se.json (both git-ignored,
 * paths in world/tools/build_paths.ts).
 * The Blender build script and the glTF packer read these files; the runtime can either read
 * them or call expandEnvInstances() / expandDressing() itself (same code).
 * Run: npx tsx world/tools/expand_instances.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validatePlant, loadPlant } from '../src/layout';
import { expandEnvInstances } from '../src/instances';
import { expandDressing, validateDressing, type DressingRules } from './dressing';
import { DRESSING_INSTANCES, ENV_INSTANCES } from './build_paths';
import { applyLampVariation, lampVariationOf } from './lamp_variation';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const raw = JSON.parse(readFileSync(join(root, 'world/layout/plant.json'), 'utf8'));
const v = validatePlant(raw);
for (const w of v.warnings) console.warn(`warning: ${w}`);
const plant = loadPlant(raw);
// environment pass 6: per-lamp lit / dZ / tilt from plant.json lighting.instanceVariation; the
// runtime applies the same function (world/src/lampVariation.ts, envBuild.ts)
const set = applyLampVariation(expandEnvInstances(plant), lampVariationOf(plant));
const out = join(root, ENV_INSTANCES);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(set, null, 0).replace(/\],"/g, '],\n"') + '\n');
const share = v.counts.estimate / (v.counts.estimate + v.counts.sourced);
console.log(`plant.json: ${v.counts.sourced} sourced numbers, ${v.counts.estimate} estimated (${(share * 100).toFixed(1)} % estimated)`);
for (const [id, list] of Object.entries(set.assets)) console.log(`${id}: ${list.length} instances`);
console.log(`wrote ${out}`);

const dressRaw = JSON.parse(readFileSync(join(root, 'world/layout/dressing_se.json'), 'utf8'));
const errs = validateDressing(dressRaw);
if (errs.length) throw new Error(`dressing_se.json: ${errs.join('; ')}`);
const dress = expandDressing(plant, dressRaw as DressingRules);
const dout = join(root, DRESSING_INSTANCES);
mkdirSync(dirname(dout), { recursive: true });
writeFileSync(dout, JSON.stringify(dress, null, 0).replace(/\],"/g, '],\n"') + '\n');
for (const [st, a] of Object.entries(dress.byState)) for (const [id, list] of Object.entries(a)) console.log(`dressing ${st} ${id}: ${list.length} instances`);
console.log(`wrote ${dout}`);
