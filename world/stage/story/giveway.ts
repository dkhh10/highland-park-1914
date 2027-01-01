// Men step aside for a visitor who walks by himself in the story. The choreography is played ahead there (core/reel.ts) and cannot know of him; so whoever would walk through him goes round him in the picture:
// a little to the side, as late as will do, and back to his way when he is past (D522). Who has his hands on a part keeps his place, as in the free walk. All values: estimates.
import { hyp } from "../core/hyp";
import type { ManPose } from "../contract";

/** So far apart keep the middle of a man and that of the visitor (m); from how far on he begins (m); how fast he goes aside at most (m/s). */
const APART = 0.72, FROM = 2.6, PACE = 1.5;
interface Off { x: number; z: number; side: number }
export class GiveWay {
  private readonly off = new Map<string, Off>(); private readonly was = new Map<string, { x: number; z: number }>();
  /** `me`: the visitor, when he walks by himself. */
  step(men: readonly ManPose[], me: { x: number; z: number } | null, dt: number): readonly ManPose[] {
    if (!me && !this.off.size) { this.was.clear(); return men; }
    return men.map((m) => {
      const w = this.was.get(m.id), o = this.off.get(m.id), dx = m.x - (me?.x ?? 1e6), dz = m.z - (me?.z ?? 1e6), d = hyp(dx, dz); if (d > 6 && !o) { this.was.delete(m.id); return m; }
      this.was.set(m.id, { x: m.x, z: m.z }); let gx = 0, gz = 0, side = o?.side ?? 0;
      if (d < FROM && w && !m.handling && m.speed > 0.2) {
        const vx = m.x - w.x, vz = m.z - w.z, v = hyp(vx, vz); if (v > 1e-4 && v < 1) {
          const ux = vx / v, uz = vz / v, along = -(dx * ux + dz * uz) /* so far ahead of him the visitor is */, across = dx * -uz + dz * ux; if (!side) side = across >= 0 ? 1 : -1;
          // the nearer he comes the farther aside he is; past the visitor he goes back
          const k = Math.max(0, Math.min(1, 1 - Math.max(0, Math.abs(along) - 0.5) / (FROM - 0.7))), miss = Math.max(0, APART - across * side); gx = -uz * side * miss * k; gz = ux * side * miss * k;
        }
      }
      const q = o ?? { x: 0, z: 0, side }, ex = gx - q.x, ez = gz - q.z, e = hyp(ex, ez), go = e > 0 ? Math.min(1, (PACE * dt) / e) : 0; q.x += ex * go; q.z += ez * go; q.side = gx || gz ? side : hyp(q.x, q.z) > 0.02 ? q.side : 0;
      if (hyp(q.x, q.z) < 0.003 && !gx && !gz) { this.off.delete(m.id); return m; } this.off.set(m.id, q); return { ...m, x: m.x + q.x, z: m.z + q.z };
    });
  }
}
