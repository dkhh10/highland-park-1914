// "1914 photo" mode (world_scene.md §9): one post-process used by the visitor (P key) and by the
// headless matched-camera renders (scorer/ui/render.ts), so QA images and the live view agree.
// First honest version, every constant a look choice (estimate), not a measured film property:
//
//  - orthochromatic response: plates of the period were blue/green sensitive and almost blind
//    to red, so reds print dark and blues light. Channel weights ORTHO below (estimate; a
//    panchromatic luminance would be about 0.21/0.72/0.07).
//  - lens softness: a mix of the image with a small gaussian blur of itself.
//  - halation: light scattered back from the plate base around highlights, a wide blur of the
//    bright part added on top.
//  - vignetting: radial fall-off of a period lens towards the corners.
//  - grain: per-pixel noise in display space; its seed is a uniform, fixed for QA renders so a
//    render is deterministic for a fixed seed and simulated time, advanced per frame live.
//  - print tone: a neutral grey, low-key print (QA round 04: the period halftones of the
//    1915 book are neutral grey, not sepia, and dark overall), black point and white point below.
// The lighting agent owns the final look: world/src/photo1914.params.json, when present, overrides
// any of PHOTO_DEFAULTS (same keys) without a code change; the parameters are uniforms for that purpose.

import * as THREE from "three/webgpu";
import { Fn, clamp, dot, float, fract, length, mix, pass, pow, sin, smoothstep, uniform, uv, vec2, vec3, vec4, max, screenSize } from "three/tsl";
import { gaussianBlur } from "three/examples/jsm/tsl/display/GaussianBlurNode.js";

const BUILT_IN = {
  ortho: [0.06, 0.44, 0.5] as [number, number, number],
  exposure: 0.55,
  softness: 0.35,
  halation: 0.2,
  vignette: 0.45,
  grain: 0.045,
  tint: [1.0, 1.0, 1.0] as [number, number, number],
  /** Display value of the darkest and the lightest print tone (paper base, ink density). */
  blackPoint: 0.035,
  whitePoint: 0.86,
};

// Optional drop-in from the lighting agent (absent file = built-in look).
const dropIn = Object.values(import.meta.glob("./photo1914.params.json", { eager: true, import: "default" }))[0] as Partial<typeof BUILT_IN> | undefined;
export const PHOTO_DEFAULTS: typeof BUILT_IN = { ...BUILT_IN, ...(dropIn ?? {}) };
export const PHOTO_PARAMS_SOURCE = dropIn ? "world/src/photo1914.params.json" : "built-in (photo1914.ts)";

export class PhotoPass {
  readonly pipeline: THREE.RenderPipeline;
  readonly seed = uniform(0);
  readonly grain = uniform(PHOTO_DEFAULTS.grain);
  readonly vignette = uniform(PHOTO_DEFAULTS.vignette);
  readonly softness = uniform(PHOTO_DEFAULTS.softness);
  readonly halation = uniform(PHOTO_DEFAULTS.halation);
  readonly exposure = uniform(PHOTO_DEFAULTS.exposure);
  /** When true the grain seed stays fixed (deterministic renders). */
  frozen = false;

  constructor(renderer: THREE.WebGPURenderer, scene: THREE.Scene, camera: THREE.Camera) {
    const scenePass = pass(scene, camera);
    const colour = scenePass.getTextureNode("output");
    const ortho = vec3(...PHOTO_DEFAULTS.ortho);
    const soft = gaussianBlur(colour, vec2(1, 1), 2);
    const wide = gaussianBlur(colour, vec2(1, 1), 8, { resolutionScale: 0.5 });
    const tint = vec3(...PHOTO_DEFAULTS.tint);
    const out = Fn(() => {
      const p = uv();
      // Plate exposure in linear light: sharp/soft mix, then the orthochromatic channel weights.
      const lin = mix(colour.rgb, soft.rgb, this.softness);
      const y = dot(lin, ortho).mul(this.exposure).toVar();
      // Halation: the bright part of a wide blur bleeds back onto the plate.
      const hy = dot(wide.rgb, ortho);
      y.addAssign(max(hy.sub(0.8), 0).mul(this.halation));
      // Vignetting.
      const r = length(p.sub(0.5).mul(vec2(1.3, 1.0)));
      y.mulAssign(float(1).sub(smoothstep(0.35, 0.85, r).mul(this.vignette)));
      // Print: filmic shoulder, lifted blacks (paper base), display gamma.
      const v = y.div(y.add(0.55)).mul(1.35).toVar();
      const bp = PHOTO_DEFAULTS.blackPoint;
      const disp = pow(clamp(v, 0, 1), float(1 / 2.2)).mul(PHOTO_DEFAULTS.whitePoint - bp).add(bp).toVar();
      // Grain in display space; seed per frame live, fixed for QA renders.
      const px = p.mul(screenSize);
      const n = fract(sin(dot(px.add(this.seed), vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5);
      disp.addAssign(n.mul(this.grain));
      return vec4(clamp(disp, 0, 1).mul(tint), 1);
    })();
    this.pipeline = new THREE.RenderPipeline(renderer, out);
    // The node chain above already produces display values.
    this.pipeline.outputColorTransform = false;
  }

  render(): void {
    if (!this.frozen) this.seed.value = (this.seed.value + 17.13) % 1000;
    this.pipeline.render();
  }
}
