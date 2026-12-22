// Light pass 46 (D204 ruling 3): the layout is a hashed bake input. A placement moved, turned, scaled or re-tagged
// after the bake must fail the bake check as a stale .glb or mask does: at runtime (checkBake with the placed
// layout's digest) and offline (world/tools/check_bake_inputs.ts). The bake side computes the digest in Python
// (world/blender/layout_digest.py); both must give the same digest on the shipped files.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { checkBake, checkLayoutInput, layoutReadingParts } from '../src/lit/bakeCheck';
import { bakeLayoutSets, layoutDigest, layoutLines, layoutLinesOf, layoutText } from '../src/lit/layoutDigest';
import { loadPlant } from '../src/layout';
import { bakeInputLines, layoutDigestOf } from '../tools/check_bake_inputs';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const json = (p: string) => JSON.parse(readFileSync(repo(p), 'utf8'));
const shaText = (t: string) => createHash('sha256').update(t, 'utf8').digest('hex');
const H = (c: string) => c.repeat(64);
// the background part as the build computes it (ui/build/background_split_plugin.ts bgLayoutSha; ui/test/backgroundSplit.test.ts)
const bgLayoutSha = (f: { placements: unknown[] }) => shaText(layoutText(layoutLines({}, {}, f.placements as Parameters<typeof layoutLines>[2])));

const env = { 'env.a': [{ X: 1.0004, Y: 2, Z: 0, rotZ: 90, sx: 1, sy: 1, sz: 1 }, { X: 3, Y: 4, Z: 0, rotZ: 0, sx: 0.98, sy: 1, sz: 1, state: 'A' as const }] };
const lamp = { 'env.shop.lamp_pendant': [{ X: 0, Y: 0, Z: 15, rotZ: 0, sx: 1, sy: 1, sz: 1, lit: false, dZ: -0.25, tiltDeg: 1.5, tiltAzDeg: 30 }] };
const dress = { AB: { 'prop.x': [{ X: 10, Y: 11, Z: 0, rotZ: 45, sx: 1, sy: 1, sz: 1 }] }, B: { 'prop.y': [{ X: 5, Y: 6, Z: 1, rotZ: -90, sx: 1, sy: 1, sz: 1 }] } };
const bg = [{ id: 'bg.one', asset: 'prop.bg.z', at: { X: 100.25, Y: 50, Z: 0 }, rotZ: 180, state: 'AB' }];

describe('layout digest: the canonical list (layoutDigest.ts)', () => {
  it('one line per placement: kind, id, asset, state, X/Y/Z x 1000, rotZ x 100, scale x 1000, lamp extras; sorted', () => {
    const L = layoutLines({ ...env, ...lamp }, dress, bg);
    expect(L).toEqual([
      'bg|bg.one|prop.bg.z|AB|100250|50000|0|18000|1000|1000|1000',
      'dressing|prop.x#AB0|prop.x|AB|10000|11000|0|4500|1000|1000|1000',
      'dressing|prop.y#B0|prop.y|B|5000|6000|1000|-9000|1000|1000|1000',
      'env|env.a#0|env.a|AB|1000|2000|0|9000|1000|1000|1000',
      'env|env.a#1|env.a|A|3000|4000|0|0|980|1000|1000',
      'env|env.shop.lamp_pendant#0|env.shop.lamp_pendant|AB|0|0|15000|0|1000|1000|1000|lit=0|dZ=-250|tilt=150|tiltAz=3000',
    ]);
  });
  it('a move of 1 mm (0.0033 ft) or a turn of 0.01 deg changes the digest; a move under the rounding does not', async () => {
    const d0 = await layoutDigest(layoutLines(env, dress, bg), shaText);
    const moved = [{ ...bg[0], at: { ...bg[0].at, X: 100.2533 } }];
    const turned = [{ ...bg[0], rotZ: 180.01 }];
    const tiny = [{ ...bg[0], at: { ...bg[0].at, X: 100.2502 } }];
    const retag = [{ ...bg[0], state: 'B' }];
    expect(await layoutDigest(layoutLines(env, dress, moved), shaText)).not.toBe(d0);
    expect(await layoutDigest(layoutLines(env, dress, turned), shaText)).not.toBe(d0);
    expect(await layoutDigest(layoutLines(env, dress, retag), shaText)).not.toBe(d0);
    expect(await layoutDigest(layoutLines(env, dress, tiny), shaText)).toBe(d0);
    expect(await layoutDigest(layoutLines(env, dress, [...bg, { ...bg[0], id: 'bg.two' }]), shaText)).not.toBe(d0);
  });
  it('the runtime form (background part from the build) equals the full digest', async () => {
    const full = await layoutDigest(layoutLines(env, dress, bg), shaText);
    const bgPart = bgLayoutSha({ placements: bg });
    expect(await layoutDigest(layoutLines(env, dress, []), shaText, bgPart)).toBe(full);
  });
});

