// Guard (D036 item 5b): world/layout/background_se.json and the far.* lines of
// world/layout/dressing_se.json are written by world/tools/make_background.ts and must equal what
// it produces from the other inputs. This test runs the generator in memory (generateBackground,
// no file written) and compares with the committed files.
//
// History (D036 item 5): from commit f505d17 (D029 item 4, tarpaulin extents per state) to
// machinery pass 6 the committed background_se.json was out of step with its generator by 86 records
// (eight more belt drops on girder row Y 161.5 moved every machine placement after the first new
// belt; bg.flywheel_racks.03 skipped). Machinery pass 6 regenerated the layout and removed the
// recorded gap: the test now holds the committed files and the generator together EXACTLY. Any
// drift fails; re-run `npx tsx world/tools/make_background.ts` and commit its output (the lighting
// bake follows the placement ids, so a regenerate also needs a re-bake by the lighting owner).
// To list the differences when it fails: PRINT_BG_GAP=1 npx vitest run world/test/backgroundGenerator.test.ts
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

  it('the placement and man records equal the generator output exactly (gap of D036 item 5 closed in machinery pass 6)', () => {
    const d = differences(committed, regenerated);
    if (process.env.PRINT_BG_GAP) console.log(d.map((s) => `  '${s}',`).join('\n'));
    expect(d).toEqual([]);
  });

  it('the byte-exact file equals the generator output (whole text, not only the records)', () => {
    expect(r.backgroundText).toBe(read('world/layout/background_se.json'));
  });
});
