// TSL twin of glassView.ts paneEOverPi (light pass 7, goal 2): E/pi on the far side of a pane,
// from the plant's buildings. Evaluated per vertex (vertexStage) for both sides of the pane; the
// fragment picks the side away from the camera. Panes are small quads (sash) or 20 ft tile strips,
// so per-vertex evaluation keeps the cost off the fragment shader (frame budget, checklist 6).
// Keep the arithmetic a mirror of glassView.ts; world/test/glassView.test.ts checks the CPU side.

import * as THREE from "three/webgpu";
import { Fn, Loop as LoopT, atan, cameraPosition, cos, dot, float, int, max, min, normalWorldGeometry, positionWorld, select, sin, uniformArray, vec2, vec3, vertexStage } from "three/tsl";
import type { SkySpec } from "./sky";
import type { GlassViewSpec } from "./glassView";

type N = any; // TSL nodes are loosely typed
const Loop = LoopT as N; // named loop variables (LoopNode `name`) are not in the typings

const FT = 0.3048;

/** Elevation integral of one azimuth sector; mirror of glassView.ts sectorIntegral. */
function sectorIntegralNode(a: N, b: N, h: N, c0: number, c1: number, ext: number): N {
  const d = atan(b, a);
  const L0 = max(0, d.sub(Math.PI / 2));
  const H0 = min(Math.PI / 2, d.add(Math.PI / 2));
  const F = (el: N, k0: number, k1: number) => {
    const c = cos(el), sn = sin(el);
    return a.mul(k0).mul(el.div(2).add(sin(el.mul(2)).div(4)))
      .sub(a.mul(k1).mul(c.mul(c).mul(c)).div(3))
      .add(b.mul(k0).mul(sn.mul(sn)).div(2))
      .add(b.mul(k1).mul(sn.mul(sn).mul(sn)).div(3));
  };
  const lo1 = max(h, L0), hi1 = H0;
  const sky = select(hi1.greaterThan(lo1), F(hi1, c0, c1).sub(F(lo1, c0, c1)), 0);
  const lo2 = L0, hi2 = min(h, H0);
  const blk = select(hi2.greaterThan(lo2), F(hi2, ext, 0).sub(F(lo2, ext, 0)), 0);
  return sky.add(blk);
}

/**
 * E/pi on the far side of the pane, relative to the overcast zenith (the bake's unit), for the
 * current fragment. A float node.
 */
export function glassFarENode(sky: SkySpec, s: GlassViewSpec): N {
  const nb = s.boxes.length;
  const rect: N = uniformArray(s.boxes.map((b) => new THREE.Vector4(b.X[0], b.X[1], b.Y[0], b.Y[1])), "vec4");
  const top: N = uniformArray(s.boxes.map((b) => b.top_ft), "float");
  const isSaw: N = uniformArray(s.boxes.map((b) => (b.sawBlock ? 1 : 0)), "float");
  const sawBlocks = s.boxes.filter((b) => b.sawBlock);
  const K = s.azimuths, dphi = (2 * Math.PI) / K;
  const Lz = sky.zenithRadiance, r = sky.horizonRatio;
  const tanSlope = Math.tan((s.saw.slope_deg * Math.PI) / 180);

  const eFar: N = Fn(([p, n]: [N, N]) => {
    const q = p.add(n.mul(s.offset_ft)).toVar();
    const inside = float(0).toVar();
    const saw = vec2(0, 0).toVar();
    for (const b of sawBlocks) {
      const f = b.sawBlock!.face;
      const inB = q.x.greaterThanEqual(b.X[0]).and(q.x.lessThanEqual(b.X[1])).and(q.y.greaterThanEqual(b.Y[0])).and(q.y.lessThanEqual(b.Y[1]))
        .and(p.z.greaterThanEqual(s.saw.valley_ft - 1)).and(p.z.lessThanEqual(s.saw.ridge_ft + 1));
      const c = n.x.mul(f[0]).add(n.y.mul(f[1]));
      inside.assign(select(inB.and(c.lessThan(-s.sawCos)), 1, inside));
      saw.assign(select(inB.and(c.greaterThan(s.sawCos)), vec2(f[0], f[1]), saw));
    }
    const sawOn = dot(saw, saw).greaterThan(0.5);
    Loop({ start: int(0), end: int(nb), type: "int", name: "gb" }, ({ gb }: { gb: N }) => {
      const R = rect.element(gb);
      const tp = select(sawOn.and(isSaw.element(gb).greaterThan(0.5)), float(s.saw.valley_ft), top.element(gb));
      const inB = q.x.greaterThan(R.x).and(q.x.lessThan(R.y)).and(q.y.greaterThan(R.z)).and(q.y.lessThan(R.w)).and(q.z.lessThan(tp));
      inside.assign(select(inB, 1, inside));
    });
    const e = float(0).toVar();
    Loop({ start: int(0), end: int(K), type: "int", name: "ga" }, ({ ga }: { ga: N }) => {
      const phi = float(ga).add(0.5).mul(dphi);
      const aX = cos(phi), aY = sin(phi);
      // slab entry; 1/a with a guard as in slabEntry
      const ix = select(aX.abs().lessThan(1e-9), float(1e9), float(1).div(aX));
      const iy = select(aY.abs().lessThan(1e-9), float(1e9), float(1).div(aY));
      const T = float(0).toVar();
      Loop({ start: int(0), end: int(nb), type: "int", name: "gc" }, ({ gc }: { gc: N }) => {
        const R = rect.element(gc);
        const tx0 = R.x.sub(q.x).mul(ix), tx1 = R.y.sub(q.x).mul(ix);
        const ty0 = R.z.sub(q.y).mul(iy), ty1 = R.w.sub(q.y).mul(iy);
        const tin = max(min(tx0, tx1), min(ty0, ty1));
        const tout = min(max(tx0, tx1), max(ty0, ty1));
        const tp = select(sawOn.and(isSaw.element(gc).greaterThan(0.5)), float(s.saw.valley_ft), top.element(gc));
        const hit = tout.greaterThanEqual(tin).and(tin.greaterThan(0));
        T.assign(select(hit, max(T, tp.sub(q.z).div(max(tin, 1e-6))), T));
      });
      const c = aX.mul(saw.x).add(aY.mul(saw.y));
      const dPerp = p.z.sub(s.saw.valley_ft).div(tanSlope).add(s.saw.ridgeRun_ft);
      T.assign(select(sawOn.and(c.greaterThan(0)), max(T, float(s.saw.ridge_ft).sub(q.z).mul(c).div(dPerp)), T));
      const h = atan(max(T, 0));
      e.addAssign(sectorIntegralNode(aX.mul(n.x).add(aY.mul(n.y)), n.z, h, r * Lz, (1 - r) * Lz, s.exterior));
    });
    // below the horizon: the ground, or for a sawtooth pane the neighbouring tooth's roof (light pass 37, glassView.ts)
    const below = select(sawOn, float(s.exterior), float(sky.groundRadiance));
    const open = e.mul(dphi / Math.PI).add(below.mul(float(1).sub(n.z)).div(2));
    return select(inside.greaterThan(0.5), float(s.interior), open);
  });

  // plant feet and plant axes from the world frame (x = X ft * 0.3048, y = Z, z = -Y)
  const pP = vec3(positionWorld.x.div(FT), positionWorld.z.negate().div(FT), positionWorld.y.div(FT));
  const nW = normalWorldGeometry;
  const nP = vec3(nW.x, nW.z.negate(), nW.y);
  const ePlus = vertexStage(eFar(pP, nP));
  const eMinus = vertexStage(eFar(pP, nP.negate()));
  // the far side is the one away from the camera
  const camSide = dot(cameraPosition.sub(positionWorld), normalWorldGeometry);
  return select(camSide.greaterThan(0), eMinus, ePlus);
}

