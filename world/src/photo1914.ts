// Post-processing for both view modes (world_scene.md §9). The scene renders in the bake's
// relative radiance (lit/lit.ts); this pass turns it into display values:
//
//  - Exposure keyed on the NEAR FIELD: the median luminance of the lower-centre part of the frame
//    (screen x 0.15-0.85, y 0.5-0.95 from the top: the floor, the line and the men in front of
//    the camera), read back from a 64 x 36 copy of the scene pass (after the GTAO factor when GTAO
//    is on, the signal that is printed; bake 15, D065 item 2) every few frames. Colour mode
//    keys Rec. 709 luminance, photo mode the orthochromatic luminance. A frozen view (paused QA
//    render) converges in two readbacks and is deterministic; the live view eases towards it.
//  - Colour mode: the lighting agent's preview mapping (world/blender/light_pass.py
//    display_color): x = L * 0.11 / key, x / (1 + x / 4) * 1.25, sRGB encoding.
//  - "1914 photo" mode: world/src/photo1914.params.json implemented exactly, in its `order`:
//    orthochromatic weights, lens softness (gaussian sigma from centre to edge with r^2),
//    vignette 1 - s r^p, halation (threshold x midIn on the exposed value, gaussian radius_w),
//    exposure (key -> keyValue), log-logistic characteristic curve, grain (sigma, cell size_w,
//    mid-tone weighting, fixed seed), print stage (the curve's range onto the paper white and
//    black of the reproduction: halftone book page or photographic print, setPrintMedium), print
//    tone. All image lengths are fractions of the width.
//    world/src/lighting/photo1914ref.ts is the CPU reference; scorer/ui/check_photo.ts renders
//    reference pixels through this pass and compares them with it.
// Grain: seed 1914 from the params, fixed in QA renders (render=1); the live view advances it per
// frame (moving film grain), which is the only departure from the params and is not in renders.

import * as THREE from "three/webgpu";
import { Fn, clamp, dot, float, floor, fract, length, max, mix, pass, pow, screenSize, screenUV, select, sin, texture, uniform, uv, vec2, vec3, vec4 } from "three/tsl";
import { gaussianBlur } from "three/examples/jsm/tsl/display/GaussianBlurNode.js";
import { ao } from "three/examples/jsm/tsl/display/GTAONode.js";
import { COLOUR_MAP, NEAR_FIELD, PHOTO_PARAMS, REC709, SRGB_OETF, photoConstants, photoPrintFor, printMedium, type PhotoConstants, type PrintMedium } from "./photo1914.constants";
import { gtaoConstants } from "./lit/litConstants";
import { HalfDepthNode, bilateralAO } from "./lit/aoDepth";
import { prof } from "./perf";

type N = any; // TSL node

export { PHOTO_PARAMS, PHOTO_PARAMS_SOURCE, REC709, COLOUR_MAP, NEAR_FIELD, photoConstants, type PhotoConstants } from "./photo1914.constants";

// GaussianBlurNode: kernel = 3 + 2 S taps with gaussian sigma (3 + 2 S) / 3 steps of `direction` texels.
const kernelSigma = (S: number) => (3 + 2 * S) / 3;
const LENS_S = 3;
const HAL_S = 6;
const HAL_SCALE = 0.5;
/** GTAO settings: world/lighting/shop_se.json ambientOcclusion.high (litConstants.ts). */
const GTAO = gtaoConstants();

