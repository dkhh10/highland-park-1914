// The scene in which the visitor walks with the man (scenes.ts). With his own keys he goes where he likes; when he does nothing for a while he is taken
// along on a way beside the man's own (way.ts), so that both can be told apart on the floor afterwards.
import type { Pose } from "./scene";

/** At most so fast (m/s); led after so many seconds without a key. */
export const MOST = 3.2, AFTER = 1.2;
/** Nearer than this to a head he gives way (m), and how fast (m/s for each metre), looking so far ahead (s). */
const ROOM = 0.6, PUSH = 12, AHEAD = 0.4;
/** So far down he looks when he is led (rad): the man's feet and the line that begins there are in the picture. */
const DOWN = -0.2;
/** This much of the floor round a column stays free for the eye (m). */
const CLEAR = 0.45;
interface Block { x0: number; x1: number; z0: number; z1: number }
interface At { x: number; z: number }

export class Walk {
  /** Seconds since he last walked by himself; whoever does nothing is taken along from the beginning. */
  idle = AFTER;
  /** He is on the way chosen beforehand, which keeps clear of everybody: the men need not make room, and so walk as they did when it was chosen. */
  planned = false;
  /** The men make room for him: once he has walked by himself, and until he is on that way again. */
  get met(): boolean { return this.own && !this.planned; }
  private own = false; 
  private readonly way: At[] = []; private vx = 0; private vz = 0; private yaw = 0; private pitch = 0; private led = false; private seen = new Map<string, At>(); private s = 0;
  constructor(private readonly eye: number, private readonly blocks: readonly Block[] = [], private readonly plan: readonly (readonly [number, number, number])[] = []) {}
  private at(s: number): At { const P = this.plan, i = Math.max(1, Math.min(P.length - 1, P.findIndex((p) => p[0] >= s) + (s > P[P.length - 1][0] ? P.length : 0))), a = P[i - 1], b = P[i], u = Math.max(0, Math.min(1, (s - a[0]) / (b[0] - a[0]))); return { x: a[1] + (b[1] - a[1]) * u, z: a[2] + (b[2] - a[2]) * u }; }
  private free(x: number, z: number, room = CLEAR): boolean { return !this.blocks.some((b) => x > b.x0 - room && x < b.x1 + room && z > b.z0 - room && z < b.z1 + room); }
  /** The place he is led to in this picture; null: he goes by himself. */
  step(dt: number, me: At & { yaw: number; pitch: number }, man: At | undefined, walks: boolean, others: readonly (At & { id: string })[] = []): Pose | null {
    this.s += dt; const W = this.way, l = W[W.length - 1]; if (man && (!l || Math.hypot(man.x - l.x, man.z - l.z) > 0.08)) W.push({ x: man.x, z: man.z });
    if (walks) this.own = true;
    this.idle = walks ? 0 : this.idle + dt; if (this.idle < AFTER || !man) { if (this.led && !walks) return [me.x, this.eye, me.z, this.yaw, this.pitch]; this.led = this.planned = false; return null; }
    if (!this.led) { this.led = true; this.vx = this.vz = 0; this.yaw = me.yaw; this.pitch = me.pitch; }
    let gx = 0, gz = 0; const far = Math.hypot(man.x - me.x, man.z - me.z);
    {
      const t = this.at(this.s), n = this.at(this.s + 0.2), b = this.at(this.s - 0.2), wx = (n.x - b.x) / 0.4, wz = (n.z - b.z) / 0.4; let tx = t.x, tz = t.z; this.planned = Math.hypot(t.x - me.x, t.z - me.z) < 0.9;
      const clear = (p: At): boolean => { const n = Math.ceil(Math.hypot(p.x - me.x, p.z - me.z) / 0.25); for (let k = 1; k < n; k++) if (!this.free(me.x + ((p.x - me.x) * k) / n, me.z + ((p.z - me.z) * k) / n, CLEAR - 0.1)) return false; return true; };
      if (!clear(t)) { // a column stands between: round it by the corner that is the shortest way
        let least = Infinity; const r = CLEAR + 0.15;
        for (const c of this.blocks) if (Math.hypot(c.x0 - me.x, c.z0 - me.z) < 14) for (const x of [c.x0 - r, c.x1 + r]) for (const z of [c.z0 - r, c.z1 + r]) { const a = Math.hypot(x - me.x, z - me.z), d = a + Math.hypot(t.x - x, t.z - z); if (a > 0.15 && d < least && clear({ x, z })) { least = d; tx = x; tz = z; } }
      }
      const near = Math.max(0, 1 - Math.hypot(tx - me.x, tz - me.z) / 2.5); gx = (tx - me.x) * 6 + wx * near; gz = (tz - me.z) * 6 + wz * near; const v = Math.hypot(gx, gz), k = Math.min(1, MOST / Math.max(v, 1e-6)); gx *= k; gz *= k;
    }
    const room = this.planned ? 0.5 : ROOM;
    for (const o of others) { if (!o.id.includes("/")) continue; // he makes room for whoever comes the other way, before they meet
      const w = this.seen.get(o.id), ux = w ? (o.x - w.x) / dt : 0, uz = w ? (o.z - w.z) / dt : 0; let dx = me.x - o.x, dz = me.z - o.z; const vx = this.vx - ux, vz = this.vz - uz, v = vx * vx + vz * vz, t = v > 0.01 ? Math.min(AHEAD, Math.max(0, -(dx * vx + dz * vz) / v)) : 0;
      dx += vx * t; dz += vz * t; const d = Math.hypot(dx, dz) || 1e-3; if (d < room) { gx += (dx / d) * (room - d) * PUSH; gz += (dz / d) * (room - d) * PUSH; }
    }
    this.seen = new Map(others.map((o) => [o.id, { x: o.x, z: o.z }]));
    const s = 1 - Math.exp(-dt * 9); this.vx += (gx - this.vx) * s; this.vz += (gz - this.vz) * s;
    const n = W.length - 1, o = W[Math.max(0, n - 6)], D = Math.hypot(man.x - o.x, man.z - o.z) || 1, on = far < 4 ? 1.1 : 0, lx = man.x + ((man.x - o.x) / D) * on, lz = man.z + ((man.z - o.z) / D) * on; /* a little before him, not at his neck */
    const to = Math.atan2(-(lx - me.x), -(lz - me.z)), turn = ((((to - this.yaw + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI, q = 1 - Math.exp(-dt * 2); this.yaw += turn * q; this.pitch += (DOWN - this.pitch) * q;
    let x = me.x + this.vx * dt, z = me.z + this.vz * dt;
    if (this.free(me.x, me.z)) { if (!this.free(x, me.z)) x = me.x; if (!this.free(x, z)) z = me.z; } // along the column, never through it
    return [x, this.eye, z, this.yaw, this.pitch];
  }
}
