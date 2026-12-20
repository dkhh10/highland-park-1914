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
 * Exit 1 when any input does not match. Hash fields that are outputs (atlas files, probesSH, floorRefl)
 * are not inputs and are checked by their own tests.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkFloorMaskInput } from '../src/lit/bakeCheck';

const REPO = resolve(import.meta.dirname, '..', '..');
const sha = (p: string): string | null => (existsSync(p) ? createHash('sha256').update(readFileSync(p)).digest('hex') : null);

export interface InputLine { kind: string; id: string; ok: boolean; note?: string }

export function bakeInputLines(repo = REPO, metaPath = 'assets/light/shop_se.lightmap.json'): InputLine[] {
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
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const lines = bakeInputLines();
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