const ALL = ['floor', 'shell', 'inst', 'bg', 'floorline@A', 'floorline@B', 'probes', 'probes@A', 'probes@B', 'lineao'];
const meta = (bakedWith: Record<string, string>) => ({
  bakeId: 'overcast',
  instances: { 'env.x': { assetSha256: H('a') } },
  atlases: { floor: { file: 'f' }, shell: { file: 's' }, inst: { file: 'i' }, bg: { file: 'b' }, floorLine_A: { file: 'la' }, floorLine_B: { file: 'lb' } },
  probes: 'p.json',
  lineAO: { px: [1, 1] },
  lineProbes: { A: { file: 'a.bin' }, B: { file: 'b.bin' } },
  layout: { bakedWith },
});
const every = (h: string) => Object.fromEntries(ALL.map((p) => [p, h]));

describe('layout as a bake input (bakeCheck.ts checkLayoutInput)', () => {
  it('the parts that held the layout: every mask-reading part and the line AO', () => {
    expect(layoutReadingParts(meta({}))).toEqual(ALL);
  });
  it('verified when every part was baked with the placed layout', () => {
    const r = checkBake(meta(every(H('1'))), { knownBakeIds: ['overcast'], loaded: { 'env.x': H('a') }, layout: H('1') });
    expect(r.status).toBe('verified');
    expect(r.layout?.digest).toBe('match');
  });
  it('a moved placement (another digest) rejects the whole bake', () => {
    const r = checkBake(meta(every(H('1'))), { knownBakeIds: ['overcast'], loaded: { 'env.x': H('a') }, layout: H('2') });
    expect(r.status).toBe('rejected');
    expect(r.layout?.digest).toBe('mismatch');
    expect(r.reasons.join(' ')).toMatch(/another layout/);
  });
  it('one part re-baked with a new layout while the others were not (partial re-bake) is rejected and named', () => {
    const r = checkLayoutInput(meta({ ...every(H('2')), probes: H('1') }), H('2'));
    expect(r.parts.probes).toBe('mismatch');
    expect(r.reasons.join(' ')).toContain('probes');
  });
  it('a part without a recorded layout, or a digest that could not be computed, is rejected; forced still draws', () => {
    const { lineao: _l, ...noAO } = every(H('1'));
    expect(checkLayoutInput(meta(noAO), H('1')).parts.lineao).toBe('no-hash');
    expect(checkBake(meta(every(H('1'))), { knownBakeIds: ['overcast'], loaded: { 'env.x': H('a') }, layout: null }).status).toBe('rejected');
    expect(checkBake(meta(every(H('1'))), { knownBakeIds: ['overcast'], loaded: { 'env.x': H('a') }, layout: null, force: true }).status).toBe('forced');
  });
  it('callers that do not pass a layout digest are not affected', () => {
    const r = checkBake(meta({}), { knownBakeIds: ['overcast'], loaded: { 'env.x': H('a') } });
    expect(r.status).toBe('verified');
    expect(r.layout).toBeUndefined();
  });
});

function python3(): string | null {
  for (const p of ['python3', '/usr/bin/python3']) if (spawnSync(p, ['-c', 'print(1)']).status === 0) return p;
  return null;
}
const PY = python3();
const tmp: string[] = [];
afterAll(() => tmp.forEach((d) => rmSync(d, { recursive: true, force: true })));

