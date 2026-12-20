// Light pass 24 (D122 ruling 1a): world/blender/light_finalize.py --parts / --probes-only writes
// exactly the records of the parts baked and nothing else. Runs the script with Blender's bundled
// Python (numpy + Pillow) on a small fixture tree under build/; skipped where no such Python exists.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const SCRIPT = repo('world/blender/light_finalize.py');

function blenderPython(): string | null {
  if (process.env.HP_BPY && existsSync(process.env.HP_BPY)) return process.env.HP_BPY;
  const base = '/Applications/Blender.app/Contents/Resources';
  if (!existsSync(base)) return null;
  for (const v of readdirSync(base)) {
    const bin = join(base, v, 'python/bin');
    if (!existsSync(bin)) continue;
    const py = readdirSync(bin).find((f) => /^python3(\.\d+)?$/.test(f));
    if (py) return join(bin, py);
  }
  return null;
}
const PY = blenderPython();
const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex');

function write(root: string, p: string, data: string | Buffer | object) {
  const f = join(root, p);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data));
}

/** A fixture tree: a previous bake record, two fragments of a partial bake and a decoy. */
function fixture(name: string): { root: string; old: any } {
  const root = repo(`build/test_finalize/${name}`);
  rmSync(root, { recursive: true, force: true });
  mkdirSync(root, { recursive: true });
  write(root, 'world/lighting/shop_se.json', {
    bakes: [{ id: 'overcast' }], haze: { density: 1 },
    bakeSettings: { fileEncoding: { rgbQuality: 80, alphaQuality: 70, lowFactor: 4, lowQuality: 85, perAtlas: { bg: { lossless: true } } } },
  });
  write(root, 'assets/manifest.json', { assets: [{ id: 'prop.rack', file: 'assets/prop/prop.rack.glb' }] });
  write(root, 'assets/prop/prop.rack.glb', 'new rack bytes');
  write(root, 'assets/env/env.col.glb', 'column bytes changed after the bake');
  for (const p of ['world/layout/magneto_A.json', 'world/layout/magneto_B.json', 'world/layout/dressing_se.json', 'world/lighting/probe_men.json']) write(root, p, `{"f":"${p}"}`);
  write(root, 'assets/light/shop_se.probes_line_A.bin', Buffer.from([1, 2, 3, 4, 5, 6, 7, 8]));
  write(root, 'assets/light/shop_se.probes_line_B.bin', Buffer.from([9, 9, 9, 9]));
  const old = {
    schema: 'lightmap/0.1', bake: { id: 'overcast' }, bakeId: 'overcast', bakeRun: 'full-1', haze: { density: 0.5 },
    atlases: {
      floor: { file: 'assets/light/shop_se.floor.lm.webp', bytes: 11, range: 0.2 },
      bg: { file: 'assets/light/shop_se.bg.lm.webp', bytes: 22, range: 0.09 },
    },
    instances: { 'env.col': { atlas: 'inst', count: 1, lightmapST: [[1, 1, 0, 0]] } },
    assets: { 'env.col': { sha256: 'a'.repeat(64) } },
    timings_s: { floor: 500, bg: 1300, 'probes@A': 400, 'probes@B': 500 },
    peakMemory_GB: { bg: 4.5 },
    floorMask: { bytes: 33 },
    background: {
      atlas: 'bg', placements: { p1: { asset: 'prop.rack', lightmapST: [1, 1, 0, 0] } },
      assets: { 'prop.rack': { file: 'assets/prop/prop.rack.glb', sha256: 'b'.repeat(64), rehash: 'written by hand' } },
    },
    lineProbes: {
      A: { file: 'assets/light/shop_se.probes_line_A.bin', sha256: 'c'.repeat(64), bytes: 1, encodingMaxRelError: 0.1, inputs: {} },
      B: { file: 'assets/light/shop_se.probes_line_B.bin', sha256: 'd'.repeat(64), bytes: 2, encodingMaxRelError: 0.2, inputs: {} },
    },
  };
  write(root, 'assets/light/shop_se.lightmap.json', old);
  write(root, 'build/light/part_bg.json', {
    atlases: { bg: { file: 'assets/light/shop_se.bg.lm.webp', px: [8, 8], range: 0.1, stats: { coverage: 1 } } },
    timings_s: { bg: 1200 },
    background: { atlas: 'bg', placements: { p1: { asset: 'prop.rack', lightmapST: [1, 1, 0, 0] } } },
  });
  write(root, 'build/light/part_probes@A.json', {
    atlases: {}, timings_s: { 'probes@A': 450 },
    lineProbes: { A: { file: 'assets/light/shop_se.probes_line_A.bin', bytes: 8, encodingMaxRelError: 0.05 } },
  });
  // decoys: a floor fragment and a floor mask png from some other run must not be read
  write(root, 'build/light/part_floor.json', { atlases: { floor: { file: 'assets/light/shop_se.floor.lm.webp', range: 9 } }, timings_s: { floor: 1 } });
  write(root, 'build/light/shop_se.floor_mask.png', 'not a png');
  // the bg bake's lossless png (8 x 8 RGBA), made by the same Python
  const r = spawnSync(PY!, ['-c', "from PIL import Image; Image.new('RGBA', (8, 8), (90, 60, 30, 200)).save('build/light/shop_se.bg.lm.png')"], { cwd: root });
  expect(r.status, String(r.stderr)).toBe(0);
  return { root, old };
}

