// Surfaces of the hall. Everything runs on two texture arrays (scanned CC0 layers); wear, soot, oil,
// grease and flaking are laid over them by world position, so no two columns or bays look alike.
// Absolute reflectances are the ones used in the bake (docs/showpiece/hall_light.md section 6).

import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import type { HallAmbient } from "./ambient";
import type { LayerTextures } from "./textures";
import { SHAFT } from "./constants";
import { pooledPosition } from "../core/pool";
import { skyRadiance, uLight, uSunDir } from "./sky";

const {
  Fn, vec2, vec3, vec4, float, int, max, min, clamp, mix, fract, abs, dot, cross, sin, cos, exp, sqrt, floor, step, smoothstep, texture, attribute, uv, varying, dFdx, dFdy, fwidth,
  positionWorld, positionView, positionViewDirection, normalViewGeometry, normalWorldGeometry, normalView, normalWorld, cameraViewMatrix, cameraPosition, uniform, pow, instanceIndex, hash,
} = TSL as any;

export const LAYER = { limewash: 0, board: 1, cast: 2, floorWorn: 3, floorPlain: 4, floorOil: 5, floorCrack: 6, brickIn: 7, brickOut: 8, steel: 9, rust: 10, planks: 11, timber: 12, leather: 13, cloth: 14, smooth: 15 } as const;

export interface HallTextures { layers: LayerTextures; stain: THREE.Texture; noise: THREE.Texture; splat: THREE.Texture; lm: THREE.Texture; lmc: THREE.Texture; decals: THREE.Texture }
export interface HallMaterials { masonry: THREE.Material; floor: THREE.Material; object: THREE.Material; glass: THREE.Material; decal: THREE.Material; glow: THREE.Material; spin: THREE.Material; belt: THREE.Material; uniforms: { lmRange: any; lmOn: any; turn: any; turnBefore: any; travel: any }; lmNodes: any[]; lmcNodes: any[]; splatNodes: any[] }

/** Rows of an instance (core/pool.ts): matrix, place on the light map or sign sheet, seed. */
export const HALL_ROWS = ["iM0", "iM1", "iM2", "aLm", "aSeed"];

const lum = (c: any) => dot(c, vec3(0.2126, 0.7152, 0.0722));
const LM_GAMMA = 3;

/** Rotates a tangent-space normal (xy, -1..1) into view space with screen derivatives of its uv. */
const bump = (nxy: any, st: any) => {
  const N = normalViewGeometry.normalize(), q0 = dFdx(positionView), q1 = dFdy(positionView), s0 = dFdx(st), s1 = dFdy(st);
  const p1 = cross(q1, N), p0 = cross(N, q0);
  const T = p1.mul(s0.x).add(p0.mul(s1.x)), B = p1.mul(s0.y).add(p0.mul(s1.y));
  const k = max(dot(T, T), dot(B, B)).max(1e-20).inverseSqrt();
  return T.mul(nxy.x.mul(k)).add(B.mul(nxy.y.mul(k))).add(N).normalize();
};