describe('layout digest on the shipped layout files', () => {
  const plant = loadPlant(json('world/layout/plant.json'));
  const dressRaw = json('world/layout/dressing_se.json');
  const bgFile = json('world/layout/background_se.json');
  it.skipIf(!PY)('the bake side (layout_digest.py, Python) gives the same digest as the runtime and the offline check', async () => {
    // the bake reads expand_instances.ts's output files; written here from the same function
    const root = mkdtempSync(join(tmpdir(), 'hp-layout-'));
    tmp.push(root);
    const s = bakeLayoutSets(plant, dressRaw, bgFile.placements);
    mkdirSync(join(root, 'build/assets/env'), { recursive: true });
    mkdirSync(join(root, 'world/layout'), { recursive: true });
    writeFileSync(join(root, 'build/assets/env/env_instances.json'), JSON.stringify({ assets: s.env }));
    writeFileSync(join(root, 'build/assets/env/dressing_instances.json'), JSON.stringify({ byState: s.dressing }));
    cpSync(repo('world/layout/background_se.json'), join(root, 'world/layout/background_se.json'));
    const r = spawnSync(PY!, [repo('world/blender/layout_digest.py')], { cwd: root, encoding: 'utf8' });
    expect(r.status, r.stderr).toBe(0);
    const py = JSON.parse(r.stdout);
    const ts = await layoutDigestOf(repo(''));
    expect(py.sha256).toBe(ts);
    const lines = layoutLinesOf(plant, dressRaw, bgFile.placements);
    expect(py.counts.env + py.counts.dressing + py.counts.bg).toBe(lines.length);
    expect(py.parts.bg).toBe(bgLayoutSha(bgFile));
    expect(py.parts.env).toBe(shaText(layoutText(lines.filter((l) => l.startsWith('env|')))));
  });
});

const metaPath = repo('assets/light/shop_se.lightmap.json');
describe.skipIf(!existsSync(metaPath))('shipped bake: baked with the shipped layout (offline check)', () => {
  it('every layout-reading part records the layout digest of the shipped files', async () => {
    const lines = (await bakeInputLines()).filter((l) => l.kind === 'layout');
    expect(lines.length).toBe(layoutReadingParts(JSON.parse(readFileSync(metaPath, 'utf8'))).length);
    expect(lines.filter((l) => !l.ok), 'layout changed after the bake: re-bake (sh world/blender/bake_all.sh <parts>), see light pass 46').toEqual([]);
  });
  it('negative test: one background placement moved 0.01 ft in a copy of the layout fails every part', async () => {
    const root = mkdtempSync(join(tmpdir(), 'hp-layout-neg-'));
    tmp.push(root);
    cpSync(repo('world/layout'), join(root, 'world/layout'), { recursive: true });
    symlinkSync(repo('assets'), join(root, 'assets'));
    const f = join(root, 'world/layout/background_se.json');
    const b = JSON.parse(readFileSync(f, 'utf8'));
    b.placements[0].at.X += 0.01;
    writeFileSync(f, JSON.stringify(b));
    const lines = await bakeInputLines(root);
    const lay = lines.filter((l) => l.kind === 'layout');
    expect(lay.length).toBeGreaterThan(0);
    expect(lay.every((l) => !l.ok)).toBe(true);
    // the env, bg and mask inputs do not see it: only the layout does
    expect(lines.filter((l) => ['env', 'bg', 'floorMask'].includes(l.kind)).every((l) => l.ok)).toBe(true);
  });
});

