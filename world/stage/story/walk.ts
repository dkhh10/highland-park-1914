// The scene in which the visitor walks with the man (scenes.ts). With his own keys he goes where he likes; when he does nothing for a while he is taken
// along on the man's own way, a little behind him and beside it, so that both ways can be told apart on the floor afterwards.
import type { Pose } from "./scene";

/** How far behind the man he goes and how far to the left of his way (m); at most so fast (m/s); after so many seconds without a key. Tried out against what hides the man least. */
export const BEHIND = 1, BESIDE = 0.95, MOST = 3.2, AFTER = 1.2;
/** Nearer than this to a head he gives way (m), and how fast (m/s for each metre). */
const ROOM = 0.8, PUSH = 5;
interface At { x: number; z: number }

export class Walk {
  /** Seconds since he last walked by himself. */
  idle = 0;
  private readonly way: At[] = []; private vx = 0; private vz = 0; private ox = 0; private oz = 0; private was: At | null = null; private yaw = 0; private pitch = 0; private led = false;
  constructor(private readonly eye: number) {}
  /** The place he is led to in this picture; null: he goes by himself. */
  step(dt: number, me: At & { yaw: number; pitch: number }, man: At | undefined, walks: boolean, others: readonly At[] = []): Pose | null {
    const W = this.way, l = W[W.length - 1]; if (man && (!l || Math.hypot(man.x - l.x, man.z - l.z) > 0.08)) W.push({ x: man.x, z: man.z });
    if (man && dt > 0) { const w = this.was ?? man, s = 1 - Math.exp(-dt * 4); this.ox += ((man.x - w.x) / dt - this.ox) * s; this.oz += ((man.z - w.z) / dt - this.oz) * s; this.was = { x: man.x, z: man.z }; } // his own pace, so that one keeps up with him
    this.idle = walks ? 0 : this.idle + dt; if (this.idle < AFTER || !man) { if (this.led && !walks) return [me.x, this.eye, me.z, this.yaw, this.pitch]; this.led = false; return null; }
    if (!this.led) { this.led = true; this.vx = this.vz = 0; this.yaw = me.yaw; this.pitch = me.pitch; }
    let gx = 0, gz = 0; const far = Math.hypot(man.x - me.x, man.z - me.z);
    if (far > BEHIND) {
      let i = W.length - 1, d = 0; while (i > 0 && d < BEHIND) { d += Math.hypot(W[i].x - W[i - 1].x, W[i].z - W[i - 1].z); i--; }
      const a = W[Math.max(0, i - 8)], b = W[Math.min(W.length - 1, i + 8)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1, tx = W[i].x + ((b.z - a.z) / L) * BESIDE, tz = W[i].z - ((b.x - a.x) / L) * BESIDE;
      const near = Math.max(0, 1 - Math.hypot(tx - me.x, tz - me.z) / 2.5); gx = (tx - me.x) * 1.7 + this.ox * near; gz = (tz - me.z) * 1.7 + this.oz * near; const v = Math.hypot(gx, gz), k = Math.min(1, MOST / Math.max(v, 1e-6)); gx *= k; gz *= k;
    }
    for (const o of others) { const dx = me.x - o.x, dz = me.z - o.z, d = Math.hypot(dx, dz) || 1; if (d < ROOM) { gx += (dx / d) * (ROOM - d) * PUSH; gz += (dz / d) * (ROOM - d) * PUSH; } } // he makes room for whoever comes the other way
    const s = 1 - Math.exp(-dt * 5); this.vx += (gx - this.vx) * s; this.vz += (gz - this.vz) * s;
    const n = W.length - 1, o = W[Math.max(0, n - 6)], D = Math.hypot(man.x - o.x, man.z - o.z) || 1, on = far < 4 ? 1.6 : 0, lx = man.x + ((man.x - o.x) / D) * on, lz = man.z + ((man.z - o.z) / D) * on; /* a little before him, not at his neck */
    const to = Math.atan2(-(lx - me.x), -(lz - me.z)), turn = ((((to - this.yaw + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI, q = 1 - Math.exp(-dt * 2); this.yaw += turn * q; this.pitch += (-0.14 - this.pitch) * q;
    return [me.x + this.vx * dt, this.eye, me.z + this.vz * dt, this.yaw, this.pitch];
  }
}
