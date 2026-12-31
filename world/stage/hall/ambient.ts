// The hall's light as one scene light: diffuse from the light map (own masonry) or the probe grid
// (everything else), specular from the analytic room: window wall, soffit, floor, west wall, columns.
// docs/showpiece/hall_light.md. Added once to the scene; every standard node material then sees it.

import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import type { HallLayout } from "./constants";
import { probeTextures, type ProbeGrid } from "./probes";
import { uNoise } from "../core/sunshadow";
import { underLamps } from "./lamps";
import { skySoft, uBulb, uLamp, uLight, uSky } from "./sky";

const { Fn, If, vec3, vec4, float, max, min, clamp, mix, fract, abs, dot, exp, texture3D, uniform, normalWorld, positionWorld, positionViewDirection, normalView, cameraWorldMatrix, roughness, pow, select, step, smoothstep, texture, ivec2, vec2, screenCoordinate, interleavedGradientNoise } = TSL as any;

/** Width of the cone a GGX surface of roughness r gathers from, per metre of the way: the lobe falls to half at 0.64 r^2 from its normal, twice that in the reflection, to either side. */
const CONE = 2.2;
/** From this roughness on a surface shows no picture of the room any more. */
const DULL = 0.74;

export interface AmbientRoom { x: [number, number]; clear: number; y0: number; bay: number; rows: number[]; /** Parts of the west wall without sash (plant Y, m). */ shut: [number, number][] }

