// One material for everything the cars module draws. The vertex colour carries baked occlusion, tone, grime and
// the material number; two texture arrays carry the surface detail and the marks of handling.
// Values: measured or handbook reflectances where a source is named in docs/showpiece/facts_cars.md, else estimate.
import * as THREE from "three/webgpu";
import { pooledPosition } from "../core/pool";
import {
  If, abs, attribute, cameraPosition, clamp, color, float, floor, int, ivec2, length, materialColor, max, mix, mat3, normalGeometry, normalMap, normalWorldGeometry, 
  smoothstep, texture, uniform, uniformArray, uv, varying, vec2, vec3, vec4, fract,
} from "three/tsl";
void [If, abs, cameraPosition, color, floor, ivec2, length, materialColor, mat3, normalGeometry, clamp];

/** Order of MATS in world/blender/stage/cars/car.py. */
export const MATS = ["japan", "iron", "steel", "scale", "brass", "aluminium", "tyre", "varnish", "pine", "terne", "asbestos", "wheel", "copper", "hose", "core", "paper", "chain", "machine", "whitepaint", "rail", "porcelain", "leather", "deck", "coilbox", "rope", "greased", "galv", "fins"] as const;
export type Mat = (typeof MATS)[number];

interface Surf { c: [number, number, number]; r: number; m: number; layer: number; n: number; s?: number; prints?: number; oil?: number; dust?: number; tone?: number }
/** Linear Rec.709 albedo or metal reflectance, roughness, metalness, detail layer, normal strength, detail scale, marks. */
const SURF: Record<Mat, Surf> = {
  japan: { c: [0.0105, 0.0098, 0.0092], r: 0.17, m: 0, layer: 0, n: 0.9, prints: 1, oil: 0.5, dust: 0.75, tone: 0.5 },
  iron: { c: [0.115, 0.109, 0.103], r: 0.55, m: 0.45, layer: 1, n: 1.0, prints: 0.1, oil: 1, dust: 0.5 },
  steel: { c: [0.42, 0.405, 0.385], r: 0.34, m: 1, layer: 2, n: 0.3, prints: 0.8, oil: 0.9, dust: 0.25 },
  scale: { c: [0.12, 0.115, 0.115], r: 0.46, m: 0.6, layer: 3, n: 0.9, prints: 0.3, oil: 0.8, dust: 0.5 },
  brass: { c: [0.78, 0.55, 0.25], r: 0.2, m: 1, layer: 4, n: 0.4, prints: 0.8, oil: 0.15, dust: 0.2 },
  aluminium: { c: [0.72, 0.72, 0.71], r: 0.47, m: 1, layer: 1, n: 0.55, prints: 0.6, oil: 0.9, dust: 0.4 },
  tyre: { c: [0.31, 0.29, 0.255], r: 0.78, m: 0, layer: 5, n: 0.8, prints: 1, oil: 0.75, dust: 1.3 },
  varnish: { c: [0.05, 0.0245, 0.0135], r: 0.27, m: 0, layer: 6, n: 0.22, prints: 0.9, oil: 0.2, dust: 0.5, tone: 0.8 },
  pine: { c: [0.235, 0.178, 0.122], r: 0.82, m: 0, layer: 7, n: 1, prints: 0.7, oil: 0.6, dust: 1.1, tone: 1.3 },
  terne: { c: [0.46, 0.455, 0.44], r: 0.5, m: 1, layer: 8, n: 0.35, prints: 1, oil: 0.25, dust: 0.3 },
  asbestos: { c: [0.64, 0.61, 0.55], r: 0.95, m: 0, layer: 9, n: 1, prints: 0.9, oil: 0.7, dust: 0.5 },
  wheel: { c: [0.0115, 0.0105, 0.0098], r: 0.2, m: 0, layer: 6, n: 0.35, prints: 0.9, oil: 0.35, dust: 0.9, tone: 0.5 },
  copper: { c: [0.86, 0.46, 0.3], r: 0.3, m: 1, layer: 2, n: 0.4, prints: 0.6, oil: 0.6, dust: 0.3 },
  hose: { c: [0.028, 0.025, 0.022], r: 0.62, m: 0, layer: 10, n: 1, prints: 0.4, oil: 0.5, dust: 1, tone: 1.6 },
  core: { c: [0.016, 0.0155, 0.015], r: 0.5, m: 0, layer: 10, n: 0.3, prints: 0.2, oil: 0.2, dust: 0.6, tone: 1.2 },
  paper: { c: [0.6, 0.52, 0.38], r: 0.9, m: 0, layer: 10, n: 0.4, prints: 1.5, oil: 0.6, dust: 0.5, tone: 1 },
  chain: { c: [0.17, 0.16, 0.15], r: 0.42, m: 1, layer: 3, n: 0.7, prints: 0, oil: 1.5, dust: 0.9 },
  machine: { c: [0.05, 0.058, 0.055], r: 0.42, m: 0, layer: 11, n: 1, prints: 0.6, oil: 1.1, dust: 1 },
  whitepaint: { c: [0.6, 0.58, 0.52], r: 0.6, m: 0, layer: 11, n: 0.7, prints: 0.9, oil: 0.6, dust: 0.9 },
  rail: { c: [0.42, 0.405, 0.39], r: 0.27, m: 1, layer: 2, n: 0.5, prints: 0.1, oil: 1.4, dust: 0.7 },
  porcelain: { c: [0.72, 0.7, 0.66], r: 0.12, m: 0, layer: 0, n: 0.2, prints: 1, oil: 0.2, dust: 0.2 },
  leather: { c: [0.13, 0.066, 0.032], r: 0.62, m: 0, layer: 10, n: 1, prints: 0.3, oil: 1, dust: 0.6 },
  deck: { c: [0.125, 0.099, 0.072], r: 0.74, m: 0, layer: 7, n: 1.2, s: 0.55, prints: 0.2, oil: 1.0, dust: 1.2, tone: 1.2 },
  coilbox: { c: [0.062, 0.028, 0.0145], r: 0.25, m: 0, layer: 6, n: 0.22, prints: 1, oil: 0.1, dust: 0.4, tone: 0.8 },
  greased: { c: [0.05, 0.046, 0.041], r: 0.6, m: 0.3, layer: 3, n: 0.6, prints: 0, oil: 0.35, dust: 1.2, tone: 0.6 },
  galv: { c: [0.25, 0.253, 0.25], r: 0.58, m: 0.4, layer: 13, n: 0.8, prints: 0.3, oil: 0.5, dust: 1, tone: 0.6 },
  fins: { c: [0.007, 0.0068, 0.0066], r: 0.95, m: 0, layer: 12, n: 0.7, prints: 0, oil: 0.1, dust: 0.6, tone: 1 }, // the light that falls between deep black fins hardly comes back: darker than japan, no glare (E)
  rope: { c: [0.2, 0.15, 0.092], r: 0.95, m: 0, layer: 9, n: 0.6, prints: 0.3, oil: 1.3, dust: 0.8, tone: 0.8 },
};