export class PostPass {
  readonly pipeline: THREE.RenderPipeline;
  readonly C: PhotoConstants = photoConstants();
  /** 0 = colour, 1 = photo1914. */
  readonly mode = uniform(0);
  readonly exposure = uniform(1);
  readonly seed = uniform(PHOTO_PARAMS.grain.seed);
  readonly grainOn = uniform(1);
  /** Print stage: paper white and black of the medium in use; printOn 0 = the curve's own range (check:photo). */
  readonly printWhite = uniform(1);
  readonly printBlack = uniform(0);
  readonly printOn = uniform(1);
  printMedium: PrintMedium = PHOTO_PARAMS.printStage.default as PrintMedium;
  /** Exposure key of the matched photograph (photo1914.params.json exposure.keyValueByCamera); null = the medium's. */
  photoKey: number | null = null;
  /** Camera and photo the print stage was last set for (setPhoto). */
  photoFor = "";
  /** Exposure override for tests (> 0: used instead of the key). */
  fixedExposure = 0;
  /** Freeze: grain seed fixed, exposure set directly from the key (deterministic renders). */
  frozen = false;
  /** Last measured near-field keys (colour, ortho) and the number of readbacks. */
  key = { colour: NaN, ortho: NaN, readbacks: 0, samples: 0 };
  private readonly dirLensC = uniform(new THREE.Vector2(1, 1));
  private readonly dirLensE = uniform(new THREE.Vector2(1, 1));
  private readonly dirHal = uniform(new THREE.Vector2(1, 1));
  /** Canvas aspect (width / height) for the vignette radius in the key pass. */
  private readonly aspect = uniform(1);
  private readonly keyRT: THREE.RenderTarget;
  /** Key quads without and with GTAO (bake 15, D065 item 2): the key reads the signal that is printed. */
  private readonly keyQuads = new Map<boolean, THREE.QuadMesh>();
  private pending = false;
  private frame = 0;
  private width = 0;
  private readonly colour: N;
  private readonly depth: N;
  private aoPass: unknown = null;
  private gtao = false;
  private readonly outputs = new Map<string, N>();

  /** `samples`: MSAA of the scene pass (undefined = the renderer's own); fixed for the page's life. */
  constructor(private readonly renderer: THREE.WebGPURenderer, scene: THREE.Scene, private readonly camera: THREE.Camera, samples?: number) {
    const scenePass = pass(scene, camera, samples === undefined ? {} : { samples });
    this.colour = scenePass.getTextureNode("output");
    this.depth = scenePass.getTextureNode("depth");
    this.pipeline = new THREE.RenderPipeline(renderer, this.outputFor(false, false));
    this.pipeline.outputColorTransform = false;

    // Near-field key target (keyQuad builds the pass that writes it).
    this.keyRT = new THREE.RenderTarget(64, 36, { type: THREE.FloatType, depthBuffer: false }); // float: 8-bit log steps were 6.7 % each
  }

  /**
   * Near-field key pass: log-encoded luminance of the region into the small float target; 0 =
   * outside. Bake 15 (D065 item 2, docs/research/light_diag_r10.md section 7.1): the key is read on
   * the same scene-linear signal both mappings print, i.e. after the GTAO factor when GTAO is on
   * (outputFor multiplies it into the colour before either mapping). Until bake 15 the key was read
   * before the AO and the printed near field came out one AO factor (5 to 15 %) below the key.
   */
  private keyQuad(gtao: boolean): THREE.QuadMesh {
    const hit = this.keyQuads.get(gtao);
    if (hit) return hit;
    const colour = this.colour;
    const ortho = vec3(...this.C.ortho);
    const C0 = this.C;
    const aoF: N | null = gtao ? this.aoFactor() : null;
    const keyMat = new THREE.MeshBasicNodeMaterial();
    keyMat.colorNode = Fn(() => {
      const s = screenUV;
      const inside = s.x.greaterThan(NEAR_FIELD.x[0]).and(s.x.lessThan(NEAR_FIELD.x[1])).and(s.y.greaterThan(NEAR_FIELD.y[0])).and(s.y.lessThan(NEAR_FIELD.y[1]));
      const t0: N = texture(colour.value, uv());
      const c0: N = t0.rgb;
      const c: N = aoF ? c0.mul(mix(float(1), aoF, t0.a.clamp(0, 1))) : c0;
      const encC = clamp(log2(max(dot(c, vec3(...REC709)), 1e-6)).add(20).div(24), 1 / 255, 1);
      // Photo mode keys the exposed value AFTER the vignette, as light_pass.py photo1914() does
      // (the near field sits at r 0.3-0.8, where the vignette takes 3-22 %): keying before it
      // printed the near field one vignette factor too dark.
      // (r from the canvas aspect: this quad renders into the 64 x 36 key target.)
      const asp = vec2(this.aspect, 1);
      const rr = s.sub(0.5).mul(asp).length().div(asp.mul(0.5).length());
      const vig = float(1).sub(pow(rr, C0.vignettePower).mul(C0.vignetteStrength));
      const encO = clamp(log2(max(dot(c, ortho).mul(vig), 1e-6)).add(20).div(24), 1 / 255, 1);
      return vec4(select(inside, encC, float(0)), select(inside, encO, float(0)), 0, 1);
    })();
    const q = new THREE.QuadMesh(keyMat);
    this.keyQuads.set(gtao, q);
    return q;
  }

