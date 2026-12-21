// The spatial passes of the "1914 photo" pass. Light pass 19 (D093 ruling 3) drew the lens and
// halation blurs in four passes; light pass 29 (D153 ruling 1) withdrew the unsourced lens term
// and put the reproduction blur of the copy (photo1914.params.json reproductionBlur) after the
// print, where the copy acts. Four passes still, plus the vertical reproduction blur inside the
// pipeline's output pass (reproV):
//
//   0. light print 48, lens flare (eighth res): flare D, the flare source box-filtered from the full-resolution
//      exposed value (16 bilinear fetches per coarse texel), then flare H and flare V (photo1914.params.json lensFlare).
//   1. halation H (half res): the halation source of the exposed value, computed at each fetch from
//      the source (the old pass read a full-resolution source at the same positions).
//   2. halation V (half res).
//   3. print (full res): exposed value plus halation plus fraction x (flare V - flare source) through the negative, the paper and the grain
//      (printOf): the printed display value v.
//   4. reproduction H (full res) on v.
//   output (photo1914.ts): reproduction V on pass 4, then the print stage and the print tone.
//
// Every kernel is three's GaussianBlurNode kernel as a weight per whole texel, drawn with one
// bilinear fetch per pair of texels (photo1914.kernels.ts; the tests show the two agree).

import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import { FLARE_S, FLARE_TAPS, HAL_S, REPRO_S, blurFetches, blurSteps, flareSize, flareStep, halSize, nodeFetches, type Fetches } from "./photo1914.kernels";

type N = any; // TSL node
const { Fn, context, float, passTexture, texture, uniform, uniformArray, uv, vec2, vec4 } = TSL as unknown as Record<string, (...a: any[]) => N>;

const quad = new THREE.QuadMesh(new THREE.NodeMaterial());
let state: unknown;

/** Number of fetches compiled for each kernel; the shaders are rebuilt only when one changes. */
interface Counts {
  r: number;
  h: number;
  hv: number;
  /** Light print 48: flare blur fetches per axis (both axes share the kernel). */
  f: number;
}

/** Light print 48: the lens-flare stage (photo1914.params.json lensFlare). */
export interface FlareStage {
  /** Flare source S of an exposed value (capped). */
  source: (y: N) => N;
  fraction: number;
  sigma_w: number;
}

/** Room for the largest kernel the pass may need (fetches); uniform arrays are sized once. */
const MAX_FETCHES = 64;

export class PhotoBlurNode extends THREE.Node {
  static get type(): string {
    return "PhotoBlurNode";
  }
  private readonly printRT: THREE.RenderTarget;
  private readonly reproHRT: THREE.RenderTarget;
  private readonly halHRT: THREE.RenderTarget;
  private readonly halVRT: THREE.RenderTarget;
  private readonly flareDRT: THREE.RenderTarget;
  private readonly flareHRT: THREE.RenderTarget;
  private readonly flareVRT: THREE.RenderTarget;
  private readonly mats = { fd: new THREE.NodeMaterial(), fh: new THREE.NodeMaterial(), fv: new THREE.NodeMaterial(), hh: new THREE.NodeMaterial(), hv: new THREE.NodeMaterial(), p: new THREE.NodeMaterial(), rh: new THREE.NodeMaterial() };
  private readonly invFull = uniform(new THREE.Vector2(1, 1));
  private readonly invHalf = uniform(new THREE.Vector2(1, 1));
  private readonly invEighth = uniform(new THREE.Vector2(1, 1));
  private readonly arr = {
    rO: uniformArray(new Array(MAX_FETCHES).fill(0), "float"),
    rW: uniformArray(new Array(MAX_FETCHES).fill(0), "float"),
    hO: uniformArray(new Array(MAX_FETCHES).fill(0), "float"),
    hW: uniformArray(new Array(MAX_FETCHES).fill(0), "float"),
    vO: uniformArray(new Array(MAX_FETCHES).fill(0), "float"),
    vW: uniformArray(new Array(MAX_FETCHES).fill(0), "float"),
    fO: uniformArray(new Array(MAX_FETCHES).fill(0), "float"),
    fW: uniformArray(new Array(MAX_FETCHES).fill(0), "float"),
  };
  private counts: Counts | null = null;
  private width = -1;
  private sigma_w: number;
  private sharedContext: unknown = null;
  private readonly reproHOut: N;
  /** Fetches per output pixel of the last frame's kernels (diagnosis, docs/research/light_pass19.md). */
  fetchCounts: Counts = { r: 0, h: 0, hv: 0, f: 0 };

