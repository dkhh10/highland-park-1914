// Crowd r39 (D235 ruling 3, "faces like hard-lit masks"): a wrap-lighting term on the crowd's skin, a standard real-time
// approximation of subsurface scattering (Green 2004, "Real-Time Approximations to Subsurface Scattering", GPU Gems
// ch. 16: diffuse = max(0, (N.L + w) / (1 + w))). Light scattered under the skin reaches past the geometric
// terminator, so the lit-to-shadow edge on a face is soft, not the hard line of a Lambert surface.
//
// SKIN_WRAP is an `estimate` (sources.md crowd-r39.skinWrap; S382, S383): Green gives the form, not a value for skin; 0.25 is
// chosen so the extra light past the terminator stays within N.L > -0.25 (about 14 deg of wrap), the order of the
// terminator softening of pre-integrated skin shading at face curvature (Penner and Borshukov 2011, "Pre-Integrated
// Skin Shading", GPU Pro 2). Not from any matched plate. Scalar (no hue shift, D227 tone rules stand).
//
// Only the direct diffuse of the skin changes: the term is masked by the material's skin node (1 on head and hand skin,
// 0 on cloth, eyes and hair); specular, indirect light and every other material are unchanged.
import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";

export const SKIN_WRAP = 0.25;

/** CPU reference of the wrapped diffuse factor (for tests): max(0, (ndl + w) / (1 + w)). */
export function wrapDiffuse(ndl: number, w = SKIN_WRAP): number {
  return Math.max(0, (ndl + w) / (1 + w));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const T = TSL as any;

/** PhysicalLightingModel plus the wrap term on the masked (skin) fragments. */
export class SkinWrapLightingModel extends THREE.PhysicalLightingModel {
  constructor(private readonly skinMask: N, private readonly wrap = SKIN_WRAP) {
    super();
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  override direct(input: any, builder: any): void {
    super.direct(input, builder);
    const { lightDirection, lightColor, reflectedLight } = input;
    const ndl: N = T.normalView.dot(lightDirection);
    const wrapped: N = ndl.add(this.wrap).div(1 + this.wrap).clamp(0, 1);
    const extra: N = wrapped.sub(ndl.clamp(0, 1)).max(0);
    reflectedLight.directDiffuse.addAssign(extra.mul(lightColor).mul(T.BRDF_Lambert({ diffuseColor: T.diffuseContribution })).mul(this.skinMask));
  }
}