export interface SurfaceSet { make(o: Level, det?: THREE.Texture | null, mar?: THREE.Texture | null): THREE.MeshStandardNodeMaterial; near: THREE.MeshStandardNodeMaterial; far: THREE.MeshStandardNodeMaterial; shadow: THREE.MeshStandardNodeMaterial; blueWheels: { value: number }; dispose(): void }

/** Rows of an instance: 3 x vec4 matrix now, 3 x vec4 a frame ago, 1 x vec4 (seed, dirt, wear, reserved). */
export const ROWS = ["iM0", "iM1", "iM2", "iP0", "iP1", "iP2", "iX"];
export const STRIDE = ROWS.length * 4;

/** Averages printed by textures.py, for a level without the marks. */
const MARKS_MEAN = [0.021, 0.083, 0.309, 0.5] as const;

/** What a level of detail reads: normal map, surface detail, marks of handling. Leaving more out saves nothing that could be measured (dev/cost.ts). */
export interface Level { normal?: boolean; detail?: boolean; marks?: boolean }

export function surfaces(detail: THREE.Texture | null, marks: THREE.Texture | null): SurfaceSet {
  const P = MATS.map((k) => SURF[k]);
  const A = uniformArray(P.map((s) => new THREE.Vector4(...s.c, s.r)), "vec4");
  const B = uniformArray(P.map((s) => new THREE.Vector4(s.m, s.layer, s.n, s.s ?? 1)), "vec4");
  const C = uniformArray(P.map((s) => new THREE.Vector4(s.prints ?? 0.5, s.oil ?? 0.5, s.dust ?? 0.5, s.tone ?? 0.8)), "vec4");
  const blueWheels = uniform(0);

  const row = (n: string) => attribute(n, "vec4") as unknown as ReturnType<typeof vec4>;
  /** Instance placement with its own previous matrix, so an instance may change its slot or its level between frames. */
  const position = () => pooledPosition(ROWS.slice(0, 3), ROWS.slice(3, 6)) as ReturnType<typeof vec3>;

  const make = (o: Level, det = detail, mar = marks): THREE.MeshStandardNodeMaterial => {
    const m = new THREE.MeshStandardNodeMaterial();
    m.positionNode = position();
    const vc = attribute("color", "vec4") as unknown as ReturnType<typeof vec4>;
    // Whatever goes from the vertices to the pixels is stored for every triangle on a tile GPU, and that was the dearest part of this
    // material: only the number of the material travels, its values are read in the pixel, and the rest is packed in two vec4.
    const q = varying(vec4(vc.xyz, vc.w.mul(255))) as unknown as ReturnType<typeof vec4>, u4 = varying(vec4(uv(), row("iX").xy)) as unknown as ReturnType<typeof vec4>;
    const id = int(q.w.add(0.5)).toVar();
    const pick = (t: typeof A) => (t.element(id) as unknown as ReturnType<typeof vec4>).toVar() as unknown as ReturnType<typeof vec4>;
    const a = pick(A), b = pick(B), c = pick(C);
    const blue = id.equal(int(MATS.indexOf("wheel"))).select(blueWheels, float(0));
    const seed = u4.z, dirt = u4.w, ao = q.x, tone = q.y.sub(0.5), grime = q.z;
    const st = u4.xy.sub(0.5).mul(8);                       // metres (pack.mts)
    const base = mix(a.xyz, vec3(0.006, 0.0085, 0.021), blue);
    const up = smoothstep(0.35, 0.95, normalWorldGeometry.y);
    const cav = ao.oneMinus();
    let col = base.mul(tone.mul(c.w).mul(1.1).add(1)), rough = a.w.add(tone.mul(0.12)) as unknown as ReturnType<typeof float>, metal = b.x as unknown as ReturnType<typeof float>;
    if (det && mar) {
      const sv = vec2(fract(seed.mul(7.31)), fract(seed.mul(3.77)));
      const d = o.detail ? texture(det, st.mul(b.w).mul(4).add(sv)).depth(int(b.y.add(0.5))) : vec4(0.5, 0.5, 0.5, 0.86);
      const k = o.marks ? texture(mar, st.mul(1.25).add(sv.yx.mul(3.1))) : vec4(...MARKS_MEAN);
      const nxy = d.xy.sub(0.5).mul(2).mul(b.z);
      if (o.normal) m.normalNode = normalMap(vec3(nxy.mul(0.5).add(0.5), 1) as never);
      const print = k.x.mul(c.x).mul(dirt).mul(cav.oneMinus());
      const oil = smoothstep(0.15, 1.05, k.y.mul(c.y).mul(dirt).mul(grime.mul(1.2).add(0.25)).add(cav.mul(grime).mul(0.45)));
      const dust = k.z.mul(c.z).mul(dirt).mul(up.mul(0.75).add(0.16)).mul(0.5);
      col = col.mul(mix(float(1), d.w.mul(1.15), 0.9));
      col = col.mul(k.w.sub(0.5).mul(0.22).add(1));
      rough = rough.add(d.z.sub(0.5).mul(b.z.mul(3).min(1))).add(k.w.sub(0.5).mul(0.10)) as never;
      // finger marks dull a gloss and lighten black enamel a little; oil darkens a matt surface and makes it shine
      rough = rough.add(print.mul(0.22)) as never;
      col = mix(col, max(col, vec3(0.055, 0.05, 0.044)), print.mul(0.5));
      col = col.mul(mix(vec3(1), vec3(0.34, 0.29, 0.24), oil.mul(0.8)));
      rough = mix(rough, float(0.24), oil.mul(0.75)) as never;
      metal = metal.mul(oil.mul(0.45).oneMinus()) as never;
      col = mix(col, vec3(0.21, 0.185, 0.155), dust.mul(0.62));
      rough = mix(rough, float(0.92), dust.mul(0.85)) as never;
      metal = metal.mul(dust.mul(0.8).oneMinus()) as never;
      if (!o.normal) rough = rough.add(0.05) as never;       // the relief that is no longer drawn
    }
    m.colorNode = vec4(col, 1);
    m.roughnessNode = rough.clamp(0.07, 1);
    m.metalnessNode = metal;
    m.aoNode = ao;
    return m;
  };
  const near = make({ normal: true, detail: true, marks: true }), far = make({ detail: true, marks: true });
  const shadow = new THREE.MeshStandardNodeMaterial();
  shadow.positionNode = position();
  return { make, near, far, shadow, blueWheels: blueWheels as unknown as { value: number }, dispose() { near.dispose(); far.dispose(); shadow.dispose(); } };
}
