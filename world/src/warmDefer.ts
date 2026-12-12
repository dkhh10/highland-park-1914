// Load-time warm-up without long frames (performance hunt after QA round 08, D043 item 6).
//
// The warm-up (world.ts pumpWarm / drawWarm) draws each new mesh once, off screen, before it first
// shows. Drawing a mesh for the first time builds its node material on the main thread inside the
// frame (three's NodeBuilder: about 6 ms per render object on this Mac, up to 40 ms for the first
// of a kind; ?diag=pipes counted 490 builds, 477 distinct cache keys, none object-specific, for the
// magneto scene). The warm-up admitted objects up to an estimated 30 ms per frame, so a warm-up
// frame took 23 to 31 ms of main-thread work against 8 to 12 ms for an ordinary frame
// (tools/fe_checks/hitch_runs.ts) and missed a vsync. The warm-up runs 3 to 8 s after navigation,
// so its 160 to 230 warm frames fell inside check 6's measuring window, at D041 and at D042 alike.
//
// This module caps the node builds per frame by the time the frame has already used. While a
// warm-up object is drawn, a draw of the colour passes whose node state is not built (and not in
// three's node cache) is let through, and so built in the real frame under the real renderer
// state, only while the frame is younger than BUILD_BEFORE_MS; later draws of that kind are
// skipped, and their warm-up object stays held and is drawn again in a later warm-up frame. An
// object whose draw is skipped shows nothing (held sets are drawn from the warm root, instanced
// meshes only with their one far-away warm-up instance), so no pixel changes. Draws with a scene
// override material (shadow map, depth passes) are not capped. At least one build is let through
// every FORCE_AFTER_FRAMES frames, so the warm-up ends on a busy machine too.
//
// An earlier version built the skipped states between frames with three's asynchronous build
// (NodeManager.getForRenderAsync) under a captured renderer state, as compileAsync does: the
// frames were smooth, but the matched views rendered differently from the synchronous build
// (tools/fe_checks/defer_pixels.ts: 66 % of channel values changed, up to 183 of 255). Building
// inside the real draw avoids recreating that state.
//
// Relies on three r187 internals (_renderObjectDirect, _objects, _nodes); if any is missing,
// install() returns false and nothing changes.

import type * as THREE from "three/webgpu";

/** A node build is let through only while the frame (from beginFrame) is younger than this (ms). */
export const BUILD_BEFORE_MS = 7;
/** After this many warm-up frames without a build, one build is let through regardless. */
export const FORCE_AFTER_FRAMES = 6;

interface RO {
  drawRange: unknown;
  group: unknown;
}
interface Internals {
  _renderObjectDirect: (...a: unknown[]) => void;
  _objects: { get: (...a: unknown[]) => RO };
  _nodes: { get: (ro: RO) => { nodeBuilderState?: unknown }; nodeBuilderCache: Map<unknown, unknown>; getForRenderCacheKey: (ro: RO) => unknown };
  _currentRenderContext: unknown;
}

export class WarmBuildBudget {
  /** Meshes being warmed this frame whose node builds may be capped, with their warm-up object. */
  readonly owner = new Map<THREE.Object3D, THREE.Object3D>();
  /** Warm-up objects with a draw skipped this frame (to be drawn again; set by the renderer hook). */
  readonly skipped = new Set<THREE.Object3D>();
  private frameT0 = 0;
  private buildsThisFrame = 0;
  private framesWithoutBuild = 0;
  /** Builds let through, draws skipped, forced builds; slowest build let through (ms). */
  readonly stats = { built: 0, skipped: 0, forced: 0, maxBuildMs: 0 };

  constructor(private readonly renderer: THREE.WebGPURenderer) {}

  /** Start of a frame's work (before the world update), for the frame's age. */
  beginFrame(t = performance.now()): void {
    this.frameT0 = t;
    this.buildsThisFrame = 0;
  }

  /** End of a warm-up frame: counts frames that let no build through. */
  endWarmFrame(): void {
    if (this.buildsThisFrame === 0 && this.skipped.size > 0) this.framesWithoutBuild++;
    else if (this.buildsThisFrame > 0) this.framesWithoutBuild = 0;
  }

  install(): boolean {
    const r = this.renderer as unknown as Internals;
    const ok = typeof r._renderObjectDirect === "function" && !!r._objects?.get && !!r._nodes?.get && r._nodes.nodeBuilderCache instanceof Map && typeof r._nodes.getForRenderCacheKey === "function";
    if (!ok) return false;
    const orig = r._renderObjectDirect.bind(r);
    r._renderObjectDirect = (object: unknown, material: unknown, scene: unknown, camera: unknown, lightsNode: unknown, group: unknown, clip: unknown, passId: unknown) => {
      const own = this.owner.size ? this.owner.get(object as THREE.Object3D) : undefined;
      if (own === undefined || (scene as THREE.Scene).overrideMaterial) return orig(object, material, scene, camera, lightsNode, group, clip, passId);
      const ro = r._objects.get(object, material, scene, camera, lightsNode, r._currentRenderContext, clip, passId);
      if (r._nodes.get(ro).nodeBuilderState !== undefined || r._nodes.nodeBuilderCache.has(r._nodes.getForRenderCacheKey(ro))) return orig(object, material, scene, camera, lightsNode, group, clip, passId);
      const t = performance.now();
      const young = t - this.frameT0 < BUILD_BEFORE_MS;
      const force = this.buildsThisFrame === 0 && this.framesWithoutBuild >= FORCE_AFTER_FRAMES;
      if (!young && !force) {
        this.skipped.add(own);
        this.stats.skipped++;
        return;
      }
      if (force && !young) this.stats.forced++;
      this.buildsThisFrame++;
      this.framesWithoutBuild = 0;
      orig(object, material, scene, camera, lightsNode, group, clip, passId);
      const ms = performance.now() - t;
      this.stats.built++;
      if (ms > this.stats.maxBuildMs) this.stats.maxBuildMs = +ms.toFixed(1);
    };
    return true;
  }
}
