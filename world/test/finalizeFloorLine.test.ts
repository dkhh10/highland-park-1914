// light-season54 (D237 ruling 5): a full finalize must not drop the floorLine record. bake_all.sh bakes floorline@A
// and floorline@B by default, and light_finalize.py's full merge refuses to write a record that loses a floorLine
// state the shipped record had (unless --drop-floorline). Runs light_finalize.py with Blender's bundled Python
// (numpy + Pillow; no Blender, no Cycles) on a fixture tree under build/; skipped where no such Python exists.
import { spawnSync } from 'node:child_process';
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

function write(root: string, p: string, data: string | object) {
  const f = join(root, p);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, typeof data === 'string' ? data : JSON.stringify(data));
}

describe('bake_all.sh default parts include floorline@A and floorline@B', () => {
  it('the default PARTS list names both floorline parts', () => {
    const src = readFileSync(repo('world/blender/bake_all.sh'), 'utf8');
    const m = src.match(/^PARTS="\$\{\*:-([^}]*)\}"/m);
    expect(m, 'default PARTS line').toBeTruthy();
    const parts = m![1].split(/\s+/);
    expect(parts).toContain('floorline@A');
    expect(parts).toContain('floorline@B');
    expect(spawnSync('sh', ['-n', repo('world/blender/bake_all.sh')]).status).toBe(0);
  });
});

describe.skipIf(!PY)('light_finalize.py full merge refuses to drop the floorLine record (D237 r5)', () => {
  const PARTS = ['floor', 'shell', 'inst', 'bg', 'probes', 'lineao', 'probes@A', 'probes@B'];
  function fixture(name: string, floorlineFragments: boolean) {
    const root = repo(`build/test_finalize_floorline/${name}`);
    rmSync(root, { recursive: true, force: true });
    mkdirSync(root, { recursive: true });
    write(root, 'world/lighting/shop_se.json', { bakes: [{ id: 'overcast' }], bakeSettings: { aoDistance_m: 1.0, fileEncoding: {} } });
    const old = { schema: 'lightmap/0.1', bakeId: 'overcast', floorLine: { states: { A: 'a.webp', B: 'b.webp' } } };
    write(root, 'assets/light/shop_se.lightmap.json', old);
    for (const p of PARTS) write(root, `build/light/part_${p}.json`, { timings_s: { [p]: 1 } });
    if (floorlineFragments)
      for (const st of ['A', 'B']) write(root, `build/light/part_floorline@${st}.json`, { floorLine: { states: { [st]: `${st}.new.webp` } } });
    return root;
  }
  const merge = (root: string, extra: string[] = []) =>
    spawnSync(PY!, ['-c', `import sys; sys.argv = ['light_finalize.py'] + ${JSON.stringify(extra)}; sys.path.insert(0, ${JSON.stringify(dirname(SCRIPT))}); import light_finalize as lf; lf.merge(); print('MERGED')`], { cwd: root, encoding: 'utf8' });

  it('without floorline fragments: refused, nothing written', () => {
    const root = fixture('refuse', false);
    const before = readFileSync(join(root, 'assets/light/shop_se.lightmap.json'), 'utf8');
    const r = merge(root);
    expect(r.status).not.toBe(0);
    expect(r.stderr + r.stdout).toMatch(/REFUSED.*floorLine record of state\(s\) A, B/);
    expect(readFileSync(join(root, 'assets/light/shop_se.lightmap.json'), 'utf8')).toBe(before);
  });
  it('with the floorline fragments: merged, both states kept', () => {
    const root = fixture('keep', true);
    const r = merge(root);
    expect(r.status, r.stderr).toBe(0);
    const m = JSON.parse(readFileSync(join(root, 'assets/light/shop_se.lightmap.json'), 'utf8'));
    expect(Object.keys(m.floorLine.states).sort()).toEqual(['A', 'B']);
  });
  it('--drop-floorline drops it on purpose', () => {
    const root = fixture('drop', false);
    const r = merge(root, ['--drop-floorline']);
    expect(r.status, r.stderr).toBe(0);
    const m = JSON.parse(readFileSync(join(root, 'assets/light/shop_se.lightmap.json'), 'utf8'));
    expect(m.floorLine).toBeUndefined();
  });
});
