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
import { expandEnvInstances, isEnvDrawExcluded, type Instance } from '../src/instances';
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
const laid = applyLampVariation(expandEnvInstances(plant), lampVariationOf(plant));
// light pass 28 (D146 open item b): the runtime's draw exclusions (instances.ts ENV_DRAW_EXCLUSIONS,
// isEnvDrawExcluded) apply to these files too, so the bake (light_pass.py) and the Blender preview
// see the same occluders the runtime draws. Only non-baked assets may be excluded: the instance
// atlas rects are indexed by expandEnvInstances order (world/test/envDrawExclusion.test.ts), and
// this throws if an excluded env asset is one the bake gives rects.
const bakedEnv = Object.keys(JSON.parse(readFileSync(join(root, 'world/lighting/shop_se.json'), 'utf8')).bakeSettings.atlases.inst.texelsPerInstance);
let dropped = 0;
const set = { ...laid, assets: {} as typeof laid.assets };
for (const [id, list] of Object.entries(laid.assets)) {
  const keep = list.filter((i) => !isEnvDrawExcluded(id, i, 'env'));
  if (keep.length !== list.length && bakedEnv.includes(id)) throw new Error(`draw exclusion on baked env asset ${id}: its lightmap rects are indexed by layout order`);
  dropped += list.length - keep.length;
  set.assets[id] = keep;
}
console.log(`env draw exclusions applied: ${dropped} instance(s) left out of ${ENV_INSTANCES}`);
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
const dressLaid = expandDressing(plant, dressRaw as DressingRules);
// the dressing layer's draw exclusions (as envBuild.ts buildDressing skips them)
let dDropped = 0;
const dress = { ...dressLaid, byState: {} as typeof dressLaid.byState };
for (const [st, a] of Object.entries(dressLaid.byState)) {
  const m: Record<string, Instance[]> = {};
  for (const [id, list] of Object.entries(a)) {
    m[id] = (list as Instance[]).filter((i) => !isEnvDrawExcluded(id, i, 'dressing'));
    dDropped += (list as Instance[]).length - m[id].length;
  }
  (dress.byState as Record<string, Record<string, Instance[]>>)[st] = m;
}
console.log(`dressing draw exclusions applied: ${dDropped} instance(s) left out of ${DRESSING_INSTANCES}`);
const dout = join(root, DRESSING_INSTANCES);
mkdirSync(dirname(dout), { recursive: true });
writeFileSync(dout, JSON.stringify(dress, null, 0).replace(/\],"/g, '],\n"') + '\n');
for (const [st, a] of Object.entries(dress.byState)) for (const [id, list] of Object.entries(a)) console.log(`dressing ${st} ${id}: ${list.length} instances`);
console.log(`wrote ${dout}`);
