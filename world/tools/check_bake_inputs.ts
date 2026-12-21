/**
 * Light pass 45 (D198 gap): offline check that every recorded input of the shop bake
 * (assets/light/shop_se.lightmap.json) still matches the files on disk.
 *
 *   npx tsx world/tools/check_bake_inputs.ts [--json]
 *
 * Inputs counted (one line each, "match" or not):
 *  - env:        assets[id].sha256 against assets/env/<id>.glb (the instanced assets and the shell);
 *  - bg:         background.assets[id].sha256 against its .glb;
 *  - lineProbes: lineProbes.<state>.sha256 against its .bin, and each lineProbes.<state>.inputs file;
 *  - floorMask:  the shipped mask file against floorMask.sha256, and each mask-reading bake part's
 *                floorMask.bakedWith[part] against floorMask.pixelSha256 (world/src/lit/bakeCheck.ts
 *                checkFloorMaskInput, the same rule the runtime applies).
 *  - layout:     light pass 46 (D204 ruling 3): each layout-reading part's layout.bakedWith[part] against
 *                the digest recomputed from world/layout/plant.json, dressing_se.json and background_se.json
 *                (world/src/lit/layoutDigest.ts; checkLayoutInput, the runtime's rule).
 *  - floorRefl:  light pass 46: the floor reflection table, a derived output, against its file and the
 *                inputs it records (floorRefl.inputs: the probes' SH, the SH window, the floor mask, the
 *                layout, the bake's asset hashes; checkFloorReflInputs).
 *  - johnrMask:  light pass 46: the John R room's floor mask (assets/light/johnr_fa.lightmap.json) as the
 *                shop's: the file and each room part (checkMaskRecord).
 *  - material: light-glazing55 (D238 addendum): materialInputs.library against the hash of world/materials/library.json
 *                without prose (bakeCheck.ts materialRecord, canonical JSON) and materialInputs.genTextures against
 *                world/materials/gen_textures.py. bake_all.sh writes the digest of the inputs it bakes with to
 *                build/light/material_inputs.json (--material-digest) and a full light_finalize.py records it.
 *  - johnrMaterial: light-glazing55: the John R record's materialInputs, as `material` (bake_johnr.sh, light_johnr.py).
 *  - johnrConfig: light-rebake53: world/lighting/johnr_fa.json bakeSettings (prose keys dropped) against the copy the
 *                John R bake recorded (bakeSettingsRecord). The shop's shop_se.json is not hashed this way yet: its
 *                bakeSettings mix bake and runtime keys only by name; see the light-rebake53 report.
 * Exit 1 when any input does not match. Other hash fields that are outputs (atlas files, probesSH) are
 * checked by their own tests.
 *
 *   npx tsx world/tools/check_bake_inputs.ts --repo <dir>    reads the layout and bake files under <dir>
 *                                                            (negative tests on a copy)
 *   npx tsx world/tools/check_bake_inputs.ts --material-digest  prints {library, genTextures} of the tree (bake_all.sh)
 *   npx tsx world/tools/check_bake_inputs.ts --only floorRefl only the lines of these kinds (comma list) count, for
 *                                                            the output and the exit code (bake_all.sh, light pass 47)
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bakeAssetsText, bakeSettingsRecord, canonicalJson, jsonEqual, materialRecord, checkFloorMaskInput, checkFloorReflInputs, checkLayoutInput, checkMaskRecord, roomMaskReadingParts, specWindowKey } from '../src/lit/bakeCheck';
import { layoutDigest, layoutLinesOf } from '../src/lit/layoutDigest';
import { loadPlant } from '../src/layout';

const REPO = resolve(import.meta.dirname, '..', '..');
const sha = (p: string): string | null => (existsSync(p) ? createHash('sha256').update(readFileSync(p)).digest('hex') : null);

const FLOOR_REFL_FILE = 'assets/light/shop_se.floorRefl.bin';

export interface InputLine { kind: string; id: string; ok: boolean; note?: string }

const shaText = (t: string): string => createHash('sha256').update(t, 'utf8').digest('hex');

/** Light pass 46: the layout digest of the layout files under `repo` (null if a file is missing). */
export async function layoutDigestOf(repo = REPO): Promise<string | null> {
  const f = (p: string) => resolve(repo, p);
  const files = ['world/layout/plant.json', 'world/layout/dressing_se.json', 'world/layout/background_se.json'];
  if (!files.every((p) => existsSync(f(p)))) return null;
  const [plant, dress, bg] = files.map((p) => JSON.parse(readFileSync(f(p), 'utf8')));
  return layoutDigest(layoutLinesOf(loadPlant(plant), dress, bg.placements), shaText);
}

