// How deep a man's legs are in the wheel he brings, as drawn, picture by picture (F87). The limbs are those of the list of clashes (cars/test/clash.ts), which are thinner than his trousers.
import * as THREE from "three/webgpu";
import type { StageFrame, Year } from "../../contract";
import { run } from "../../core/test/helpers";
import { holding } from "../../handling";
import { limbs, limbsIn } from "../../cars/test/clash";
import type { Picture, Seen } from "../../cars/test/contact";
import { at } from "../reach";
import type { module_ } from "./quick";

export interface Leg { id: string; t: number; phase: string; u: number; clip: string; limb: string; deep: number }
export function legsInWheel(year: Year, seconds: number, men_: Awaited<ReturnType<typeof module_>>, from = 0, warm?: number): { all: number; ids: Set<string>; deep: Leg[] } {
  const { men, crowd } = men_, dt = 0.033, deep: Leg[] = [], ids = new Set<string>(); let all = 0; men.setYear!(year);
  run(year, seconds, (f, i) => {
    if (i * dt < from) return; const some = f.men.filter((p) => /^wheel/.test(p.handling?.part ?? "")); men.update({ ...f, men: some, dt } as StageFrame);
    for (const p of some) {
      const h = p.handling!; if (!h.both || !/^(lift|move|seat)$/.test(h.phase)) continue; const m = men.dev.slotOf(p.id) as { slot: number; body: string; clip: string } | null, car = f.cars.find((c) => c.id === h.carId); if (!m || !car) continue;
      const r = m.slot * crowd.stride * 4, o = r + crowd.h.bones * 12 + 40, D = crowd.data, P = { body: () => m.body, bone: (_: string, b: number, q: readonly number[], out: THREE.Vector3) => { const v = at(D, r + b * 12, q as [number, number, number]); return out.set(v[0] + D[o], v[1] + D[o + 1], v[2] + D[o + 2]); } } as unknown as Picture;
      const q = holding(h, p, car), M = new THREE.Matrix4().makeRotationY(q.yaw).setPosition(q.x, q.y, q.z); all++; ids.add(p.id);
      const e = [...limbsIn(limbs(P, p.id)!.filter((l) => /thigh|shin|foot/.test(l.name)), { part: "wheel_f", key: "", m: M, c: new THREE.Vector3() } as Seen, M.clone().invert())].sort((a, b) => b[1] - a[1])[0]; if (e) deep.push({ id: p.id, t: i * dt, phase: h.phase, u: h.u, clip: m.clip, limb: e[0], deep: e[1] });
    }
  }, { warm });
  return { all, ids, deep };
}
