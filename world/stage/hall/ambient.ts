// The hall's light as one scene light: diffuse from the light map (own masonry) or the probe grid
// (everything else), specular from the analytic room: window wall, soffit, floor, west wall, columns.
// docs/showpiece/hall_light.md. Added once to the scene; every standard node material then sees it.

import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import type { HallLayout } from "./constants";
import { probeTextures, type ProbeGrid } from "./probes";
import { skyRadiance, uLight } from "./sky";

const { Fn, vec3, vec4, float, max, min, clamp, mix, fract, abs, dot, texture3D, uniform, normalWorld, positionWorld, positionViewDirection, normalView, cameraWorldMatrix, roughness, pow, select, step } = TSL as any;

export interface AmbientRoom { x: [number, number]; clear: number; y0: number; bay: number; rows: number[]; }

export class HallAmbient {
  readonly tex: any[];
  readonly uMin = uniform(new THREE.Vector3());
  readonly uSize = uniform(new THREE.Vector3(1, 1, 1));
  readonly uN = uniform(new THREE.Vector3(2, 2, 2));
  constructor(p: ProbeGrid, readonly room: AmbientRoom) {
    this.tex = probeTextures(p).map((t) => texture3D(t));
    this.place(p);
  }
  private place(p: ProbeGrid): void {
    this.uMin.value.set(...p.min);
    this.uSize.value.set(p.max[0] - p.min[0], p.max[1] - p.min[1], p.max[2] - p.min[2]);
    this.uN.value.set(...p.n);
  }
  set(p: ProbeGrid): void {
    probeTextures(p).forEach((t, i) => { this.tex[i].value.dispose(); this.tex[i].value = t; });
    this.place(p);
  }
  private uvw(pos: any): any {
    const g = clamp(pos.sub(this.uMin).div(this.uSize), 0, 1);
    return g.mul(this.uN.sub(1)).add(0.5).div(this.uN);
  }
  /** Irradiance at world position pos on a surface with unit normal n. */
  irradiance(pos: any, n: any): any {
    const q = this.uvw(pos), v = vec4(dot(this.tex[3].sample(q).level(0).xyz, n.mul(n)).add(1), n.x, n.y, n.z);
    return max(vec3(dot(this.tex[0].sample(q).level(0), v), dot(this.tex[1].sample(q).level(0), v), dot(this.tex[2].sample(q).level(0), v)), 0).mul(uLight);
  }
  /** Without the shares of the axes, for the blurred light of walls in reflections. */
  private plain(pos: any, n: any): any {
    const q = this.uvw(pos), v = vec4(1, n.x, n.y, n.z);
    return max(vec3(dot(this.tex[0].sample(q).level(0), v), dot(this.tex[1].sample(q).level(0), v), dot(this.tex[2].sample(q).level(0), v)), 0).mul(uLight);
  }
  /** The same from the green channel only, one texture read instead of three; for blurred reflections. */
  private grey(pos: any, n: any): any { return max(dot(this.tex[1].sample(this.uvw(pos)).level(0), vec4(1, n.x, n.y, n.z)), 0).mul(uLight).mul(vec3(1.05, 1, 0.88)); }
  /** How much more or less light a detail normal catches than the smooth surface: relief under light maps. */
  relief(pos: any, nDetail: any, nGeo: any): any {
    const q = this.uvw(pos), g = this.tex[1].sample(q).level(0);
    const e = (n: any) => max(g.x.add(dot(g.yzw, n)), g.x.mul(0.15).add(1e-4));
    return clamp(e(nDetail).div(e(nGeo)), 0.35, 1.9);
  }
  /** Radiance arriving at pos from direction d, blurred for roughness r. */
  radiance(pos: any, d: any, r: any): any {
    const R = this.room, inv = vec3(1).div(select(abs(d).lessThan(1e-4), vec3(1e-4), d));
    const tx = max(select(d.x.greaterThan(0), float(R.x[1]), float(R.x[0])).sub(pos.x).mul(inv.x), 0.01);
    const ty = max(select(d.y.greaterThan(0), float(R.clear), float(0)).sub(pos.y).mul(inv.y), 0.01);
    const t = min(min(tx, ty), 60), h = pos.add(d.mul(t)).toVar();
    const blur = r.mul(r).mul(t).mul(1.1).add(0.012).toVar();
    const wall = tx.lessThan(ty);
    // what a wall, soffit or floor sends back
    const nH = select(wall, vec3(d.x.sign().negate(), 0, 0), vec3(0, d.y.sign().negate(), 0));
    const alb = select(wall, mix(float(0.07), float(0.42), clamp(h.y.sub(0.95).div(blur).add(0.5), 0, 1)), select(d.y.greaterThan(0), float(0.42), float(0.12)));
    const solid = this.plain(h.add(nH.mul(0.4)), nH).mul(alb).div(Math.PI).toVar();
    // the window wall: box-filtered openings, 16 x 8.5 ft in every 20-ft bay. Always taken on its own plane, also
    // where the ray meets floor or soffit first: a rough surface sees the windows in part, not on or off.
    const te = select(d.x.greaterThan(1e-4), min(tx, 200), float(200)).toVar(), hE = pos.add(d.mul(te)).toVar(), bE = r.mul(r).mul(te).mul(1.1).add(0.012).toVar();
    const band = (v: any, a: number, b: number) => clamp(min(v.add(bE.mul(0.5)), float(b)).sub(max(v.sub(bE.mul(0.5)), float(a))).div(bE), 0, 1);
    const zb = fract(hE.z.negate().sub(R.y0).div(R.bay)).mul(R.bay);
    const wide = clamp(bE.sub(1.5).div(4), 0, 1);
    const open = mix(band(zb, 0.61, R.bay - 0.61), float(0.8), wide).mul(band(hE.y, 0.914, 3.505)).mul(clamp(d.x.mul(12), 0, 1));
    // sash bars, seen only in near-mirror reflections
    const bar = (v: any, pitch: number, w: number) => { const f = abs(fract(v.div(pitch)).sub(0.5)).mul(-1).add(0.5).mul(pitch); return mix(float(1), clamp(f.sub(w / 2).div(bE).add(0.5), 0, 1), clamp(float(pitch * 0.6).sub(bE).div(pitch * 0.6), 0, 1)); };
    const bars = bar(zb.sub(0.6096), 0.3251, 0.034).mul(bar(hE.y.sub(0.9144), 0.5182, 0.034)).mul(mix(0.98, 0.86, clamp(bE.div(0.3), 0, 1)));
    const sky = mix(vec3(0.42, 0.4, 0.36), skyRadiance(d), clamp(d.y.sub(0.09).div(r.mul(0.5).add(0.05)).add(0.5), 0, 1)).mul(0.66).mul(uLight);
    const lowRow = clamp(float(0.914 + 0.518).sub(hE.y).div(bE).add(0.5), 0, 1);
    let hit = mix(solid, mix(sky, vec3(0.62, 0.6, 0.54).mul(uLight), lowRow).mul(bars), open).toVar();
    // columns between here and there
    for (const cx of R.rows) {
      const tc = float(cx).sub(pos.x).mul(inv.x), hc = pos.add(d.mul(tc));
      const bc = r.mul(r).mul(tc).mul(1.1).add(0.012);
      const zc = abs(fract(hc.z.negate().sub(R.y0).div(R.bay).add(0.5)).sub(0.5)).mul(R.bay);
      const cover = clamp(float(0.27).sub(zc).div(bc).add(0.5), 0, 1).mul(clamp(float(0.54).div(bc), 0, 1)).mul(step(0.05, tc)).mul(step(tc, te)).mul(clamp(min(hc.y, float(R.clear).sub(hc.y)).div(bc).add(0.5), 0, 1)).mul(step(1e-4, tc));
      const ec = this.grey(hc.sub(vec3(d.x.sign().mul(0.5), 0, 0)), vec3(d.x.sign().negate(), 0, 0)).mul(mix(0.08, 0.42, step(1.07, hc.y))).div(Math.PI);
      hit = mix(hit, ec, cover);
    }
    return hit;
  }
}

