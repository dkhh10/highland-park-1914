/**
 * Writes build/assets/env/env_instances.json from world/layout/plant.json and
 * build/assets/env/dressing_instances.json from world/layout/dressing_se.json (both git-ignored,
 * paths in world/tools/build_paths.ts).
 * The Blender build script, the bake (light_pass.py) and the glTF packer read these files; the
 * runtime calls expandEnvInstances() / expandDressing() itself (same code) and skips the
 * instances of ENV_DRAW_EXCLUSIONS when drawing. These files leave those instances out (light
 * pass 28), so what is baked and previewed is what is drawn; every other instance keeps its order.
 * Run: npx tsx world/tools/expand_instances.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validatePlant, loadPlant } from '../src/layout';
import { expandEnvInstances, type Instance } from '../src/instances';
import { bakeLayoutSets } from '../src/lit/layoutDigest';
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
// light pass 46: the sets come from world/src/lit/layoutDigest.ts bakeLayoutSets, the function the layout digest
// of the bake check (runtime and world/tools/check_bake_inputs.ts) recomputes them with, so both see these files
const laid = applyLampVariation(expandEnvInstances(plant), lampVariationOf(plant));
const dressRaw = JSON.parse(readFileSync(join(root, 'world/layout/dressing_se.json'), 'utf8'));
const errs = validateDressing(dressRaw);
if (errs.length) throw new Error(`dressing_se.json: ${errs.join('; ')}`);
// D207: idle belt drops are left out (world/src/beltDrops.ts); the machines come from the dressing and the background
const bgRaw = JSON.parse(readFileSync(join(root, 'world/layout/background_se.json'), 'utf8'));
const sets = bakeLayoutSets(plant, dressRaw as DressingRules, bgRaw.placements);
const bakedEnv = Object.keys(JSON.parse(readFileSync(join(root, 'world/lighting/shop_se.json'), 'utf8')).bakeSettings.atlases.inst.texelsPerInstance);
let dropped = 0;
const set = { ...laid, assets: sets.env };
for (const [id, list] of Object.entries(laid.assets)) {
  const keep = sets.env[id];
  if (keep.length !== list.length && bakedEnv.includes(id)) throw new Error(`draw exclusion on baked env asset ${id}: its lightmap rects are indexed by layout order`);
  dropped += list.length - keep.length;
}
console.log(`env draw exclusions applied: ${dropped} instance(s) left out of ${ENV_INSTANCES}`);
const out = join(root, ENV_INSTANCES);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(set, null, 0).replace(/\],"/g, '],\n"') + '\n');
const share = v.counts.estimate / (v.counts.estimate + v.counts.sourced);
console.log(`plant.json: ${v.counts.sourced} sourced numbers, ${v.counts.estimate} estimated (${(share * 100).toFixed(1)} % estimated)`);
for (const [id, list] of Object.entries(set.assets)) console.log(`${id}: ${list.length} instances`);
console.log(`wrote ${out}`);

const dressLaid = expandDressing(plant, dressRaw as DressingRules);
// the dressing layer's draw exclusions (as envBuild.ts buildDressing skips them)
let dDropped = 0;
const dress = { ...dressLaid, byState: sets.dressing as typeof dressLaid.byState };
for (const [st, a] of Object.entries(dressLaid.byState)) for (const [id, list] of Object.entries(a)) dDropped += (list as Instance[]).length - sets.dressing[st][id].length;
console.log(`dressing draw exclusions applied: ${dDropped} instance(s) left out of ${DRESSING_INSTANCES}`);
const dout = join(root, DRESSING_INSTANCES);
mkdirSync(dirname(dout), { recursive: true });
writeFileSync(dout, JSON.stringify(dress, null, 0).replace(/\],"/g, '],\n"') + '\n');
for (const [st, a] of Object.entries(dress.byState)) for (const [id, list] of Object.entries(a)) console.log(`dressing ${st} ${id}: ${list.length} instances`);
console.log(`wrote ${dout}`);
