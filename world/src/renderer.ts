// Renderer bootstrap: Three.js WebGPURenderer, which falls back to its WebGL2 backend when the
// browser has no WebGPU adapter (or when forced with ?renderer=webgl2). Tiers (world_scene.md §9)
// set resolution, shadows and crowd detail; the simulation is identical in every tier.

import * as THREE from "three/webgpu";
import { patchFlipYUniformPerRender } from "./flipYPatch";
import { patchShadowColour } from "./shadowColourPatch";

export type Tier = "high" | "medium" | "low";
export type Backend = "webgpu" | "webgl2";

export interface TierSettings {
  /** Resolution of frozen renders (render=1: QA plates, stills) and the base of the live view. */
  pixelRatio: number;
  /**
   * D171 1a: scale on pixelRatio for the live (moving) view only; frozen renders draw at pixelRatio
   * (World.applyPixelRatio), as GTAO runs every frame there (photo1914.ts aoDue).
   */
  liveScale: number;
  shadows: boolean;
  shadowMapSize: number;
  antialias: boolean;
  workerDetail: "full" | "reduced";
  maxChainLinks: number;
  /**
   * Distance LOD and cull bands of the static instanced sets (instancing.ts CulledInstances).
   * cullAngle: instances smaller than this angular radius (bounding radius / distance) are not
   * drawn. Low uses one level (lod1) throughout: every level an asset is split into costs one
   * draw call per piece, and lod1 of the whole low-tier view stays far under 400 k triangles.
   */
  lod: { minLevel: number; lod1M: number; lod2M: number; maxM: number; cullAngle: number };
  /**
   * Overrides of `lod` for the far-hall dressing (far.* placements of dressing_se.json, D027
   * item 5): lod2M, maxM, thinFromM / thinKeep (instancing.ts hash thinning). Absent = `lod`.
   */
  farDress?: { lod2M?: number; maxM?: number; thinFromM?: number; thinKeep?: number };
  /** Screen-space ambient occlusion (GTAO) on the post pass. */
  gtao: boolean;
  /** Half-size (m) of the key light's shadow box around the near field (0 = no key light). */
  keyShadowM: number;
  /** Near-camera skinned workers: how many, within what distance; the rest are GPU-skinned instances. */
  nearWorkers: number;
  nearWorkerM: number;
}

/**
 * Tier settings. The tiers differ in what costs GPU and CPU time (QA round 05: medium was barely
 * cheaper than high): rendered pixels (pixelRatio, a resolution scale on top of the display's
 * ratio), multisampling (fixed at load, see World), key-light shadow map and box, GTAO,
 * near-camera skinned men, LOD bands and culling. Units show their own build stage on every tier
 * (frontend r09). The simulation is identical in every tier.
 */
/**
 * D171 1a (high-tier headroom): render scale of the high tier's LIVE view on top of the display ratio;
 * frozen renders (render=1, the QA plates) draw at 1 (D171 ruling on the first report). D171 sets the
 * high tier's uncapped GPU frame on this Mac at 13.5 ms or less; at 1 it was 15.9 ms (perf_r17.md
 * table 5), of which GTAO 2.4 ms (now at half rate on the live view, photo1914.ts) and the rest scaling
 * about with the rendered pixels (renders/dev/fe/d171/).
 */
export const HIGH_RENDER_SCALE = 0.85;

export function tierSettings(tier: Tier): TierSettings {
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  if (tier === "high") return { pixelRatio: Math.min(dpr, 2), liveScale: HIGH_RENDER_SCALE, shadows: true, shadowMapSize: 2048, antialias: true, workerDetail: "full", maxChainLinks: 400, lod: { minLevel: 0, lod1M: 18, lod2M: 45, maxM: 240, cullAngle: 0.003 }, nearWorkers: 24, nearWorkerM: 12, gtao: true, keyShadowM: 6 };
  // Medium: 0.8 x the display ratio (64 % of high's pixels at 1x), MSAA kept, no GTAO, a 1024 shadow map, two thirds of
  // high's near men within the same 12 m (QA round 07: with 8 men to 8 m, far bodies stood 5 to 7 m from the camera).
  if (tier === "medium") return { pixelRatio: Math.min(dpr, 1.5) * 0.8, liveScale: 1, shadows: true, shadowMapSize: 1024, antialias: true, workerDetail: "full", maxChainLinks: 200, lod: { minLevel: 0, lod1M: 10, lod2M: 26, maxM: 120, cullAngle: 0.008 }, nearWorkers: 16, nearWorkerM: 12, gtao: false, keyShadowM: 5 };
  // Low (phones): at most 1 device pixel per CSS pixel, no MSAA, no key light or shadows, lod1 only.
  return { pixelRatio: Math.min(dpr, 1), liveScale: 1, shadows: false, shadowMapSize: 512, antialias: false, workerDetail: "reduced", maxChainLinks: 0, lod: { minLevel: 1, lod1M: 0, lod2M: Infinity, maxM: 80, cullAngle: 0.012 }, nearWorkers: 4, nearWorkerM: 6, gtao: false, keyShadowM: 0 };
}

export function defaultTier(backend: Backend): Tier {
  const coarse = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
  const small = typeof screen !== "undefined" && Math.min(screen.width, screen.height) < 700;
  if (coarse || small) return "low";
  return backend === "webgpu" ? "high" : "medium";
}

export async function createRenderer(canvas: HTMLCanvasElement, forceWebGL: boolean, opts: { trackTimestamp?: boolean; shadowColourKeep?: boolean } = {}): Promise<{ renderer: THREE.WebGPURenderer; backend: Backend; note: string }> {
  const hasGpu = typeof navigator !== "undefined" && "gpu" in navigator && !!(navigator as Navigator & { gpu?: unknown }).gpu;
  let note = "";
  let force = forceWebGL || !hasGpu;
  if (!hasGpu && !forceWebGL) note = "navigator.gpu not available: WebGL2 backend";
  if (hasGpu && !forceWebGL) {
    try {
      const adapter = await (navigator as unknown as { gpu: { requestAdapter(): Promise<unknown> } }).gpu.requestAdapter();
      if (!adapter) {
        force = true;
        note = "no WebGPU adapter: WebGL2 backend";
      }
    } catch (e) {
      force = true;
      note = `WebGPU adapter request failed (${(e as Error).message}): WebGL2 backend`;
    }
  }
  if (forceWebGL) note = "WebGL2 backend forced by URL";
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: force, powerPreference: "high-performance", ...(opts.trackTimestamp ? { trackTimestamp: true } : {}) });
  await renderer.init();
  const backendObj = (renderer as unknown as { backend: { isWebGPUBackend?: boolean } }).backend;
  const backend: Backend = backendObj && backendObj.isWebGPUBackend ? "webgpu" : "webgl2";
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  if (backend === "webgl2" && !webglFlipYPatchOff()) patchFlipYUniformPerRender();
  // Shadow pass without the source colour graph for opaque casters (shadowColourPatch.ts, fe-first-draws);
  // `?shadowcolour=keep` (main.tsx diagParam) leaves three's shadow pass as it was.
  if (!opts.shadowColourKeep) patchShadowColour(renderer);
  return { renderer, backend, note };
}

/** Diagnosis A/B only: `?flipy=object` keeps three's per-object flipY uniform (patch below off). */
function webglFlipYPatchOff(): boolean {
  return typeof location !== "undefined" && new URLSearchParams(location.search).get("flipy") === "object";
}
