// Surfaces of the hall. Everything runs on two texture arrays (scanned CC0 layers); wear, soot, oil,
// grease and scrapes are laid over them by world position, so no two columns or bays look alike.
// Absolute reflectances are the ones used in the bake (docs/showpiece/hall_light.md section 6).

import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import type { HallAmbient } from "./ambient";
import type { LayerTextures } from "./textures";
import { pooledPosition } from "../core/pool";
import { inPane } from "./lamps";
import { skyRadiance, uBulb, uLamp, uLight, uSky, uSunDir } from "./sky";

const {
  Fn, vec2, vec3, vec4, float, int, max, min, clamp, mix, fract, abs, dot, cross, sin, cos, exp, sqrt, floor, step, smoothstep, texture, attribute, uv, varying, dFdx, dFdy, fwidth,
  positionWorld, positionView, positionViewDirection, normalViewGeometry, normalWorldGeometry, normalView, normalWorld, cameraViewMatrix, cameraPosition, uniform, pow, instanceIndex, hash,
  select, length,
} = TSL as any;

/** Order of tex/layers.json (textures.py). */
export const LAYER = { smooth: 0, board: 1, brick: 2, floorWorn: 3, floorPlain: 4, floorSmooth: 5, paving: 6, iron: 7, planks: 8, timber: 9, wool: 10, linen: 11, props: 12 } as const;

export interface HallTextures { layers: LayerTextures; stain: THREE.Texture; noise: THREE.Texture; splat: THREE.Texture; lm: THREE.Texture; lmc: THREE.Texture; decals: THREE.Texture }
export interface HallMaterials { masonry: THREE.Material; floor: THREE.Material; object: THREE.Material; glass: THREE.Material; decal: THREE.Material; glow: THREE.Material; uniforms: { lmRange: any; lmOn: any; lampRange: any }; lmNodes: any[]; lmcNodes: any[]; splatNodes: any[] }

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