  /**
   * Screen-space ambient occlusion (GTAO, high tier) from the scene pass's own depth (normals
   * reconstructed from depth, no second scene pass, so no extra draw calls), multiplied into
   * the scene-linear colour before either mapping. It adds the small-scale occlusion the probes
   * cannot carry (feet on the floor, hands in the troughs, men against the line). Radius,
   * distance exponent, thickness, scale, samples, resolution and intensity: shop_se.json
   * ambientOcclusion.high.
   */
  private aoFactor(): N {
    if (!this.aoPass) {
      // Half-resolution depth source and depth-aware upsample (lit/aoDepth.ts); ?diag=perf&ao=full
      // restores three's default (full-resolution depth, bilinear upsample) for A/B measurement.
      if (!PostPass.diagFullDepthAO) this.halfDepth = new HalfDepthNode(this.depth);
      const src: N = this.halfDepth ? this.halfDepth.getTextureNode() : this.depth;
      const p = ao(src, null as unknown as N, this.camera) as N; // null normal: reconstructed from depth
      p.resolutionScale = GTAO.resolutionScale;
      p.radius.value = GTAO.radius_m;
      p.distanceExponent.value = GTAO.distanceExponent;
      p.thickness.value = GTAO.thickness_m;
      p.scale.value = GTAO.scale;
      p.samples.value = GTAO.samples;
      this.aoPass = p;
    }
    const aoTex: N = (this.aoPass as N).getTextureNode();
    const a: N = this.halfDepth ? bilateralAO(aoTex, this.halfDepth.getTextureNode(), this.depth, this.camera) : aoTex.sample(screenUV).r;
    return mix(float(1), a, GTAO.intensity);
  }
  private halfDepth: HalfDepthNode | null = null;
  /** Diagnosis only (`?diag=perf&ao=full`): GTAO on the full-resolution depth, bilinear upsample. */
  static diagFullDepthAO = false;

