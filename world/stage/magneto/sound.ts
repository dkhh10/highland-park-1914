// What is heard in the magneto room: every sound is something that happens in the picture at that moment (a part let go on the wheel or taken from its tray, a turn of
// the crank, a wheel pushed against the next, a link on the sprocket). Played by the hall's own engine with its recorded kinds of blow; levels are estimates (D411).
import type { ScoreOut } from "../audio/score";
import { SHOTS, type ShotId } from "../audio/sounds";
import { toWorld, type Place } from "./crew";
import type { Shop } from "./jobs";

interface Hit { t: number; shot: ShotId; gain: number; /** Place along the line and across it (m). */ x: number; z: number; who: number }
/** Loudness against the hall's same kind of blow (dB), estimates: a magnet snaps on to iron, a bolt drops into its hole. */
const GAIN = { magnet: 13, washer: -3, bolt: 4, spool: 8, take: -5, push: 10, crank: 7, chain: -4 };
const PITCH = 0.4224 / 8; // links of the chain as modelled (m): mach.magneto.chain.segment, estimate D010 b
export class Clatter {
  private readonly hits: Hit[] = [];
  constructor(private readonly shop: Shop, private readonly place: Place, private readonly ends: [number, number]) {
    const { track, x, plan } = shop, z = (k: number): number => shop.facing(k) * 0.12;
    shop.jobs.forEach((j, k) => {
      for (const h of j.held) { this.hits.push({ t: h.t1, shot: h.kind === "magnet" ? "clink" : h.kind === "spool" ? "light" : h.kind === "bolt" ? "tap" : "clink", gain: GAIN[h.kind], x: x[k], z: z(k), who: k }); this.hits.push({ t: h.t0, shot: "clink", gain: GAIN.take, x: x[k], z: z(k) * 3, who: k }); }
    });
    // a row of wheels that moves up: iron on iron where it comes to rest
    if (shop.state === "A") track.steps.forEach((s, i) => { if (s.t > 0 && i % 2 === 0) this.hits.push({ t: s.t + 0.6, shot: "medium", gain: GAIN.push - 14, x: shop.wheelX(s.unit, s.t + 1), z: 0, who: s.unit }); });
    void plan; this.hits.sort((a, b) => a.t - b.t);
  }
  /** Adds what happened from t0 to t1 (s of the plant) to the frame. `soft`: time runs fast. */
  add(t0: number, t1: number, out: ScoreOut, ear: { x: number; z: number }, soft: boolean): void {
    if (!(t1 > t0) || t1 - t0 > 3) return; const { shop, place } = this;
    const say = (h: Omit<Hit, "t">, y: number, reach: number): void => { const [x, z] = toWorld(place, h.x, h.z); if (Math.hypot(x - ear.x, z - ear.z) < reach) out.sounds.push({ delay: 0, shot: h.shot, level: SHOTS[h.shot].level + h.gain + (((h.who * 37 + h.x * 91) % 1) - 0.5) * SHOTS[h.shot].spread, x, y, z, soft, who: h.who }); };
    let a = 0, b = this.hits.length; while (a < b) { const m = (a + b) >> 1; if (this.hits[m].t <= t0) a = m + 1; else b = m; } for (; a < this.hits.length && this.hits[a].t <= t1; a++) say(this.hits[a], shop.plan.rail, 22);
    shop.jobs.forEach((j, k) => { if (!j.tool) return; const u = j.tool(t0).crank / Math.PI, v = j.tool(t1).crank / Math.PI; if (Math.floor(u) !== Math.floor(v)) say({ shot: "brace", gain: GAIN.crank, x: shop.place(k, t1), z: shop.facing(k) * 0.1, who: k }, shop.plan.rail + 0.2, 16); });
    if (shop.state === "B") { const v = shop.track.speed; if (Math.floor((v * t0) / PITCH) !== Math.floor((v * t1) / PITCH)) for (const x of this.ends) { say({ shot: "link", gain: GAIN.chain, x, z: 0, who: 900 }, 0.8, 40); say({ shot: "linkdrop", gain: GAIN.chain, x, z: 0, who: 900 }, 0.8, 40); } }
  }
}