  /**
   * @param src the source texture (scene colour or the AO-weighted luminance target)
   * @param exposedAt exposed orthochromatic value at a uv (luminance x vignette x exposure)
   * @param halSource halation source of an exposed value
   * @param printOf printed display value v of an exposed value (with halation), at this pixel (negative, paper, grain)
   * @param C the reproduction blur sigma and the halation radius (fractions of the width)
   */
  constructor(
    private readonly src: N,
    private readonly exposedAt: (u: N) => N,
    private readonly halSource: (y: N) => N,
    private readonly printOf: (y: N) => N,
    private readonly halationStrength: number,
    C: { reproSigma_w: number; halationRadius_w: number },
    private readonly flare: FlareStage,
  ) {
    super("vec4");
    this.updateBeforeType = THREE.NodeUpdateType.FRAME;
    this.sigma_w = C.reproSigma_w;
    this.halRadius_w = C.halationRadius_w;
    const rt = (name: string) => {
      const t = new THREE.RenderTarget(1, 1, { depthBuffer: false, type: THREE.HalfFloatType });
      t.texture.name = name;
      return t;
    };
    this.printRT = rt("Photo1914.print");
    this.reproHRT = rt("Photo1914.reproH");
    this.halHRT = rt("Photo1914.halH");
    this.halVRT = rt("Photo1914.halV");
    this.flareDRT = rt("Photo1914.flareD");
    this.flareHRT = rt("Photo1914.flareH");
    this.flareVRT = rt("Photo1914.flareV");
    this.reproHOut = passTexture(this as unknown as N, this.reproHRT.texture);
  }
  private readonly halRadius_w: number;

  /** R: the printed display value after the horizontal reproduction blur (sample it through reproV). */
  getTextureNode(): N {
    return this.reproHOut;
  }

  /**
   * The vertical reproduction blur at this pixel (the output pass draws it): R of pass 4 blurred
   * along y. The fetch count is the one prepared for the current width and sigma (prepare()).
   */
  reproV(): N {
    const n = this.counts?.r ?? this.kernels(Math.max(1, this.width)).r.offsets.length;
    return this.axis(n, this.arr.rO, this.arr.rW, this.invFull, [0, 1], (u: N) => this.reproHOut.sample(u).r);
  }

  private kernels(W: number): { r: Fetches; h: Fetches; hv: Fetches; f: Fetches } {
    const s = blurSteps(W, { reproSigma_w: this.sigma_w, halationRadius_w: this.halRadius_w });
    return { r: blurFetches(REPRO_S, s.repro), h: nodeFetches(HAL_S, s.hal), hv: blurFetches(HAL_S, s.hal), f: blurFetches(FLARE_S, flareStep(W, this.flare.sigma_w)) };
  }

  /** One axis: sum of weight x fetch(uv + offset x inv x axis), unrolled over n fetches. */
  private axis(n: number, O: N, Wt: N, inv: N, ax: [number, number], fetch: (u: N) => N): N {
    let s: N = float(0);
    for (let k = 0; k < n; k++) {
      const off = vec2(O.element(k).mul(inv.x).mul(ax[0]), O.element(k).mul(inv.y).mul(ax[1]));
      s = s.add(fetch(uv().add(off)).mul(Wt.element(k)));
    }
    return s;
  }

