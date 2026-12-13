// Diagnosis only (`?diag=perf&passes=1`, frontend performance review, D081 item 3): where the frame
// time goes, per render pass. Never on in a normal page.
//
// CPU: three's Renderer calls inspector.beginRender / finishRender around every render() of a
// scene, a shadow map or a post quad (one "render context" each). The two hooks time each call on
// the main thread (inclusive of nested renders, e.g. the shadow map inside the scene pass; the
// nested time is subtracted, so the figures are exclusive).
// GPU: with the renderer built with trackTimestamp (createRenderer, same URL flag), the backend
// writes a GPU timestamp pair per render context; resolveTimestampsAsync fills the pool's
// uid -> duration map, which is matched to the labels recorded at beginRender.
//
// Labels: the render target (name or size and kind) plus the scene kind: "scene" (the camera pass),
// "shadow" (a depth-only target, the shadow maps), "quad" (post-processing quads, QuadMesh).

import type * as THREE from "three/webgpu";

interface PassRow {
  calls: number;
  cpuMs: number;
  gpuMs: number;
  gpuN: number;
}

interface InspectorLike {
  beginRender: (uid: string, scene: unknown, camera: unknown, rt: unknown) => void;
  finishRender: (uid: string) => void;
}

interface Pool {
  timestamps: Map<string, number>;
}

export class PassProfiler {
  private readonly rows = new Map<string, PassRow>();
  private readonly stack: { uid: string; label: string; t0: number; child: number }[] = [];
  private readonly uidLabel = new Map<string, string>();
  private frames = 0;
  private resolving = false;
  /** GPU timestamps available on this backend (WebGPU timestamp-query or EXT_disjoint_timer_query_webgl2). */
  readonly gpu: boolean;

  constructor(private readonly renderer: THREE.WebGPURenderer) {
    const backend = renderer.backend as unknown as { trackTimestamp?: boolean };
    this.gpu = !!backend.trackTimestamp;
    const insp = (renderer as unknown as { inspector: InspectorLike }).inspector;
    const b0 = insp.beginRender.bind(insp);
    const f0 = insp.finishRender.bind(insp);
    insp.beginRender = (uid, scene, camera, rt) => {
      const label = PassProfiler.label(scene, rt);
      this.uidLabel.set(uid, label);
      if (this.uidLabel.size > 4096) this.uidLabel.delete(this.uidLabel.keys().next().value as string);
      this.stack.push({ uid, label, t0: performance.now(), child: 0 });
      b0(uid, scene, camera, rt);
    };
    insp.finishRender = (uid) => {
      f0(uid);
      const top = this.stack.pop();
      if (!top) return;
      const incl = performance.now() - top.t0;
      const row = this.row(top.label);
      row.calls++;
      row.cpuMs += incl - top.child;
      const parent = this.stack[this.stack.length - 1];
      if (parent) parent.child += incl;
    };
  }

  private row(label: string): PassRow {
    let r = this.rows.get(label);
    if (!r) this.rows.set(label, (r = { calls: 0, cpuMs: 0, gpuMs: 0, gpuN: 0 }));
    return r;
  }

  static label(scene: unknown, rt: unknown): string {
    const s = scene as { isQuadMesh?: boolean; isScene?: boolean; overrideMaterial?: { type?: string } | null; name?: string; material?: { name?: string } };
    const t = rt as { width?: number; height?: number; texture?: { name?: string }; textures?: unknown[]; depthTexture?: unknown; samples?: number } | null;
    const kind = s?.isQuadMesh ? `quad${s.material?.name ? ":" + s.material.name : ""}` : s?.overrideMaterial ? `override:${s.overrideMaterial.type}` : s?.isScene ? "scene" : "other";
    if (!t) return `${kind} -> canvas`;
    const name = t.texture?.name ? t.texture.name : "";
    const depthOnly = !!t.depthTexture && (t.textures?.length ?? 1) <= 1 && kind === "scene" && t.width === t.height;
    return `${depthOnly ? "shadow?" : kind} -> ${name || "rt"} ${t.width}x${t.height}${t.samples ? ` ms${t.samples}` : ""}`;
  }

  /** Called once per frame after the render: resolves GPU timestamps every `every` frames. */
  endFrame(every = 4): void {
    this.frames++;
    if (!this.gpu || this.resolving || this.frames % every !== 0) return;
    this.resolving = true;
    const r = this.renderer as unknown as { resolveTimestampsAsync: (t: string) => Promise<number>; backend: { timestampQueryPool: { render: Pool | null } } };
    r.resolveTimestampsAsync("render")
      .then(() => {
        const pool = r.backend.timestampQueryPool.render;
        if (!pool) return;
        for (const [uid, ms] of pool.timestamps) {
          const label = this.uidLabel.get(uid);
          if (!label) continue;
          const row = this.row(label);
          row.gpuMs += ms;
          row.gpuN++;
          this.uidLabel.delete(uid);
        }
        pool.timestamps.clear();
      })
      .catch(() => undefined)
      .finally(() => {
        this.resolving = false;
      });
  }

  reset(): void {
    this.rows.clear();
    this.frames = 0;
  }

  /** Per label: calls per frame, CPU ms per frame (exclusive), GPU ms per resolved render. */
  dump(): { frames: number; gpu: boolean; passes: { label: string; callsPerFrame: number; cpuMsPerFrame: number; gpuMsPerCall: number | null; gpuSamples: number }[] } {
    const f = Math.max(1, this.frames);
    const passes = [...this.rows.entries()].map(([label, r]) => ({ label, callsPerFrame: +(r.calls / f).toFixed(2), cpuMsPerFrame: +(r.cpuMs / f).toFixed(3), gpuMsPerCall: r.gpuN ? +(r.gpuMs / r.gpuN).toFixed(3) : null, gpuSamples: r.gpuN }));
    passes.sort((a, b) => b.cpuMsPerFrame - a.cpuMsPerFrame);
    return { frames: this.frames, gpu: this.gpu, passes };
  }
}