  /** The output node for a mode, built once and cached: only the passes it uses run each frame. */
  private outputFor(photoMode: boolean, gtao: boolean): N {
    const k = `${photoMode}|${gtao}`;
    const hit = this.outputs.get(k);
    if (hit) return hit;
    const C = this.C;
    const colour: N = this.colour;
    // Light pass 14: the GTAO factor weighted by the scene alpha: the men's skin writes alpha 0
    // (crowd.ts skinAlphaOutput), so skin keeps its one occlusion (baked AO, indirect light only).
    const lin: N = gtao ? colour.rgb.mul(mix(float(1), this.aoFactor(), colour.a.clamp(0, 1))) : colour.rgb;
    let out: N;
    if (photoMode) {
      const src: N = gtao ? vec4(lin, 1) : colour;
      const blurC: N = gaussianBlur(src, this.dirLensC, LENS_S);
      const blurE: N = gaussianBlur(src, this.dirLensE, LENS_S);
      const ortho = vec3(...C.ortho);
      // r: 0 at the centre, 1 at the corner.
      const rNode: () => N = Fn(() => {
        const p = uv().sub(0.5).mul(screenSize);
        return length(p).div(length(screenSize.mul(0.5)));
      });
      const vig = (r: N) => float(1).sub(pow(r, C.vignettePower).mul(C.vignetteStrength));
      // Exposed orthochromatic luminance after lens softness and vignette (before halation).
      const yExposed: () => N = Fn(() => {
        const r = rNode();
        const l: N = mix(blurC.rgb, blurE.rgb, r.mul(r));
        return dot(l, ortho).mul(vig(r)).mul(this.exposure);
      });
      // Halation saturates: the source is clipped at sourceCap_rel x midIn above the threshold.
      const halSrc = Fn(() => vec4(clamp(yExposed().sub(C.halationThreshold), 0, C.halationCap), 0, 0, 1))();
      const halBlur: N = gaussianBlur(halSrc, this.dirHal, HAL_S, { resolutionScale: HAL_SCALE });
      const cv = C.curve;
      const curve = (y: N) => {
        const m = (cv.midOut - cv.blackOut) / (cv.whiteOut - cv.blackOut);
        const kk = 1 / m - 1;
        const t = float(1).div(float(1).add(pow(max(y, 1e-6).div(cv.midIn), -cv.contrast).mul(kk)));
        return t.mul(cv.whiteOut - cv.blackOut).add(cv.blackOut);
      };
      const hash = (p: N) => fract(sin(dot(p, vec2(12.9898, 78.233))).mul(43758.5453));
      out = Fn(() => {
        const y = yExposed().add(halBlur.r.mul(C.halationStrength));
        const v = curve(y).toVar();
        // Grain: one gaussian value per grain cell (size_w of the width), 4-uniform sum.
        const cell = floor(uv().mul(screenSize).div(max(screenSize.x.mul(C.grainSize_w), 1)));
        const s = vec2(this.seed.mul(0.618), this.seed.mul(0.381));
        const n = hash(cell.add(s)).add(hash(cell.add(s).add(17.3))).add(hash(cell.add(s).add(41.7))).add(hash(cell.add(s).add(73.1))).sub(2).mul(Math.sqrt(3));
        const w = float(1 - C.grainMidtoneWeight).add(v.mul(float(1).sub(v)).mul(4 * C.grainMidtoneWeight));
        v.addAssign(n.mul(C.grainSigma).mul(w).mul(this.grainOn));
        // Print stage (params printStage): [blackOut, whiteOut] of the curve onto the paper.
        const t = clamp(v, 0, 1).sub(cv.blackOut).div(cv.whiteOut - cv.blackOut);
        const p = clamp(this.printBlack.add(this.printWhite.sub(this.printBlack).mul(t)), 0, 1);
        return vec4(vec3(...C.printTone).mul(mix(clamp(v, 0, 1), p, this.printOn)), 1);
      })();
    } else {
      const srgb = (x: N) => select(x.lessThanEqual(SRGB_OETF.cut), x.mul(SRGB_OETF.slope), pow(x, 1 / SRGB_OETF.gamma).mul(SRGB_OETF.scale).sub(SRGB_OETF.offset));
      out = Fn(() => {
        const x: N = lin.mul(this.exposure).toVar();
        const m: N = x.div(x.div(COLOUR_MAP.shoulder).add(1)).mul(COLOUR_MAP.gain);
        const c: N = clamp(m, 0, 1);
        return vec4(srgb(c.r), srgb(c.g), srgb(c.b), 1);
      })();
    }
    this.outputs.set(k, out);
    return out;
  }

  /** Test (rect-id debug view): the scene colour unmapped, exactly as the materials wrote it. */
  private raw = false;
  private rawOutput: N = null;
  setRaw(on: boolean): void {
    this.raw = on;
    this.applyOutput();
  }

  private applyOutput(): void {
    if (this.raw) this.rawOutput ??= vec4(this.colour.rgb, 1);
    const node = this.raw ? this.rawOutput : this.outputFor(this.mode.value > 0.5, this.gtao);
    if (this.pipeline.outputNode !== node) {
      this.pipeline.outputNode = node;
      this.pipeline.needsUpdate = true;
    }
  }

  /** Diagnosis only (World.diag): GTAO resolution scale and sample count. */
  diagAO(scale?: number, samples?: number, radius?: number): void {
    const p = this.aoPass as { resolutionScale: number; samples: { value: number }; radius: { value: number } } | null;
    if (!p) return;
    if (radius !== undefined) p.radius.value = radius;
    if (scale !== undefined) p.resolutionScale = scale;
    if (samples !== undefined) p.samples.value = samples;
  }

  /** GTAO on (high tier) or off. */
  setAO(on: boolean): void {
    this.gtao = on;
    this.applyOutput();
  }

  private updateSizes(): void {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.aspect.value = size.x / Math.max(1, size.y);
    if (size.x === this.width) return;
    this.width = size.x;
    const W = size.x;
    const C = this.C;
    this.dirLensC.value.setScalar((C.lensSigmaCentre_w * W) / kernelSigma(LENS_S));
    this.dirLensE.value.setScalar((C.lensSigmaEdge_w * W) / kernelSigma(LENS_S));
    this.dirHal.value.setScalar((C.halationRadius_w * W * HAL_SCALE) / kernelSigma(HAL_S));
  }

