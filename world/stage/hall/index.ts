// The hall of the showpiece viewer: ground storey of the John R building for both years, its
// daylight without the direct sun, and what stands in it. Facts and estimates:
// docs/showpiece/facts_hall.md. Light: docs/showpiece/hall_light.md.

import * as THREE from "three/webgpu";
import type { StageContext, StageModule, WalkBlocker, Year } from "../contract";
import { HallAmbient, HallAmbientLight, registerHallLight, roomOf } from "./ambient";
import { HALL_DIR, SUN_REF, type HallLayout, type LayerInfo } from "./constants";
import { buildExterior, extMaterial, type Exterior } from "./exterior";
import { PartField, type PartMeta } from "./instances";
import { makeMaterials, type HallMaterials } from "./materials";
import { hours, light as lightOf, morning } from "./hours";
import { lampLights } from "./lamps";
import { place } from "./place";
import { bothProbes, flatProbes, parseProbes, sampleProbes, type ProbeGrid } from "./probes";
import { uLight } from "./sky";
import { loadLayers, loadPlain, twoGreys } from "./textures";

interface LightFile {
  lightmap: { range: Record<Year, number> };
  /** The layers of the evening shift (hours.ts). */ evening?: { lightmap: { eve: number; lamp: number } };
  probes: { n: [number, number, number]; min: [number, number, number]; max: [number, number, number] };
}

