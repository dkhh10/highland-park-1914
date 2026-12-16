// Light pass 30: the flash shadow's PCF filter without the per-pixel noise.
//
// three r187's PCFShadowFilter (nodes/lighting/ShadowFilterNode.js) takes 5 hardware-compare taps on
// a Vogel disk rotated per screen pixel by interleaved gradient noise (IGN). It is written for a
// temporal resolve; this project has none, so wherever the shadow term lies strictly between 0 and 1
// (a penumbra: the cap brim's shadow on a face, the terminator of a coat) each pixel shows one of a
// handful of rotations of 5 taps, and the result is a fixed screen-space stipple (crowd pass 28,
// R108: a raw row alternating 71/176). This filter takes the same kind of taps on a FIXED disk (no
// per-pixel rotation), enough of them that their bilinear footprints overlap at the radii setFlash
// uses: the penumbra comes out smooth and its width is unchanged (same radius in texels).
//
// Used only by the flash's shadowed spot (lit.ts flashShadow.shadow.filterNode); the key light keeps
// three's filter.

import * as THREE from "three/webgpu";
import { Fn, add, reference, texture, vec2 } from "three/tsl";

/** Tap count of the fixed disk (Vogel spiral, golden angle). */
export const FLASH_PCF_TAPS = 16;

const GOLDEN_ANGLE = 2.399963229728653;

/** Offsets of the fixed disk in units of the radius (Vogel: r_i = sqrt((i + 0.5) / n), theta_i = i x golden angle). */
export function flashPcfOffsets(n = FLASH_PCF_TAPS): [number, number][] {
  const o: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt((i + 0.5) / n);
    const t = i * GOLDEN_ANGLE;
    o.push([r * Math.cos(t), r * Math.sin(t)]);
  }
  return o;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any; // TSL node

/**
 * A shadow filter node for LightShadow.filterNode: same inputs as three's PCFShadowFilter, mean of
 * FLASH_PCF_TAPS hardware-compare taps on the fixed disk scaled by shadow.radius texels.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const FlashPCFShadowFilter = Fn(({ depthTexture, shadowCoord, shadow, depthLayer }: any) => {
  const mapSize = reference("mapSize", "vec2", shadow);
  const radius = reference("radius", "float", shadow);
  const step = radius.mul(vec2(1).div(mapSize));
  const taps: N[] = [];
  for (const [x, y] of flashPcfOffsets()) {
    let d: N = texture(depthTexture as THREE.Texture, (shadowCoord.xy as N).add(vec2(x, y).mul(step)));
    if ((depthTexture as { isArrayTexture?: boolean }).isArrayTexture) d = d.depth(depthLayer);
    taps.push(d.compare(shadowCoord.z));
  }
  return (add as N)(...taps).mul(1 / taps.length);
});
