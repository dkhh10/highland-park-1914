// Post-processing for both view modes (world_scene.md §9). The scene renders in the bake's
// relative radiance (lit/lit.ts); this pass turns it into display values. One small readback
// (MEASURE_GRID, point-sampled, float, log-encoded) every few frames carries both measurements:
//
//  - Colour mode, light pass 22: exposure keyed on INCIDENT light, not on the frame: the meter
//    reading at the camera (World sets `meter` from Lighting.meterAt each frame, no readback) and
//    exposure = keyValue / (referenceReflectance x meter) (photo1914.params.json colourPreview).
//    Mapping: the lighting agent's preview (world/blender/light_pass.py display_color):
//    x = L * exposure, x / (1 + x / 4) * 1.25, sRGB. The near-field median (screen x 0.15-0.85,
//    y 0.5-0.95) is still measured in the readback and reported as key.colour, for diagnosis only.
//  - "1914 photo" mode, light pass 15 (D080): the period process chain of
//    world/src/photo1914.params.json, in its `order`: orthochromatic weights, time exposure
//    (light pass 29: a paused still on a daylight time-exposure plate is the mean of sub-frames
//    over the exposure, in the linear luminance; beginTimeExposure), vignette 1 - s r^p, halation
//    of a backed plate (threshold x midIn on the exposed value, gaussian radius_w), exposure,
//    negative (toe, straight line of slope gamma, shoulder), paper (the frame's negative density
//    range fitted onto the paper's exposure scale, toe at the highlight end, abrupt maximum black),
//    grain (sigma, cell size_w, mid-tone weighting, fixed seed), reproduction blur (light pass 29:
//    a uniform gaussian of the copy compared with, on the printed display value; it replaced the
//    unsourced lens softness), print stage (the print's range onto the paper white and black of
//    the reproduction: halftone page or photographic print), print tone. Exposure: daylight frames put the shadowPercentile of the whole frame's
//    orthochromatic luminance (after vignette and GTAO) at the negative's threshold; frames with a
//    flash take the flash dose chain (exposure.flash, from the flash at the main subject). The
//    print fit (light pass 17, paper.highlightKey: the 99th-percentile density, capped at the end of
//    the negative's straight line, prints at half the paper toe; the range from it to the 1st
//    percentile fills the rest of the paper's scale, bounded; photo1914ref.ts printFit) is computed
//    from the same readback. A frozen view
//    (paused QA render) sets both from the second readback, deterministic; the live view moves its
//    targets only outside a dead band and eases to them (exposure.adaptation). A fixed exposure
//    (check:photo's photoTest hook) freezes the fit at its neutral value, the negative's straight
//    line, which is what world/src/lighting/photo1914ref.ts characteristicCurve() describes.
//    All image lengths are fractions of the width.
// Grain: seed 1914 from the params, fixed in QA renders (render=1); the live view advances it per
// frame (moving film grain), which is the only departure from the params and is not in renders.

import * as THREE from "three/webgpu";
import { Fn, abs, clamp, convertToTexture, dot, exp, exp2, float, floor, fract, length, log, max, mix, pass, pow, screenSize, screenUV, select, sin, texture, uniform, uv, vec2, vec3, vec4 } from "three/tsl";
import { ao } from "three/examples/jsm/tsl/display/GTAONode.js";
import { PhotoBlurNode } from "./photo1914Blur";
import { COLOUR_ADAPT_TAU_S, COLOUR_MAP, MEASURE_GRID, NEAR_FIELD, PHOTO_PARAMS, REC709, SRGB_OETF, incidentExposure, photoConstants, photoPrintFor, printMedium, reproSigmaFor, type PhotoConstants, type PrintMedium } from "./photo1914.constants";
import { flashExposure, negativeDensity, percentileSorted, printFit, shadowExposure } from "./lighting/photo1914ref";
import { gtaoConstants } from "./lit/litConstants";
import { HalfDepthNode, bilateralAO } from "./lit/aoDepth";
import { prof } from "./perf";

type N = any; // TSL node

export { PHOTO_PARAMS, PHOTO_PARAMS_SOURCE, REC709, COLOUR_MAP, NEAR_FIELD, photoConstants, type PhotoConstants } from "./photo1914.constants";

