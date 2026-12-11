// Guard (D036 item 5b): world/layout/background_se.json and the far.* lines of
// world/layout/dressing_se.json are written by world/tools/make_background.ts and must equal what
// it produces from the other inputs. This test runs the generator in memory (generateBackground,
// no file written) and compares with the committed files.
//
// KNOWN GAP, still open (D036 item 5): the committed background_se.json is out of step with its
// generator. Cause, measured: environment pass 10's predecessor "Tarpaulin extents per state as
// data" (commit f505d17, D029 item 4) replaced the six continuous tarpaulin sheets over girder row
// Y 161.5 by per-state sheets (plant.json structure.bldg.shop.tarpaulins.extents; dressing.ts
// skips belt drops under a sheet), so eight more belt drops stand on that row (X 571.8 to 631.4;
// 625 -> 633 d14 drops). The machines group takes its belts sorted by Y then X, so every machine
// from the first new belt on moves or changes type; one flywheel rack then hits a new machine and
// is skipped. dressing_se.json is not affected. Closing it needs a regenerate and a lighting
// bake (the bake rects follow the placement ids), which is not done here.
//
// The test passes only if the difference is EXACTLY the recorded set below: every id that differs,
// with a hash of the committed record and of the regenerated record. Any other drift (a new id, a
// changed record, a changed top-level field, a changed dressing file) fails, and so does closing
// the gap: when the layout is regenerated, delete KNOWN_GAP (leave the empty list) in the same commit.
// To list the current differences: PRINT_BG_GAP=1 npx vitest run world/test/backgroundGenerator.test.ts
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { generateBackground } from '../tools/make_background';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const read = (p: string) => readFileSync(repo(p), 'utf8');

type Rec = { id: string; [k: string]: unknown };
const h = (r: unknown) => createHash('sha1').update(JSON.stringify(r)).digest('hex').slice(0, 8);

/** One line per differing id: "<list>:<id>:<kind>:<committed hash>:<regenerated hash>" ("-" where absent). */
function differences(committed: Record<string, any>, regenerated: Record<string, any>): string[] {
  const out: string[] = [];
  for (const list of ['placements', 'men'] as const) {
    const a = new Map<string, Rec>((committed[list] as Rec[]).map((r) => [r.id, r]));
    const b = new Map<string, Rec>((regenerated[list] as Rec[]).map((r) => [r.id, r]));
    for (const [id, r] of a) {
      const q = b.get(id);
      if (!q) out.push(`${list}:${id}:onlyCommitted:${h(r)}:-`);
      else if (JSON.stringify(r) !== JSON.stringify(q)) out.push(`${list}:${id}:changed:${h(r)}:${h(q)}`);
    }
    for (const [id, q] of b) if (!a.has(id)) out.push(`${list}:${id}:onlyRegenerated:-:${h(q)}`);
  }
  return out.sort();
}