/** light-glazing55: the material inputs under `repo` (null entries for a missing file). */
export function materialDigestOf(repo = REPO): { library: string | null; genTextures: string | null } {
  const lib = resolve(repo, 'world/materials/library.json');
  return {
    library: existsSync(lib) ? shaText(canonicalJson(materialRecord(JSON.parse(readFileSync(lib, 'utf8'))))) : null,
    genTextures: sha(resolve(repo, 'world/materials/gen_textures.py')),
  };
}

export async function bakeInputLines(repo = REPO, metaPath = 'assets/light/shop_se.lightmap.json'): Promise<InputLine[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const m: any = JSON.parse(readFileSync(resolve(repo, metaPath), 'utf8'));
  const out: InputLine[] = [];
  for (const [id, rec] of Object.entries<{ sha256?: string }>(m.assets ?? {})) {
    const have = sha(resolve(repo, `assets/env/${id}.glb`));
    out.push({ kind: 'env', id, ok: !!rec.sha256 && have === rec.sha256, note: have ? undefined : 'file missing' });
  }
  for (const [id, rec] of Object.entries<{ file?: string; sha256?: string }>(m.background?.assets ?? {})) {
    const have = rec.file ? sha(resolve(repo, rec.file)) : null;
    out.push({ kind: 'bg', id, ok: !!rec.sha256 && have === rec.sha256, note: have ? undefined : 'file missing' });
  }
  for (const [st, rec] of Object.entries<{ file: string; sha256?: string; inputs?: Record<string, string> }>(m.lineProbes ?? {})) {
    out.push({ kind: 'lineProbes', id: `${st} ${rec.file}`, ok: !!rec.sha256 && sha(resolve(repo, rec.file)) === rec.sha256 });
    for (const [p, h] of Object.entries(rec.inputs ?? {})) out.push({ kind: 'lineProbes', id: `${st} ${p}`, ok: sha(resolve(repo, p)) === h });
  }
  const maskFile = m.floorMask?.file as string | undefined;
  const fm = checkFloorMaskInput(m, maskFile ? sha(resolve(repo, maskFile)) : null);
  out.push({ kind: 'floorMask', id: maskFile ?? '(no file)', ok: fm.file === 'match', note: fm.file });
  for (const [p, v] of Object.entries(fm.parts)) out.push({ kind: 'floorMask', id: `bakedWith ${p}`, ok: v === 'match', note: v });
  // light pass 46: the layout
  const lay = await layoutDigestOf(repo);
  const lc = checkLayoutInput(m, lay);
  for (const [p, v] of Object.entries(lc.parts)) out.push({ kind: 'layout', id: `bakedWith ${p}`, ok: v === 'match', note: v === 'match' ? undefined : `${v}; layout now ${lay?.slice(0, 12) ?? 'not computed'}` });
  // light pass 46: the floor reflection table and the inputs it records
  if (m.floorRefl) {
    const frFile = resolve(repo, m.floorRefl.file);
    out.push({ kind: 'floorRefl', id: m.floorRefl.file, ok: sha(frFile) === m.floorRefl.sha256, note: existsSync(frFile) ? undefined : 'file missing' });
    const pj = existsSync(resolve(repo, m.probes)) ? JSON.parse(readFileSync(resolve(repo, m.probes), 'utf8')) : null;
    const shBytes = pj?.sh?.data ? createHash('sha256').update(Buffer.from(pj.sh.data, 'base64')).digest('hex') : null;
    // the SH the runtime loads: probes.json sh.data, its own sh.sha256 and the bake record's probesSH must agree
    const probesSH = shBytes && shBytes === pj.sh.sha256 && shBytes === m.probesSH?.sha256 ? shBytes : `probes.json sh ${shBytes} / record ${m.probesSH?.sha256}`;
    const fc = checkFloorReflInputs(m, { probesSH, specWindow: specWindowKey(pj?.sh?.specWindow?.sigma), floorMask: m.floorMask?.pixelSha256 ?? null, layout: lay, bakeAssets: shaText(bakeAssetsText(m)) });
    for (const [k, v] of Object.entries(fc.inputs)) out.push({ kind: 'floorRefl', id: `inputs.${k}`, ok: v === 'match', note: v });
    if (!m.floorRefl.inputs) out.push({ kind: 'floorRefl', id: 'inputs', ok: false, note: 'no inputs recorded' });
  } else if (existsSync(resolve(repo, FLOOR_REFL_FILE))) {
    // light pass 47: a full light_finalize.py run rebuilds the record from the part fragments and drops floorRefl;
    // the runtime then leaves the shipped table off without a word. Regenerate it: sh world/blender/floor_refl.sh
    out.push({ kind: 'floorRefl', id: FLOOR_REFL_FILE, ok: false, note: 'table shipped but no floorRefl record (regenerate: sh world/blender/floor_refl.sh)' });
  }
  // light-glazing55 (D238 addendum): the material inputs (library.json without prose, gen_textures.py)
  {
    const now = materialDigestOf(repo);
    const rec = m.materialInputs as { library?: string; genTextures?: string } | undefined;
    for (const k of ['library', 'genTextures'] as const) {
      const ok = !!rec?.[k] && rec[k] === now[k];
      out.push({ kind: 'material', id: k === 'library' ? 'world/materials/library.json (no prose)' : 'world/materials/gen_textures.py', ok, note: !rec ? 'not recorded (bake predates the record)' : ok ? undefined : `mismatch: recorded ${rec[k]?.slice(0, 12)}, now ${now[k]?.slice(0, 12)}` });
    }
  }
  // light pass 46: the John R room's floor mask
  const jp = resolve(repo, 'assets/light/johnr_fa.lightmap.json');
  if (existsSync(jp)) {
    const jm = JSON.parse(readFileSync(jp, 'utf8'));
    const jf = jm.floorMask?.file as string | undefined;
    const jc = checkMaskRecord(jm.floorMask, jf ? sha(resolve(repo, jf)) : null, roomMaskReadingParts(jm));
    out.push({ kind: 'johnrMask', id: jf ?? '(no file)', ok: jc.file === 'match', note: jc.file });
    for (const [p, v] of Object.entries(jc.parts)) out.push({ kind: 'johnrMask', id: `bakedWith ${p}`, ok: v === 'match', note: v });
    // light-rebake53: the room's bake settings (world/lighting/johnr_fa.json bakeSettings without prose) against the
    // copy the bake recorded (light_johnr.py finalize); a bake from before this record counts as not matching
    const jcfg = resolve(repo, 'world/lighting/johnr_fa.json');
    if (existsSync(jcfg)) {
      const now = bakeSettingsRecord(JSON.parse(readFileSync(jcfg, 'utf8')).bakeSettings);
      const ok = jm.bakeSettings !== undefined && jsonEqual(now, jm.bakeSettings);
      out.push({ kind: 'johnrConfig', id: 'johnr_fa.json bakeSettings', ok, note: jm.bakeSettings === undefined ? 'not recorded (bake predates the record)' : ok ? 'match' : 'mismatch' });
    }
    // light-glazing55 (D238 addendum): the room's material inputs, as the shop's
    const now = materialDigestOf(repo);
    const rec = jm.materialInputs as { library?: string; genTextures?: string } | undefined;
    for (const k of ['library', 'genTextures'] as const) {
      const ok = !!rec?.[k] && rec[k] === now[k];
      out.push({ kind: 'johnrMaterial', id: k === 'library' ? 'world/materials/library.json (no prose)' : 'world/materials/gen_textures.py', ok, note: !rec ? 'not recorded (bake predates the record)' : ok ? undefined : `mismatch: recorded ${rec[k]?.slice(0, 12)}, now ${now[k]?.slice(0, 12)}` });
    }
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--material-digest')) {
    // light-glazing55: bake_all.sh records the material inputs it bakes with (build/light/material_inputs.json)
    const ri0 = process.argv.indexOf('--repo');
    console.log(JSON.stringify(materialDigestOf(ri0 > 0 ? resolve(process.argv[ri0 + 1]) : REPO)));
    process.exit(0);
  }
  const ri = process.argv.indexOf('--repo');
  const oi = process.argv.indexOf('--only');
  const only = oi > 0 ? process.argv[oi + 1].split(',') : null;
  const lines = (await bakeInputLines(ri > 0 ? resolve(process.argv[ri + 1]) : REPO)).filter((l) => !only || only.includes(l.kind));
  if (only && !lines.length) {
    console.log(`no input lines of kind ${only.join(', ')}`);
    process.exit(1);
  }
  const bad = lines.filter((l) => !l.ok);
  if (process.argv.includes('--json')) console.log(JSON.stringify(lines, null, 1));
  const by: Record<string, [number, number]> = {};
  for (const l of lines) {
    by[l.kind] ??= [0, 0];
    by[l.kind][1]++;
    if (l.ok) by[l.kind][0]++;
  }
  for (const [k, [a, n]] of Object.entries(by)) console.log(`${k}: ${a} of ${n} match`);
  for (const l of bad) console.log(`  STALE ${l.kind} ${l.id}${l.note ? ` (${l.note})` : ''}`);
  console.log(`bake inputs: ${lines.length - bad.length} of ${lines.length} match`);
  process.exit(bad.length ? 1 : 0);
}