// Light pass 47 (D206 ruling 1): the digest holds only the fields a bake part reads. Background placements: id, asset,
// state, at, rotZ. The background men are in no bake scene (light_pass.py place_background); their place reaches only
// the floor mask, a separately hashed input. So a crowd pass that edits men or metadata must not void the bake, while a
// moved placement still must. Checked offline (check_bake_inputs on a copy of the layout) and on the runtime's build
// value (bgLayoutSha above, the plugin's rule; ui/test/backgroundSplit.test.ts runs the same edits on the plugin itself).
describe.skipIf(!existsSync(metaPath))('digest scope: only what the bake reads (light pass 47)', () => {
  type Bg = { placements: Record<string, unknown>[]; men: Record<string, unknown>[]; [k: string]: unknown };
  const shipped = json('world/layout/background_se.json') as Bg;
  async function copyWith(edit: (b: Bg) => void) {
    const root = mkdtempSync(join(tmpdir(), 'hp-layout-scope-'));
    tmp.push(root);
    cpSync(repo('world/layout'), join(root, 'world/layout'), { recursive: true });
    symlinkSync(repo('assets'), join(root, 'assets'));
    symlinkSync(repo('world/lighting'), join(root, 'world/lighting')); // lineProbes.inputs: probe_men.json
    const f = join(root, 'world/layout/background_se.json');
    const b = JSON.parse(readFileSync(f, 'utf8')) as Bg;
    edit(b);
    writeFileSync(f, JSON.stringify(b));
    return { lines: await bakeInputLines(root), bgSha: bgLayoutSha(b) };
  }
  const CLIPS = [...new Set(shipped.men.map((m) => m.clip as string))];

  it('a clip-only change to a man does not void the bake (offline and runtime)', async () => {
    expect(CLIPS.length).toBeGreaterThan(1);
    const { lines, bgSha } = await copyWith((b) => {
      const m = b.men[0];
      m.clip = CLIPS.find((c) => c !== m.clip);
    });
    expect(lines.filter((l) => !l.ok && !/^(material|johnrMaterial)$/.test(l.kind))).toEqual([]); // light-glazing55: material lines are tested in bakeInputs.test.ts (stale on light-glazing55 until its re-bake)
    expect(lines.filter((l) => l.kind === 'layout').length).toBe(10);
    expect(bgSha).toBe(bgLayoutSha(shipped));
  });
  it('nor does any other change to men (clip, body, turn, place) or to metadata (photo, confidence, group, note, simulated)', async () => {
    const { lines, bgSha } = await copyWith((b) => {
      b.men.forEach((m, i) => {
        m.clip = CLIPS[(CLIPS.indexOf(m.clip as string) + 1) % CLIPS.length];
        m.body = m.body === 'b1' ? 'b2' : 'b1';
        m.rotZ = (m.rotZ as number) + 90;
        (m.at as { X: number }).X += 1 + i * 0.01;
        m.confidence = 'high';
        m.photo = ['R999'];
      });
      b.men.push({ ...b.men[0], id: 'bg.man.extra' });
      for (const p of b.placements) Object.assign(p, { photo: ['R999'], confidence: 'high', group: 'other', note: 'edited', simulated: true });
      b.about = 'edited';
    });
    expect(lines.filter((l) => !l.ok && !/^(material|johnrMaterial)$/.test(l.kind))).toEqual([]); // light-glazing55: material lines are tested in bakeInputs.test.ts (stale on light-glazing55 until its re-bake)
    expect(bgSha).toBe(bgLayoutSha(shipped));
  });
  it('a moved, turned or re-tagged placement still voids every part (offline and runtime)', async () => {
    for (const edit of [
      (b: Bg) => ((b.placements[5].at as { Y: number }).Y += 0.01),
      (b: Bg) => (b.placements[5].rotZ = (b.placements[5].rotZ as number) + 1),
      (b: Bg) => (b.placements[5].state = b.placements[5].state === 'AB' ? 'B' : 'AB'),
      (b: Bg) => (b.placements[5].asset = b.placements[6].asset === b.placements[5].asset ? 'prop.bg.other' : b.placements[6].asset),
    ]) {
      const { lines, bgSha } = await copyWith(edit);
      const lay = lines.filter((l) => l.kind === 'layout');
      expect(lay.length).toBe(10);
      expect(lay.every((l) => !l.ok)).toBe(true);
      expect(bgSha).not.toBe(bgLayoutSha(shipped));
    }
  });
});
