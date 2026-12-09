// Renderer bootstrap: Three.js WebGPURenderer, which falls back to its WebGL2 backend when the
// browser has no WebGPU adapter (or when forced with ?renderer=webgl2). Tiers (world_scene.md §9)
// set resolution, shadows and crowd detail; the simulation is identical in every tier.

import * as THREE from "three/webgpu";

export type Tier = "high" | "medium" | "low";
export type Backend = "webgpu" | "webgl2";

export interface TierSettings {
  pixelRatio: number;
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
  /** Screen-space ambient occlusion (GTAO) on the post pass. */
  gtao: boolean;
  /** Half-size (m) of the key light's shadow box around the near field (0 = no key light). */
  keyShadowM: number;
  /** Near-camera skinned workers: how many, within what distance; the rest are GPU-skinned instances. */
  nearWorkers: number;
  nearWorkerM: number;
  /**
   * Units farther than this from the camera are drawn with a coarse build stage (the initial,
   * middle or last stage of the sequence at or before theirs): every distinct stage costs one draw
   * call per piece. Infinity = every unit at its own stage.
   */
  stageDetailM: number;
  /** At most this many distinct exact stages (nearest units first); Infinity = no limit. */
  stageDetailMax: number;
}

export function tierSettings(tier: Tier): TierSettings {
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  if (tier === "high") return { pixelRatio: Math.min(dpr, 2), shadows: true, shadowMapSize: 2048, antialias: true, workerDetail: "full", maxChainLinks: 400, lod: { minLevel: 0, lod1M: 18, lod2M: 45, maxM: 240, cullAngle: 0.003 }, nearWorkers: 24, nearWorkerM: 12, gtao: true, keyShadowM: 6, stageDetailM: 25, stageDetailMax: 6 };
  if (tier === "medium") return { pixelRatio: Math.min(dpr, 1.5), shadows: true, shadowMapSize: 1024, antialias: true, workerDetail: "full", maxChainLinks: 200, lod: { minLevel: 0, lod1M: 12, lod2M: 32, maxM: 150, cullAngle: 0.006 }, nearWorkers: 12, nearWorkerM: 10, gtao: false, keyShadowM: 5, stageDetailM: 18, stageDetailMax: 5 };
  return { pixelRatio: Math.min(dpr, 1), shadows: false, shadowMapSize: 512, antialias: false, workerDetail: "reduced", maxChainLinks: 0, lod: { minLevel: 1, lod1M: 0, lod2M: Infinity, maxM: 90, cullAngle: 0.012 }, nearWorkers: 4, nearWorkerM: 6, gtao: false, keyShadowM: 0, stageDetailM: 12, stageDetailMax: 3 };
}

export function defaultTier(backend: Backend): Tier {
  const coarse = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
  const small = typeof screen !== "undefined" && Math.min(screen.width, screen.height) < 700;
  if (coarse || small) return "low";
  return backend === "webgpu" ? "high" : "medium";
}

export async function createRenderer(canvas: HTMLCanvasElement, forceWebGL: boolean): Promise<{ renderer: THREE.WebGPURenderer; backend: Backend; note: string }> {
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
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: force, powerPreference: "high-performance" });
  await renderer.init();
  const backendObj = (renderer as unknown as { backend: { isWebGPUBackend?: boolean } }).backend;
  const backend: Backend = backendObj && backendObj.isWebGPUBackend ? "webgpu" : "webgl2";
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  return { renderer, backend, note };
}
