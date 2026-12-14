// Lens softness and halation blurs of the "1914 photo" pass in four passes (light pass 19, D093
// ruling 3). Same optical model and values as before (photo1914.params.json lensSoftness,
// halation; photo1914.ts); only the implementation changed. Up to light pass 18 the pass used three
// GaussianBlurNodes: the lens blur twice over the scene's RGB (a centre and an edge sigma, each a
// horizontal and a vertical full-resolution pass of 17 fetches, each fed by its own full-resolution
// copy of the AO-weighted scene), a full-resolution halation source pass, and the halation blur at
// half resolution (two passes of 29 fetches). Now:
//
//   1. lens H (full res): both lens kernels at once on the orthochromatic luminance (the blur is
//      linear, so blurring dot(rgb, ortho) equals dot(blurred rgb, ortho)); R = centre, G = edge.
//   2. lens V (full res): both kernels on R and G; B = the halation source at this pixel, computed
//      from the two blurred values exactly as the old source pass did.
//   3. halation H (half res): GaussianBlurNode's own fetches on B (the old pass read a
//      full-resolution source at half-resolution pixel centres; the same reads are kept).
//   4. halation V (half res).
//
// Every lens and halation-V kernel is the old kernel's weight per whole texel, drawn with one
// bilinear fetch per pair of texels (photo1914.kernels.ts; the tests show the two agree).

import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import { HAL_S, LENS_S, blurFetches, blurSteps, halSize, nodeFetches, type Fetches } from "./photo1914.kernels";

type N = any; // TSL node
const { Fn, context, float, passTexture, texture, uniform, uniformArray, uv, vec2, vec4 } = TSL as unknown as Record<string, (...a: any[]) => N>;

const quad = new THREE.QuadMesh(new THREE.NodeMaterial());
let state: unknown;

/** Number of fetches compiled for each kernel; the shaders are rebuilt only when one changes. */
interface Counts {
  c: number;
  e: number;
  h: number;
  hv: number;
}

/** Room for the largest kernel the pass may need (fetches); uniform arrays are sized once. */
const MAX_FETCHES = 64;

export class PhotoBlurNode extends THREE.Node {
  static get type(): string {
    return "PhotoBlurNode";
  }
  private readonly hRT: THREE.RenderTarget;
  private readonly vRT: THREE.RenderTarget;
  private readonly halHRT: THREE.RenderTarget;
  private readonly halVRT: THREE.RenderTarget;
  private readonly mats = { h: new THREE.NodeMaterial(), v: new THREE.NodeMaterial(), hh: new THREE.NodeMaterial(), hv: new THREE.NodeMaterial() };
  private readonly invFull = uniform(new THREE.Vector2(1, 1));
  private readonly invHalf = uniform(new THREE.Vector2(1, 1));
  private readonly arr = {
    cO: uniformArray(new Array(MAX_FETCHES).fill(0), "float"),
    cW: uniformArray(new Array(MAX_FETCHES).fill(0), "float"),
    eO: uniformArray(new Array(MAX_FETCHES).fill(0), "float"),
    eW: uniformArray(new Array(MAX_FETCHES).fill(0), "float"),
    hO: uniformArray(new Array(MAX_FETCHES).fill(0), "float"),
    hW: uniformArray(new Array(MAX_FETCHES).fill(0), "float"),
    vO: uniformArray(new Array(MAX_FETCHES).fill(0), "float"),
    vW: uniformArray(new Array(MAX_FETCHES).fill(0), "float"),
  };
  private counts: Counts | null = null;
  private width = -1;
  private sharedContext: unknown = null;
  private readonly out: N;
  private readonly halOut: N;
  /** Fetches per output pixel of the last frame's kernels (diagnosis, docs/research/light_pass19.md). */
  fetchCounts: Counts = { c: 0, e: 0, h: 0, hv: 0 };

  /**
   * @param src the source texture (the scene colour, or the AO-weighted luminance target)
   * @param lumOf orthochromatic luminance of a fetched source texel (vec4 -> float)
   * @param halSource halation source of a pixel from its blurred centre and edge luminance (uses uv())
   * @param C the pass constants (lens and halation widths, fractions of the width)
   */
  constructor(
    private readonly src: N,
    private readonly lumOf: (t: N) => N,
    private readonly halSource: (lc: N, le: N) => N,
    private readonly C: { lensSigmaCentre_w: number; lensSigmaEdge_w: number; halationRadius_w: number },
  ) {
    super("vec4");
    this.updateBeforeType = THREE.NodeUpdateType.FRAME;
    const rt = (name: string) => {
      const t = new THREE.RenderTarget(1, 1, { depthBuffer: false, type: THREE.HalfFloatType });
      t.texture.name = name;
      return t;
    };
    this.hRT = rt("Photo1914.lensH");
    this.vRT = rt("Photo1914.lensV");
    this.halHRT = rt("Photo1914.halH");
    this.halVRT = rt("Photo1914.halV");
    this.out = passTexture(this as unknown as N, this.vRT.texture);
    this.halOut = passTexture(this as unknown as N, this.halVRT.texture);
  }

  /** R: lens blur with the centre sigma, G: with the edge sigma (orthochromatic luminance, before vignette and exposure). */
  getTextureNode(): N {
    return this.out;
  }
  /** R: the blurred halation source (half resolution, bilinear upsample when sampled). */
  getHalationNode(): N {
    return this.halOut;
  }

