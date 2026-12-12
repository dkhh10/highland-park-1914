/**
 * Crowd r11 (QA round 10, tour W06: a man stood inside the camera and covered about a sixth of the frame).
 * Fails when any worker's body comes within CLEAR_FT of a fixed camera position: every tour waypoint
 * (world/cameras/tour.json, W01-W10) and every matched camera (world/cameras/R*.json), each against the
 * men of its own plant state.
 *
 *   npx tsx world/tools/check_camera_clearance.ts            (strict: fails on any conflict)
 *   world/test/cameraClearance.test.ts runs the same measure in the suite with the known list.
 * Run through vitest (lineLayout.ts uses import.meta.glob, which plain tsx does not provide).
 *
 * Men:
 *  - background men (world/layout/background_se.json men, state A, B or AB): fixed roots, widened by the
 *    runtime's row jitter (world/src/bgJitter.ts BG_ROW_JITTER_M along the row, both ways);
 *  - simulated men of the state's scenario (magneto_A for A, magneto_B for B), placed as world.ts
 *    workerPos places them: the station's stand-off from the line centre (lineLayout.ts buildGeometry on the
 *    sim's layout()), the k-th of n men at 0.55 m (k - (n - 1) / 2) along the line, and swept over the
 *    station's work zone where it has one (a man follows the work along it). Men per station are read from
 *    the sim's view at the sampled times (--times start:end:step in sim seconds; default 0 to 3600 every 30).
 * Body: a vertical capsule over the root from the floor to BODY_TOP_FT, radius BODY_R_FT (half shoulder width
 * plus the arms' working excursion of the clips; estimate). Clearance = distance from the camera position to
 * the capsule's axis minus BODY_R_FT; a camera is in conflict when the clearance is below CLEAR_FT.
 * Estimates: CLEAR_FT 2.0 (the brief: "about 2 ft"), BODY_R_FT 1.5 (a clip's hand reaches up to about 0.45 m
 * from the root, check_workers footprint), BODY_TOP_FT 6.25 (tallest body with a cap, as sheetClearance.test.ts).
 * Exit 1 on any conflict; every conflict is printed with the man, the camera and the clearance (ft).
 */
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildGeometry, pointAlong } from '../src/lineLayout';
import { worldToPlant } from '../src/frame';
import { BG_ROW_JITTER_M } from '../src/bgJitter';
import { createSim } from '../../sim/src/index';
import { loadScenarioFiles } from '../../sim/node/files';
import { ParamIndex } from '../../ui/src/data/params';

const REPO = resolve(import.meta.dirname, '..', '..');
export const CLEAR = { CLEAR_FT: 2.0, BODY_R_FT: 1.5, BODY_TOP_FT: 6.25 };
const json = (p: string) => JSON.parse(readFileSync(resolve(REPO, p), 'utf8'));
const FT = 0.3048;
const { CLEAR_FT, BODY_R_FT, BODY_TOP_FT } = CLEAR;
const JITTER_FT = BG_ROW_JITTER_M / FT;

type State = 'A' | 'B';
type P3 = [number, number, number];
interface Cam { id: string; state: State; p: P3 }
interface Man { id: string; state: State; a: [number, number]; b: [number, number] }

/** Distance (ft) from a point to a vertical capsule axis swept along the plan segment a-b, z 0..BODY_TOP_FT. */
function axisDist(p: P3, a: [number, number], b: [number, number]): number {
  const ab = [b[0] - a[0], b[1] - a[1]], ap = [p[0] - a[0], p[1] - a[1]];
  const L2 = ab[0] * ab[0] + ab[1] * ab[1];
  const u = L2 > 1e-12 ? Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1]) / L2)) : 0;
  const dxy = Math.hypot(ap[0] - u * ab[0], ap[1] - u * ab[1]);
  const dz = p[2] > BODY_TOP_FT ? p[2] - BODY_TOP_FT : p[2] < 0 ? -p[2] : 0;
  return Math.hypot(dxy, dz);
}

export interface Conflict { camera: string; state: State; man: string; clearanceFt: number; text: string }

