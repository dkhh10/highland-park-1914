/**
 * Slice 2: writes build/assets/env/johnr_instances.json (git-ignored, world/tools/build_paths.ts)
 * from world/layout/plant.json (bldg.johnR.finalAssembly) and sim/params/chassis_B.json through
 * expandJohnRInstances() (world/src/johnR.ts). The Blender build (world/blender/build_johnr.py)
 * and the packer (world/tools/pack_johnr.ts) read it.
 * Run: npx tsx world/tools/expand_johnr.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPlant, validatePlant } from '../src/layout';
import { expandJohnRInstances, type ParamTable } from '../src/johnR';
import { JOHNR_INSTANCES } from './build_paths';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const raw = JSON.parse(readFileSync(join(root, 'world/layout/plant.json'), 'utf8'));
const v = validatePlant(raw);
if (v.errors.length) throw new Error(`plant.json: ${v.errors.join('; ')}`);
const tables: ParamTable[] = [JSON.parse(readFileSync(join(root, 'sim/params/chassis_B.json'), 'utf8'))];
const set = expandJohnRInstances(loadPlant(raw), tables);
const out = join(root, JOHNR_INSTANCES);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(set, null, 1) + '\n');
for (const [id, list] of Object.entries(set.assets)) console.log(`${id}: ${list.length} instances`);
console.log(`derived: lines X ${set.derived.lineX.join(', ')}; rows X ${set.derived.rowsX.join(', ')}; ${set.derived.rowsY.length} column lines Y ${set.derived.rowsY[0]}..${set.derived.rowsY.at(-1)}; facade ${set.derived.facadeY.length - 1} bays; door bay ${set.derived.doorBay.join('-')}`);
console.log(`wrote ${out}`);
