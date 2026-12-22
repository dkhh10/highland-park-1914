// First version: renderer, sun and a filmic curve. The full pipeline replaces build().
import * as THREE from "three/webgpu";
import type { StageSun, StageTier } from "../contract";
import { dayOfYear, sunDirectionWorld, sunPosition } from "../../src/lighting/sun";

/** Clock 8:30 in Detroit, 1913/14: Central time (90 W) at 83.1 W is 27.6 min ahead of the clock, plus the equation of time. */
export function stageSun(isoDate: string, clockHour = 8.5): StageSun {
  const day = dayOfYear(isoDate), b = (2 * Math.PI * (day - 81)) / 364;
  const eot = (9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)) / 60;
  const p = sunPosition({ dayOfYear: day, solarHour: clockHour + (90 - 83.1) / 15 + eot });
  const d = sunDirectionWorld(p);
  return { direction: new THREE.Vector3(...d), colour: new THREE.Color(1, 0.86, 0.68), intensity: 60, hour: clockHour };
}

export interface PipelineOptions { tier: StageTier; post: boolean }
export class Pipeline {
  readonly renderer: THREE.WebGPURenderer;
  readonly sunLight: THREE.DirectionalLight;
  exposure = 0.35;
  constructor(readonly scene: THREE.Scene, readonly camera: THREE.PerspectiveCamera, readonly sun: StageSun, readonly o: PipelineOptions, forceWebGL: boolean) {
    this.renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL, trackTimestamp: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = this.exposure;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const L = new THREE.DirectionalLight(sun.colour, sun.intensity);
    L.castShadow = true;
    L.shadow.mapSize.set(4096, 4096);
    Object.assign(L.shadow.camera, { left: -26, right: 26, top: 14, bottom: -14, near: 1, far: 90 });
    L.shadow.bias = -0.0004; L.shadow.normalBias = 0.02;
    this.sunLight = L;
    scene.add(L, L.target);
    scene.background = new THREE.Color(5.5, 6.6, 8.2);
  }
  async init(): Promise<void> { await this.renderer.init(); }
  resize(w: number, h: number, ratio: number): void {
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
  }
  render(_dt: number): void {
    const c = this.camera.position, L = this.sunLight;
    L.target.position.set(c.x, 0, Math.round(c.z)); L.target.updateMatrixWorld();
    L.position.copy(L.target.position).addScaledVector(this.sun.direction, 45);
    this.renderer.render(this.scene, this.camera);
  }
  cut(): void {}
  /** GPU ms of the last frame per render context. */
  async passes(): Promise<Record<string, number>> {
    const r = this.renderer as unknown as { resolveTimestampsAsync(t: string): Promise<number | undefined> };
    return { render: (await r.resolveTimestampsAsync("render")) ?? -1, compute: (await r.resolveTimestampsAsync("compute")) ?? -1 };
  }
  get backend(): string { return (this.renderer.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend ? "webgpu" : "webgl2"; }
}
