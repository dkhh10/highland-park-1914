// He makes room for a man who would walk through him (F138). The men step round him already when they can (agent.ts separate), but a man on his last steps, with a load, or led by
// his work keeps his way, for the simulation says when he is there. Then it is the visitor who goes aside, as anybody would. No time of the plant is touched. All values: estimates.
// Only when somebody would otherwise touch him: until 27 December he set off 1.25 s before anybody who would pass within 0.75 m, and went back to his place afterwards, so that whoever stood beside the way
// of the trucks was slid to and fro all the time, up to 8 m in two minutes (F164). Now he makes room once, as late and as little as will do, and stays there.
import type { WalkBlocker } from "../contract";
import { HALL } from "./plan";

/** So far (m) from the middle of a man he keeps; how far ahead he sees it coming (s); his paces aside (m/s); a man who is farther on than this in one picture was moved, he did not walk (m). */
export const CLEAR = 0.58; const AHEAD = 0.95, PACES = [0.6, 1.4], TURNS = 16, JUMP = 0.7, R = 0.28;
type P = { id: string; x: number; z: number; of?: string };
export class Yield {
  private readonly was = new Map<string, P>(); private vx = 0; private vz = 0;
  /** So far he goes in this picture; null when he stays. Of all ways he takes the one on which no man comes near him, the slowest first. */
  step(v: { x: number; z: number }, men: readonly P[], dt: number, blockers: () => readonly WalkBlocker[]): [number, number] | null {
    if (dt <= 0) return null; if (!men.length) { this.was.clear(); this.vx = this.vz = 0; return null; }
    const near: [number, number, number, number][] = [], pace = new Map<string, readonly [number, number]>();
    for (const m of men) {
      const px = m.x - v.x, pz = m.z - v.z, d = Math.hypot(px, pz), w = this.was.get(m.id); if (d > 5) { if (w) this.was.delete(m.id); continue; } this.was.set(m.id, { id: m.id, x: m.x, z: m.z });
      const jump = !w || Math.hypot(m.x - w.x, m.z - w.z) > JUMP, u = (m.of !== undefined ? pace.get(m.of) : undefined) ?? (jump ? [0, 0] as const : [(m.x - w.x) / dt, (m.z - w.z) / dt] as const); pace.set(m.id, u); near.push([px, pz, u[0], u[1]]);
    }
    const cost = (x: number, z: number): number => { let c = 0; for (const [px, pz, ux, uz] of near) { const rx = ux - x, rz = uz - z, s2 = rx * rx + rz * rz, t = s2 > 1e-4 ? Math.max(0, Math.min(AHEAD, -(px * rx + pz * rz) / s2)) : 0, d = Math.hypot(px + rx * t, pz + rz * t), e = Math.hypot(px + rx * AHEAD, pz + rz * AHEAD); if (d < CLEAR) c += 3 * (CLEAR - d) ** 2 * (1.6 - t / AHEAD); if (px * ux + pz * uz < 0 && x * ux + z * uz > 0 && Math.abs(px * uz - pz * ux) < CLEAR * Math.hypot(ux, uz)) c += 0.05 * (x * ux + z * uz); /* not along before him */ if (e < CLEAR) c += 0.3 * (CLEAR - e) ** 2; } return c; };
    let gx = 0, gz = 0, least = cost(0, 0); if (least > 0.002) {
      const list = blockers().filter((b) => b.minX < v.x + 2 && b.maxX > v.x - 2 && b.minZ < v.z + 2 && b.maxZ > v.z - 2), shut = (x: number, z: number): boolean => x < HALL.minX + R || x > HALL.maxX - R || list.some((b) => x > b.minX - R && x < b.maxX + R && z > b.minZ - R && z < b.maxZ + R), was = shut(v.x, v.z);
      for (const p of PACES) for (let i = 0; i < TURNS; i++) { const a = (i / TURNS) * 2 * Math.PI, x = Math.sin(a) * p, z = Math.cos(a) * p; if (!was && (shut(v.x + x * 0.12, v.z + z * 0.12) || shut(v.x + x * 0.4, v.z + z * 0.4))) continue; const c = cost(x, z) + 0.004 * p + 0.006 * Math.hypot(x - this.vx, z - this.vz) + (shut(v.x + x / p, v.z + z / p) ? 0.03 : 0) /* not into a corner */; if (c < least) { least = c; gx = x; gz = z; } }
    }
    const k = 1 - Math.exp(-dt * 10); this.vx += (gx - this.vx) * k; this.vz += (gz - this.vz) * k; if (Math.hypot(this.vx, this.vz) < 0.02) return null; const dx = this.vx * dt, dz = this.vz * dt;
    if (blockers().some((b) => v.x + dx > b.minX - R && v.x + dx < b.maxX + R && v.z + dz > b.minZ - R && v.z + dz < b.maxZ + R && !(v.x > b.minX - R && v.x < b.maxX + R && v.z > b.minZ - R && v.z < b.maxZ + R))) { this.vx = this.vz = 0; return null; }
    return [dx, dz];
  }
}