// The recorded gap (D036 item 5b, open). Produced by PRINT_BG_GAP=1 on main at commit 31a2165.
const KNOWN_GAP: string[] = [
  'men:bg.man.machines.01:changed:8a1c1a22:74f540f9',
  'men:bg.man.machines.02:changed:5d1e7b47:66608bb1',
  'men:bg.man.machines.03:changed:58d8611a:08bf8d7e',
  'men:bg.man.machines.04:changed:6be97387:934aa7dd',
  'men:bg.man.machines.05:changed:f01615c4:55d20c58',
  'men:bg.man.machines.06:changed:db22d6af:bfec94f0',
  'men:bg.man.machines.07:changed:820454a0:de0b6f78',
  'men:bg.man.machines.08:changed:20cbafa9:d57ca541',
  'men:bg.man.machines.09:changed:362fdea4:40e75d8a',
  'men:bg.man.machines.10:changed:8853096b:4806abd0',
  'men:bg.man.machines.11:changed:f621957b:5007c589',
  'men:bg.man.machines.12:changed:2a37d8be:9ec8f12c',
  'men:bg.man.machines.13:changed:522d86f4:62ca7ea0',
  'men:bg.man.machines.14:changed:9ea1ac7d:8d5a9e5b',
  'men:bg.man.machines.15:changed:22816426:24a5167e',
  'men:bg.man.machines.16:changed:9525be99:d012fc01',
  'men:bg.man.machines.17:changed:98a70bc4:869160b0',
  'men:bg.man.machines.18:changed:63614f94:54ccef62',
  'men:bg.man.machines.19:changed:7f8eb083:cebc4041',
  'men:bg.man.machines.20:changed:cbbaf1b8:a985b5e7',
  'men:bg.man.machines.21:onlyRegenerated:-:f884ee6d',
  'men:bg.man.machines.22:onlyRegenerated:-:7c163d75',
  'placements:bg.flywheel_racks.03:onlyCommitted:c638e648:-',
  'placements:bg.machines.03:changed:f9ed3ef1:79efa778',
  'placements:bg.machines.04:changed:28440d2b:119ae58f',
  'placements:bg.machines.05:changed:7e6e4efa:64b2b380',
  'placements:bg.machines.06:changed:70fc8562:872710f6',
  'placements:bg.machines.07:changed:826157ad:7f53a469',
  'placements:bg.machines.08:changed:6c34d06a:76fb2342',
  'placements:bg.machines.09:changed:97a20452:bbb293b7',
  'placements:bg.machines.10:changed:125b4cf5:09b68b97',
  'placements:bg.machines.11:changed:d09bf169:0c5f54d1',
  'placements:bg.machines.12:changed:ba3b6b23:058ad844',
  'placements:bg.machines.13:changed:6a91f87a:56698336',
  'placements:bg.machines.14:changed:bd16a402:34cdb8e6',
  'placements:bg.machines.15:changed:9e488f69:74861d9e',
  'placements:bg.machines.16:changed:63bf6a11:bdfe627c',
  'placements:bg.machines.17:changed:677fc6d5:0442e1e5',
  'placements:bg.machines.18:changed:0c75fa17:49383036',
  'placements:bg.machines.19:changed:c86dcbb9:66296e6c',
  'placements:bg.machines.20:changed:6ce78ef9:5a9b032f',
  'placements:bg.machines.21:changed:45082afe:050bb35a',
  'placements:bg.machines.22:changed:3f506b9a:b04c23a1',
  'placements:bg.machines.23:changed:0cc8859a:d417110c',
  'placements:bg.machines.24:changed:66e02f16:fe101fd7',
  'placements:bg.machines.25:changed:f845ac80:3c917472',
  'placements:bg.machines.26:changed:2b5977ce:3e1db33e',
  'placements:bg.machines.27:changed:201eba98:647b03aa',
  'placements:bg.machines.28:changed:54d01803:54678e0b',
  'placements:bg.machines.29:changed:8de354e9:f24e13f5',
  'placements:bg.machines.30:changed:953dc334:d182f1de',
  'placements:bg.machines.31:changed:e04b9ad5:05f8cbfe',
  'placements:bg.machines.32:changed:c7ba2730:22409a55',
  'placements:bg.machines.33:changed:a025e3d9:6579c2a6',
  'placements:bg.machines.34:changed:5e822ba6:aa0b627e',
  'placements:bg.machines.35:changed:f95d268e:3330b882',
  'placements:bg.machines.36:changed:467d8046:45cc7264',
  'placements:bg.machines.37:changed:63b90d5e:59eaabab',
  'placements:bg.machines.38:changed:b233975d:6916e030',
  'placements:bg.machines.39:changed:8a2ac021:435a79a8',
  'placements:bg.machines.40:changed:970c075d:0e9c1cb9',
  'placements:bg.machines.41:changed:ffe5fcc5:4b346305',
  'placements:bg.machines.42:changed:3bca4f38:29dc3468',
  'placements:bg.machines.43:changed:49420770:d889e15b',
  'placements:bg.machines.44:changed:d1ef2221:686c0b37',
  'placements:bg.machines.45:changed:6da77492:3d0280fe',
  'placements:bg.machines.46:changed:c49e6311:219690a8',
  'placements:bg.machines.47:changed:85991713:979f9d80',
  'placements:bg.machines.48:changed:c4277f7b:3f19e3de',
  'placements:bg.machines.49:changed:c3cec851:9c52d398',
  'placements:bg.machines.50:changed:10f02194:7fd7bd61',
  'placements:bg.machines.51:changed:ce46e5e9:e5089d3b',
  'placements:bg.machines.52:changed:804dd1bf:80c96f64',
  'placements:bg.machines.53:changed:de4433ab:57728aad',
  'placements:bg.machines.54:changed:d8f8ab6b:a869beba',
  'placements:bg.machines.55:changed:98c03d41:8fc17f11',
  'placements:bg.machines.56:changed:29e1b8e4:37a552bf',
  'placements:bg.machines.57:onlyRegenerated:-:421ddb7e',
  'placements:bg.machines.58:onlyRegenerated:-:3f4db958',
  'placements:bg.machines.59:onlyRegenerated:-:b88d27d6',
  'placements:bg.machines.60:onlyRegenerated:-:9ed9fc9e',
  'placements:bg.machines.61:onlyRegenerated:-:d77556e0',
  'placements:bg.machines.62:onlyRegenerated:-:c65fc1c1',
  'placements:bg.machines.63:onlyRegenerated:-:6683696b',
  'placements:bg.machines.64:onlyRegenerated:-:fe0001e3',
  'placements:bg.machines.65:onlyRegenerated:-:4cc6e05f',
];

describe('background layer against its generator (D036 item 5b)', () => {
  const r = generateBackground();   // in memory: nothing is written
  const committed = JSON.parse(read('world/layout/background_se.json'));
  const regenerated = JSON.parse(r.backgroundText);

  it('the dressing file (far.* lines and the hand-written part) equals the generator output byte for byte', () => {
    expect(r.dressingText).toBe(read('world/layout/dressing_se.json'));
  });

  it('every part of background_se.json other than the placement and man records equals the generator output', () => {
    const rest = (o: Record<string, unknown>) => { const { placements: _p, men: _m, ...x } = o; return x; };
    expect(rest(committed)).toEqual(rest(regenerated));
  });

  it('the placement and man records differ from the generator output in exactly the recorded set (known gap, D036 item 5)', () => {
    const d = differences(committed, regenerated);
    if (process.env.PRINT_BG_GAP) console.log(d.map((s) => `  '${s}',`).join('\n'));
    expect(d).toEqual([...KNOWN_GAP].sort());
  });

  it('the gap is the one described: machines group only, plus one flywheel rack', () => {
    const groups = new Set(KNOWN_GAP.map((s) => s.split(':')[1]).map((id) => id.replace(/^bg\.man\./, 'bg.').split('.')[1]));
    expect([...groups].sort()).toEqual(['flywheel_racks', 'machines']);
    expect(KNOWN_GAP.filter((s) => s.includes('flywheel_racks'))).toHaveLength(1);
  });
});
