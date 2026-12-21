// Crowd r39 (D234 r3): per-man view culling of the far (instanced, bone-texture skinned) crowd.
//
// Before r39 crowd.ts drew every far man every frame, wherever he stood; the far-field layer (mach-farfield,
// D234) alone added about 350 k triangles to every view. A far man is now drawn only when his bounding sphere
// touches the view frustum. The sphere is fixed per man (no per-frame skinning on the CPU): centred
// FAR_CULL_CENTRE_Y_M above his root, radius FAR_CULL_RADIUS_M. The radius is measured, not guessed:
// world/tools/crowd_cull_bound.ts skins every lod2 vertex of every body by every row of its bone texture
// (every frame of every clip and posture variant) and reports the largest distance from the centre
// (measured r39: 1.31 m, b2 in place.small_part.magnet.h27; b1-b5 1.24-1.31 m), plus FAR_CULL_TOOL_M for a tool or part in the hand and the stance turn.
//
// Culling is a draw decision only. It reads the camera, never the simulation; the man's clip, look row,
// variant, who-check entry and occluder spheres are computed exactly as before. A man who holds a carried
// unit (D021) is never culled: the unit's drawn-once check (Crowd.stats.carryDrawn, tools/fe_checks/
// carry_edges.ts) counts the unit in his hands.
import * as THREE from "three/webgpu";

/** Height of the cull sphere's centre above the man's root (m). */
export const FAR_CULL_CENTRE_Y_M = 0.9;
/** Margin for a tool or small part in the hand and for the stance turn about the work point (m, estimate: a 12 in wrench and 0.03 m of stance). */
export const FAR_CULL_TOOL_M = 0.35;
/** Radius of the cull sphere (m): the measured body reach (crowd_cull_bound.ts) plus FAR_CULL_TOOL_M, rounded up. */
export const FAR_CULL_RADIUS_M = 1.7;

const sphere = new THREE.Sphere();

/** True when a far man standing at `pos` (root, m) can show in the view of `frustum`. */
export function farManInView(frustum: THREE.Frustum, pos: readonly [number, number, number]): boolean {
  sphere.center.set(pos[0], pos[1] + FAR_CULL_CENTRE_Y_M, pos[2]);
  sphere.radius = FAR_CULL_RADIUS_M;
  return frustum.intersectsSphere(sphere);
}

/** The draw decision for a man who is not drawn near: false = skip his far instance (and his far tool) this frame. */
export function drawFarMan(inView: boolean, holdsCarriedUnit: boolean): boolean {
  return inView || holdsCarriedUnit;
}

/** The view frustum of a camera (world matrices updated by the caller). */
export function cameraFrustum(camera: THREE.Camera, out = new THREE.Frustum()): THREE.Frustum {
  const m = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  return out.setFromProjectionMatrix(m, (camera as THREE.Camera & { coordinateSystem?: number }).coordinateSystem as never);
}
