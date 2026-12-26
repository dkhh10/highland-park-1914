import { describe, expect, it } from "vitest";
import { Governor, LADDER, START_LEVEL } from "../governor";

/** A screen at 60 Hz, a GPU that needs `need(t)` ms at level 0, and other programs that add `other(t)` ms to a frame. */
function play(seconds: number, need: (t: number) => number, other: (t: number) => number = () => 0, timer = true) {
  const g = new Governor(), moves: { t: number; level: number }[] = [];
  let t = 0, seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  while (t < seconds) {
    const own = need(t) * LADDER[g.level].cost * (0.97 + 0.06 * rnd()), all = own + other(t) * (0.6 + 0.8 * rnd());
    const dt = Math.max(1, Math.ceil(all / 16.67)) * 0.01667;
    // with frames in the queue a part of the others' work is counted as ours
    if (timer && rnd() < 0.3) g.measured(own + (all - own) * rnd());
    if (g.frame({ dt, busy: 0.004 })) moves.push({ t, level: g.level });
    t += dt;
  }
  const turns = moves.filter((m, i) => i > 1 && Math.sign(m.level - moves[i - 1].level) !== Math.sign(moves[i - 1].level - moves[i - 2].level)).length;
  return { g, moves, turns };
}

describe("governor", () => {
  it("leaves a scene that fits alone or lets it get finer", () => {
    const { g, moves } = play(120, () => 11);
    expect(g.level).toBeLessThanOrEqual(START_LEVEL);
    expect(moves.every((m) => m.level < START_LEVEL)).toBe(true);
  });
  it("goes down until the frames fit and then stays there for long stretches", () => {
    const { g, turns, moves } = play(300, () => 18);
    expect(18 * LADDER[g.level].cost).toBeLessThan(17);
    expect(moves[0].t).toBeLessThan(4);
    expect(turns).toBeLessThanOrEqual(7); // a try upwards now and then, ever rarer
  });
  it("comes back slowly when the dear view is over", () => {
    const { g, moves } = play(200, (t) => (t < 30 ? 19 : 10));
    const lowest = Math.max(...moves.map((m) => m.level));
    expect(lowest).toBeGreaterThan(START_LEVEL + 1);
    expect(g.level).toBeLessThanOrEqual(START_LEVEL);
    const ups = moves.filter((m) => m.t > 30);
    for (let i = 1; i < ups.length; i++) expect(ups[i].t - ups[i - 1].t).toBeGreaterThan(4);
  });
  it("does not hunt when another program comes and goes", () => {
    const { turns, moves } = play(300, () => 10.5, (t) => (Math.floor(t / 7) % 2 ? 14 : 0));
    expect(turns).toBeLessThanOrEqual(4);
    expect(moves.length).toBeLessThanOrEqual(12);
  });
  it("does not leave the picture coarse because of late frames that are not ours", () => {
    const { g } = play(240, (t) => (t < 20 ? 19 : 7), (t) => (Math.floor(t * 2) % 3 ? 0 : 25));
    expect(g.level).toBeLessThanOrEqual(START_LEVEL);
  });
  it("gives a step back that did not help", () => {
    // the GPU timer shows long passes whatever the level is
    const g = new Governor(); const seen: number[] = [];
    for (let i = 0; i < 900; i++) { if (i % 5 === 0) g.measured(24); if (g.frame({ dt: 0.033, busy: 0.004 })) seen.push(g.level); }
    expect(seen.length).toBeLessThanOrEqual(4);
    expect(g.level).toBe(START_LEVEL);
  });
  it("does not take a chip that runs slowly for a scene that costs too much", () => {
    // passes that always do the same work take half as long again: so does everything, and a coarser picture would not change it
    const g = new Governor(); let t = 0;
    for (let i = 0; i < 9000; i++) { const slow = t > 10 && Math.floor(t / 9) % 3 > 0 ? 1.5 : 1; if (i % 4 === 0) g.measured(10.5 * slow * LADDER[g.level].cost, 1.6 * slow); const dt = slow > 1 && i % 3 === 0 ? 1 / 30 : 1 / 60; t += dt; g.frame({ dt, busy: 0.004 }); expect(g.level).toBeLessThanOrEqual(START_LEVEL); }
  });
  it("still goes down when the scene itself is too dear at the full clock", () => {
    const g = new Governor(); let t = 0;
    for (let i = 0; i < 3000; i++) { const ms = 19 * LADDER[g.level].cost; if (i % 4 === 0) g.measured(ms, 1.6 * (0.97 + 0.06 * ((i * 7) % 10) / 10)); const dt = ms > 16.7 ? 1 / 30 : 1 / 60; t += dt; g.frame({ dt, busy: 0.004 }); }
    expect(g.level).toBeGreaterThan(START_LEVEL);
  });
  it("does not coarsen the picture for a main thread that is the slower of the two, and does not keep it coarse for it", () => {
    // as read during the ride through 1913: main thread 17 to 20 ms, GPU 12 to 15, a quarter of the frames late
    const g = new Governor(); let t = 0;
    const run = (s: number, gpu: number, busy: number, every: number) => { for (const end = t + s, i = { n: 0 }; t < end; i.n++) { if (i.n % 4 === 0) g.measured(gpu * LADDER[g.level].cost); const dt = i.n % every === 0 ? 1 / 30 : 1 / 60; t += dt; g.frame({ dt, busy }); } };
    run(60, 14, 0.018, 4); expect(g.level).toBe(START_LEVEL);
    run(60, 11.5, 0.018, 4); expect(g.level).toBe(START_LEVEL); // nor finer while frames are late
    run(10, 19, 0.008, 2); expect(g.level).toBeGreaterThan(START_LEVEL);
    run(120, 11.5, 0.018, 4); expect(g.level).toBe(START_LEVEL);
  });
  it("works from late frames alone where the browser has no GPU timer, and not when the main thread is the cause", () => {
    expect(play(60, () => 19, () => 0, false).g.level).toBeGreaterThan(START_LEVEL);
    const g = new Governor();
    for (let i = 0; i < 600; i++) g.frame({ dt: 0.04, busy: 0.036 });
    expect(g.level).toBe(START_LEVEL);
  });
});