// Reproduction and halation blur kernels: photo1914.kernels.ts (sizes unchanged), drawn by photo1914Blur.ts.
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
  /** Camera and photo the print stage was last set for (setPhoto). */
  photoFor = "";
  /** Exposure override for tests (> 0: used instead of the key; the print fit is frozen at its neutral value). */
  fixedExposure = 0;
  /** Freeze: grain seed fixed, exposure and print fit set directly from the readback (deterministic renders). */
  frozen = false;
  /**
   * Flash illuminance at the main subject (World sets it each frame from Lighting.flashSubjectE);
   * > 0 in photo mode: the exposure follows the flash dose chain instead of the shadow rule.
   */
  flashE = 0;
  /** Print fit of the photo mode (paper.formula): density printed at the paper's threshold and the paper's scale (log). */
  readonly fitHi = uniform(0);
  readonly fitLp = uniform(1);
  /**
   * Last measurement: colour = near-field median (diagnosis only since light pass 22), incident =
   * the meter reading the colour exposure is keyed on, ortho = shadowPercentile of the
   * frame's orthochromatic luminance (photo mode), sortedOrtho = the frame's samples (ascending).
   */
  key = { colour: NaN, ortho: NaN, readbacks: 0, samples: 0, incident: NaN };
  private sortedOrtho: Float32Array = new Float32Array(0);
  /** Photo-mode targets (live view: moved only outside the dead band) and the rule in use. */
  private photoTarget: { exposure: number; dLo: number; dHi: number } | null = null;
  photoRule: "shadow" | "flash" | "fixed" | "" = "";
  /** Canvas aspect (width / height) for the vignette radius in the key pass. */
  private readonly aspect = uniform(1);
  private readonly keyRT: THREE.RenderTarget;
  /** Key quads without and with GTAO (D065 item 2): the key reads the signal that is printed. */
  private readonly keyQuads = new Map<boolean, THREE.QuadMesh>();
  private pending = false;
  private frame = 0;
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

    // Measurement target (keyQuad builds the pass that writes it).
    this.keyRT = new THREE.RenderTarget(MEASURE_GRID.w, MEASURE_GRID.h, { type: THREE.FloatType, depthBuffer: false }); // float: 8-bit log steps were 6.7 % each
    this.fitHi.value = this.C.chain.neutralFit.dHi;
    this.fitLp.value = this.C.chain.neutralFit.lp;
  }

  /**
   * Measurement pass: log-encoded luminance into the small float target. R: Rec. 709 luminance
   * inside NEAR_FIELD (0 = outside), the colour mode's key. G: orthochromatic luminance after the
   * vignette over the WHOLE frame, the photo mode's exposure and print fit (D080).
   * D065 item 2 (docs/research/light_diag_r10.md section 7.1): both are read on the same
   * scene-linear signal both mappings print, i.e. after the GTAO factor when GTAO is on.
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
      // Photo mode measures the exposed value AFTER the vignette, as light_pass.py photo1914() does.
      // (r from the canvas aspect: this quad renders into the small measurement target.)
      const asp = vec2(this.aspect, 1);
      const rr = s.sub(0.5).mul(asp).length().div(asp.mul(0.5).length());
      const vig = float(1).sub(pow(rr, C0.vignettePower).mul(C0.vignetteStrength));
      const encO = clamp(log2(max(dot(c, ortho).mul(vig), 1e-6)).add(20).div(24), 1 / 255, 1);
      return vec4(select(inside, encC, float(0)), encO, 0, 1);
    })();
    const q = new THREE.QuadMesh(keyMat);
    this.keyQuads.set(gtao, q);
    return q;
  }

  /** Light pass 29: the measurement pass of a time exposure, on the mean luminance (photo mode only). */
  private keyQuadTexp(): THREE.QuadMesh {
    if (this.keyTexp) return this.keyTexp;
    const res = this.texpRes!;
    const C0 = this.C;
    const keyMat = new THREE.MeshBasicNodeMaterial();
    keyMat.colorNode = Fn(() => {
      const s = screenUV;
      const asp = vec2(this.aspect, 1);
      const rr = s.sub(0.5).mul(asp).length().div(asp.mul(0.5).length());
      const vig = float(1).sub(pow(rr, C0.vignettePower).mul(C0.vignetteStrength));
      const lum: N = res.sum.r.mul(res.scale);
      const encO = clamp(log2(max(lum.mul(vig), 1e-6)).add(20).div(24), 1 / 255, 1);
      return vec4(0, encO, 0, 1);
    })();
    this.keyTexp = new THREE.QuadMesh(keyMat);
    return this.keyTexp;
  }
  private keyTexp: THREE.QuadMesh | null = null;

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
  /**
   * Diagnosis only (`?diag=perf&rbevery=N`, D150 ruling 2; also `window.__hpReadbackEvery(n)` under
   * `?diag=perf`): key readback every N frames instead of the backend's default (8 WebGPU, 32
   * WebGL2); 0 = none once the first two have arrived (exposure then holds). null = the default;
   * no scored path sets it.
   */
  static diagReadbackEvery: number | null = null;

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
      const ortho = vec3(...C.ortho);
      // Light pass 19: the orthochromatic luminance with GTAO is written once to a full-resolution
      // target; without GTAO the chain reads the scene colour and takes its luminance per fetch.
      const src: N = gtao ? convertToTexture(vec4(dot(lin, ortho), 0, 0, 1)) : colour;
      const lumOf = gtao ? (t: N) => t.r : (t: N) => dot(t.rgb, ortho);
      out = this.photoChain(src, lumOf);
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

  /**
   * The photo mode's chain on a luminance source (photo1914.params.json order): exposed value
   * (luminance x vignette x exposure), halation, negative, paper and grain (PhotoBlurNode's print
   * pass), the reproduction blur (light pass 29: after the print, in the printed display value),
   * print stage and print tone. `src` is the scene (or its AO-weighted luminance), or the time
   * exposure's mean (light pass 29); `lumOf` its orthochromatic luminance per fetched texel.
   */
  private photoChain(src: N, lumOf: (t: N) => N): N {
    const C = this.C;
    // r: 0 at the centre, 1 at the corner, at a uv of the frame (aspect of the drawing buffer).
    const asp = vec2(this.aspect, 1);
    const rAt = (u: N): N => u.sub(0.5).mul(asp).length().div(asp.mul(0.5).length());
    const vig = (r: N) => float(1).sub(pow(r, C.vignettePower).mul(C.vignetteStrength));
    const exposedAt = (u: N): N => lumOf(src.sample(u)).mul(vig(rAt(u))).mul(this.exposure);
    // Halation saturates: the source is clipped at sourceCap_rel x midIn above the threshold.
    const halSource = (y: N): N => clamp(y.sub(C.halationThreshold), 0, C.halationCap);
    // The chain (photo1914.params.json negative.formula, paper.formula; photo1914ref.ts chainValue).
    const ch = C.chain;
    const LOG2_10 = Math.LN10 / Math.LN2;
    const softplus = (u: N, w: number) => {
      const a: N = u.div(w);
      return max(a, 0).add(log(float(1).add(exp(float(0).sub(abs(a)))))).mul(w);
    };
    const srgbEnc = (x: N) => select(x.lessThanEqual(SRGB_OETF.cut), x.mul(SRGB_OETF.slope), pow(x, 1 / SRGB_OETF.gamma).mul(SRGB_OETF.scale).sub(SRGB_OETF.offset));
    const curve = (y: N) => {
      const x: N = log2(max(y, 1e-9).div(ch.threshold)).div(LOG2_10);
      const D: N = softplus(x, ch.toeW).sub(softplus(x.sub(ch.L), ch.shoulderW)).mul(ch.gamma);
      const t: N = clamp(this.fitHi.sub(D).div(this.fitLp), 0, 1);
      const f: N = select(t.lessThan(ch.tau), t.mul(t).mul(ch.k / (2 * ch.tau)), t.sub(ch.tau / 2).mul(ch.k));
      const rho: N = exp2(f.mul(-ch.dpMax * LOG2_10));
      return srgbEnc(rho);
    };
    const hash = (p: N) => fract(sin(dot(p, vec2(12.9898, 78.233))).mul(43758.5453));
    // Printed display value at this pixel: the chain, then the print's grain (one gaussian value per
    // grain cell of size_w of the width, 4-uniform sum), before the reproduction.
    const printOf = (y: N): N => {
      const v = curve(y).toVar();
      const cell = floor(uv().mul(screenSize).div(max(screenSize.x.mul(C.grainSize_w), 1)));
      const s = vec2(this.seed.mul(0.618), this.seed.mul(0.381));
      const n = hash(cell.add(s)).add(hash(cell.add(s).add(17.3))).add(hash(cell.add(s).add(41.7))).add(hash(cell.add(s).add(73.1))).sub(2).mul(Math.sqrt(3));
      const w = float(1 - C.grainMidtoneWeight).add(v.mul(float(1).sub(v)).mul(4 * C.grainMidtoneWeight));
      v.addAssign(n.mul(C.grainSigma).mul(w).mul(this.grainOn));
      return v;
    };
    const blurs = new PhotoBlurNode(src, exposedAt, halSource, printOf, C.halationStrength, { reproSigma_w: this.reproSigma_w, halationRadius_w: C.halationRadius_w });
    this.chainNodes.add(blurs);
    return Fn(() => {
      // Reproduction blur, vertical half (the horizontal half is the node's last pass), then the
      // print stage (params printStage): the print's range [paper black value, 1] onto the reproduction.
      const v = blurs.reproV().toVar();
      const t = clamp(v, 0, 1).sub(ch.vBlack).div(1 - ch.vBlack);
      const p = clamp(this.printBlack.add(this.printWhite.sub(this.printBlack).mul(t)), 0, 1);
      return vec4(vec3(...C.printTone).mul(mix(clamp(v, 0, 1), p, this.printOn)), 1);
    })();
  }

  /** Chains built so far (live and time exposure): their kernels follow the width and the photograph's sigma. */
  private readonly chainNodes = new Set<PhotoBlurNode>();
  /** Light pass 29: sigma (fraction of the width) of the reproduction blur of the photograph in use (setPhoto). */
  reproSigma_w: number = reproSigmaFor(null);

  // ------------------------------------------------------------ time exposure (light pass 29)
  //
  // D153 ruling 2: a still on a matched camera whose plate is a daylight time exposure integrates
  // the display over the exposure (photo1914.params.json timeExposure). World draws sub-frame i at
  // its display time t + (i + 1/2) T / n, one per animation frame; this pass adds the frame's
  // orthochromatic luminance (after GTAO, before anything else of the chain) to a float sum and
  // prints the mean through the same chain. Nothing here exists until the first time exposure
  // begins: the running view never builds it (D093 item 4).
  private texp: { n: number; i: number; cur: number } | null = null;
  private texpRes: { rts: [THREE.RenderTarget, THREE.RenderTarget]; prev: N; keep: N; sum: N; scale: N; steps: Map<boolean, THREE.QuadMesh>; output: N | null; chain: PhotoBlurNode | null } | null = null;

  /** The time exposure in progress or done (sub-frames drawn of n), null when none. */
  get timeExposure(): { n: number; i: number } | null {
    return this.texp ? { n: this.texp.n, i: this.texp.i } : null;
  }

  /** Starts (or restarts) a time exposure of n sub-frames; the first is drawn in the next render(). */
  beginTimeExposure(n: number): void {
    if (!this.texpRes) {
      const rt = (name: string) => {
        const t = new THREE.RenderTarget(1, 1, { type: THREE.FloatType, depthBuffer: false });
        t.texture.name = name;
        return t;
      };
      const rts: [THREE.RenderTarget, THREE.RenderTarget] = [rt("Photo1914.exposureSumA"), rt("Photo1914.exposureSumB")];
      this.texpRes = { rts, prev: texture(rts[0].texture), keep: uniform(0), sum: texture(rts[0].texture), scale: uniform(1), steps: new Map(), output: null, chain: null };
    }
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    for (const t of this.texpRes.rts) if (t.width !== size.x || t.height !== size.y) t.setSize(size.x, size.y);
    this.texp = { n: Math.max(1, Math.round(n)), i: 0, cur: 0 };
    this.applyOutput();
    this.remeasure();
  }

  /** Ends the time exposure (the view moved, the sim runs, another camera or mode): the live chain again, the sums released. */
  endTimeExposure(): void {
    if (!this.texp) return;
    this.texp = null;
    if (this.texpRes) {
      for (const t of this.texpRes.rts) t.setSize(1, 1);
      this.texpRes.chain?.release();
    }
    this.applyOutput();
    this.remeasure();
  }

  /** One sub-frame: renders the scene pass (through the step quad) and adds its luminance to the sum. */
  private stepQuad(gtao: boolean): THREE.QuadMesh {
    const res = this.texpRes!;
    const hit = res.steps.get(gtao);
    if (hit) return hit;
    const colour: N = this.colour;
    const lin: N = gtao ? colour.rgb.mul(mix(float(1), this.aoFactor(), colour.a.clamp(0, 1))) : colour.rgb;
    const ortho = vec3(...this.C.ortho);
    const mat = new THREE.MeshBasicNodeMaterial();
    mat.colorNode = Fn(() => vec4(res.prev.r.mul(res.keep).add(dot(lin, ortho)), 0, 0, 1))();
    mat.name = "Photo1914_exposureStep";
    const q = new THREE.QuadMesh(mat);
    q.name = "Photo1914 time exposure step";
    res.steps.set(gtao, q);
    return q;
  }

  /** The output of the time exposure: the chain on the mean luminance (sum x 1 / sub-frames drawn). */
  private texpOutput(): N {
    const res = this.texpRes!;
    if (!res.output) {
      res.output = this.photoChain(res.sum, (t: N) => t.r.mul(res.scale));
      res.chain = [...this.chainNodes].pop() ?? null;
    }
    return res.output;
  }

  private renderTimeExposureStep(): void {
    const te = this.texp;
    const res = this.texpRes;
    if (!te || !res || te.i >= te.n) return;
    const r = this.renderer;
    const prev = r.getRenderTarget();
    res.prev.value = res.rts[te.cur].texture;
    res.keep.value = te.i === 0 ? 0 : 1;
    r.setRenderTarget(res.rts[1 - te.cur]);
    this.stepQuad(this.gtao).render(r);
    r.setRenderTarget(prev);
    te.cur = 1 - te.cur;
    te.i++;
    res.sum.value = res.rts[te.cur].texture;
    res.scale.value = 1 / te.i;
    // The plate is complete: the exposure and the print fit are keyed on it (two fresh readbacks).
    if (te.i === te.n) this.remeasure();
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
    const photo = this.mode.value > 0.5;
    const node = this.raw ? this.rawOutput : photo && this.texp ? this.texpOutput() : this.outputFor(photo, this.gtao);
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
    // Blur widths follow the drawing buffer inside PhotoBlurNode (light pass 19).
  }

  /** Print medium of the photograph the view is matched to (printMediumFor); default photographic print. */
  setPrintMedium(m: PrintMedium): void {
    this.printMedium = m;
    const e = printMedium(m);
    this.printWhite.value = e.white;
    this.printBlack.value = e.black;
  }

  /**
   * Print stage of the photograph a matched view is compared with (light pass 8): the medium and
   * the page's paper black; a free camera (cameraId null) gets the medium of `photoFile` (or the
   * default). D080: no per-camera exposure key (withdrawn, D080).
   */
  setPhoto(cameraId: string | null, photoFile: string | null | undefined): void {
    const e = photoPrintFor(cameraId, photoFile);
    this.printMedium = e.medium;
    this.printWhite.value = e.white;
    this.printBlack.value = e.black;
    this.reproSigma_w = reproSigmaFor(photoFile);
    this.photoFor = `${cameraId ?? ""}|${photoFile ?? ""}`;
  }

  setMode(photo: boolean): void {
    this.mode.value = photo ? 1 : 0;
    this.applyOutput();
  }

  /**
   * Light pass 22: incident-light meter reading at the camera (World sets it each frame from
   * Lighting.meterAt: E/pi luminance of the brightest probe face there; NaN = none yet).
   */
  meter = NaN;

  /**
   * Colour mode: exposure from the incident-light key (photo1914.params.json colourPreview):
   * keyValue / (referenceReflectance x meter); null until the first meter reading.
   */
  private colourTarget(): number | null {
    if (this.fixedExposure > 0) return this.fixedExposure;
    const m = this.meter;
    if (!Number.isFinite(m) || m <= 0) return null;
    return incidentExposure(m);
  }

  /**
   * Photo mode: exposure and print fit measured on the last readback (null before it). Flash in
   * the frame: the dose chain; otherwise the shadow percentile at the negative's threshold. The
   * fit densities are those of the 1st and 99th percentile under that exposure (D rises with E).
   */
  private photoCandidate(): { exposure: number; dLo: number; dHi: number; rule: "shadow" | "flash" } | null {
    const s = this.sortedOrtho;
    if (!s.length) return null;
    let exposure: number;
    let rule: "shadow" | "flash";
    if (this.flashE > 0) {
      exposure = flashExposure(this.flashE);
      rule = "flash";
    } else {
      const lum = percentileSorted(s, this.C.shadowPercentile);
      if (!(lum > 0)) return null;
      exposure = shadowExposure(lum);
      rule = "shadow";
    }
    const [qLo, qHi] = this.C.fitPercentiles;
    return { exposure, dLo: negativeDensity(exposure * percentileSorted(s, qLo)), dHi: negativeDensity(exposure * percentileSorted(s, qHi)), rule };
  }

  /** Photo mode, per frame: targets with hysteresis (live view), eased in the log domain; direct when frozen or settling. */
  private updatePhoto(dt: number): void {
    const C = this.C;
    if (this.fixedExposure > 0) {
      this.exposure.value = this.fixedExposure;
      this.fitHi.value = C.chain.neutralFit.dHi;
      this.fitLp.value = C.chain.neutralFit.lp;
      this.photoRule = "fixed";
      return;
    }
    const cand = this.photoCandidate();
    if (!cand) return;
    this.photoRule = cand.rule;
    const direct = this.frozen || this.key.readbacks <= 1 || !this.photoTarget;
    const tg = this.photoTarget;
    if (direct || !tg) this.photoTarget = { exposure: cand.exposure, dLo: cand.dLo, dHi: cand.dHi };
    else if (Math.abs(Math.log10(cand.exposure / tg.exposure)) > C.adaptDeadband_log10) this.photoTarget = { exposure: cand.exposure, dLo: cand.dLo, dHi: cand.dHi };
    else if (Math.abs(cand.dLo - tg.dLo) > C.fitDeadband_D || Math.abs(cand.dHi - tg.dHi) > C.fitDeadband_D) this.photoTarget = { exposure: tg.exposure, dLo: cand.dLo, dHi: cand.dHi };
    const t = this.photoTarget!;
    const fit = printFit(t.dLo, t.dHi);
    if (direct) {
      this.exposure.value = t.exposure;
      this.fitHi.value = fit.dHi;
      this.fitLp.value = fit.lp;
      return;
    }
    const a = 1 - Math.exp(-dt / C.adaptTau_s);
    this.exposure.value *= Math.pow(t.exposure / this.exposure.value, a);
    this.fitHi.value += (fit.dHi - this.fitHi.value) * a;
    this.fitLp.value += (fit.lp - this.fitLp.value) * a;
  }

  render(dt: number): void {
    this.updateSizes();
    if (!this.frozen) this.seed.value = PHOTO_PARAMS.grain.seed + (this.frame % 997);
    this.frame++;
    this.key.incident = this.meter;
    if (this.mode.value > 0.5) this.updatePhoto(dt);
    else {
      const t = this.colourTarget();
      if (t !== null) {
        if (this.frozen || this.fixedExposure > 0 || this.key.readbacks <= 1) this.exposure.value = t;
        else this.exposure.value *= Math.pow(t / this.exposure.value, 1 - Math.exp(-dt / COLOUR_ADAPT_TAU_S));
      }
    }
    if (this.mode.value > 0.5) {
      this.renderTimeExposureStep();
      // Kernels for this width and the photograph's reproduction sigma; a changed fetch count
      // rebuilds the output pass, which draws the vertical half of the reproduction blur.
      const w = Math.max(1, this.renderer.getDrawingBufferSize(this.tmpSize).x);
      let rebuild = false;
      for (const b of this.chainNodes) if (b.prepare(w, this.reproSigma_w)) rebuild = true;
      if (rebuild) this.pipeline.needsUpdate = true;
    }
    this.pipeline.render();
    // Key readback every 8th frame on WebGPU, every 32nd on WebGL2 (its readback stalls the
    // pipeline: check:perf webgl2 medium 1 % low 11 fps at every 8th); every frame until two
    // readbacks have arrived.
    const every = PostPass.diagReadbackEvery ?? ((this.renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 8 : 32);
    if (!this.pending && (this.key.readbacks < 2 || (every > 0 && this.frame % every === 0))) this.measure();
  }

  private readonly tmpSize = new THREE.Vector2();
  /** Generation of the measurement: a readback issued before remeasure() is dropped when it arrives. */
  private keyGen = 0;

  private measure(): void {
    const r = this.renderer;
    const prev = r.getRenderTarget();
    r.setRenderTarget(this.keyRT);
    (this.texp && this.mode.value > 0.5 ? this.keyQuadTexp() : this.keyQuad(this.gtao)).render(r);
    const gen = this.keyGen;
    r.setRenderTarget(prev);
    this.pending = true;
    // Per-frame flags of the frame profiler (__hp.frameProfile(), D150 ruling 2): "readback" = the
    // key readback was issued in this frame; "readback.done" = its pixels arrived (counted in the
    // frame record open when the promise resolved).
    prof.add("readback", 1);
    r.readRenderTargetPixelsAsync(this.keyRT, 0, 0, MEASURE_GRID.w, MEASURE_GRID.h)
      .then((px) => {
        prof.add("readback.done", 1);
        if (gen !== this.keyGen) return;
        const a = px as Float32Array;
        const cs: number[] = [];
        const os = new Float32Array(a.length / 4);
        let n = 0;
        const dec = (e: number) => Math.pow(2, e * 24 - 20);
        for (let i = 0; i < a.length; i += 4) {
          if (a[i] > 0) cs.push(a[i]);
          if (a[i + 1] > 0) os[n++] = dec(a[i + 1]);
        }
        const med = (v: number[]) => {
          if (!v.length) return NaN;
          v.sort((x, y) => x - y);
          return dec(v[Math.floor(v.length / 2)]);
        };
        const sorted = os.subarray(0, n).sort();
        this.sortedOrtho = sorted;
        this.key = { colour: med(cs), ortho: percentileSorted(sorted, this.C.shadowPercentile), readbacks: this.key.readbacks + 1, samples: cs.length, incident: this.meter };
      })
      .catch(() => undefined)
      .finally(() => {
        this.pending = false;
      });
  }

  /** True once the exposure has been set from at least two readbacks of the current view. */
  get settled(): boolean {
    // Light pass 29: a time exposure is settled only when its last sub-frame is in the sum (and,
    // by remeasure() then, keyed on twice).
    const te = this.texp;
    return (this.key.readbacks >= 2 || this.fixedExposure > 0) && (!te || te.i >= te.n);
  }

  /** Re-measures from scratch (after a camera jump or a mode switch in a frozen render). */
  remeasure(): void {
    this.keyGen++;
    this.key = { ...this.key, readbacks: 0 };
    this.photoTarget = null;
  }

  /** Photo-mode state for sidecars and tests: rule, print fit, shadow luminance, frame percentiles. */
  photoInfo() {
    const s = this.sortedOrtho;
    const [qLo, qHi] = this.C.fitPercentiles;
    return {
      rule: this.photoRule,
      exposure: this.exposure.value,
      fitHi: this.fitHi.value,
      fitLp: this.fitLp.value,
      shadowLum: this.key.ortho,
      lumLo: s.length ? percentileSorted(s, qLo) : NaN,
      lumHi: s.length ? percentileSorted(s, qHi) : NaN,
      flashE: this.flashE,
      target: this.photoTarget ? { ...this.photoTarget } : null,
      reproSigma_w: this.reproSigma_w,
      timeExposure: this.texp ? { subframes: this.texp.n, drawn: this.texp.i } : null,
    };
  }
}

const log2 = (x: N) => (x as N).log2();