export class HallAmbient {
  readonly tex: any[];
  readonly uMin = uniform(new THREE.Vector3());
  readonly uSize = uniform(new THREE.Vector3(1, 1, 1));
  readonly uN = uniform(new THREE.Vector3(2, 2, 2));
  /** The evening (hours.ts): the probes of sky and lamps lie one behind the other in the same volumes, so that no material needs another texture. 1: one grid, 0.5: two. */
  readonly uHalf = uniform(1);
  private readonly kept = new Map<ProbeGrid, THREE.Data3DTexture[]>();
  constructor(p: ProbeGrid, readonly room: AmbientRoom) {
    this.tex = this.volumes(p).map((t) => texture3D(t));
    this.place(p);
  }
  volumes(p: ProbeGrid): THREE.Data3DTexture[] { let t = this.kept.get(p); if (!t) this.kept.set(p, (t = probeTextures(p))); return t; }
  private place(p: ProbeGrid): void {
    this.uMin.value.set(...p.min);
    this.uSize.value.set(p.max[0] - p.min[0], p.max[1] - p.min[1], p.max[2] - p.min[2]);
    this.uN.value.set(...p.n);
  }
  set(p: ProbeGrid): void {
    this.volumes(p).forEach((t, i) => { this.tex[i].value = t; }); this.uHalf.value = p.two ? 0.5 : 1;
    this.place(p);
  }
  private uvw(pos: any): any {
    const g = clamp(pos.sub(this.uMin).div(this.uSize), 0, 1);
    return g.mul(this.uN.sub(1)).add(0.5).div(this.uN).mul(vec3(1, 1, this.uHalf));
  }
  /** Irradiance at world position pos on a surface with unit normal n. */
  irradiance(pos: any, n: any): any {
    return Fn(() => {
      const q = this.uvw(pos).toVar(), N = vec3(n).toVar(), v = vec4(dot(this.tex[3].sample(q).level(0).xyz, N.mul(N)).add(1), N.x, N.y, N.z).toVar();
      const E = max(vec3(dot(this.tex[0].sample(q).level(0), v), dot(this.tex[1].sample(q).level(0), v), dot(this.tex[2].sample(q).level(0), v)), 0).mul(uSky).toVar();
      If(uLamp.x.greaterThan(0), () => { const l = q.add(vec3(0, 0, 0.5)).toVar(); E.addAssign(max(dot(this.tex[1].sample(l).level(0), vec4(dot(this.tex[3].sample(l).level(0).xyz, N.mul(N)).add(1), N.x, N.y, N.z)), 0).mul(uLamp)); });
      return E.mul(uLight);
    })();
  }
  /** From the green channel and without the shares of the axes, one texture read instead of four: for walls and columns in blurred reflections. */
  private grey(pos: any, n: any): any { return Fn(() => {
    const q = this.uvw(pos).toVar(), v = vec4(1, vec3(n)).toVar(), E = max(dot(this.tex[1].sample(q).level(0), v), 0).mul(vec3(1.05, 1, 0.88)).mul(uSky).toVar();
    If(uLamp.x.greaterThan(0), () => { E.addAssign(max(dot(this.tex[1].sample(q.add(vec3(0, 0, 0.5))).level(0), v), 0).mul(uLamp)); }); return E.mul(uLight);
  })(); }
  /** How much more or less light a detail normal catches than the smooth surface: relief under light maps. */
  relief(pos: any, nDetail: any, nGeo: any): any {
    const q = this.uvw(pos), g = this.tex[1].sample(q).level(0);
    const e = (n: any) => max(g.x.add(dot(g.yzw, n)), g.x.mul(0.15).add(1e-4));
    // softened: the light of a probe has one direction, that of a room full of pale things has many (estimate)
    return clamp(e(nDetail).div(e(nGeo)).pow(0.6), 0.62, 1.4);
  }
  /** Depth of the room as the sun sees it, near the visitor (core/sunshadow.ts): men, trucks and cars stand in it as well as the building. */
  casters: { matrix: any; depth: THREE.DepthTexture; range: number; px: [number, number] } | null = null;
  /**
   * Share of the windows that is free of things standing in the room, seen from a point of the floor in direction d.
   * The sun comes in through the same windows, so nearly all that can stand between the floor and them is in its depth map.
   * A place on the way counts as filled when it lies less than half a metre behind what the sun meets there (estimate:
   * depth of a man, of a truck with its load). Three rays of the cone, one place on each, others in every frame.
   */
  free(pos: any, d: any, r: any): any {
    const c = this.casters!;
    return Fn(() => {
      const gone = float(0).toVar();
      // the sun's band reaches 9 m into the room; only what looks towards the windows can see them
      If(d.x.greaterThan(0.02).and(pos.x.greaterThan(this.room.x[1] - 9)), () => {
        const side = vec3(d.z.negate(), 0, d.x).normalize(), up = side.cross(d), far = float(this.room.x[1]).sub(pos.x).div(d.x.max(0.05)).min(5);
        const j = interleavedGradientNoise(screenCoordinate.xy.add(uNoise.mul(5.588238))).toVar(), a = j.mul(Math.PI * 2), wide = r.mul(r).mul(CONE / 2);
        // the three stand 120 degrees apart in the cone, each at its own third of the way
        const e0 = side.mul(a.cos()).add(up.mul(a.sin())).mul(wide).toVar(), e1 = side.mul(a.sin().negate()).add(up.mul(a.cos())).mul(wide).toVar(), size = vec2(...c.px);
        for (const [k, u, v, w] of [[0, 1, 0, 0.45], [1, -0.5, 0.866, 0.8], [2, -0.5, -0.866, 0.7]] as const) {
          const e = d.add(e0.mul(u * w)).add(e1.mul(v * w)), s = fract(j.mul(1.618).add(k / 3)), t = s.mul(s).mul(far).add(0.06);
          const q = c.matrix.mul(vec4(pos.add(vec3(e.x, max(e.y, 0.02), e.z).mul(t)), 1)).xyz.toVar();
          const gap = q.z.sub(texture(c.depth).load(ivec2(clamp(vec2(q.x, q.y.oneMinus()), 0, 0.999).mul(size))).r).mul(c.range);
          gone.addAssign(smoothstep(0.0, 0.03, gap).mul(smoothstep(0.6, 0.4, gap)).mul(step(abs(q.x.sub(0.5)), 0.496)));
        }
        gone.divAssign(2); // each looks at one place of its way only: one of three behind something means more than a third is gone
      });
      return gone.min(1).oneMinus();
    })();
  }
  /** Radiance arriving at pos from direction d, blurred for roughness r. `blocked`: things in the room are looked for. */
  radiance(pos: any, d: any, r: any, blocked = false): any {
    const R = this.room, inv = vec3(1).div(select(abs(d).lessThan(1e-4), vec3(1e-4), d));
    const tx = max(select(d.x.greaterThan(0), float(R.x[1]), float(R.x[0])).sub(pos.x).mul(inv.x), 0.01);
    const ty = max(select(d.y.greaterThan(0), float(R.clear), float(0)).sub(pos.y).mul(inv.y), 0.01);
    const t = min(min(tx, ty), 60), h = pos.add(d.mul(t)).toVar();
    const blur = r.mul(r).mul(t).mul(CONE).add(0.012).toVar();
    const wall = tx.lessThan(ty);
    // what a wall, soffit or floor sends back
    const nH = select(wall, vec3(d.x.sign().negate(), 0, 0), vec3(0, d.y.sign().negate(), 0));
    const alb = select(wall, mix(float(0.07), float(0.42), clamp(h.y.sub(0.95).div(blur).add(0.5), 0, 1)), select(d.y.greaterThan(0), float(0.42), float(0.12)));
    const solid = this.grey(h.add(nH.mul(0.4)), nH).mul(alb).div(Math.PI).toVar();
    // the window wall: box-filtered openings, 16 x 8.5 ft in every 20-ft bay. Always taken on its own plane, also
    // where the ray meets floor or soffit first: a rough surface sees the windows in part, not on or off.
    const te = select(d.x.greaterThan(1e-4), min(tx, 200), float(200)).toVar(), hE = pos.add(d.mul(te)).toVar(), bE = r.mul(r).mul(te).mul(CONE).add(0.012).toVar();
    const band = (v: any, a: number, b: number) => clamp(min(v.add(bE.mul(0.5)), float(b)).sub(max(v.sub(bE.mul(0.5)), float(a))).div(bE), 0, 1);
    const zb = fract(hE.z.negate().sub(R.y0).div(R.bay)).mul(R.bay);
    const wide = clamp(bE.sub(1.5).div(4), 0, 1);
    // Across the hall the way to the windows leads past racks, cars and men up to about 1.7 m high: from 6 m on, each metre below that height takes
    // a seventh (estimate). Without it the dado of the stores, 23 m away behind all of it, shone in patches as if the hall were empty
    const low = clamp(float(1.7).sub(pos.y).div(max(hE.y, 1.71).sub(pos.y).max(0.01)), 0, 1).mul(step(pos.y, 1.7)), clearWay = exp(te.sub(6).max(0).mul(low).mul(-0.15));
    const open = mix(band(zb, 0.61, R.bay - 0.61), float(0.8), wide).mul(band(hE.y, 0.914, 3.505)).mul(clamp(d.x.mul(12), 0, 1)).mul(clearWay);
    // sash bars, seen only in near-mirror reflections
    const bar = (v: any, pitch: number, w: number) => { const f = abs(fract(v.div(pitch)).sub(0.5)).mul(-1).add(0.5).mul(pitch); return mix(float(1), clamp(f.sub(w / 2).div(bE).add(0.5), 0, 1), clamp(float(pitch * 0.6).sub(bE).div(pitch * 0.6), 0, 1)); };
    const bars = bar(zb.sub(0.6096), 0.3251, 0.034).mul(bar(hE.y.sub(0.9144), 0.5182, 0.034)).mul(mix(0.98, 0.86, clamp(bE.div(0.3), 0, 1)));
    const sky = mix(vec3(0.42, 0.4, 0.36).mul(uSky), skySoft(d, r.mul(r).mul(CONE / 2)), clamp(d.y.sub(0.09).div(r.mul(0.5).add(0.05)).add(0.5), 0, 1)).mul(0.66).mul(uLight);
    const lowRow = clamp(float(0.914 + 0.518).sub(hE.y).div(bE).add(0.5), 0, 1);
    let hit = mix(solid, mix(sky, vec3(0.62, 0.6, 0.54).mul(uSky).mul(uLight), lowRow).mul(bars).mul(blocked && this.casters ? select(uBulb.x.greaterThan(0), float(1), this.free(pos, d, r)) : float(1)), open).toVar();
    // the sash of the west wall gives on the machine shop: a dim, even light (bake.py SHOP), shut where the shafts stand
    const tw = select(d.x.lessThan(-1e-4), min(tx, 200), float(200)).toVar(), hW = pos.add(d.mul(tw)).toVar(), bW = r.mul(r).mul(tw).mul(CONE).add(0.012).toVar(), yW = hW.z.negate().sub(R.y0);
    const part = (v: any, a: number, b: number) => clamp(min(v.add(bW.mul(0.5)), float(b)).sub(max(v.sub(bW.mul(0.5)), float(a))).div(bW), 0, 1);
    const shut = R.shut.map(([a, b]) => step(a, hW.z.negate()).mul(step(hW.z.negate(), b))).reduce((p: any, q: any) => p.add(q), float(0));
    const west = mix(part(fract(yW.div(R.bay)).mul(R.bay), 0.61, R.bay - 0.61), float(0.8), clamp(bW.sub(1.5).div(4), 0, 1)).mul(part(hW.y, 0.914, 3.505)).mul(clamp(d.x.mul(-12), 0, 1)).mul(shut.oneMinus());
    hit = mix(hit, vec3(0.052, 0.050, 0.045).mul(uSky.add(uLamp.mul(0.2))).mul(uLight), west);
    // columns between here and there; the light on the side they turn to us is taken from where we stand, one read for both rows
    const eC = this.grey(pos, vec3(d.x.sign().negate(), 0, 0)).div(Math.PI).toVar();
    for (const cx of R.rows) {
      const tc = float(cx).sub(pos.x).mul(inv.x), hc = pos.add(d.mul(tc));
      const bc = r.mul(r).mul(tc).mul(CONE).add(0.012);
      const zc = abs(fract(hc.z.negate().sub(R.y0).div(R.bay).add(0.5)).sub(0.5)).mul(R.bay);
      const cover = clamp(float(0.27).sub(zc).div(bc).add(0.5), 0, 1).mul(clamp(float(0.54).div(bc), 0, 1)).mul(step(0.05, tc)).mul(step(tc, te)).mul(clamp(min(hc.y, float(R.clear).sub(hc.y)).div(bc).add(0.5), 0, 1)).mul(step(1e-4, tc));
      const ec = eC.mul(mix(0.08, 0.42, step(1.07, hc.y)));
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
    const E = (ud.hallIrradiance ?? hall.irradiance(positionWorld.add(normalWorld.mul(0.12)), normalWorld)).toVar();
    // the lamps of the evening, straight from under their shades; cars and men keep it off by their own hollows only
    const shine = vec3(0).toVar(), Nl = normalWorld.toVar();
    If(uBulb.x.greaterThan(0), () => {
      const q = underLamps(positionWorld, Nl, positionViewDirection.negate().reflect(normalView).transformDirection(cameraWorldMatrix), roughness, hall.casters, ud.hallHollow ? 0.5 : 2.2, !!ud.hallGreyShine).toVar(), own = ud.hallHollow ?? float(1);
      E.addAssign(uBulb.mul(uLight).mul(q.x).mul(own)); if (!ud.hallGreyShine) shine.assign(uBulb.mul(uLight).mul(q.y).mul(own));
    });
    builder.context.irradiance.addAssign(E);
    // A dull surface sends back a mean of nearly all it faces, which is its irradiance; the room is looked up only where a
    // shape could still be told (measured by core: 0.46 ms of a frame at the 1914 start). Faded, so that no limit shows.
    const L = E.div(Math.PI).toVar();
    If(roughness.lessThan(DULL), () => {
      const refl = pow(roughness, 4).mix(positionViewDirection.negate().reflect(normalView), normalView).normalize().transformDirection(cameraWorldMatrix);
      L.assign(mix(hall.radiance(positionWorld, refl, roughness, !!ud.hallGreyShine), L, smoothstep(DULL - 0.12, DULL, roughness)));
    });
    // The core's floor reflections take this share away again as one grey number (pipeline.ts, amb.a). A blue sky in
    // it would leave its blue behind and eat the red of the oiled floor, so the floor's sheen is grey as well.
    builder.context.radiance.addAssign(ud.hallGreyShine ? vec3(dot(L, vec3(0.2126, 0.7152, 0.0722))) : L.add(shine));
  }
}
let registered = false;
export function registerHallLight(): void {
  if (registered) return;
  (HallAmbientLight as any).registerNode(HallAmbientNode);
  registered = true;
}

export function roomOf(l: HallLayout, rowsX: number[]): AmbientRoom {
  // bays without sash in the west wall, in one piece where they are neighbours
  const has = new Set((l.sets["1914"].glass_shop ?? []).map((r) => Math.floor((r[1] - l.y[0]) / l.bay))), shut: [number, number][] = [];
  for (let i = 0, n = Math.round((l.y[1] - l.y[0]) / l.bay); i < n; i++) if (!has.has(i)) { const a = l.y[0] + i * l.bay, q = shut[shut.length - 1]; if (q && Math.abs(q[1] - a) < 0.1) q[1] = a + l.bay; else shut.push([a, a + l.bay]); }
  return { x: l.x, clear: l.clear, y0: l.y[0], bay: l.bay, rows: rowsX, shut };
}
void Fn;