const uRough = uniform(0.46);
export function makeMaterials(tx: HallTextures, hall: HallAmbient, roomBox: { x0: number; w: number; y0: number; len: number; bay: number; rows: number[] }): HallMaterials {
  const L = tx.layers, sizes = L.layers.map((l) => l.size);
  const A = (k: any, p: any) => texture(L.albedo, p).depth(int(k));
  const N = (k: any, p: any) => texture(L.normal, p).depth(int(k));
  const a = (k: number, p: any, scale = 1) => A(k, p.div(sizes[k] * scale));
  const n = (k: number, p: any, scale = 1) => N(k, p.div(sizes[k] * scale));
  const nz = (p: any, period: number) => texture(tx.noise, p.div(period));
  const nxy = (t: any) => t.xy.mul(2).sub(1);
  const uniforms = { lmRange: uniform(1), lmOn: uniform(0), /** Of the light of the lamps, which lies in the red channel of the evening's light map (hours.ts). */ lampRange: uniform(0) };
  const lmNodes: any[] = [], lmcNodes: any[] = [], splatNodes: any[] = [];

  const toWorld = (nv: any) => nv.transformDirection((TSL as any).cameraWorldMatrix), Nw = toWorld(normalViewGeometry); // one normal travels, not two
  // On a tile GPU everything that goes from the vertices to the pixels is stored for every triangle, so it travels packed:
  // mask; tint with the layer number and the instance's seed in one number; surface and light map coordinates.
  const carry = (lm: boolean) => {
    const c = attribute("color", "vec4"), r = attribute("aLm", "vec4"), mk = varying(attribute("_mask", "vec4")), t = varying(vec4(c.rgb, c.a.mul(255).add(0.5).floor().add(attribute("aSeed", "vec4").x.mul(0.96).add(0.02))));
    const u4 = lm ? varying(vec4(uv(0), r.xy.add(uv(1).mul(r.zw)))) : varying(uv(0)), k = t.w.floor().toVar();
    return { mk, col: t.xyz, k, seed: t.w.sub(k).sub(0.02).div(0.96).toVar(), st: u4.xy, lm: lm ? u4.zw : null };
  };
  const lightmapped = (nDetailWorld: any, st: any) => {
    const t = texture(tx.lm, st); lmNodes.push(t);
    const h = texture(tx.lmc, st); lmcNodes.push(h);
    const E = h.rgb.mul(2).mul(pow(t.g, LM_GAMMA)).mul(uniforms.lmRange).mul(uSky).add(uLamp.mul(pow(t.r, LM_GAMMA)).mul(uniforms.lampRange)).mul(uLight);
    // no light map yet (a year not baked): a flat 1200 lux instead, so that the hall can still be built
    return mix(vec3(0.2).mul(uLight), E, uniforms.lmOn).mul(hall.relief(positionWorld.add(Nw.mul(0.2)), nDetailWorld, Nw));
  };

  // ---------------------------------------------------------------- masonry
  // Two to three years old (S004, D250): whole limewash on board-marked concrete, and the wear of use only.
  const masonry = new THREE.MeshStandardNodeMaterial({ name: "hall_masonry" });
  {
    const { mk, col, k, seed, st, lm } = carry(true), P = positionWorld, y = P.y, isCol = step(0.24, mk.z).mul(step(mk.z, 0.28));
    const NG = Nw, upright = step(abs(NG.y), 0.6), hz = mix(P.x, P.z, step(0.5, abs(NG.x)));
    // the soffit is one surface over all bays: its boards run across the hall, by world position
    const q = mix(vec2(P.x, P.z), st.add(vec2(seed.mul(13.7), seed.mul(7.9))), upright).toVar(), isBrick = step(1.5, k).mul(step(k, 2.5)), isBoard = step(0.5, k).mul(step(k, 1.5));
    const sz = (TSL as any).uniformArray(sizes.map((s, i) => (i === LAYER.board ? s * 1.5 : s)), "float").element(int(k));
    const sA = A(k, q.div(sz)).toVar(), sN = N(k, q.div(sz)).toVar();
    const w1 = nz(q.add(P.xz.mul(0.37)), 5.3).toVar(), w2 = nz(q.yx.add(P.zx.mul(0.21)), 1.9).toVar();
    const fw = max(fwidth(q.x), fwidth(q.y)).toVar();
    // form boards of 4 to 10 in by 8 to 16 ft, ends staggered. On walls and columns they show; on the soffit three coats of wash
    // leave a joint only here and there, and what the eye finds first is where one day's pour met the next (every third bay)
    const jit = (i: any) => hash(i.add(20500)).sub(0.5).mul(0.62), see = mix(0.30, 0.75, upright).toVar();
    const t0 = q.y.div(0.170), ti = floor(t0).toVar(), tf = t0.sub(ti).toVar(), jl = jit(ti).toVar(), jh = jit(ti.add(1)).add(1).toVar(), bi = ti.add(step(jh, tf)).sub(step(tf, jl)).toVar();
    const blen = mix(2.4, 4.9, hash(bi.mul(7).add(150000))), bu = q.x.div(blen).add(hash(bi.add(30000)).mul(9)), bj = floor(bu);
    const h1 = hash(bi.mul(17).add(bj.mul(5)).add(400000)).sub(0.5).mul(see).toVar(), h2 = hash(bi.mul(29).add(bj.mul(11)).add(600000)).sub(0.5).mul(see), seen = smoothstep(0.10, 0.02, fw).mul(isBoard).toVar();
    const el = tf.sub(jl), eh = tf.sub(jh), jw = max(fw.mul(0.8), 0.004), dj = min(abs(el), abs(eh)).mul(0.170), db = min(fract(bu), fract(bu).oneMinus()).mul(blen);
    const joint = max(smoothstep(jw, 0, dj), smoothstep(jw, 0, db).mul(0.8)).mul(clamp(float(0.004).div(fw), 0.10, 1)).mul(isBoard).mul(mix(smoothstep(0.52, 0.72, w1.b.mul(0.6).add(w2.g.mul(0.4))).mul(0.55), w2.r.mul(0.7).add(0.6), upright)).toVar();
    const pz = P.z.add(w2.g.sub(0.5).mul(0.03)).sub(1.9).div(18.288), pd0 = abs(fract(pz).sub(0.5)).sub(0.5).negate().mul(18.288), pour = smoothstep(max(fw, 0.012), 0, pd0).mul(clamp(float(0.012).div(fw), 0.15, 1)).mul(isBoard).mul(upright.oneMinus()).toVar();
    const day = hash(floor(pz).add(7000)).sub(0.5).mul(isBoard).mul(upright.oneMinus());
    // limewash laid on with a wide brush, in patches, along and across the boards; thin where the brush ran dry
    const s1 = nz(vec2(q.x.mul(0.15), q.y.mul(1.3)).add(seed), 1).toVar(), s2 = nz(vec2(q.y.mul(0.17).add(0.31), q.x.mul(1.4)), 1).toVar(), way = smoothstep(0.40, 0.60, w1.r);
    const str = mix(s1.g, s2.g, way).mul(0.65).add(mix(s1.b, s2.b, way).mul(0.35)).sub(0.5).mul(mix(0.70, 1, upright)).add(0.5).toVar();
    const paint = step(0.5, mk.w);
    const bare = sA.rgb.mul(mix(float(0.27 / 0.21), float(1.15), isBrick)).mul(mix(0.85, 1.12, w1.r)).mul(h1.mul(0.12).add(1)).toVar();
    let wash = vec3(0.628, 0.603, 0.545).mul(str.sub(0.5).mul(isBoard.mul(-0.17).add(0.34)).add(1)).mul(mix(0.92, 1.06, w1.g)).mul(h1.mul(seen).mul(0.055).add(1)).mul(day.mul(0.07).add(1)).mul(sA.a.sub(0.5).mul(isBoard.mul(-0.09).add(0.14)).add(1));
    wash = mix(wash, vec3(0.42, 0.402, 0.362), smoothstep(0.44, 0.24, str).mul(0.42)).mul(mix(isBoard.mul(0.10).add(0.80), 1, sN.a));
    let c = mix(bare, wash, paint).toVar(), rough = mix(sN.b.mul(0.8).add(0.16), float(0.90).sub(str.mul(0.06)), paint).toVar();
    c = c.mul(joint.mul(-0.26).add(1)).mul(pour.mul(-0.30).add(1));
    // drying cracks: hairlines, here and there
    const cn = nz(q.add(w2.rg.mul(0.16)), 2.3).r, crack = smoothstep(1.4, 0.2, abs(cn.sub(0.5)).div(max(fwidth(cn), 1e-4))).mul(clamp(float(0.0016).div(fw), 0, 1)).mul(smoothstep(0.56, 0.64, w1.b.mul(0.35).add(w1.g.mul(0.65)))).mul(isBrick.oneMinus()).toVar();
    c = c.mul(crack.mul(-0.55).add(1));
    // a repaired place or two: smoother mortar, washed over or still bare
    const pc = floor(q.div(2.7)), ph = hash(pc.x.mul(13).add(pc.y.mul(71)).add(3000).add(floor(seed.mul(97)).mul(7))), pl = fract(q.div(2.7)).sub(0.5).mul(2.7).add(w2.rg.sub(0.5).mul(0.22)).add(w2.gb.sub(0.5).mul(0.05));
    const pd = max(abs(pl.x).sub(ph.mul(37).fract().mul(0.24).add(0.10)), abs(pl.y).sub(ph.mul(91).fract().mul(0.16).add(0.08))).toVar(), patchy = step(0.945, ph).mul(paint).mul(isBrick.oneMinus()).toVar();
    const pm = smoothstep(fw.add(0.004), 0, pd).mul(patchy).toVar(), pe = smoothstep(fw.add(0.010), 0, abs(pd)).mul(patchy);
    c = mix(c, mix(vec3(0.33, 0.312, 0.278), wash.mul(0.90), max(step(0.5, ph.mul(53).fract()), upright.oneMinus())), pm).mul(pe.mul(-0.22).add(1));
    // dark oil-paint dado, cut in by hand, sound; only its foot is scuffed
    const dado = mk.z.mul(4), edge = dado.add(w2.r.sub(0.5).mul(0.018)).add(sin(hz.mul(2.1).add(seed.mul(40))).mul(0.004));
    const dk = step(0.01, mk.z).mul(smoothstep(0.003, -0.003, y.sub(edge))).mul(paint).toVar();
    c = mix(c, vec3(0.088, 0.076, 0.062).mul(mix(0.85, 1.18, w1.g)).mul(str.mul(0.24).add(0.88)), dk); rough = mix(rough, float(0.60).add(w2.g.mul(0.14)), dk);
    // knocks and scrapes where hub caps, truck decks and boxes pass: about 0.36, 0.66 and 0.95 m
    const hn = nz(vec2(hz.mul(0.62).add(seed.mul(7)), y.mul(6.1)), 1).toVar(), fine = nz(vec2(hz.mul(1.3).add(seed), y.mul(27)), 1).g;
    const at = (h: number, w: number) => exp(pow(y.sub(h).div(w), 2).negate());
    const band = at(0.36, 0.075).add(at(0.66, 0.055).mul(0.8)).add(at(0.95, 0.06).mul(0.5)).mul(upright).mul(step(0.01, mk.z)).toVar();
    const kn = smoothstep(0.60, 0.70, hn.g).mul(band).toVar(), rub = smoothstep(0.60, 0.72, hn.r).mul(band).mul(kn.oneMinus());
    const scr = smoothstep(0.66, 0.74, fine).mul(at(0.62, 0.42)).mul(smoothstep(0.42, 0.6, w2.r)).mul(upright).mul(step(0.01, mk.z)).mul(clamp(float(0.012).div(fw), 0, 1));
    const chip = mk.y.mul(smoothstep(0.62, 0.70, w2.g.mul(0.55).add(fine.mul(0.45)))).mul(smoothstep(1.7, 0.3, y)).mul(step(0.01, mk.z));
    c = mix(c, mix(vec3(0.34, 0.315, 0.27), vec3(0.30, 0.275, 0.235), dk), clamp(kn.mul(0.75).add(scr.mul(0.5)).add(chip.mul(0.9)), 0, 0.92)); rough = mix(rough, float(0.82), clamp(kn.add(chip), 0, 1));
    c = c.mul(rub.mul(-0.45).add(1));
    // soot greys the wash towards the soffit; a few old drips run down from there
    const soot = smoothstep(1.5, 3.66, y).mul(w1.r.mul(0.7).add(w2.r.mul(0.35)).sub(0.05).mul(0.60).add(0.10)).toVar();
    const run = smoothstep(0.66, 0.80, nz(vec2(hz.mul(1.9).add(seed.mul(9)), y.mul(0.055).add(seed)), 1).g).mul(smoothstep(0.7, 3.3, y.add(w2.b.sub(0.5)))).mul(upright);
    c = c.mul(mix(vec3(1), vec3(0.50, 0.475, 0.435), clamp(soot, 0, 0.9))).mul(mix(vec3(1), vec3(0.70, 0.61, 0.49), run.mul(0.8)));
    // hands and shoulders: a greasy shine, most on the arrises
    const hand = exp(pow(y.sub(1.32).div(0.24), 2).negate()).mul(isCol).mul(mk.y.mul(0.65).add(0.35)).mul(smoothstep(0.36, 0.70, w2.r.mul(0.55).add(w1.g.mul(0.55)))).mul(dk.mul(0.6).oneMinus()).toVar();
    c = c.mul(mix(vec3(1), vec3(0.46, 0.38, 0.28), hand.mul(0.85))); rough = mix(rough, float(0.46), hand.mul(0.75));
    // floor dirt: mops and brooms
    const low = smoothstep(0.26, 0.0, y.add(w2.g.sub(0.5).mul(0.16))).mul(step(0.01, mk.z)); c = mix(c, vec3(0.115, 0.095, 0.072), low.mul(0.62));
    c = c.mul(col.mul(2));
    const lN = n(0, q.yx.mul(1.03).add(3.1));
    let nn = nxy(sN).mul(mix(0.85, 0.62, paint)).mul(isBoard.mul(paint).mul(mix(-0.80, -0.50, upright)).add(1)).mul(pm.mul(-0.8).add(1)).mul(mix(1, 0.42, dk)).add(nxy(lN).mul(paint.mul(0.4))).toVar();
    const side = step(abs(el), abs(eh)).mul(-2).add(1);
    nn = nn.add(vec2(h2.mul(0.045), h1.mul(0.095).add(side.mul(joint).mul(0.55).mul(see))).mul(seen).mul(pm.oneMinus())).add(vec2(0, side.mul(crack).mul(0.3)));
    const nv = bump(nn, q).toVar();
    masonry.colorNode = c; masonry.roughnessNode = clamp(rough, 0.2, 1); masonry.metalnessNode = float(0); masonry.normalNode = nv;
    masonry.aoNode = mix(sN.a, float(1), paint.mul(0.5));
    masonry.userData.hallIrradiance = lightmapped(toWorld(nv), lm);
  }

  // ---------------------------------------------------------------- floor
  // A sound trowelled slab, two to three years under oil, castings and boots.
  const floorM = new THREE.MeshStandardNodeMaterial({ name: "hall_floor" });
  {
    const P = positionWorld, p = vec2(P.x, P.z.negate());
    const spT = texture(tx.splat, vec2(P.x.sub(roomBox.x0).div(roomBox.w), P.z.negate().sub(roomBox.y0).div(roomBox.len))); splatNodes.push(spT);
    const sp = spT.toVar();
    const rotp = vec2(p.x.mul(0.8).sub(p.y.mul(0.6)), p.x.mul(0.6).add(p.y.mul(0.8)));
    const w1 = nz(p, 9.7).toVar(), w2 = nz(rotp, 2.7).toVar(), w3 = nz(p, 0.83).toVar(), fw = max(fwidth(p.x), fwidth(p.y));
    // the trowelled scan at two angles and scales, the dusting one where feet have opened the skin
    const a1 = a(LAYER.floorSmooth, p).toVar(), a2 = a(LAYER.floorSmooth, rotp, 0.77).toVar(), b1 = a(LAYER.floorWorn, rotp.yx, 1.2).toVar();
    const n1 = n(LAYER.floorSmooth, p).toVar(), n2 = n(LAYER.floorSmooth, rotp, 0.77).toVar();
    const f1 = smoothstep(0.40, 0.60, w2.r).toVar(), f2 = smoothstep(0.50, 0.66, w1.g.add(b1.a.sub(0.5).mul(0.3)).add(sp.g.mul(0.10))).mul(0.42).toVar();
    let c = mix(vec3(lum(mix(a1.rgb, a2.rgb, f1))).mul(vec3(1.09, 0.99, 0.85)).mul(1.02), b1.rgb.mul(0.98), f2).toVar();
    let nn = mix(nxy(n1), nxy(n2), f1).mul(f2.mul(0.8).add(1)).toVar(); // opened skin: rougher
    let rough = mix(mix(n1.b, n2.b, f1), float(0.86), f2).mul(0.45).add(uRough).toVar();
    const hgt = mix(mix(a1.a, a2.a, f1), b1.a, f2).toVar();
    c = c.mul(mix(0.84, 1.16, w1.r));
    // traffic: iron wheels and boots burnish the slab, a shade darker and smoother than the dusty concrete beside it
    const lane = smoothstep(0.18, 0.95, sp.g.add(w2.g.sub(0.5).mul(0.35))).toVar();
    c = c.mul(mix(1.14, 0.83, lane)); rough = rough.sub(lane.mul(0.12)); nn = nn.mul(lane.mul(-0.35).add(1));
    // a little oil and dirt trodden in is brown; where it drips every day it is black, darkest in the hollows, slightly glossy
    const oil = clamp(sp.r.mul(1.45).add(w2.r.sub(0.5).mul(0.9)).add(w3.g.sub(0.5).mul(0.35)).sub(hgt.sub(0.5).mul(0.5)).sub(0.13), 0, 1).toVar(), blk = smoothstep(0.30, 0.72, oil).toVar();
    c = mix(c, c.mul(vec3(0.62, 0.55, 0.45)), smoothstep(0.05, 0.36, oil));
    c = mix(c, vec3(0.036, 0.030, 0.023).mul(w3.r.mul(0.5).add(0.75)).add(c.mul(0.12)), blk.mul(0.92));
    rough = mix(rough, float(0.44).add(w3.r.mul(0.16)), blk);
    // tooled joints on the column lines and half-way between them, packed with dirt; hairlines run out from them
    const jd = (v: any, pitch: number) => abs(fract(v.div(pitch).add(0.5)).sub(0.5)).mul(pitch), dJ = min(jd(p.y.sub(roomBox.y0), roomBox.bay / 2), jd(p.x.sub(roomBox.rows[0]), Math.abs(roomBox.rows[1] - roomBox.rows[0]) / 2)).toVar();
    const jt = smoothstep(max(fw, 0.0045), 0, dJ.sub(0.0035)).mul(clamp(float(0.006).div(fw), 0, 1)).toVar(), lip = smoothstep(0.05, 0.004, dJ).mul(w3.g.mul(0.6).add(0.2));
    const cn = nz(rotp.add(w3.rg.mul(0.10)), 3.1).r, crack = smoothstep(1.3, 0.2, abs(cn.sub(0.5)).div(max(fwidth(cn), 1e-4))).mul(clamp(float(0.0018).div(fw), 0, 1)).mul(smoothstep(0.60, 0.68, w1.g)).toVar();
    c = c.mul(lip.mul(-0.22).add(1)).mul(max(jt.mul(0.72), crack.mul(0.5)).oneMinus()); rough = mix(rough, float(0.85), jt);
    // drips, splashes and rings; heel marks and drags. The hung pipes drip a little too
    const s1 = texture(tx.stain, p.div(3.7)).toVar(), s2 = texture(tx.stain, rotp.div(5.9).add(0.37)).toVar();
    const pipe = exp(pow(p.x.sub(772.0 * 0.3048).div(0.16), 2).negate()).add(exp(pow(p.x.sub(764.0 * 0.3048).div(0.12), 2).negate())).mul(0.7);
    const drip = clamp(s1.r.mul(smoothstep(0.15, 0.6, sp.r.add(w1.r.sub(0.45)).add(pipe))).add(s2.r.mul(smoothstep(0.35, 0.7, sp.r.add(w1.g.sub(0.4))))), 0, 1).toVar();
    c = c.mul(float(1).sub(drip.mul(0.72))); rough = mix(rough, float(0.42), drip.mul(0.8));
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
    floorM.userData.hallGreyShine = true; // see ambient.ts
    const fr = attribute("aLm", "vec4"); floorM.userData.hallIrradiance = lightmapped(toWorld(nv), varying(fr.xy.add(uv(1).mul(fr.zw))));
  }

  // ---------------------------------------------------------------- steel, wood, cloth, glass bulbs
  const object = new THREE.MeshPhysicalNodeMaterial({ name: "hall_object" });
  {
    const { mk, col, k: kk, seed, st } = carry(false), P = positionWorld;
    // layer number, +100 for oil-painted steel, +200 for the window sash (meshlib.py ALIAS)
    const sash = step(199.5, kk), steel = step(99.5, kk), k = kk.sub(steel.mul(100)).sub(sash.mul(100));
    const own = step(k, LAYER.props - 0.5), q = st.add(vec2(seed.mul(17.3), seed.mul(5.1)).mul(own));
    const sz = (TSL as any).uniformArray(sizes.map((s) => s), "float").element(int(k));
    const sA = A(k, q.div(sz)).toVar(), sN = N(k, q.div(sz)).toVar();
    const w1 = nz(q.add(P.xz), 1.3).toVar(), w2 = nz(P.xy.add(P.zy.mul(0.7)).add(seed), 0.41).toVar();
    const isIron = step(LAYER.iron - 0.5, k).mul(step(k, LAYER.iron + 0.5)), isCloth = step(LAYER.wool - 0.5, k).mul(step(k, LAYER.linen + 0.5)), isWood = step(LAYER.planks - 0.5, k).mul(step(k, LAYER.timber + 0.5));
    // stock iron is dark and oily, with a brown bloom, not rusted
    const base = mix(sA.rgb, vec3(lum(sA.rgb)).mul(vec3(1.04, 0.95, 0.86)), isIron.mul(0.72));
    let c = base.mul(col.mul(2)).mul(mix(mix(float(0.80), float(0.93), steel), mix(float(1.17), float(1.06), steel), w1.r)).toVar();
    let rough = mix(mix(sN.b.mul(0.85).add(0.1), float(0.40).add(w1.g.mul(0.18)), steel), float(0.52).add(w1.g.mul(0.2)), isIron).toVar(), metal = mk.w.mul(sA.a.mul(0.3).add(0.7)).toVar();
    // bright rubbed edges on wood and bare metal; painted steel only dulls there
    const rub = mk.y.mul(smoothstep(0.35, 0.7, w2.g)).mul(steel.oneMinus()).mul(isCloth.oneMinus());
    c = c.mul(mix(1, 1.45, rub)); rough = rough.sub(rub.mul(0.12));
    const gr = clamp(mk.z.mul(smoothstep(0.2, 0.85, w1.r.mul(0.5).add(w2.g.mul(0.5))).mul(1.1)).add(mk.x.oneMinus().mul(isCloth.mul(-0.6).add(0.7))), 0, 1).toVar();
    c = mix(c, mix(vec3(0.040, 0.032, 0.024), vec3(0.078, 0.067, 0.053), isCloth), gr.mul(isCloth.mul(-0.30).add(0.72))); metal = metal.mul(float(1).sub(gr.mul(0.7))); rough = mix(mix(rough, mix(float(0.62), float(0.9), isCloth), gr.mul(0.6)), float(0.96), isCloth);
    // worn cloth: greyed by dust, most on what faces up; its nap catches light from behind along the edges
    const nap = float(1).sub(abs(dot(positionViewDirection, normalViewGeometry))).pow(3);
    c = mix(c, vec3(0.175, 0.158, 0.130), isCloth.mul(Nw.y.mul(0.5).add(0.5).mul(w1.g).mul(0.34).add(0.05))).mul(isCloth.mul(nap).mul(0.9).add(1));
    // putty and whitewash smeared over the bars of the sash by glaziers and painters
    const putty = smoothstep(0.62, 0.72, w2.g.mul(0.6).add(w1.g.mul(0.4))).mul(sash).mul(0.75);
    c = mix(c, vec3(0.36, 0.33, 0.275), putty); rough = mix(rough, float(0.85), putty);
    // settled dust on what faces up
    const up = smoothstep(0.55, 0.95, Nw.y).mul(smoothstep(0.3, 0.8, w1.g.add(sash.mul(0.25)))).mul(mix(float(0.5), float(0.75), sash)).mul(isCloth.mul(-0.7).add(1));
    c = mix(c, vec3(0.21, 0.185, 0.15), up); rough = mix(rough, float(0.95), up); metal = metal.mul(up.oneMinus());
    const nv = bump(nxy(sN).mul(mix(mix(float(0.7), float(0.4), steel), float(0.42), isWood)), q).toVar();
    object.colorNode = c; object.roughnessNode = clamp(rough, 0.16, 1); object.metalnessNode = metal; object.normalNode = nv; object.aoNode = mk.x.mul(sN.a).pow(mix(float(1), float(0.45), isCloth));
    // wool and linen scatter; next to no shine, even at a glance along the cloth
    object.specularIntensityNode = mix(float(1), float(0.12), isCloth);
    object.userData.hallIrradiance = hall.irradiance(P.add(Nw.mul(0.12)), toWorld(nv)).mul(mix(mk.x, mk.x.sqrt(), isCloth).mul(0.6).add(0.4));
  }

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
    const mirror = hall.radiance(P.sub(vec3(0.3, 0, 0)), dir.normalize(), float(0.12)).add(uBulb.mul(uLight).mul(select(uBulb.x.greaterThan(0), inPane(P, dir), 0)).mul(6)).mul(fres);
    // lowest row: obscured glass (S304 print of the John R facade): light, no view
    const obscured = Eo.mul(0.62).div(Math.PI).mul(mix(0.75, 1.08, wA.b)).mul(mix(1, 0.62, film));
    const colr = mix(vec3(1.0, 0.95, 0.84).mul(scat).mul(uSky).add(mirror.div(uLight)), vec3(1.0, 0.97, 0.88).mul(obscured).mul(uSky), low).mul(missing.oneMinus());
    const al = mix(mix(float(1).sub(T.y), float(0.96), low), float(0), missing);
    glass.colorNode = vec4(colr.mul(uLight), al);
    glass.premultipliedAlpha = true; glass.blending = THREE.CustomBlending; glass.blendSrc = THREE.OneFactor; glass.blendDst = THREE.OneMinusSrcAlphaFactor; glass.blendSrcAlpha = THREE.ZeroFactor; glass.blendDstAlpha = THREE.OneFactor;
  }
  // West sash: the machine shop behind it, worked out along the line of sight, so it moves as one walks by. One storey under a
  // sawtooth roof on steel posts, countershafts overhead, belt-driven machines (S001 pp.23-24, 405-406); pitch of the teeth, heights,
  // machines and brightness: estimate. Its mean is the radiance of the bake (bake.py SHOP).
  const glow = new THREE.MeshBasicNodeMaterial({ name: "hall_glow", side: THREE.DoubleSide });
  {
    const col = attribute("color", "vec4"), seed = varying(attribute("aSeed", "vec4").x), st = uv(0), id = varying(col.r.mul(2)), P = positionWorld;
    const r1 = hash(id.mul(991).add(seed.mul(7919)).add(3)), r2 = hash(id.mul(613).add(seed.mul(5407)).add(11));
    const d = P.sub(cameraPosition).normalize(), a = d.x.abs().max(0.08), PITCH = 6.096, EAVE = 4.3, RISE = 3.0;
    const L = Fn(() => {
      // roof: the steep side of every tooth looks north and is glass, the sloping one is boards, brightest near the glass
      const t0 = float(EAVE).sub(P.y).div(d.y.max(1e-3)), n = d.z.negate(), u0 = fract(P.z.add(d.z.mul(t0)).negate().div(PITCH)), k = float(RISE / PITCH);
      const rise = d.y.max(1e-3).sub(n.mul(k)), tS = u0.mul(RISE).div(rise.max(1e-3)), tG = u0.oneMinus().mul(PITCH).div(n.max(1e-3));
      const isGlass = step(1e-3, n).mul(step(tG, select(rise.greaterThan(1e-3), tS, float(1e4)))), t = t0.add(select(isGlass.greaterThan(0.5), tG, tS.min(40))).toVar(), hx = P.x.add(d.x.mul(t)), hy = P.y.add(d.y.mul(t));
      const fwX = float(0.0016).mul(t.add(P.sub(cameraPosition).length())), rib = (v: any, pitch: number, w: number) => mix(float(1), smoothstep(float(w).sub(fwX), float(w).add(fwX), abs(fract(v.div(pitch)).sub(0.5)).mul(-1).add(0.5).mul(pitch).mul(2)), clamp(float(pitch * 0.5).div(fwX.mul(2)), 0, 1));
      const pane = rib(hx, 0.61, 0.07).mul(rib(hy, 1.0, 0.09)).mul(0.30).add(0.02), us = fract(P.z.add(d.z.mul(t)).negate().div(PITCH)), board = us.mul(us).mul(0.055).add(0.022).mul(rib(hx, 2.03, 0.18).mul(0.5).add(0.5));
      const roof = mix(board, pane, isGlass).mul(exp(t.div(-42))).add(exp(t.div(-42)).oneMinus().mul(0.058)).toVar();
      // below the eaves: haze that is lighter upwards, and in it posts, shafting with pulleys and belts, machines, row behind row
      const lowT = float(P.y).div(d.y.negate().max(1e-3)).min(60), haze = mix(float(0.016), float(0.044), smoothstep(-0.10, 0.14, d.y));
      let under = mix(float(0.013), haze, exp(lowT.div(-16)).oneMinus()).toVar();
      for (const [D, i] of [[17, 3], [10.5, 2], [4.4, 1]] as const) {
        const tt = float(D).div(a), q = P.add(d.mul(tt)), z = q.z.add(i * 2.7), soft = tt.mul(0.0022).add(0.004), g = exp(tt.div(-34)), cell = floor(z.div(2.3)), h = hash(cell.add(i * 531 + 7000)), w = fract(z.div(2.3)).sub(0.5).mul(2.3);
        const edge = (v: any) => smoothstep(soft, soft.negate(), v), box = (cx: any, hw: any, y0: any, y1: any) => edge(abs(w.sub(cx)).sub(hw)).mul(edge(float(y0).sub(q.y))).mul(edge(q.y.sub(y1)));
        const lathe = box(0, h.mul(0.35).add(0.6), 0, 0.95).add(box(h.sub(0.5), 0.17, 0.9, h.mul(0.35).add(1.25))), drill = box(h.sub(0.5).mul(0.6), 0.13, 0, h.mul(0.3).add(2.0)).add(box(h.sub(0.5).mul(0.6).add(0.2), 0.3, h.mul(0.3).add(1.6), h.mul(0.3).add(1.95))).add(box(0, 0.42, 0, 0.8));
        const post = edge(abs(fract(z.div(PITCH)).sub(0.5)).mul(PITCH).sub(0.11)), shaft = edge(abs(q.y.sub(3.55)).sub(0.035)), pul = edge(length(vec2(w.sub(h.sub(0.5)), q.y.sub(3.55))).sub(h.mul(0.16).add(0.14)));
        const belt = edge(abs(abs(w.sub(h.sub(0.5)).sub(q.y.sub(3.55).mul(0.05))).sub(0.12)).sub(0.022)).mul(step(1.3, q.y)).mul(step(q.y, 3.5));
        const mach = mix(lathe, drill, step(0.55, h)).min(1).mul(step(h, 0.9)), dark = max(max(mach, post), max(shaft, max(pul, belt.mul(0.8)))), lit = smoothstep(0.4, 1.6, q.y).mul(0.005).add(0.0015);
        under.assign(mix(under, mix(haze, lit, g), dark.mul(step(q.y, EAVE))));
      }
      return mix(under, max(roof, 0), smoothstep(0.02, 0.05, d.y).mul(smoothstep(50, 26, t0)));
    })();
    // soot and oil mist on the panes: even over a whole sash, thicker along the putty and low down
    const ed = min(min(st.x, st.x.oneMinus()).mul(0.32), min(st.y, st.y.oneMinus()).mul(0.52));
    const film = clamp(nz(P.zy, 3.3).g.mul(0.18).add(0.05).add(r1.sub(0.5).mul(0.09)).add(exp(ed.mul(-26)).mul(0.24)).add(smoothstep(1.5, 0.95, P.y).mul(0.08)).add(step(0.965, r2).mul(0.45)), 0.1, 0.92);
    glow.colorNode = vec4(mix(vec3(L).mul(vec3(1.0, 1.0, 0.98)), vec3(0.050, 0.046, 0.039), film).mul(uSky.add(uLamp.mul(0.2))).mul(uLight), 1);
  }
  void [skyRadiance, instanceIndex, sqrt, cos, normalWorld, normalView, cameraViewMatrix, Fn, L];
  // walls are open shells: both faces must stop the sun
  for (const m of [masonry, floorM, object, decal, glass, glow]) m.positionNode = pooledPosition(HALL_ROWS);
  for (const m of [masonry, object]) m.shadowSide = THREE.DoubleSide;
  return { masonry, floor: floorM, object, glass, decal, glow, uniforms, lmNodes, lmcNodes, splatNodes };
}
/** Mean floor reflectance 0.13 (bake value) is reached by this gain; checked in dev.ts. */
export const uniforms_floorGain = uniform(1);