  private buildMaterials(n: Counts): void {
    const A = this.arr;
    const hhTex = texture(this.halHRT.texture, uv());
    const hvTex = texture(this.halVRT.texture, uv());
    const pTex = texture(this.printRT.texture, uv());
    const fdTex = texture(this.flareDRT.texture, uv());
    const fhTex = texture(this.flareHRT.texture, uv());
    const fvTex = texture(this.flareVRT.texture, uv());
    const m = this.mats as Record<string, N>;
    const F = this.flare;
    // Light print 48, flare D: the mean of the flare source over the coarse texel's 8 x 8 full-resolution pixels.
    m.fd.contextNode = context(this.sharedContext);
    m.fd.fragmentNode = Fn(() => {
      let s: N = float(0);
      for (const dy of FLARE_TAPS)
        for (const dx of FLARE_TAPS) s = s.add(F.source(this.exposedAt(uv().add(vec2(this.invFull.x.mul(dx), this.invFull.y.mul(dy))))));
      return vec4(s.div(FLARE_TAPS.length * FLARE_TAPS.length), 0, 0, 1);
    })();
    m.fh.fragmentNode = Fn(() => vec4(this.axis(n.f, A.fO, A.fW, this.invEighth, [1, 0], (u: N) => fdTex.sample(u).r), 0, 0, 1))();
    m.fv.fragmentNode = Fn(() => vec4(this.axis(n.f, A.fO, A.fW, this.invEighth, [0, 1], (u: N) => fhTex.sample(u).r), 0, 0, 1))();
    m.hh.contextNode = context(this.sharedContext);
    m.hh.fragmentNode = Fn(() => vec4(this.axis(n.h, A.hO, A.hW, this.invHalf, [1, 0], (u: N) => this.halSource(this.exposedAt(u))), 0, 0, 1))();
    m.hv.fragmentNode = Fn(() => vec4(this.axis(n.hv, A.vO, A.vW, this.invHalf, [0, 1], (u: N) => hhTex.sample(u).r), 0, 0, 1))();
    m.p.contextNode = context(this.sharedContext);
    m.p.fragmentNode = Fn(() => {
      const e: N = this.exposedAt(uv()).toVar();
      // Light print 48: lens flare, energy-conserving (photo1914ref.ts withFlare): + fraction x (blurred source - own source).
      const fl: N = fvTex.sample(uv()).r.sub(F.source(e)).mul(F.fraction);
      return vec4(this.printOf(e.add(hvTex.sample(uv()).r.mul(this.halationStrength)).add(fl)), 0, 0, 1);
    })();
    m.rh.fragmentNode = Fn(() => vec4(this.axis(n.r, A.rO, A.rW, this.invFull, [1, 0], (u: N) => pTex.sample(u).r), 0, 0, 1))();
    m.fd.name = "Photo1914_flareD";
    m.fh.name = "Photo1914_flareH";
    m.fv.name = "Photo1914_flareV";
    m.hh.name = "Photo1914_halH";
    m.hv.name = "Photo1914_halV";
    m.p.name = "Photo1914_print";
    m.rh.name = "Photo1914_reproH";
    for (const k of ["fd", "fh", "fv", "hh", "hv", "p", "rh"]) m[k].needsUpdate = true;
    this.counts = n;
  }

  /** Writes the kernels for width W; true when a fetch count changed (the shaders must be rebuilt). */
  private setKernels(W: number): boolean {
    const K = this.kernels(W);
    const n: Counts = { r: K.r.offsets.length, h: K.h.offsets.length, hv: K.hv.offsets.length, f: K.f.offsets.length };
    if (Math.max(n.r, n.h, n.hv, n.f) > MAX_FETCHES) throw new Error(`photo1914 blur: kernel of ${Math.max(n.r, n.h, n.hv, n.f)} fetches exceeds ${MAX_FETCHES}`);
    const put = (o: N, w: N, f: Fetches) => {
      for (let k = 0; k < MAX_FETCHES; k++) {
        o.array[k] = k < f.offsets.length ? f.offsets[k] : 0;
        w.array[k] = k < f.weights.length ? f.weights[k] : 0;
      }
    };
    const A = this.arr;
    put(A.rO, A.rW, K.r);
    put(A.hO, A.hW, K.h);
    put(A.vO, A.vW, K.hv);
    put(A.fO, A.fW, K.f);
    this.fetchCounts = n;
    const c = this.counts;
    const changed = !c || c.r !== n.r || c.h !== n.h || c.hv !== n.hv || c.f !== n.f;
    if (changed && this.sharedContext !== null) this.buildMaterials(n);
    else if (changed) this.counts = n;
    return changed;
  }