/** Marker light; carries the HallAmbient to the light node. */
export class HallAmbientLight extends THREE.Light {
  readonly isHallAmbientLight = true;
  constructor(readonly hall: HallAmbient) { super(0xffffff, 1); this.name = "hallAmbient"; }
}

export class HallAmbientNode extends (THREE as any).AnalyticLightNode {
  static get type() { return "HallAmbientNode"; }
  setup(builder: any): void {
    const hall = (this as any).light.hall as HallAmbient, ud = builder.material.userData;
    if (ud.noHallLight) return;
    const E = ud.hallIrradiance ?? hall.irradiance(positionWorld.add(normalWorld.mul(0.12)), normalWorld);
    builder.context.irradiance.addAssign(E);
    const refl = pow(roughness, 4).mix(positionViewDirection.negate().reflect(normalView), normalView).normalize().transformDirection(cameraWorldMatrix);
    const L = hall.radiance(positionWorld, refl, roughness);
    // The core's floor reflections take this share away again as one grey number (pipeline.ts, amb.a). A blue sky in
    // it would leave its blue behind and eat the red of the oiled floor, so the floor's sheen is grey as well.
    builder.context.radiance.addAssign(ud.hallGreyShine ? vec3(dot(L, vec3(0.2126, 0.7152, 0.0722))) : L);
  }
}
let registered = false;
export function registerHallLight(): void {
  if (registered) return;
  (HallAmbientLight as any).registerNode(HallAmbientNode);
  registered = true;
}

export function roomOf(l: HallLayout, rowsX: number[]): AmbientRoom {
  return { x: l.x, clear: l.clear, y0: l.y[0], bay: l.bay, rows: rowsX };
}
void Fn;