/** Every man-camera pair with a body closer than CLEAR_FT; times in sim seconds [start, end, step]. */
export function cameraClearance(times: [number, number, number] = [0, 3600, 30]): { conflicts: Conflict[]; cameras: number; men: number; nearest: { c: string; m: string; d: number } } {
  const [t0, t1, dt] = times;
  const cams: Cam[] = [];
  for (const w of json('world/cameras/tour.json').waypoints) cams.push({ id: w.id, state: w.state, p: [w.position.X, w.position.Y, w.position.Z] });
  for (const f of readdirSync(resolve(REPO, 'world/cameras')).filter((f) => /^R\d+\.json$/.test(f)).sort()) {
    const c = json(`world/cameras/${f}`);
    for (const s of (c.state === 'AB' ? ['A', 'B'] : [c.state]) as State[]) cams.push({ id: f.replace('.json', ''), state: s, p: [c.position.X, c.position.Y, c.position.Z] });
  }

  const men: Man[] = [];
  // background men: the row jitter moves a man along his row, which faces rotZ; the row runs across his facing
  for (const m of json('world/layout/background_se.json').men as { id: string; at: { X: number; Y: number }; rotZ: number; state: string }[]) {
    const r = (m.rotZ * Math.PI) / 180;
    const ux = Math.cos(r), uy = Math.sin(r);    // his left/right axis (he faces -Y at rotZ 0)
    for (const s of (m.state === 'AB' ? ['A', 'B'] : [m.state]) as State[]) {
      men.push({ id: m.id, state: s, a: [m.at.X - ux * JITTER_FT, m.at.Y - uy * JITTER_FT], b: [m.at.X + ux * JITTER_FT, m.at.Y + uy * JITTER_FT] });
    }
  }
  // simulated men at the sampled times
  for (const [scenario, state] of [['magneto_A', 'A'], ['magneto_B', 'B']] as [string, State][]) {
    const f = loadScenarioFiles(scenario);
    if (!f.scenario) throw new Error(f.fileErrors.join('; '));
    const sim = createSim(f.scenario, f.tables, { seed: 1 });
    const layout = sim.layout();
    const geom = buildGeometry(layout, new ParamIndex(Object.fromEntries(f.tables.map((t, k) => [String(k), t]))), layout);
    const seen = new Set<string>();
    for (let T = t0; T <= t1; T += dt) {
      sim.step(T * 1000);
      for (const sv of sim.view().stations) {
        const st = geom.stations[sv.id];
        if (!st) continue;
        const t = geom.transports[st.transport];
        const n = Math.max(1, sv.workers.length);
        sv.workers.forEach((wid, k) => {
          const off = (k - (n - 1) / 2) * 0.55;
          const u0 = st.zone ? Math.min(st.zone.startM, st.zone.endM) : st.along + off;
          const u1 = st.zone ? Math.max(st.zone.startM, st.zone.endM) : st.along + off;
          const key = `${state}|${wid}|${u0.toFixed(2)}|${u1.toFixed(2)}`;
          if (seen.has(key)) return;
          seen.add(key);
          const at = (u: number): [number, number] => { const w = pointAlong(t, u, st.sideSign * st.standOffM, 0); const q = worldToPlant({ x: w[0], y: w[1], z: w[2] }); return [q.X, q.Y]; };
          men.push({ id: `${scenario}:${sv.id}:${wid}`, state, a: at(u0), b: at(u1) });
        });
      }
    }
  }

  const conflicts: Conflict[] = [];
  let nearest = { c: '', m: '', d: Infinity };
  for (const c of cams) {
    for (const m of men.filter((x) => x.state === c.state)) {
      const clr = axisDist(c.p, m.a, m.b) - BODY_R_FT;
      if (clr < nearest.d) nearest = { c: c.id, m: m.id, d: clr };
      if (clr < CLEAR_FT) conflicts.push({ camera: c.id, state: c.state, man: m.id, clearanceFt: Math.round(clr * 100) / 100,
        text: `${c.id} (state ${c.state}, at ${c.p.map((v) => v.toFixed(1)).join(', ')} ft): ${m.id} at ${m.a.map((v) => v.toFixed(2)).join(', ')}${m.a[0] !== m.b[0] || m.a[1] !== m.b[1] ? ` .. ${m.b.map((v) => v.toFixed(2)).join(', ')}` : ''}, body clearance ${clr.toFixed(2)} ft (< ${CLEAR_FT})` });
    }
  }
  return { conflicts, cameras: cams.length, men: men.length, nearest };
}