  /**
   * Before the frame (PostPass.render): the kernels for drawing-buffer width W and the reproduction
   * sigma of the photograph in use. True when the reproduction fetch count changed, so the output
   * pass that draws reproV() must be rebuilt.
   */
  prepare(W: number, reproSigma_w: number): boolean {
    const r0 = this.counts?.r ?? -1;
    if (W !== this.width || reproSigma_w !== this.sigma_w) {
      this.width = W;
      this.sigma_w = reproSigma_w;
      this.setKernels(W);
    }
    return (this.counts?.r ?? -1) !== r0;
  }

  override setup(builder: N): N {
    this.sharedContext = builder.getSharedContext();
    // The width prepare() set (PostPass.render, before the pipeline is drawn), else the drawing buffer's.
    if (this.width < 0) this.width = Math.max(1, builder.renderer.getDrawingBufferSize(new THREE.Vector2()).x);
    this.counts = null;
    this.setKernels(this.width);
    return this.reproHOut;
  }

  override updateBefore(frame: { renderer: THREE.Renderer | null }): undefined {
    const r = frame.renderer as THREE.WebGPURenderer | null;
    if (!r) return;
    const img = (this.src as N).value.image as { width: number; height: number };
    const w = Math.max(1, img.width), h = Math.max(1, img.height);
    if (w !== this.width) {
      this.width = w;
      this.setKernels(w);
    }
    const [hw, hh] = halSize(w, h);
    if (this.printRT.width !== w || this.printRT.height !== h) {
      this.printRT.setSize(w, h);
      this.reproHRT.setSize(w, h);
    }
    if (this.halHRT.width !== hw || this.halHRT.height !== hh) {
      this.halHRT.setSize(hw, hh);
      this.halVRT.setSize(hw, hh);
    }
    this.invFull.value.set(1 / w, 1 / h);
    this.invHalf.value.set(1 / hw, 1 / hh);
    const [fw, fh] = flareSize(w, h);
    if (this.flareDRT.width !== fw || this.flareDRT.height !== fh) {
      this.flareDRT.setSize(fw, fh);
      this.flareHRT.setSize(fw, fh);
      this.flareVRT.setSize(fw, fh);
    }
    this.invEighth.value.set(1 / fw, 1 / fh);
    state = THREE.RendererUtils.resetRendererState(r, state as never);
    const run = (m: THREE.NodeMaterial, t: THREE.RenderTarget, name: string) => {
      quad.material = m;
      quad.name = name;
      r.setRenderTarget(t);
      quad.render(r);
    };
    run(this.mats.fd, this.flareDRT, "Photo1914 flare D");
    run(this.mats.fh, this.flareHRT, "Photo1914 flare H");
    run(this.mats.fv, this.flareVRT, "Photo1914 flare V");
    run(this.mats.hh, this.halHRT, "Photo1914 halation H");
    run(this.mats.hv, this.halVRT, "Photo1914 halation V");
    run(this.mats.p, this.printRT, "Photo1914 print");
    run(this.mats.rh, this.reproHRT, "Photo1914 reproduction H");
    THREE.RendererUtils.restoreRendererState(r, state as never);
  }

  override dispose(): void {
    for (const t of [this.printRT, this.reproHRT, this.halHRT, this.halVRT, this.flareDRT, this.flareHRT, this.flareVRT]) t.dispose();
    for (const m of Object.values(this.mats)) m.dispose();
    super.dispose();
  }
}