  /** Print medium of the photograph the view is matched to (printMediumFor); default photographic print. */
  setPrintMedium(m: PrintMedium): void {
    this.printMedium = m;
    const e = printMedium(m);
    this.printWhite.value = e.white;
    this.printBlack.value = e.black;
  }

  /**
   * Print stage and exposure of the photograph a matched view is compared with (light pass 8):
   * the medium, the page's paper black and the camera's own exposure key; a free camera
   * (cameraId null) gets the medium of `photoFile` (or the default) and the medium's key.
   */
  setPhoto(cameraId: string | null, photoFile: string | null | undefined): void {
    const e = photoPrintFor(cameraId, photoFile);
    this.printMedium = e.medium;
    this.printWhite.value = e.white;
    this.printBlack.value = e.black;
    this.photoKey = e.key;
    this.photoFor = `${cameraId ?? ""}|${photoFile ?? ""}`;
  }

  setMode(photo: boolean): void {
    this.mode.value = photo ? 1 : 0;
    this.applyOutput();
  }

  /** Exposure for the current mode from the measured key (null before the first readback). */
  private target(): number | null {
    if (this.fixedExposure > 0) return this.fixedExposure;
    const photo = this.mode.value > 0.5;
    const k = photo ? this.key.ortho : this.key.colour;
    if (!Number.isFinite(k) || k <= 0) return null;
    const photoKey = this.printOn.value > 0.5 ? (this.photoKey ?? this.C.keyValueByMedium[this.printMedium]) : this.C.keyValue;
    return (photo ? photoKey : COLOUR_MAP.keyValue) / k;
  }

  render(dt: number): void {
    this.updateSizes();
    if (!this.frozen) this.seed.value = PHOTO_PARAMS.grain.seed + (this.frame % 997);
    this.frame++;
    const t = this.target();
    if (t !== null) {
      if (this.frozen || this.fixedExposure > 0 || this.key.readbacks <= 1) this.exposure.value = t;
      else this.exposure.value *= Math.pow(t / this.exposure.value, 1 - Math.exp(-dt / 0.6));
    }
    this.pipeline.render();
    // Key readback every 8th frame on WebGPU, every 32nd on WebGL2 (its readback stalls the
    // pipeline: check:perf webgl2 medium 1 % low 11 fps at every 8th); every frame until two
    // readbacks have arrived.
    const every = (this.renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 8 : 32;
    if (!this.pending && (this.key.readbacks < 2 || this.frame % every === 0)) this.measure();
  }

  private measure(): void {
    const r = this.renderer;
    const prev = r.getRenderTarget();
    r.setRenderTarget(this.keyRT);
    this.keyQuad(this.gtao).render(r);
    r.setRenderTarget(prev);
    this.pending = true;
    prof.add("readback", 1);
    r.readRenderTargetPixelsAsync(this.keyRT, 0, 0, 64, 36)
      .then((px) => {
        const a = px as Float32Array;
        const cs: number[] = [];
        const os: number[] = [];
        for (let i = 0; i < a.length; i += 4) {
          if (a[i] > 0) cs.push(a[i]);
          if (a[i + 1] > 0) os.push(a[i + 1]);
        }
        const med = (v: number[]) => {
          if (!v.length) return NaN;
          v.sort((x, y) => x - y);
          return Math.pow(2, v[Math.floor(v.length / 2)] * 24 - 20);
        };
        this.key = { colour: med(cs), ortho: med(os), readbacks: this.key.readbacks + 1, samples: cs.length };
      })
      .catch(() => undefined)
      .finally(() => {
        this.pending = false;
      });
  }

  /** True once the exposure has been set from at least two readbacks of the current view. */
  get settled(): boolean {
    return this.key.readbacks >= 2 || this.fixedExposure > 0;
  }

  /** Re-measures from scratch (after a camera jump or a mode switch in a frozen render). */
  remeasure(): void {
    this.key = { ...this.key, readbacks: 0 };
  }
}

const log2 = (x: N) => (x as N).log2();
