// Half-resolution depth for the high tier's GTAO (photo1914.ts PostPass.aoFactor).
//
// Measured (scorer/ui/perf_passes.ts, uncapped, 2560x1440, round 06 build): three's GTAONode at
// half resolution read the FULL-resolution scene depth (depth32, MSAA resolve) for its 36 horizon
// taps and the normal reconstruction. With the 0.8 m radius of shop_se.json the taps of a near
// fragment spread over hundreds of pixels, and the pass was bound by texture-cache misses: 9.2 ms
// mean per frame with GTAO against without, 4.1 ms of it going away at a 0.2 m radius. The AO is
// computed at half resolution anyway (ambientOcclusion.high.resolution "half"), so its depth source
// is now a half-resolution copy (the nearest of each 2 x 2 block, by textureGather): a quarter of
// the texels, the same AO resolution, radius, samples and intensity as the data.
//
// The AO then comes back to full resolution with a depth-aware ("bilateral") 4-tap upsample
// (ambientOcclusion.high.denoise): bilinear weights times a depth-similarity weight, so an AO texel
// of the background does not bleed onto a man's silhouette in front of it (and the reverse).

import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";

type N = any; // TSL node
// The TSL declarations do not cover these call shapes (textureSize of a pass texture, gather); untyped view.
const { Fn, abs, float, floor, fract, max, passTexture, perspectiveDepthToViewZ, screenUV, textureSize, uniform, uv, vec2 } = TSL as unknown as Record<string, (...a: any[]) => N> & { screenUV: N };

const quad = new THREE.QuadMesh(new THREE.NodeMaterial());
let state: unknown;

/** Renders the nearest depth of each 2 x 2 block of `depth` into a half-size float target each frame. */
export class HalfDepthNode extends THREE.Node {
  static get type(): string {
    return "HalfDepthNode";
  }
  readonly target: THREE.RenderTarget;
  private readonly material = new THREE.NodeMaterial();
  private readonly out: N;

  constructor(private readonly depth: N) {
    super("vec4");
    this.updateBeforeType = THREE.NodeUpdateType.FRAME;
    this.target = new THREE.RenderTarget(1, 1, { depthBuffer: false, type: THREE.FloatType, format: THREE.RedFormat });
    this.target.texture.minFilter = this.target.texture.magFilter = THREE.NearestFilter;
    this.target.texture.generateMipmaps = false;
    this.target.texture.name = "HalfDepth";
    this.out = passTexture(this as unknown as N, this.target.texture);
  }

  getTextureNode(): N {
    return this.out;
  }

  override setup(): N {
    const g = (this.depth as N).gather().sample(uv());
    // Nearest of the four (standard depth: smaller is nearer).
    (this.material as unknown as { fragmentNode: N }).fragmentNode = Fn(() => g.x.min(g.y).min(g.z.min(g.w)))();
    this.material.name = "HalfDepth";
    this.material.needsUpdate = true;
    return this.out;
  }

  override updateBefore(frame: { renderer: THREE.Renderer | null }): undefined {
    const r = frame.renderer as THREE.WebGPURenderer | null;
    if (!r) return;
    state = THREE.RendererUtils.resetRendererState(r, state as never);
    const img = (this.depth as N).value.image as { width: number; height: number };
    const w = Math.max(1, Math.round(img.width * 0.5));
    const h = Math.max(1, Math.round(img.height * 0.5));
    if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h);
    quad.material = this.material;
    quad.name = "HalfDepth";
    r.setRenderTarget(this.target);
    quad.render(r);
    THREE.RendererUtils.restoreRendererState(r, state as never);
  }

  override dispose(): void {
    this.target.dispose();
    this.material.dispose();
  }
}

/**
 * Depth-aware upsample of a half-resolution AO texture (r channel) to the full-resolution
 * fragment: the 4 nearest AO texels with bilinear weights x 1 / (eps + relative view-depth
 * difference), from the half depth the AO was computed on against the full-resolution depth.
 */
export function bilateralAO(aoTex: N, halfDepth: N, fullDepth: N, camera: THREE.PerspectiveCamera | THREE.Camera): N {
  const near = uniform(0.1).onRenderUpdate(() => (camera as THREE.PerspectiveCamera).near ?? 0.1);
  const far = uniform(1000).onRenderUpdate(() => (camera as THREE.PerspectiveCamera).far ?? 1000);
  const viewZ = (d: N) => perspectiveDepthToViewZ(d, near, far).negate();
  return Fn(() => {
    const size = vec2(textureSize(halfDepth, 0));
    const p = screenUV.mul(size).sub(0.5);
    const i0 = floor(p);
    const f = fract(p);
    const zc = viewZ(fullDepth.sample(screenUV).r);
    let sum: N = float(0);
    let wsum: N = float(0);
    for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      const c = i0.add(vec2(ox, oy)).add(0.5).div(size);
      const wb = (ox ? f.x : f.x.oneMinus()).mul(oy ? f.y : f.y.oneMinus());
      const zk = viewZ(halfDepth.sample(c).r);
      // Relative depth difference: 5 % of the distance weighs a texel down 10 x.
      const wd = float(1).div(float(0.005).add(abs(zk.sub(zc)).div(max(zc, 1e-3))));
      const w = wb.mul(wd).add(1e-6);
      sum = sum.add(aoTex.sample(c).r.mul(w));
      wsum = wsum.add(w);
    }
    return sum.div(wsum);
  })();
}
