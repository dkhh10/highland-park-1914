// Background layer (decision D014): world/layout/background_se.json is not simulated and has no
// link to the simulation. These checks enforce the rules on the data the frontend loads.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const p = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));
const layer = JSON.parse(readFileSync(p('../layout/background_se.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(p('../../assets/manifest.json'), 'utf8'));
const anim = JSON.parse(readFileSync(p('../../assets/char/char.worker.anim.json'), 'utf8'));
const photoIndex = readFileSync(p('../../docs/reference/photo_index.md'), 'utf8');
const byId = new Map<string, any>(manifest.assets.map((a: any) => [a.id, a]));
const items = [...layer.placements, ...layer.men];

describe('background layer (D014)', () => {
  it('has the schema and at least one placement and man', () => {
    expect(layer.schema).toBe('background/0.1');
    expect(layer.placements.length).toBeGreaterThan(0);
    expect(layer.men.length).toBeGreaterThan(0);
  });

  it('marks every asset, placement and man as not simulated; men as illustrative', () => {
    for (const a of layer.assets) expect(a.simulated, a.id).toBe(false);
    for (const x of items) expect(x.simulated, x.id).toBe(false);
    for (const m of layer.men) expect(m.illustrative, m.id).toBe(true);
  });

  it('cites a photograph of the index with a confidence for every item', () => {
    for (const x of [...items, ...layer.groups]) {
      expect(Array.isArray(x.photo) && x.photo.length > 0, x.id).toBe(true);
      for (const r of x.photo) expect(photoIndex.includes(`### ${r} `) || photoIndex.includes(`| ${r} |`), `${x.id}: ${r}`).toBe(true);
      expect(['low', 'low-medium', 'medium', 'medium-high', 'high']).toContain(x.confidence);
    }
  });

  it('carries no simulation link (no station, worker, unit or scenario ids)', () => {
    const text = JSON.stringify({ assets: layer.assets, placements: layer.placements, men: layer.men, groups: layer.groups });
    expect(text).not.toMatch(/"(station|stationId|workerId|unitId|scenario|transport|buffer|op|opId)"\s*:/);
    expect(text).not.toMatch(/magneto\.(A|B)\./);
    for (const x of items) expect(x.id, x.id).toMatch(/^bg\./);
    expect(new Set(items.map((x) => x.id)).size).toBe(items.length);
  });

  it('places only manifest assets; own assets are mach.bg.* / prop.bg.* and marked simulated: false', () => {
    for (const x of layer.placements) expect(byId.has(x.asset), x.asset).toBe(true);
    for (const a of manifest.assets.filter((a: any) => /^(mach|prop)\.bg\./.test(a.id))) {
      expect(a.simulated, a.id).toBe(false);
      expect(a.layer).toBe('background');
      expect(existsSync(p(`../../${a.file}`)), a.file).toBe(true);
      expect(a.lightmapUV2?.pass, a.id).toBe(true);
      expect(a.lightmapUV2?.signedVolume_ft3, a.id).toBeGreaterThan(0);
      expect(a.triangles[0], a.id).toBeLessThanOrEqual(15000);
    }
  });

  it('uses states A, B or AB and idle-safe clips only', () => {
    for (const x of items) expect(['A', 'B', 'AB']).toContain(x.state);
    for (const m of layer.men) {
      const c = anim.clips[m.clip];
      expect(c, m.clip).toBeTruthy();
      expect(c.loop && !c.flowDependent, m.clip).toBe(true);
      expect(layer.rules.idleSafeClips).toContain(m.clip);
      expect(['b1', 'b2', 'b3', 'b4', 'b5']).toContain(m.body);
    }
  });

  it('keeps clear of the magneto line envelope', () => {
    for (const x0 of items) {
      // mach-stacks: a loose flywheel lies on a rack's shelf (note "on <rack id>, ..."); it is held to its rack's
      // placement point, as the one-mesh fill it replaced was (that fill stood on the rack's own point).
      const on = x0.group === 'r004_stacks' ? /^on (\S+?),/.exec((x0 as { note?: string }).note ?? '')?.[1] : undefined;
      const x = on ? items.find((r) => r.id === on)! : x0;
      expect(x, `${x0.id} rack ${on}`).toBeTruthy();
      const inLine = x.at.X > 520 && x.at.X < 600 && x.at.Y > 147 && x.at.Y < 156.5;
      expect(inLine, x0.id).toBe(false);
    }
  });

  it('stays within about 80 ft of the line (pre-pass-7 rule, unchanged, for every item outside the named far-hall groups)', () => {
    // The exemption is a closed list: adding a farHall group needs a change here, so no group can
    // leave the 85-ft rule by setting the flag alone. Far-hall groups hold men only; their static
    // pieces are dressing placements (dressing_se.json far.*), not background placements.
    const FAR_GROUPS = ['far_piston_bench_north', 'far_piston_bench_north_old', 'far_motor_bench', 'far_block_test', 'far_machines', 'far_craneway_stock', 'far_west_stock', 'far_overhead', 'far_hung_shafting', 'far_line_bay_shafting'];
    const flagged = layer.groups.filter((g: any) => g.farHall === true).map((g: any) => g.id).sort();
    expect(flagged).toEqual([...FAR_GROUPS].sort());
    for (const p of layer.placements) expect(FAR_GROUPS.includes(p.group), p.id).toBe(false);
    for (const x of items) {
      if (FAR_GROUPS.includes(x.group)) continue;
      const dx = Math.max(0, 530 - x.at.X, x.at.X - 590);
      expect(Math.hypot(dx, x.at.Y - 151.5), x.id).toBeLessThanOrEqual(85);
    }
  });

  it('stays within about 80 ft of the line (far-hall groups: inside the shop block or Craneway No. 1)', () => {
    // Environment pass 7 (D025 item 3): groups marked farHall fill the hall out to the plan's
    // boundaries; they must still stand inside the south-east block (X 483-741, Y 30-568) or
    // Craneway No. 1 (X 427-483), and carry farHall only together with a far_ group id.
    const far = new Set(layer.groups.filter((g: any) => g.farHall === true).map((g: any) => g.id));
    for (const g of far) expect(String(g), String(g)).toMatch(/^far_/);
    for (const x of items) {
      if (far.has(x.group)) {
        expect(x.at.X >= 427 && x.at.X <= 741 && x.at.Y >= 30 && x.at.Y <= 568, x.id).toBe(true);
        continue;
      }
      const dx = Math.max(0, 530 - x.at.X, x.at.X - 590);
      expect(Math.hypot(dx, x.at.Y - 151.5), x.id).toBeLessThanOrEqual(85);
    }
  });
});