export function makeMaterials(tx: HallTextures, hall: HallAmbient, roomBox: { x0: number; w: number; y0: number; len: number }): HallMaterials {
  const L = tx.layers, sizes = L.layers.map((l) => l.size);
  const A = (k: any, p: any) => texture(L.albedo, p).depth(int(k));
  const N = (k: any, p: any) => texture(L.normal, p).depth(int(k));
  const a = (k: number, p: any, scale = 1) => A(k, p.div(sizes[k] * scale));
  const n = (k: number, p: any, scale = 1) => N(k, p.div(sizes[k] * scale));
  const nz = (p: any, period: number) => texture(tx.noise, p.div(period));
  const nxy = (t: any) => t.xy.mul(2).sub(1);
  const uniforms = { lmRange: uniform(1), lmOn: uniform(0), turn: uniform(0), turnBefore: uniform(0), travel: uniform(0) };
  const lmNodes: any[] = [], lmcNodes: any[] = [], splatNodes: any[] = [];

  const lightmapped = (nDetailWorld: any) => {
    const r = attribute("aLm", "vec4"), st = varying(r.xy.add(uv(1).mul(r.zw)));
    const t = texture(tx.lm, st); lmNodes.push(t);
    const h = texture(tx.lmc, st); lmcNodes.push(h);
    const E = h.rgb.mul(2).mul(pow(t.g, LM_GAMMA)).mul(uniforms.lmRange).mul(uLight);
    // no light map yet (a year not baked): a flat 1200 lux instead, so that the hall can still be built
    return mix(vec3(0.2).mul(uLight), E, uniforms.lmOn).mul(hall.relief(positionWorld.add(normalWorldGeometry.mul(0.2)), nDetailWorld, normalWorldGeometry));
  };
  const toWorld = (nv: any) => nv.transformDirection((TSL as any).cameraWorldMatrix);

  // ---------------------------------------------------------------- masonry
  const masonry = new THREE.MeshStandardNodeMaterial({ name: "hall_masonry" });
  {
    const mk = attribute("_mask", "vec4"), col = attribute("color", "vec4"), seed = varying(attribute("aSeed", "vec4").x), st = uv(0);
    const k = varying(col.a.mul(255)).add(0.5).floor(), P = positionWorld, y = P.y, isCol = step(0.24, mk.z);
    const q = st.add(vec2(seed.mul(13.7), seed.mul(7.9)));
    // layer size by substrate: board 2.0, cast 2.16, bricks 2.0 / 1.0
    const size = mix(mix(float(sizes[1]), float(sizes[2]), step(1.5, k)), mix(float(sizes[7]), float(sizes[8]), step(7.5, k)), step(6.5, k));
    const sA = A(k, q.div(size)).toVar(), sN = N(k, q.div(size)).toVar();
    const w1 = nz(q.add(P.xz.mul(0.37)), 5.3).toVar(), w2 = nz(q.yx.add(P.zx.mul(0.21)), 1.9).toVar();
    const lw = a(0, q.yx.mul(1.03).add(3.1)).toVar(), lN = n(0, q.yx.mul(1.03).add(3.1)).toVar();
    // bare concrete or brick
    const isBrick = step(6.5, k), gain = mix(float(0.27 / 0.21), mix(float(0.62), float(1.15), step(7.5, k)), isBrick);
    let c = sA.rgb.mul(gain).mul(mix(0.82, 1.12, w1.r)).toVar();
    let rough = sN.b.mul(0.9).add(0.08).toVar();
    // limewash: sound in most places, flaking where damp or knocked
    // the building was three years old (S004: finished about 1911): knocked corners and a few damp spots, no ruin
    const flakeZone = clamp(smoothstep(0.60, 0.86, w1.r.mul(0.62).add(w2.g.mul(0.38))).mul(0.62).add(mk.y.mul(0.72)).add(smoothstep(0.4, 0.0, y).mul(0.22)), 0, 1);
    const paint = clamp(mk.w.mul(1).mul(smoothstep(0.0, 0.28, lw.a.sub(flakeZone.mul(1.02)).add(0.14))), 0, 1).toVar();
    const wash = mix(vec3(0.645, 0.617, 0.552), lw.rgb.mul(1.04), 0.36).mul(mix(0.80, 1.06, w1.g)).mul(mix(0.9, 1.04, sA.a)).mul(mix(0.72, 1.0, sN.a));
    c = mix(c, wash, paint); rough = mix(rough, float(0.88), paint);
    // dark dado, hand-cut edge, scuffed back to what is under it
    const dado = mk.z.mul(4), edge = dado.add(w2.r.sub(0.5).mul(0.05)).add(sin(P.x.add(P.z).mul(2.1).add(seed.mul(40))).mul(0.008));
    const inD = step(0.01, mk.z).mul(smoothstep(0.006, -0.006, y.sub(edge))).mul(step(0.5, mk.w));
    const scuff = clamp(smoothstep(0.62, 0.80, w2.g.mul(0.55).add(texture(tx.stain, q.div(2.3)).g.mul(0.5)).add(mk.y.mul(0.34)).add(smoothstep(0.35, 0.0, y).mul(0.12))), 0, 1);
    const dk = inD.mul(float(1).sub(scuff.mul(0.8))).toVar();
    c = mix(c, vec3(0.082, 0.070, 0.056).mul(mix(0.75, 1.3, w1.g)), dk); rough = mix(rough, float(0.66), dk);
    // soot under the soffit, rain-like streaks, hands and shoulders, floor dirt
    const soot = smoothstep(2.3, 3.66, y).mul(smoothstep(0.25, 0.85, w1.r.mul(0.6).add(w2.r.mul(0.4)))).mul(0.42);
    const run = smoothstep(0.58, 0.82, nz(vec2(st.x.add(st.y).mul(0.9).add(seed.mul(9)), y.mul(0.09).add(seed)), 1.7).g).mul(0.35).mul(step(0.01, mk.z));
    const hand = exp(pow(y.sub(1.34).div(0.27), 2).negate()).mul(isCol).mul(smoothstep(0.34, 0.72, w2.r.mul(0.6).add(w1.g.mul(0.5)))).mul(0.72);
    const low = smoothstep(0.42, 0.0, y).mul(mix(0.35, 0.8, w2.g)).mul(step(0.01, mk.z));
    c = c.mul(mix(vec3(1), vec3(0.42, 0.37, 0.32), clamp(soot.add(run), 0, 0.8)));
    c = c.mul(mix(vec3(1), vec3(0.30, 0.24, 0.17), hand)); rough = mix(rough, float(0.42), hand.mul(0.8));
    c = c.mul(mix(vec3(1), vec3(0.34, 0.28, 0.21), low));
    c = c.mul(col.rgb.mul(2));
    let nn = nxy(sN).mul(mix(1.25, 0.95, paint)).mul(mix(1, 0.45, dk.mul(isBrick))).add(nxy(lN).mul(paint.mul(0.35).add(0.05)));
    const nv = bump(nn, q).toVar();
    masonry.colorNode = c; masonry.roughnessNode = clamp(rough, 0.2, 1); masonry.metalnessNode = float(0); masonry.normalNode = nv;
    masonry.aoNode = mix(sN.a, float(1), paint.mul(0.5));
    masonry.userData.hallIrradiance = lightmapped(toWorld(nv));
  }

  // ---------------------------------------------------------------- floor
  const floorM = new THREE.MeshStandardNodeMaterial({ name: "hall_floor" });
  {
    const P = positionWorld, p = vec2(P.x, P.z.negate());
    const spT = texture(tx.splat, vec2(P.x.sub(roomBox.x0).div(roomBox.w), P.z.negate().sub(roomBox.y0).div(roomBox.len))); splatNodes.push(spT);
    const sp = spT.toVar();
    const rotp = vec2(p.x.mul(0.8).sub(p.y.mul(0.6)), p.x.mul(0.6).add(p.y.mul(0.8)));
    const w1 = nz(p, 9.7).toVar(), w2 = nz(rotp, 2.7).toVar(), w3 = nz(p, 0.83).toVar();
    // two different scans, the first at two angles, blended by noise and height: no repeat to follow
    const a1 = a(3, p).toVar(), a2 = a(3, rotp, 1.31).toVar(), b1 = a(4, rotp.yx).toVar();
    const n1 = n(3, p).toVar(), n2 = n(3, rotp, 1.31).toVar(), m1 = n(4, rotp.yx).toVar();
    const f1 = smoothstep(0.42, 0.58, w2.r.add(a1.a.sub(a2.a).mul(0.35))).toVar(), f2 = smoothstep(0.40, 0.62, w1.g.add(b1.a.sub(0.5).mul(0.4))).toVar();
    let c = mix(mix(a1.rgb, a2.rgb, f1).mul(vec3(1.02, 0.98, 0.93)), b1.rgb.mul(1.12), f2).toVar();
    let nn = mix(mix(nxy(n1), nxy(n2), f1), nxy(m1), f2).toVar();
    let rough = mix(mix(n1.b, n2.b, f1), m1.b, f2).mul(0.55).add(0.36).toVar();
    const hgt = mix(mix(a1.a, a2.a, f1), b1.a, f2).toVar();
    // hairline cracks and rubbed-out patches
    const cr = a(6, rotp.add(5.2)).toVar(), crN = n(6, rotp.add(5.2)), cz = smoothstep(0.60, 0.72, w1.r);
    c = mix(c, cr.rgb.mul(1.5), cz.mul(0.8)); nn = mix(nn, nxy(crN), cz.mul(0.8));
    // traffic: polished pale paths with grey dust between them
    c = c.mul(mix(0.80, 1.20, sp.g.mul(0.8).add(w2.g.mul(0.2)))); rough = rough.sub(sp.g.mul(0.10));
    // oil: soaked in, darkest in the hollows, slightly glossy
    const od = a(5, p.add(vec2(1.7, 0.4))).toVar();
    const oil = clamp(sp.r.mul(1.45).add(w2.r.sub(0.5).mul(0.9)).add(w3.g.sub(0.5).mul(0.35)).sub(hgt.sub(0.5).mul(0.5)).sub(0.22), 0, 1).toVar();
    c = mix(c, od.rgb.mul(0.85).add(c.mul(0.16)), smoothstep(0.08, 0.75, oil).mul(0.93));
    rough = mix(rough, float(0.40).add(w3.r.mul(0.16)), smoothstep(0.1, 0.7, oil));
    // drips, splashes and rings; heel marks and drags
    const s1 = texture(tx.stain, p.div(3.7)).toVar(), s2 = texture(tx.stain, rotp.div(5.9).add(0.37)).toVar();
    const drip = clamp(s1.r.mul(smoothstep(0.15, 0.6, sp.r.add(w1.r.sub(0.45)))).add(s2.r.mul(smoothstep(0.35, 0.7, sp.r.add(w1.g.sub(0.4))))), 0, 1).toVar();
    c = c.mul(float(1).sub(drip.mul(0.72))); rough = mix(rough, float(0.30), drip.mul(0.8));
    const drag = s1.g.mul(0.35).add(s2.g.mul(0.3)).mul(sp.g.mul(0.7).add(0.3)); c = c.mul(float(1).sub(drag.mul(0.8)));
    // dust and sawdust in the corners nobody sweeps
    const dust = clamp(sp.g.oneMinus().mul(sp.r.oneMinus()).mul(smoothstep(0.35, 0.8, w2.g)), 0, 1).mul(0.30);
    c = mix(c, vec3(0.235, 0.205, 0.165), dust); rough = mix(rough, float(0.93), dust);
    // wet: water and thin oil standing in the hollows
    const lvl = sp.b.mul(0.98).sub(hgt.mul(0.35)).sub(w3.r.mul(0.26)).sub(w2.b.mul(0.12)).toVar();
    const damp = smoothstep(0.10, 0.36, lvl).toVar(), pool = smoothstep(0.34, 0.42, lvl).toVar();
    c = c.mul(mix(1, 0.52, damp)); rough = mix(mix(rough, float(0.26), damp.mul(0.75)), float(0.035), pool); nn = nn.mul(mix(1, 0.4, damp).mul(mix(1, 0.02, pool)));
    c = mix(vec3(lum(c)).mul(vec3(1.085, 0.995, 0.86)), c, 0.28).mul(uniforms_floorGain);
    const nv = bump(nn.mul(0.9), p).toVar();
    floorM.colorNode = c; floorM.roughnessNode = clamp(rough, 0.03, 1); floorM.metalnessNode = float(0); floorM.normalNode = nv;
    floorM.userData.hallIrradiance = lightmapped(toWorld(nv));
  }

  // ---------------------------------------------------------------- steel, wood, cloth, glass bulbs
  const objectMaterial = (name: string, move: "none" | "spin" | "belt") => {
    const object = new THREE.MeshStandardNodeMaterial({ name });
    const mk = attribute("_mask", "vec4"), col = attribute("color", "vec4"), seed = varying(attribute("aSeed", "vec4").x), P = positionWorld;
    const k = varying(col.a.mul(255)).add(0.5).floor(), q = uv(0).add(vec2(seed.mul(17.3), seed.mul(5.1)).mul(step(k, 15.5))).add(vec2(0, move === "belt" ? uniforms.travel : 0));
    const sz = (TSL as any).uniformArray(sizes.map((s) => s), "float").element(int(k));
    const sA = A(k, q.div(sz)).toVar(), sN = N(k, q.div(sz)).toVar();
    const w1 = nz(q.add(P.xz), 1.3).toVar(), w2 = nz(P.xy.add(P.zy.mul(0.7)).add(seed), 0.41).toVar();
    const isSteel = step(8.5, k).mul(step(k, 9.5));
    // painted steel: the scan is green, taken as grey; rust shows through at edges and joints
    const grey = vec3(lum(sA.rgb)).mul(vec3(1.02, 1.0, 0.95)).mul(1.25);
    let c = mix(sA.rgb, grey, isSteel).mul(col.rgb.mul(2)).mul(mix(0.78, 1.18, w1.r)).toVar();
    let rough = sN.b.mul(0.85).add(0.1).toVar(), metal = mk.w.mul(sA.a.mul(0.3).add(0.7)).toVar();
    const ru = a(10, q.yx.mul(1.7)), rust = clamp(smoothstep(0.52, 0.78, w1.g.mul(0.55).add(w2.r.mul(0.35)).add(mk.y.mul(0.28))), 0, 1).mul(isSteel).mul(0.85);
    c = mix(c, ru.rgb.mul(vec3(1.0, 0.85, 0.75)), rust); rough = mix(rough, float(0.9), rust);
    // bright rubbed edges on wood and bare metal
    const rub = mk.y.mul(smoothstep(0.35, 0.7, w2.g)).mul(isSteel.oneMinus());
    c = c.mul(mix(1, 1.55, rub)); rough = rough.sub(rub.mul(0.12));
    const gr = clamp(mk.z.mul(smoothstep(0.2, 0.85, w1.r.mul(0.5).add(w2.g.mul(0.5))).mul(1.1)).add(mk.x.oneMinus().mul(0.7)), 0, 1).toVar();
    c = mix(c, vec3(0.040, 0.032, 0.024), gr.mul(0.72)); metal = metal.mul(float(1).sub(gr.mul(0.7))); rough = mix(rough, float(0.62), gr.mul(0.6));
    // settled dust on what faces up
    const up = smoothstep(0.55, 0.95, normalWorldGeometry.y).mul(smoothstep(0.3, 0.8, w1.g)).mul(0.5);
    c = mix(c, vec3(0.21, 0.185, 0.15), up); rough = mix(rough, float(0.95), up); metal = metal.mul(up.oneMinus());
    const nv = bump(nxy(sN).mul(0.9), q).toVar();
    object.colorNode = c; object.roughnessNode = clamp(rough, 0.16, 1); object.metalnessNode = metal; object.normalNode = nv; object.aoNode = mk.x.mul(sN.a);
    object.userData.hallIrradiance = hall.irradiance(P.add(normalWorldGeometry.mul(0.12)), toWorld(nv)).mul(mk.x.mul(0.6).add(0.4));
    object.positionNode = pooledPosition(HALL_ROWS, null, move !== "spin" ? null : (p, m, old) => {
      // every turning part sits on one axis, so one rotation in the world serves all instances
      const a0 = old ? uniforms.turnBefore : uniforms.turn, c0 = cos(a0), s0 = sin(a0), turn = (q: any) => vec2(q.x.mul(c0).sub(q.y.mul(s0)), q.x.mul(s0).add(q.y.mul(c0)));
      const axis = vec2(SHAFT.x, SHAFT.y);
      return { p: vec3(turn(p.xy.sub(axis)).add(axis), p.z), n: m && vec3(turn(m.xy), m.z) };
    });
    return object;
  };
  const object = objectMaterial("hall_object", "none"), spin = objectMaterial("hall_spin", "spin"), belt = objectMaterial("hall_belt", "belt");

  // ---------------------------------------------------------------- paint marks, signs, chalk
  const decal = new THREE.MeshStandardNodeMaterial({ name: "hall_decal", transparent: true, depthWrite: false });
  {
    const r = attribute("aLm", "vec4"), u = uv(0), t = texture(tx.decals, varying(vec2(r.x.add(u.x.mul(r.z)), r.y.add(u.y.oneMinus().mul(r.w))))), w = nz(positionWorld.xy.add(positionWorld.zy), 0.9);
    decal.colorNode = t.rgb.mul(mix(0.7, 1.05, w.r)); decal.opacityNode = t.a.mul(mix(0.55, 1, smoothstep(0.25, 0.6, w.g))); decal.roughnessNode = float(0.8); decal.metalnessNode = float(0);
    decal.polygonOffset = true; decal.polygonOffsetFactor = -2; decal.polygonOffsetUnits = -4;
  }

  // ---------------------------------------------------------------- window panes
  const glass = new THREE.MeshBasicNodeMaterial({ name: "hall_glass", transparent: true, depthWrite: false, side: THREE.DoubleSide });
  {
    const col = attribute("color", "vec4"), seed = varying(attribute("aSeed", "vec4").x), st = uv(0), P = positionWorld;
    const id = varying(col.r.mul(2)), low = varying(col.g.mul(2));
    const r1 = hash(id.mul(991).add(seed.mul(7919)).add(3)), r2 = hash(id.mul(613).add(seed.mul(5407)).add(11)), r3 = hash(id.mul(337).add(seed.mul(3571)).add(29));
    const g = st.add(vec2(r1.mul(7), r2.mul(5)));
    const wA = nz(g.mul(0.33), 0.5).toVar(), wB = nz(P.zy.mul(1), 2.3).toVar(), runs = nz(vec2(g.x.mul(2.2), g.y.mul(0.12).add(r1)), 1.1).toVar();
    const ed = min(min(st.x, st.x.oneMinus()).mul(0.32), min(st.y, st.y.oneMinus()).mul(0.52));
    // grime: a film everywhere, thicker along the putty, washed in streaks; some panes were just replaced
    const film = clamp(mix(0.25, 1.0, r1).mul(0.55).add(wB.r.sub(0.4).mul(0.7)).add(wA.g.sub(0.5).mul(0.6)).add(runs.r.sub(0.5).mul(0.6)).add(exp(ed.mul(-22)).mul(0.75)), 0.04, 1).mul(mix(1, 0.12, step(0.94, r2))).toVar();
    const missing = step(0.992, r3).mul(low.oneMinus());
    const ndl = max(dot(vec3(1, 0, 0), uSunDir), 0);
    const Eo = float(10).mul(ndl).mul(0.7).add(1.9);
    const T = mix(vec3(0.86, 0.89, 0.87), vec3(0.50, 0.485, 0.43), film);
    const scat = Eo.mul(mix(0.012, 0.085, film)).div(Math.PI);
    const fres = pow(float(1).sub(abs(dot(positionViewDirection, normalViewGeometry))), 5).mul(0.92).add(0.06);
    const dir = positionViewDirection.negate().reflect(normalViewGeometry.mul(positionViewDirection.dot(normalViewGeometry).sign())).transformDirection((TSL as any).cameraWorldMatrix).add(vec3(0, r1.sub(0.5).mul(0.03), r2.sub(0.5).mul(0.03)));
    const mirror = hall.radiance(P.sub(vec3(0.3, 0, 0)), dir.normalize(), float(0.12)).mul(fres);
    // lowest row: obscured glass (S304 print of the John R facade): light, no view
    const obscured = Eo.mul(0.62).div(Math.PI).mul(mix(0.75, 1.08, wA.b)).mul(mix(1, 0.62, film));
    const colr = mix(vec3(1.0, 0.95, 0.84).mul(scat).add(mirror.div(uLight)), vec3(1.0, 0.97, 0.88).mul(obscured), low).mul(missing.oneMinus());
    const al = mix(mix(float(1).sub(T.y), float(0.96), low), float(0), missing);
    glass.colorNode = vec4(colr.mul(uLight), al);
    glass.premultipliedAlpha = true; glass.blending = THREE.CustomBlending; glass.blendSrc = THREE.OneFactor; glass.blendDst = THREE.OneMinusSrcAlphaFactor; glass.blendSrcAlpha = THREE.ZeroFactor; glass.blendDstAlpha = THREE.OneFactor;
  }
  // west sash: the machine shop behind it, seen through dirty panes (radiance as in bake.py SHOP)
  const glow = new THREE.MeshBasicNodeMaterial({ name: "hall_glow", side: THREE.DoubleSide });
  {
    const col = attribute("color", "vec4"), seed = varying(attribute("aSeed", "vec4").x), st = uv(0), id = varying(col.r.mul(2)), P = positionWorld;
    const r1 = hash(id.mul(991).add(seed.mul(7919)).add(3)), r2 = hash(id.mul(613).add(seed.mul(5407)).add(11));
    const d = P.sub(cameraPosition).normalize(), t = float(7).div(d.x.abs().max(0.15)), H = P.add(d.mul(t));
    const teeth = smoothstep(3.0, 6.5, H.y), col1 = smoothstep(0.30, 0.05, abs(fract(H.z.div(6.1)).sub(0.5)).mul(6.1)).mul(teeth.oneMinus());
    const stuff = nz(vec2(H.z, H.y.mul(1.6)), 9).r.mul(0.6).add(nz(vec2(H.z, H.y), 2.6).g.mul(0.4));
    const scene = mix(float(0.030).mul(mix(0.35, 1.5, stuff)).mul(mix(0.45, 1, smoothstep(0.4, 2.2, H.y))), float(0.13), teeth).mul(mix(1, 0.45, col1));
    const ed = min(min(st.x, st.x.oneMinus()).mul(0.32), min(st.y, st.y.oneMinus()).mul(0.52));
    const film = clamp(r1.mul(0.5).add(0.25).add(nz(st.add(r2.mul(7)), 1.4).r.sub(0.5).mul(0.8)).add(exp(ed.mul(-22)).mul(0.6)), 0.1, 0.95);
    glow.colorNode = vec4(mix(vec3(scene), vec3(0.050, 0.046, 0.038), film.mul(0.75)).mul(mix(1, 0.7, film)).mul(vec3(1.02, 1, 0.95)).mul(uLight), 1);
  }
  void [skyRadiance, varying, instanceIndex, fract, floor, sqrt, cos, vec4, normalWorld, normalView, cameraViewMatrix, fwidth, Fn, L];
  for (const m of [masonry, floorM, decal, glass, glow]) m.positionNode = pooledPosition(HALL_ROWS);
  // walls are open shells: both faces must stop the sun
  for (const m of [masonry, object, spin, belt]) m.shadowSide = THREE.DoubleSide;
  return { masonry, floor: floorM, object, glass, decal, glow, spin, belt, uniforms, lmNodes, lmcNodes, splatNodes };
}
/** Mean floor reflectance 0.13 (bake value) is reached by this gain; checked in dev.ts. */
export const uniforms_floorGain = uniform(1);