  private kernels(W: number): { c: Fetches; e: Fetches; h: Fetches; hv: Fetches } {
    const s = blurSteps(W, this.C);
    return { c: blurFetches(LENS_S, s.lensC), e: blurFetches(LENS_S, s.lensE), h: nodeFetches(HAL_S, s.hal), hv: blurFetches(HAL_S, s.hal) };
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

  private build(n: Counts): void {
    const A = this.arr;
    const src = this.src;
    const lum = (u: N) => this.lumOf(src.sample(u));
    const hTex = texture(this.hRT.texture, uv());
    const vTex = texture(this.vRT.texture, uv());
    const hhTex = texture(this.halHRT.texture, uv());
    const m = this.mats as Record<string, N>;
    m.h.contextNode = context(this.sharedContext);
    m.h.fragmentNode = Fn(() => vec4(this.axis(n.c, A.cO, A.cW, this.invFull, [1, 0], lum), this.axis(n.e, A.eO, A.eW, this.invFull, [1, 0], lum), 0, 1))();
    m.v.fragmentNode = Fn(() => {
      const lc = this.axis(n.c, A.cO, A.cW, this.invFull, [0, 1], (u: N) => hTex.sample(u).r).toVar();
      const le = this.axis(n.e, A.eO, A.eW, this.invFull, [0, 1], (u: N) => hTex.sample(u).g).toVar();
      return vec4(lc, le, this.halSource(lc, le), 1);
    })();
    m.hh.fragmentNode = Fn(() => vec4(this.axis(n.h, A.hO, A.hW, this.invHalf, [1, 0], (u: N) => vTex.sample(u).b), 0, 0, 1))();
    m.hv.fragmentNode = Fn(() => vec4(this.axis(n.hv, A.vO, A.vW, this.invHalf, [0, 1], (u: N) => hhTex.sample(u).r), 0, 0, 1))();
    m.h.name = "Photo1914_lensH";
    m.v.name = "Photo1914_lensV";
    m.hh.name = "Photo1914_halH";
    m.hv.name = "Photo1914_halV";
    for (const k of ["h", "v", "hh", "hv"]) m[k].needsUpdate = true;
    this.counts = n;
  }

  private setKernels(W: number): void {
    const K = this.kernels(W);
    const n: Counts = { c: K.c.offsets.length, e: K.e.offsets.length, h: K.h.offsets.length, hv: K.hv.offsets.length };
    if (Math.max(n.c, n.e, n.h, n.hv) > MAX_FETCHES) throw new Error(`photo1914 blur: kernel of ${Math.max(n.c, n.e, n.h, n.hv)} fetches exceeds ${MAX_FETCHES}`);
    const put = (o: N, w: N, f: Fetches) => {
      for (let k = 0; k < MAX_FETCHES; k++) {
        o.array[k] = k < f.offsets.length ? f.offsets[k] : 0;
        w.array[k] = k < f.weights.length ? f.weights[k] : 0;
      }
    };
    const A = this.arr;
    put(A.cO, A.cW, K.c);
    put(A.eO, A.eW, K.e);
    put(A.hO, A.hW, K.h);
    put(A.vO, A.vW, K.hv);
    this.fetchCounts = n;
    const c = this.counts;
    if (!c || c.c !== n.c || c.e !== n.e || c.h !== n.h || c.hv !== n.hv) this.build(n);
  }

  override setup(builder: N): N {
    console.warn('[photo dbg] setup');
    this.sharedContext = builder.getSharedContext();
    const size = builder.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.width = Math.max(1, size.x);
    this.counts = null;
    this.setKernels(this.width);
    return this.out;
  }

  override updateBefore(frame: { renderer: THREE.Renderer | null }): undefined {
    const r = frame.renderer as THREE.WebGPURenderer | null;
    if ((globalThis as any).__pdbg === undefined) { (globalThis as any).__pdbg = 0; }
    if ((globalThis as any).__pdbg++ < 3) console.warn('[photo dbg] updateBefore', !!r);
    if (!r) return;
    const img = (this.src as N).value.image as { width: number; height: number };
    const w = Math.max(1, img.width), h = Math.max(1, img.height);
    if (w !== this.width) {
      this.width = w;
      this.setKernels(w);
    }
    const [hw, hh] = halSize(w, h);
    if (this.hRT.width !== w || this.hRT.height !== h) {
      this.hRT.setSize(w, h);
      this.vRT.setSize(w, h);
    }
    if (this.halHRT.width !== hw || this.halHRT.height !== hh) {
      this.halHRT.setSize(hw, hh);
      this.halVRT.setSize(hw, hh);
    }
    this.invFull.value.set(1 / w, 1 / h);
    this.invHalf.value.set(1 / hw, 1 / hh);
    state = THREE.RendererUtils.resetRendererState(r, state as never);
    const run = (m: THREE.NodeMaterial, t: THREE.RenderTarget, name: string) => {
      quad.material = m;
      quad.name = name;
      r.setRenderTarget(t);
      quad.render(r);
    };
    run(this.mats.h, this.hRT, "Photo1914 lens H");
    run(this.mats.v, this.vRT, "Photo1914 lens V");
    run(this.mats.hh, this.halHRT, "Photo1914 halation H");
    run(this.mats.hv, this.halVRT, "Photo1914 halation V");
    THREE.RendererUtils.restoreRendererState(r, state as never);
  }

  override dispose(): void {
    for (const t of [this.hRT, this.vRT, this.halHRT, this.halVRT]) t.dispose();
    for (const m of Object.values(this.mats)) m.dispose();
    super.dispose();
  }
}