const run = (root: string, ...args: string[]) => spawnSync(PY!, [SCRIPT, ...args], { cwd: root, encoding: 'utf8' });
const read = (root: string) => JSON.parse(readFileSync(join(root, 'assets/light/shop_se.lightmap.json'), 'utf8'));
const without = (o: any, ...keys: string[]) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));

describe.skipIf(!PY)('light_finalize.py partial mode', () => {
  it('--parts bg replaces the bg atlas, background record and its hashes, and nothing else', () => {
    const { root, old } = fixture('bg');
    const r = run(root, '--parts', 'bg', '--run', 'light-pass24');
    expect(r.status, r.stderr).toBe(0);
    const m = read(root);
    expect(m.background.assets['prop.rack'].sha256).toBe(sha('new rack bytes'));
    expect(m.background.assets['prop.rack'].rehash).toBeUndefined();
    expect(m.atlases.bg.range).toBe(0.1);
    expect(m.atlases.bg.bytes).toBeGreaterThan(0);
    expect(m.atlases.bg.encodingError.fileSha256).toBe(sha(readFileSync(join(root, 'assets/light/shop_se.bg.lm.webp'))));
    expect(existsSync(join(root, 'assets/light/shop_se.bg.lm.low.webp'))).toBe(true);
    expect(m.timings_s).toEqual({ ...old.timings_s, bg: 1200 });
    expect(m.partialBakes).toEqual([expect.objectContaining({ run: 'light-pass24', parts: ['bg'], atlases: ['bg'], records: ['background'] })]);
    // untouched: env hashes (stale column stays stale), floor atlas, line probes, floor mask, run id;
    // light pass 34: the stale haze copy is dropped (the runtime reads world/lighting/shop_se.json)
    expect(m.haze).toBeUndefined();
    expect(without(m, 'atlases', 'background', 'timings_s', 'partialBakes')).toEqual(without(old, 'atlases', 'background', 'timings_s', 'haze'));
    expect(m.atlases.floor).toEqual(old.atlases.floor);
    expect(existsSync(join(root, 'assets/light/shop_se.floor_mask.webp'))).toBe(false);
  });

  it('--probes-only writes the baked state\'s line probe record and hashes, and nothing else', () => {
    const { root, old } = fixture('probes');
    const r = run(root, '--probes-only');
    expect(r.status, r.stderr).toBe(0);
    const m = read(root);
    const A = m.lineProbes.A;
    expect(A.sha256).toBe(sha(Buffer.from([1, 2, 3, 4, 5, 6, 7, 8])));
    expect(A.bytes).toBe(8);
    expect(A.encodingMaxRelError).toBe(0.05);
    expect(A.inputs['world/layout/magneto_A.json']).toBe(sha('{"f":"world/layout/magneto_A.json"}'));
    expect(m.lineProbes.B).toEqual(old.lineProbes.B);
    expect(m.partialBakes[0].parts).toEqual(['probes@A']);
    expect(without(m, 'lineProbes', 'timings_s', 'partialBakes')).toEqual(without(old, 'lineProbes', 'timings_s', 'haze'));
    expect(m.timings_s['probes@A']).toBe(450);
  });

  // Light pass 45 (D198 gap): the floor mask a part was baked with is recorded per part; the shipped mask is hashed
  // (file and pixels) and nothing else is rehashed, so a part baked with another mask stays visibly stale.
  it('--parts bg records the mask the bg part was baked with and keeps the other parts\' entries', () => {
    const { root } = fixture('mask');
    const r0 = spawnSync(PY!, ['-c', "from PIL import Image; Image.new('RGB', (4, 2), (10, 20, 30)).save('assets/light/shop_se.floor_mask.webp', 'WEBP', lossless=True, exact=True)"], { cwd: root });
    expect(r0.status, String(r0.stderr)).toBe(0);
    const px = sha(Buffer.from(Array(8).fill([10, 20, 30]).flat()));
    const lm = read(root);
    lm.floorMask = { file: 'assets/light/shop_se.floor_mask.webp', bakedWith: { floor: 'c'.repeat(64), bg: '9'.repeat(64) } };
    write(root, 'assets/light/shop_se.lightmap.json', lm);
    const frag = JSON.parse(readFileSync(join(root, 'build/light/part_bg.json'), 'utf8'));
    write(root, 'build/light/part_bg.json', { ...frag, floorMaskInput: { pixelSha256: px, px: [4, 2] } });
    const r = run(root, '--parts', 'bg', '--run', 'light-pass45');
    expect(r.status, r.stderr).toBe(0);
    const m = read(root);
    expect(m.floorMask.bakedWith).toEqual({ floor: 'c'.repeat(64), bg: px });
    expect(m.floorMask.pixelSha256).toBe(px);
    expect(m.floorMask.sha256).toBe(sha(readFileSync(join(root, 'assets/light/shop_se.floor_mask.webp'))));
    expect(r.stdout).toMatch(/floor mask changed since these parts were baked .*floor/);
    expect(m.partialBakes[0].records).toContain('floorMask.bakedWith');
  });

  it('refuses a missing fragment, an unknown part, --keep-old and a full finalize of a partial bake', () => {
    const { root, old } = fixture('refuse');
    for (const args of [['--parts', 'lineao'], ['--parts', 'roof'], ['--keep-old'], []]) {
      const r = run(root, ...args);
      expect(r.status, args.join(' ')).not.toBe(0);
      expect(read(root), args.join(' ')).toEqual(old);
    }
  });
});
