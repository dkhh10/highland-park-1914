// The scene in which the visitor walks with the man (scenes.ts). With his own keys he goes where he likes; when he does nothing for a while he is taken
// along on the man's own way, a little behind him and beside it, so that both ways can be told apart on the floor afterwards.
import type { Pose } from "./scene";

/** How far behind the man he goes and how far to the left of his way (m); at most so fast (m/s); after so many seconds without a key. Tried out against what hides the man least. */
export const BEHIND = 1, BESIDE = 0.95, MOST = 3.2, AFTER = 1.2;
/** Nearer than this to a head he gives way (m), and how fast (m/s for each metre), looking so far ahead (s). */
const ROOM = 0.8, PUSH = 8, AHEAD = 0.6;
/** This much of the floor round a column stays free for the eye (m). */
const CLEAR = 0.5;
interface Block { x0: number; x1: number; z0: number; z1: number }
interface At { x: number; z: number }

export class Walk {
  /** Seconds since he last walked by himself. */
  idle = 0;
  private readonly way: At[] = []; private vx = 0; private vz = 0; private ox = 0; private oz = 0; private was: At | null = null; private yaw = 0; private pitch = 0; private led = false; private seen = new Map<string, At>();
  constructor(private readonly eye: number, private readonly blocks: readonly Block[] = []) {}
  private free(x: number, z: number, room = CLEAR): boolean { return !this.blocks.some((b) => x > b.x0 - room && x < b.x1 + room && z > b.z0 - room && z < b.z1 + room); }
  /** The place he is led to in this picture; null: he goes by himself. */
  step(dt: number, me: At & { yaw: number; pitch: number }, man: At | undefined, walks: boolean, others: readonly (At & { id: string })[] = []): Pose | null {
    const W = this.way, l = W[W.length - 1]; if (man && (!l || Math.hypot(man.x - l.x, man.z - l.z) > 0.08)) W.push({ x: man.x, z: man.z });
    if (man && dt > 0) { const w = this.was ?? man, s = 1 - Math.exp(-dt * 4); this.ox += ((man.x - w.x) / dt - this.ox) * s; this.oz += ((man.z - w.z) / dt - this.oz) * s; this.was = { x: man.x, z: man.z }; } // his own pace, so that one keeps up with him
    this.idle = walks ? 0 : this.idle + dt; if (this.idle < AFTER || !man) { if (this.led && !walks) return [me.x, this.eye, me.z, this.yaw, this.pitch]; this.led = false; return null; }
    if (!this.led) { this.led = true; this.vx = this.vz = 0; this.yaw = me.yaw; this.pitch = me.pitch; }
    let gx = 0, gz = 0; const far = Math.hypot(man.x - me.x, man.z - me.z);
    if (far > BEHIND) {
      let i = W.length - 1, d = 0; while (i > 0 && d < BEHIND) { d += Math.hypot(W[i].x - W[i - 1].x, W[i].z - W[i - 1].z); i--; }
      const a = W[Math.max(0, i - 8)], b = W[Math.min(W.length - 1, i + 8)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1, ux = (b.z - a.z) / L, uz = -(b.x - a.x) / L;
      let out = BESIDE; while (out > 0 && !this.free(W[i].x + ux * out, W[i].z + uz * out, CLEAR + 0.1)) out -= 0.05; // beside a column he falls in behind the man
      let tx = W[i].x + ux * out, tz = W[i].z + uz * out;
      const clear = [0.2, 0.4, 0.6, 0.8].every((k) => this.free(me.x + (tx - me.x) * k, me.z + (tz - me.z) * k, CLEAR - 0.05));
      if (!clear) { let k = 0, least = Infinity; W.forEach((p, n) => { const q = Math.hypot(p.x - me.x, p.z - me.z); if (q < least) { least = q; k = n; } }); const p = W[Math.min(i, k + 15)]; tx = p.x; tz = p.z; } // a column stands between: onto the man's own way, which goes round it
      const near = Math.max(0, 1 - Math.hypot(tx - me.x, tz - me.z) / 2.5); gx = (tx - me.x) * 1.7 + this.ox * near; gz = (tz - me.z) * 1.7 + this.oz * near; const v = Math.hypot(gx, gz), k = Math.min(1, MOST / Math.max(v, 1e-6)); gx *= k; gz *= k;
    }
    for (const o of others) { // he makes room for whoever comes the other way, before they meet
      const w = this.seen.get(o.id), ux = w ? (o.x - w.x) / dt : 0, uz = w ? (o.z - w.z) / dt : 0; let dx = me.x - o.x, dz = me.z - o.z; const vx = this.vx - ux, vz = this.vz - uz, v = vx * vx + vz * vz, t = v > 0.01 ? Math.min(AHEAD, Math.max(0, -(dx * vx + dz * vz) / v)) : 0;
      dx += vx * t; dz += vz * t; const d = Math.hypot(dx, dz) || 1e-3; if (d < ROOM) { gx += (dx / d) * (ROOM - d) * PUSH; gz += (dz / d) * (ROOM - d) * PUSH; }
    }
    this.seen = new Map(others.map((o) => [o.id, { x: o.x, z: o.z }]));
    const s = 1 - Math.exp(-dt * 5); this.vx += (gx - this.vx) * s; this.vz += (gz - this.vz) * s;
    const n = W.length - 1, o = W[Math.max(0, n - 6)], D = Math.hypot(man.x - o.x, man.z - o.z) || 1, on = far < 4 ? 1.6 : 0, lx = man.x + ((man.x - o.x) / D) * on, lz = man.z + ((man.z - o.z) / D) * on; /* a little before him, not at his neck */
    const to = Math.atan2(-(lx - me.x), -(lz - me.z)), turn = ((((to - this.yaw + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI, q = 1 - Math.exp(-dt * 2); this.yaw += turn * q; this.pitch += (-0.14 - this.pitch) * q;
    let x = me.x + this.vx * dt, z = me.z + this.vz * dt;
    if (this.free(me.x, me.z)) { if (!this.free(x, me.z)) x = me.x; if (!this.free(x, z)) z = me.z; } // along the column, never through it
    return [x, this.eye, z, this.yaw, this.pitch];
  }
}