/** So much of the haze of the evening is left for an eye above the ceiling (a choice of the picture). */
const ABOVE_HAZE = 0.12;
export function createHall(): StageModule & { stats(): { draws: number; tris: number }; force(): void } {
  let ctx: StageContext, layout: HallLayout, hall: HallAmbient, mats: HallMaterials, ext: Exterior, light: LightFile | null = null;
  const fields: Partial<Record<Year, PartField>> = {}, lm: Partial<Record<Year, THREE.Texture>> = {}, lmc: Partial<Record<Year, THREE.Texture>> = {}, splat: Partial<Record<Year, THREE.Texture>> = {}, probes: Partial<Record<Year, ProbeGrid>> = {};
  const root = new THREE.Group(); root.name = "hall";
  let evening: { lm: THREE.Texture; lmc: THREE.Texture; probes: ProbeGrid; eve: ProbeGrid; lamp: ProbeGrid } | null = null, dusk = false, lamps: THREE.Object3D;
  let year: Year = "1913", ambientLight: HallAmbientLight;
  const url = (p: string) => ctx.assetUrl(`${HALL_DIR.replace(/^assets\//, "")}/${p}`);
  const json = async <T>(p: string): Promise<T | null> => { const r = await fetch(url(p)); return r.ok && (r.headers.get("content-type") ?? "").includes("json") ? ((await r.json()) as T) : null; };

  const apply = (y: Year) => {
    year = y;
    for (const k of ["1913", "1914"] as Year[]) if (fields[k]) fields[k]!.group.visible = k === y;
    const p = probes[y]; if (p) hall.set(p);
    for (const n of mats.lmNodes) n.value = lm[y] ?? lm["1913"] ?? n.value;
    for (const n of mats.lmcNodes) n.value = lmc[y] ?? n.value;
    for (const n of mats.splatNodes) n.value = splat[y]!;
    mats.uniforms.lmOn.value = lm[y] ? 1 : 0;
    mats.uniforms.lmRange.value = light?.lightmap.range[y] ?? 1;
    dusk = false; lamps.visible = false; morning(new THREE.Vector3(...layout.sun[y].directionWorld));
    ext.setYear(y);
    fields[y]?.update(ctx.camera, true);
  };
  /** Into the evening of the story's day and out of it again: other maps, the same shaders. */
  const turn = (): void => {
    if ((hours.clock !== null) === dusk || !evening) return; if (dusk) return apply(year);
    dusk = true; const L = light!.evening!.lightmap; hall.set(evening.probes); for (const n of mats.lmNodes) n.value = evening.lm; for (const n of mats.lmcNodes) n.value = evening.lmc; mats.uniforms.lmRange.value = L.eve; mats.uniforms.lampRange.value = L.lamp;
  };

  return {
    id: "hall",
    async init(c) {
      ctx = c;
      registerHallLight();
      const px = c.tier === "high" ? 1024 : 512, aniso = c.tier === "high" ? 8 : 4;
      const [lay, layers, glb] = await Promise.all([json<HallLayout>("layout.json"), json<{ px: number; layers: LayerInfo[] }>("tex/layers.json"), c.loadGlb("stage/hall/kit.glb")]);
      if (!lay || !layers) throw new Error("hall: layout.json or layers.json missing");
      layout = lay;
      const parts = (await json<Record<string, PartMeta & { lods: unknown[] }>>("parts.json"))!;
      light = await json<LightFile>("light/light.json");
      const [tex, stain, noise, s13, s14, marks, street, yard] = await Promise.all([
        loadLayers(layers.layers.map((_, i) => url(`tex/L${String(i).padStart(2, "0")}.webp`)), layers.layers, layers.px, px, aniso),
        loadPlain(url("tex/stain.webp"), { repeat: true, aniso }), loadPlain(url("tex/noise.webp"), { repeat: true }),
        loadPlain(url("splat_1913.webp"), { aniso: 4, flipY: false }), loadPlain(url("splat_1914.webp"), { aniso: 4, flipY: false }),
        loadPlain(url("tex/decals.webp"), { srgb: true, aniso: 8 }), loadPlain(url("street.webp"), { aniso: 4, flipY: false }), loadPlain(url("yard.webp"), { aniso, flipY: false }),
      ]);
      splat["1913"] = s13; splat["1914"] = s14;
      if (light) for (const y of ["1913", "1914"] as Year[]) {
        if (!light.lightmap.range[y]) { c.gap(`hall: no baked light for ${y}`); continue; }
        const [t, h, b] = await Promise.all([loadPlain(url(`light/lm_${y}.webp`), {}), loadPlain(url(`light/lmc_${y}.webp`), {}), fetch(url(`light/probes_${y}.bin`)).then((r) => r.arrayBuffer())]);
        for (const q of [t, h]) { q.generateMipmaps = false; q.minFilter = THREE.LinearFilter; } lm[y] = t; lmc[y] = h; probes[y] = parseProbes(b, light.probes);
      } else c.gap("hall: no baked light yet, flat probes in use");
      const car = await c.loadGlb("stage/cars/car.glb").catch(() => { c.gap("hall: no chassis for the street"); return null; }); // the cars load the same file: one download
      const lo: [number, number, number] = [lay.x[0], 0, -lay.y[1]], hi: [number, number, number] = [lay.x[1], lay.clear, -lay.y[0]];
      const rows = [...new Set(["column_a", "column_b"].flatMap((k) => (lay.sets["1913"][k] ?? []).map((r) => r[0])))];
      hall = new HallAmbient(probes["1913"] ?? flatProbes(lo, hi, [0.34, 0.33, 0.31], [0.5, -0.05, 0.1]), roomOf(lay, rows));
      const sunLight = c.scene.children.find((o) => (o as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight | undefined;
      const near = ((sunLight?.shadow as unknown as { shadowNode?: { maps?: { matrix: unknown; depth: THREE.DepthTexture; range: number; node: { shadow: THREE.DirectionalLightShadow } }[] } } | undefined)?.shadowNode?.maps ?? []);
      // the plain path (WebGL2) has one map without raw depths
      const sunMap = (i: number) => near.length > 1 ? { matrix: near[i].matrix, depth: near[i].depth, range: near[i].range, px: [near[i].node.shadow.mapSize.x, near[i].node.shadow.mapSize.y] as [number, number] } : null;
      hall.casters = sunMap(0);
      mats = makeMaterials({ layers: tex, stain, noise, splat: s13, lm: lm["1913"] ?? noise, lmc: lmc["1913"] ?? noise, decals: marks }, hall, { x0: lay.x[0], w: lay.x[1] + 0.2 - lay.x[0], y0: lay.y[0], len: lay.y[1] - lay.y[0], bay: lay.bay, rows });
      lamps = lampLights([...(lay.sets["1914"].lamp ?? []).map((r) => [...r, 1]), ...(lay.sets["1914"].lamp_high ?? []).map((r) => [...r, 0.14])]); root.add(lamps);
      if (light?.evening) hours.loading = (async () => {
        const f = (k: string) => fetch(url(`light/probes_1914_${k}.bin`)).then((r) => r.arrayBuffer()).then((b) => parseProbes(b, light!.probes)), [a, h, eve, lamp] = await Promise.all([twoGreys(url("light/lm_1914_lamp.webp"), url("light/lm_1914_eve.webp")), loadPlain(url("light/lmc_1914_eve.webp"), {}), f("eve"), f("lamp")]);
        h.generateMipmaps = false; h.minFilter = THREE.LinearFilter; evening = { lm: a, lmc: h, probes: bothProbes(eve, lamp), eve, lamp };
        for (const t of [a, h, ...hall.volumes(evening.probes)]) c.renderer.initTexture(t);
      })().catch(() => c.gap("hall: no light for the evening"));
      ambientLight = new HallAmbientLight(hall); c.scene.add(ambientLight);
      ext = buildExterior(lay, noise, tex, stain, street, yard, sunMap(1), car); const extMat = extMaterial(tex, noise); root.add(ext.group);
      const node = new Map<string, THREE.Mesh>();
      glb.updateMatrixWorld(true);
      glb.traverse((o) => { if ((o as THREE.Mesh).isMesh) { const m = o as THREE.Mesh; m.matrix.copy(m.matrixWorld); m.matrixAutoUpdate = false; node.set(m.name.replace(/[._]?L(\d)$/, ".L$1"), m); } });
      for (const y of ["1913", "1914"] as Year[]) {
        await new Promise((r) => setTimeout(r)); // a page that already shows another place draws in between (magneto/door.ts)
        const f = new PartField(`hall_${y}`);
        for (const [name, rowsOf] of Object.entries(lay.sets[y])) {
          const meta = parts[name]; if (!meta) { c.gap(`hall: no kit part ${name}`); continue; }
          const nodes = meta.lods.map((_, i) => node.get(`${name}.L${i}`)!);
          if (nodes.some((n) => !n)) { c.gap(`hall: missing mesh ${name}`); continue; }
          const mat = meta.cls === "masonry" ? mats.masonry : meta.cls === "floor" ? mats.floor : meta.cls === "glass" ? mats.glass : meta.cls === "glow" ? mats.glow : meta.cls === "decal" ? mats.decal : meta.cls === "ext" ? extMat : mats.object;
          if (meta.cls === "decal") f.add(name, meta, nodes, rowsOf, mat, Object.values(lay.decals.rects), lay.decals.px);
          else {
            // sunlight falls at most 4.9 m into the room at this hour: what stands farther in throws no sun shadow
            const deep = meta.cls === "object" && !name.startsWith("backing") ? rowsOf.filter((r) => r[0] < lay.x[1] - 9) : [], rest = deep.length ? rowsOf.filter((r) => r[0] >= lay.x[1] - 9) : rowsOf;
            if (rest.length) f.add(name, meta, nodes, rest, mat, lay.lm[y].rects, lay.lm[y].px);
            if (deep.length) f.add(`${name}.deep`, { ...meta, shadow: false }, nodes, deep, mat, lay.lm[y].rects, lay.lm[y].px);
          }
        }
        f.build((c.renderer.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend === true);
        fields[y] = f; root.add(f.group);
      }
      c.scene.add(root);
      uLight.value = c.sun.intensity / SUN_REF;
      apply(year);
    },
    setYear(y) { apply(y); },
    update() {
      ctx.camera.updateMatrixWorld(); // of this picture, not of the one before: at a cut the eye opened for the place it had left and needed a second to find the light (D665)
      uLight.value = ctx.sun.intensity / SUN_REF; turn(); const now = dusk ? lightOf(hours.clock!) : null; if (now) lamps.visible = now.lamp > 0; fields[year]?.update(ctx.camera); ext.update(ctx.camera);
      const e = ctx.camera.matrixWorld.elements, p = probes[year], x = THREE.MathUtils;
      // through the wall and the open roof it fades within a metre and a half
      place.inside.value = p ? x.smoothstep(layout.x[1] + 0.5 - e[12], 0, 1.5) * x.smoothstep(e[12] - layout.x[0] + 0.5, 0, 1.5) * x.smoothstep(layout.clear + 0.8 - e[13], 0, 0.8) : 0;
      if (now) place.haze.value.multiplyScalar(ABOVE_HAZE + (1 - ABOVE_HAZE) * place.inside.value); // his day is seen from above (D640): through all that lit air line and men lay behind a grey veil
      const about = (g: ProbeGrid): number => sampleProbes(g, e[12], Math.min(e[13], 1.7), e[14]).reduce((a, q, i) => a + q[0] * [0.2126, 0.7152, 0.0722][i], 0);
      if (p) place.light.value = Math.max(0.004, now && evening ? about(evening.eve) * now.sky + about(evening.lamp) * now.lamp : about(p)) * uLight.value;
    },
    blockers(): readonly WalkBlocker[] { return layout.blockers[year].map(([minX, maxX, minZ, maxZ]) => ({ minX, maxX, minZ, maxZ })); },
    stats() { const s = fields[year]?.stats() ?? { draws: 0, tris: 0 }; return { draws: s.draws + ext.draws, tris: s.tris + ext.tris }; },
    force() { fields[year]?.update(ctx.camera, true); },
    dispose() { for (const f of Object.values(fields)) f?.dispose(); ambientLight.removeFromParent(); root.removeFromParent(); },
  };
}
export { createHall as createModule };