/**
 * Light pass 38 (item 3): what the straight-through share of a sawtooth pane shows, for the current fragment and the
 * camera's line of sight through it, relative to the overcast zenith. vec2(on, L): on = 1 for a pane of a roof block's
 * sawtooth glazing seen from inside (looking out through its face), else 0 (the caller keeps E/pi there). Below the
 * next tooth's ridge the line of sight meets that tooth's roof (radiance roofL: its albedo x E/pi on its slope); above
 * it, the overcast sky in that direction (the r + (1 - r) sin(el) model of glassFarENode). The path trace's glass
 * (light_pass.py build_glass) sends the same share straight through (Transparent, weight 1 - map alpha): broken panes
 * (alpha 0) at grazing view from the floor show the next roof, not the sky (W02, docs/research/light_pass38.md).
 */
export function glassStraightNode(sky: SkySpec, s: GlassViewSpec, roofL: number): N {
  const sawBlocks = s.boxes.filter((b) => b.sawBlock);
  const tanSlope = Math.tan((s.saw.slope_deg * Math.PI) / 180);
  const Lz = sky.zenithRadiance, r = sky.horizonRatio;
  const f: N = Fn(() => {
  const p = vec3(positionWorld.x.div(FT), positionWorld.z.negate().div(FT), positionWorld.y.div(FT));
  const dW = positionWorld.sub(cameraPosition).normalize();
  const d = vec3(dW.x, dW.z.negate(), dW.y);
  const nW = normalWorldGeometry;
  const n = vec3(nW.x, nW.z.negate(), nW.y);
  const face = vec2(0, 0).toVar();
  for (const b of sawBlocks) {
    const fc = b.sawBlock!.face;
    const inB = p.x.greaterThanEqual(b.X[0]).and(p.x.lessThanEqual(b.X[1])).and(p.y.greaterThanEqual(b.Y[0])).and(p.y.lessThanEqual(b.Y[1]))
      .and(p.z.greaterThanEqual(s.saw.valley_ft - 1)).and(p.z.lessThanEqual(s.saw.ridge_ft + 1));
    const c = n.x.mul(fc[0]).add(n.y.mul(fc[1])).abs();
    face.assign(select(inB.and(c.greaterThan(s.sawCos)), vec2(fc[0], fc[1]), face));
  }
  const h = d.x.mul(face.x).add(d.y.mul(face.y)); // horizontal run along the glazing direction per unit ray
  const on = dot(face, face).greaterThan(0.5).and(h.greaterThan(1e-4));
  const dPerp = p.z.sub(s.saw.valley_ft).div(tanSlope).add(s.saw.ridgeRun_ft);
  const roof = d.z.mul(dPerp).lessThan(float(s.saw.ridge_ft).sub(p.z).mul(h));
  const skyL = max(d.z, 0).mul((1 - r) * Lz).add(r * Lz);
  return vec2(select(on, 1, 0), select(roof, float(roofL), skyL));
  });
  return f();
}
