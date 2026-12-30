// Ten thousand men in winter coats (assets/stage/gate/men.bin; world/blender/stage/gate/men.py): instances that never change, moved by the graphics chip alone. Who stands where and how fine he is drawn is settled once, for the way of the eye is known.
import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { gateLamps, lit, mist, noise, SNOW, uBefore, uTime } from "./light";
import { COUNT, CROWD, EYES, FAR_EAST, GATE, type View } from "./place";
type N = any;
const { Fn, attribute, varying, float, vec2, vec3, vec4, uint, mix, sin, cos, smoothstep, texture, hash, positionWorld, positionPrevious, cameraPosition, modelViewProjection } = TSL as any;
interface Head { scale: number; nv: number; ni: number; men: { name: string; layer: number; neck: [number, number, number]; low: number; lods: [v: number, nv: number, i: number, ni: number][] }[]; blocks: [number, number, number, number, string][] }
export interface Man { x: number; z: number; turn: number; size: number; kind: number; seed: number; lod: number; far: number }

const rand = (a: number): number => { let t = (a * 0x6d2b79f5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Finest level up to so many metres from the eye. */
const LOD = [11.5, 22, 58];
/** Where they stand: a jittered grid, closest at the front. All look to the gate, some to a neighbour or away (estimates). */
export function crowd(view: View, kinds: number): Man[] {
  const out: Man[] = [], eyes = EYES[view], W = CROWD.z1 - CROWD.z0, E = eyes.map((e) => [e[1], e[2], e[3]]); let x = CROWD.x0, row = 0, left = COUNT; const L = CROWD.x1 - CROWD.x0;
  // spacing grows from .60 m at the gate to the end so that the last of the ten thousand stands at the end of the street
  const gap = (u: number, k: number): number => 0.60 + k * u * u; let k = 0.25; for (let i = 0; i < 40; i++) { let n = 0; for (let X = 0; X < L; ) { const g = gap(X / L, k); n += Math.floor(W / g); X += g * 0.93; } k *= n > COUNT ? 1.06 : 0.95; }
  while (left > 0 && x < CROWD.x1 + 40) {
    const g = gap(Math.min(1, (x - CROWD.x0) / L), k), n = Math.floor(W / g);
    for (let i = 0; i < n && left > 0; i++, left--) {
      const s = row * 977 + i + 1, r = (q: number): number => rand(s * 8 + q), X = x + (r(0) - 0.5) * g * 0.62, Z = CROWD.z0 + (i + 0.5 + (row % 2) * 0.5 - 0.25 + (r(1) - 0.5) * 0.62) * (W / n), look = r(2), turn = -Math.PI / 2 + (look < 0.72 ? (r(3) - 0.5) * 0.7 : look < 0.93 ? (r(3) - 0.5) * 2.4 : (r(3) - 0.5) * 6) + Math.atan2(Z - 10, 40 + X) * -0.6, far = Math.min(...E.map((e) => Math.hypot(X - e[0], 1.5 - e[1], Z - e[2])));
      let lod = 0; while (lod < 3 && far > LOD[lod]) lod++; out.push({ x: X, z: Z, turn, size: 0.93 + 0.12 * r(4) + 0.03 * (r(5) - 0.5), kind: Math.floor(r(6) * kinds) % kinds, seed: r(7), lod, far });
    }
    x += g * 0.93; row++;
  }
  if (view === "among") for (const m of out) { const d = Math.hypot(m.x - 3.2, m.z - 9.6); if (d < 1.5 && m.x < 4.6) { m.x = 3.2 + (m.x - 3.2) * 1; m.z += m.z < 9.6 ? -(1.2 - d * .5) : 1.2 - d * .5; } }
  // nobody has his twin beside him
  const near = out.filter((m) => m.far < 24); for (let i = 1; i < near.length; i++) for (let tries = 0; tries < kinds; tries++) { if (!near.slice(Math.max(0, i - 40), i).some((q) => q.kind === near[i].kind && Math.hypot(q.x - near[i].x, q.z - near[i].z) < 1.25)) break; near[i].kind = (near[i].kind + 1) % kinds; }
  return out;
}

async function heads(url: (p: string) => string, layers: number[]): Promise<THREE.DataArrayTexture> {
  const w = 512, h = 256, data = new Uint8Array(w * h * 4 * layers.length), c = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true })!; c.imageSmoothingQuality = "high"; const names = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "x", "y"];
  await Promise.all(layers.map(async (l, i) => { const r = await fetch(url(`stage/men/head_${names[l]}_col.webp`)); if (!r.ok) throw new Error("gate: no head map"); const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none", resizeWidth: w, resizeHeight: h, resizeQuality: "high" }); c.setTransform(1, 0, 0, -1, 0, h); c.drawImage(b, 0, 0); b.close(); data.set(c.getImageData(0, 0, w, h).data, w * h * 4 * i); }));
  const t = new THREE.DataArrayTexture(data, w, h, layers.length); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/** How a man moves at a time: shifts his weight, stamps his feet against the cold, turns his head. */
const moved = (p: N, t: N, who: N, neck: N): N => {
  const seed = who.w, a = (k: number): N => seed.mul(k).fract(), q = p.toVar(), wave = (k: number, slow: number): N => sin(t.mul(a(k).mul(.5).add(.75)).mul(slow).add(a(k + 7.3).mul(6.283)));
  // the head: from one side to the other with rests between, a little down
  const yaw = wave(13.7, .9).mul(1.6).clamp(-1, 1).mul(a(31.1).mul(.42).add(.08)).add(a(17.9).sub(.5).mul(.5)), on = smoothstep(neck.y.sub(.03), neck.y.add(.045), q.y), c = cos(yaw.mul(on)), s = sin(yaw.mul(on)), d = q.xz.sub(neck.xz);
  q.x.assign(neck.x.add(d.x.mul(c)).add(d.y.mul(s))); q.z.assign(neck.z.add(d.y.mul(c)).sub(d.x.mul(s))); q.y.subAssign(on.mul(q.z.sub(neck.z)).mul(a(23.3).mul(.34).sub(.20)));
  // four in ten stamp: one foot, then the other, and the whole man goes with it
  const stamps = smoothstep(.60, .62, a(41.7)), beat = t.mul(a(5.9).mul(.5).add(1.0)).add(a(9.1).mul(7)), foot = (k: number): N => { const f = beat.mul(.5).add(k).fract(); return smoothstep(0, .16, f).mul(smoothstep(.40, .24, f)); }, L = foot(0), R = foot(.5), low = smoothstep(.62, .12, q.y), left = smoothstep(-.03, .03, q.x);
  q.y.addAssign(low.mul(mix(R, L, left)).mul(.085).mul(stamps)); q.z.addAssign(low.mul(smoothstep(.05, .45, q.y)).mul(mix(R, L, left)).mul(.05).mul(stamps));
  const over = L.sub(R).mul(stamps).mul(-.022).add(wave(3.1, 1.3).mul(.011)), h = q.y; q.x.addAssign(over.mul(h)); q.z.addAssign(wave(7.7, 1.0).mul(.008).mul(h)); q.y.addAssign(smoothstep(.5, 1.0, h).mul(L.add(R).mul(stamps).mul(.014).add(wave(19.3, 2.1).mul(.0025))));
  return q;
};
/** Coats, hats and scarves of the time: black, navy, brown and grey wool, few light ones (linear; estimates). */
const WOOL = [[.021, .021, .024], [.030, .029, .031], [.026, .031, .044], [.052, .040, .030], [.066, .062, .058], [.040, .033, .027], [.085, .074, .058], [.034, .038, .036]], FELT = [[.022, .021, .022], [.052, .045, .036], [.034, .031, .030], [.080, .070, .056], [.040, .036, .040], [.10, .092, .080]];

export class Men {
  readonly group = new THREE.Group(); triangles = 0; skin: THREE.Texture | null = null;
  private constructor(readonly list: Man[], readonly mouths: Float32Array) {}
  static async load(url: (p: string) => string, view: View): Promise<Men> {
    const r = await fetch(url("stage/gate/men.bin")); if (!r.ok) throw new Error("gate: no men"); const buf = await r.arrayBuffer(); await MeshoptDecoder.ready; const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as Head, part = (b: Head["blocks"][number]): Uint8Array => { const o = new Uint8Array(b[2] * b[3]); (MeshoptDecoder as any).decodeGltfBuffer(o, b[2], b[3], new Uint8Array(buf, 4 + n + b[0], b[1]), b[4]); return o; };
    const pos = new Int16Array(h.nv * 4), nrm = new Int8Array(h.nv * 4), uv = new Uint16Array(h.nv * 2), mat = new Uint8Array(h.nv * 4), idx = new Uint32Array(h.ni); let k = 0;
    for (const m of h.men) for (const [v0, , i0] of m.lods) { const v = part(h.blocks[k++]), i = new Uint32Array(part(h.blocks[k++]).buffer), s = new Int16Array(v.buffer), u = new Uint16Array(v.buffer), b = new Int8Array(v.buffer); for (let q = 0; q < v.length / 20; q++) { const o = v0 + q; for (let e = 0; e < 3; e++) pos[o * 4 + e] = s[q * 10 + e]; for (let e = 0; e < 4; e++) nrm[o * 4 + e] = b[q * 20 + 8 + e]; uv[o * 2] = u[q * 10 + 6]; uv[o * 2 + 1] = u[q * 10 + 7]; mat[o * 4] = v[q * 20 + 16]; } for (let q = 0; q < i.length; q++) idx[i0 + q] = i[q] + v0; }
    const A = { aPos: new THREE.BufferAttribute(pos, 4, true), aNrm: new THREE.BufferAttribute(nrm, 4, true), aUv: new THREE.BufferAttribute(uv, 2, true), aMat: new THREE.BufferAttribute(mat, 4) }, index = new THREE.BufferAttribute(idx, 1);
    const list = crowd(view, h.men.length), skin = await heads(url, h.men.map((m) => m.layer)), near = list.filter((m) => m.far < 48).sort((a, b) => a.far - b.far), mouths = new Float32Array(near.length * 4), out = new Men(list, mouths); out.skin = skin;
    near.forEach((m, i) => { const q = h.men[m.kind].neck, c = Math.cos(m.turn), s = Math.sin(m.turn), z = q[2] + 0.13; mouths.set([m.x + (c * q[0] + s * z) * m.size, (q[1] + 0.09) * m.size, m.z + (c * z - s * q[0]) * m.size, m.seed], i * 4); });
    const mats = [0, 1].map((fine) => material(h, skin, fine === 0));
    h.men.forEach((m, kind) => m.lods.forEach(([, , i0, ni], lod) => {
      const who = list.filter((q) => q.kind === kind && q.lod === lod); if (!who.length) return; const g = new THREE.InstancedBufferGeometry(); for (const [q, a] of Object.entries(A)) g.setAttribute(q, a); g.setAttribute("position", A.aPos); g.setAttribute("normal", A.aNrm); g.setIndex(index); g.setDrawRange(i0, ni); g.instanceCount = who.length;
      const a = new Float32Array(who.length * 4), b = new Float32Array(who.length * 4); who.forEach((q, i) => { a.set([q.x, q.z, q.turn, q.seed], i * 4); b.set([q.size, kind, m.neck[1], m.neck[2]], i * 4); }); g.setAttribute("iWho", new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute("iBuild", new THREE.InstancedBufferAttribute(b, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(FAR_EAST + 130, 1, 10), 200);
      const o = new THREE.Mesh(g, mats[lod === 0 ? 0 : 1]); o.name = `gate men ${m.name} ${lod}`; o.frustumCulled = false; o.matrixAutoUpdate = false; out.group.add(o); out.triangles += (ni / 3) * who.length;
    }));
    return out;
  }
}

function material(h: Head, skin: THREE.DataArrayTexture, fine: boolean): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ name: fine ? "gate.men.near" : "gate.men", fog: false, side: fine ? THREE.DoubleSide : THREE.FrontSide }), who = attribute("iWho", "vec4") as N, build = attribute("iBuild", "vec4") as N, aPos = attribute("aPos", "vec4") as N, aNrm = attribute("aNrm", "vec4") as N, aMat = attribute("aMat", "uvec4") as N;
  const vN = varying(vec4(0), "gManN") as N, vU = varying(vec4(0), "gManU") as N, vW = varying(vec4(0), "gManW") as N, vK = (varying(uint(0), "gManK") as N).setInterpolation("flat", "either"), neck = vec3(0, build.z, build.w), turn = (q: N): N => { const c = cos(who.z), s = sin(who.z); return vec3(q.x.mul(c).add(q.z.mul(s)), q.y, q.z.mul(c).sub(q.x.mul(s))); };
  m.positionNode = Fn(() => {
    const p = aPos.xyz.mul(h.scale).toVar(), who4 = who.toVar(), place = vec3(who.x.add(FAR_EAST), 0, who.y), at = (t: N): N => turn(moved(p, t, who4, neck)).mul(build.x).add(place);
    vN.assign(vec4(turn(aNrm.xyz), aNrm.w)); vU.assign(vec4(attribute("aUv", "vec2"), p.x, p.y)); vW.assign(vec4(who.w, build.y, build.x, p.z)); vK.assign(aMat.x); if (fine) (positionPrevious as N).assign(at(uBefore)); else (positionPrevious as N).assign(at(uBefore)); return at(uTime);
  })(); void modelViewProjection;
  m.colorNode = Fn(() => {
    const id = vK.toVar(), is = (k: number): N => id.equal(uint(k)), seed = vW.x, pick = (list: number[][], k: number): N => { const f = seed.mul(k).fract().mul(list.length).floor(); let c: N = vec3(...(list[0] as [number, number, number])); for (let i = 1; i < list.length; i++) c = mix(c, vec3(...(list[i] as [number, number, number])), f.equal(i).select(1, 0)); return c; };
    const P = (positionWorld as N).toVar(), dist = P.sub(cameraPosition).length().toVar(), n = vN.xyz.normalize().toVar(), y = vU.w, x = vU.z, tone = seed.mul(71.3).fract().mul(.5).add(.75), wool = pick(WOOL, 37.1).mul(tone).toVar(), felt = pick(FELT, 53.7).mul(tone).toVar();
    // creases and the lap of the coat down the front, near the eye only
    if (fine) { const u = vec2(x.add(vW.w.mul(.7)).mul(15), y.mul(5.5)).add(seed.mul(91)), e = .35, a = noise(u), dx = noise(u.add(vec2(e, 0))).sub(a), dy = noise(u.add(vec2(0, e))).sub(a), cloth = id.lessThan(uint(2)).select(float(1), float(0)); n.assign(n.add(vec3(dx, dy, dx.negate()).mul(1.1).mul(cloth)).normalize()); wool.mulAssign(noise(vec2(x.add(vW.w), y).mul(210)).mul(.35).add(.82)); wool.mulAssign(smoothstep(.0, .006, x.add(.075).abs()).mul(.45).add(.55).max(vW.w.greaterThan(.0).select(float(0), float(1)))); }
    const face = (texture(skin, vU.xy) as N).depth(vW.y.add(.5).toInt()).rgb;
    const c = wool.toVar(); c.assign(is(1).select(pick(WOOL, 91.7).mul(.9), c)); c.assign(is(2).select(vec3(.020, .016, .013), c)); c.assign(is(3).select(fine ? mix(face, vec3(.36, .27, .235), .3).mul(vec3(.92, .86, .88)) : vec3(.34, .24, .20), c)); c.assign(is(4).select(vec3(.035, .024, .016), c)); c.assign(is(5).select(felt, c)); c.assign(is(6).select(vec3(.045, .035, .028), c)); c.assign(is(7).select(mix(vec3(.16, .055, .04), vec3(.20, .19, .17), smoothstep(.4, .6, seed.mul(19.9).fract())), c)); c.assign(is(8).select(vec3(.10, .09, .085), c)); c.assign(is(9).select(vec3(.012, .011, .010), c));
    // a little of the night's snow on hats and shoulders
    const grain = noise(P.xz.mul(fine ? 130 : 45).add(seed.mul(50))), snow = smoothstep(.55, .95, n.y).mul(smoothstep(.45, .95, grain.mul(.55).add(seed.mul(7.7).fract().mul(.62)))).mul(y.greaterThan(1.1).select(float(1), float(.0))).mul(id.notEqual(uint(3)).select(float(1), float(0))).mul(.42); c.assign(mix(c, vec3(...SNOW), snow));
    const deep = float(1.66).sub(P.y), free = vN.w.clamp(0, 1).toVar(), E = lit(P, n, free, deep).add(gateLamps(P, n, free, deep, GATE.posts, GATE.post)).toVar();
    // wool against the light: its nap catches the dawn round the edge
    const eye = cameraPosition.sub(P).div(dist), rim = eye.dot(n).clamp().oneMinus().pow(3), back = vec3(.40, .33, .28).mul(rim).mul(n.x.mul(.6).add(.5).clamp()).mul(TSL.exp(deep.max(0).mul(-3.4) as N) as N).mul(.17);
    return vec4(mist(c.mul(E).mul(1.15).add(back.mul(free)), P), 1);
  })();
  return m;
}
