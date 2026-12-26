// A visitor who walks where he likes and looks on (F116): several of them at once in one hall, each with his own picture. Whatever stock becomes visible or goes before their eyes without having been
// there, or within 0.3 m of there, in the picture before, is written down. A part in a man's hands, on a truck, in the slings or on a slide moves on from picture to picture and is not.
import * as THREE from "three/webgpu";
import { EYESIGHT, eyes, type Sees } from "../../eyes";
import { Plant as Works } from "../../core/test/helpers";
import { Show } from "../show";
import { parts } from "./parts";

const FT = 0.3048, STOCK = /stock\.|^kit\.|^dock\.|^truck\.|^lies\//;
/** Name, X, Y (ft of the plan) and compass bearing of the view (0 north, 90 east). */
export type Eye = [name: string, x: number, y: number, bearing: number];
export const EYES: Record<"1913" | "1914", Eye[]> = {
  "1914": [["mufflers (critic)", 774, 330, 90], ["wheels (critic)", 803, 430, 0], ["south axles", 800, 215, 30], ["motors 1", 806.7, 262, 0], ["motors 2", 794.8, 262, 0], ["motors 3", 774, 277, 90], ["dashes", 800, 315, 20], ["tanks", 800, 245, 20], ["radiators", 800, 447, 20], ["rows from the north", 800, 470, 200], ["along the lines", 797, 150, 0]],
  "1913": [["east aisle", 811, 200, 300], ["west aisle", 770, 300, 60], ["between the rows", 790, 400, 0], ["docks", 780, 125, 180], ["at the windows", 812, 400, 0], ["row 1", 774, 250, 100]],
};
export interface Seen { eye: string; what: "appears" | "goes"; part: string; key: string; t: number; away: number }
interface At { part: string; key: string; c: THREE.Vector3; m: THREE.Matrix4 }

export function free(year: "1913" | "1914", from: number, seconds: number, dt: number, places = EYES[year]): Seen[] {
  const works = new Works(year), out: Seen[] = [], ball = new THREE.Sphere(new THREE.Vector3(), 1.6); works.seek(from);
  const visitors = places.map(([name, X, Y, bearing]) => {
    const cam = new THREE.PerspectiveCamera(58, 16 / 9, 0.05, 400), e = new THREE.Vector3(X * FT, 1.6, -Y * FT), a = (bearing * Math.PI) / 180;
    cam.position.copy(e); cam.lookAt(e.x + Math.sin(a), e.y - 0.08, e.z - Math.cos(a)); cam.updateMatrixWorld();
    const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), now = new Map<string, At>();
    const sees: Sees = (x, z, y = 0.4) => { ball.center.set(x, y, z); return Math.hypot(x - e.x, z - e.z) < EYESIGHT && view.intersectsSphere(ball); };
    const show = new Show(parts as never, (part, key, m) => { const p = parts.get(part); if (p) now.set(`${part}|${key}`, { part, key: String(key), c: p.centre.clone().applyMatrix4(m), m: m.clone() }); });
    return { name, e, view, sees, show, now, old: new Map<string, At>() };
  });
  /** Is it covered? At least 90 % of points of it are out of the picture or behind a man (0.2 m to each side of his middle, up to 1.7 m), as contact.ts allows (D259). */
  const some = new Map<string, THREE.Vector3[]>(), w = new THREE.Vector3(), covered = (s: At, v: (typeof visitors)[number], men: readonly { x: number; y: number; z: number }[]): boolean => {
    let q = some.get(s.part); if (!q) { q = []; const g = parts.get(s.part)!.lods, a = g[g.length - 1].getAttribute("position"); for (let i = 0; i < a.count; i += Math.max(1, Math.floor(a.count / 60))) q.push(new THREE.Vector3().fromBufferAttribute(a as THREE.BufferAttribute, i)); some.set(s.part, q); }
    let open = 0;
    for (const p of q) { w.copy(p).applyMatrix4(s.m); if (!v.view.containsPoint(w)) continue; const dx = w.x - v.e.x, dz = w.z - v.e.z, L = Math.hypot(dx, dz); if (!men.some((o) => { const k = ((o.x - v.e.x) * dx + (o.z - v.e.z) * dz) / L; return k > 0.3 && k < L && Math.abs((o.x - v.e.x) * dz - (o.z - v.e.z) * dx) / L < 0.2 && v.e.y + ((w.y - v.e.y) * k) / L < o.y + 1.7; })) open++; }
    return open <= 0.1 * q.length;
  };
  // the rows of wheels belong to the choreography, which knows one visitor: here he is all of them together
  const all: Sees = (x, z, y) => visitors.some((v) => v.sees(x, z, y));
  for (let i = 0; i < seconds / dt; i++) {
    eyes.sees = i ? all : undefined; const f = works.step(dt);
    for (const v of visitors) {
      v.old = new Map(v.now); v.now.clear(); v.show.frame(f, v.e.z, v.sees, v.e); if (i < 3) continue;
      const near = (s: At, m: Map<string, At>): boolean => { const o = m.get(`${s.part}|${s.key}`); if (o && o.c.distanceTo(s.c) < (/^truck\./.test(s.key) ? 0.6 : 0.3)) return true; /* a truck that turns takes its ends round faster than it goes */ for (const q of m.values()) if (q.part === s.part && q.c.distanceTo(s.c) < 0.3) return true; return false; };
      const look = (what: Seen["what"], a: Map<string, At>, b: Map<string, At>): void => { for (const s of a.values()) { const away = s.c.distanceTo(v.e); if (STOCK.test(s.key) && away < 40 && v.view.containsPoint(s.c) && !near(s, b) && !covered(s, v, f.men)) out.push({ eye: v.name, what, part: s.part, key: s.key, t: works.t, away }); } };
      look("appears", v.now, v.old); look("goes", v.old, v.now);
    }
  }
  eyes.sees = undefined; return out;
}
/** One line per kind of thing and place. */
export function told(list: Seen[]): string[] {
  const m = new Map<string, Seen & { n: number }>(); for (const s of list) { const k = `${s.eye}: ${s.part} ${s.what} (${s.key.replace(/\d+/g, "#")})`, o = m.get(k); if (o) { o.n++; o.away = Math.min(o.away, s.away); } else m.set(k, { ...s, n: 1 }); }
  return [...m].map(([k, s]) => `${k} x${s.n}, first at ${s.t.toFixed(1)} s, nearest ${s.away.toFixed(1)} m, ${s.key}`);
}
