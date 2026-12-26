// Fast time on the ride (core/ride.ts). At 20 times the speed of life a man who walks goes more than half a metre between two pictures; nobody can follow
// that, he jumps from pose to pose. So whatever goes quicker than an eye follows, a man, a truck, a car that is pushed, is shown where it stands, and not on
// its way there: it is taken out of the picture where it was and put in where the plant's clock has it stand next, and the picture itself lets the one melt
// into the other (Pipeline.linger). Whoever stays is seen whole and at the pace of life (men/timing.ts `calm`).
// Nothing is made up: what is seen in full stands within LAG of its place in the simulation, at the work it has there.
import type { StageFrame } from "../contract";

/** Quicker than this for whoever looks (m/s) nothing is followed: a quick walk (estimate). */
export const QUICK = 2.4;
/** Farthest from its true place that anything is drawn (m), while it catches up with a small quick step; and how soon it has done so (s). */
export const LAG = 0.35, CATCH = 0.09;
/** Up to so many times the speed of life everything is shown as it goes. */
const REAL = 1.5;
/** The man at the bar stands so far behind the middle of his truck (m). */
const BAR = 1.65;
interface Track { x: number; z: number; /** Drawn place less true place. */ ox: number; oz: number; away: boolean; times: number; name: string; n: number }
interface Goes { x: number; z: number }

export class Fast {
  private readonly of = [new Map<string | number, Track>(), new Map<string | number, Track>(), new Map<string | number, Track>()];
  private n = 0; private on = false;
  /** The next picture has nothing to do with the last one (a scene left out, another year). */
  clear(): void { for (const m of this.of) m.clear(); }
  /** Is this man, truck or car on its way now, so that it is not shown? */
  away(kind: "men" | "trucks" | "cars", id: string | number): boolean { return !!this.of[kind === "men" ? 0 : kind === "trucks" ? 1 : 2].get(id)?.away; }
  /** `own`: the car whoever looks sits on; it is always shown. */
  view(f: StageFrame, own: number, rate = f.speed): StageFrame {
    this.n++; this.on = rate > REAL;
    const dt = Math.max(f.dt, 1e-3), [M, T, C] = this.of;
    // who comes out elsewhere has a new name there every time, or the men module would let him turn round from what he did when he was last called so; the number at the end, by which he is known, stays
    let men = this.those(M, f.men, dt, (p) => p.id, (p, t) => ({ ...p, id: t.name + p.id })), trucks = this.those(T, f.trucks, dt, (p) => p.id, (p) => ({ ...p }));
    // a truck and the man at its bar are seen together or not at all: he goes round a bend on another way than it does, and one of them alone would be a truck that rolls by itself (F80)
    if (this.on) {
      const push = f.men.filter((m) => m.action === "push_truck" && !m.handling), gap = (m: { x: number; z: number }, q: { x: number; z: number; heading: number }) => Math.hypot(m.x - q.x + Math.sin(q.heading) * BAR, m.z - q.z + Math.cos(q.heading) * BAR);
      const best = <P,>(all: readonly P[], d: (p: P) => number, far: number): P | undefined => { let b: P | undefined; for (const p of all) { const g = d(p); if (g < far) { far = g; b = p; } } return b; };
      for (const q of f.trucks) {
        const p = best(push, (m) => gap(m, q), 2); if (!p || best(f.trucks, (u) => gap(p, u), 2) !== q) continue; // he goes by behind it, with a truck of his own
        const who = p.id, m = M.get(who), t = T.get(q.id); if (!m || !t || m.away === t.away) continue;
        const o = m.away ? t : m; o.away = true; o.name = `${++o.times}~`;
        if (m === o) men = men.filter((u) => u.id !== who && !u.id.endsWith(`~${who}`)); else trucks = trucks.filter((u) => u.id !== q.id);
      }
    }
    return { ...f, men, trucks, cars: this.those(C, f.cars, dt, (p) => p.id, (p) => ({ ...p }), own) };
  }
  private those<P extends Goes, K extends string | number>(of: Map<string | number, Track>, all: readonly P[], dt: number, key: (p: P) => K, copy: (p: P, t: Track) => P, own?: K): P[] {
    const out: P[] = [];
    for (const p of all) {
      const k = key(p); let t = of.get(k);
      if (!t || t.n < this.n - 1) of.set(k, (t = { x: p.x, z: p.z, ox: 0, oz: 0, away: false, times: 0, name: "", n: 0 }));
      const dx = p.x - t.x, dz = p.z - t.z, quick = this.on && Math.hypot(dx, dz) > QUICK * dt && k !== own;
      t.x = p.x; t.z = p.z; t.n = this.n;
      if (t.away) { if (!quick) { t.away = false; t.ox = t.oz = 0; } }
      else if (quick) { t.ox -= dx; t.oz -= dz; if (Math.hypot(t.ox, t.oz) > LAG) { t.away = true; t.name = `${++t.times}~`; } }
      else { const q = Math.exp(-dt / CATCH); t.ox *= q; t.oz *= q; }
      if (t.away) continue;
      if (Math.abs(t.ox) + Math.abs(t.oz) < 1e-3 && !t.name) { out.push(p); continue; }
      const c = copy(p, t); c.x = p.x + t.ox; c.z = p.z + t.oz; out.push(c);
    }
    return out;
  }
}
