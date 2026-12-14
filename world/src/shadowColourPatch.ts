// Shadow-pass colour patch (fe-first-draws): fewer and cheaper shadow-pass node builds. Installed by
// renderer.ts on both backends.
//
// three r187 draws every shadow caster with one override material (ShadowPassMaterial) and, for a
// source material that has a colorNode, gives it the colour node `vec4(vec3(0), colorNode.a)`
// (Renderer._getShadowNodes). That puts the source's whole colour graph into the shadow-pass shader:
// the node builder walks and generates all of it (for the lit.ts slot materials: textures, grime,
// macro octaves) and, because three keys node builds by node ids, every source material gets its
// own shadow-pass build (`?diag=pipes`, fe-first-draws baseline: 59 of 178 node builds of a load were
// the shadow pass, "ShadowMaterial", each a build of the full colour graph inside a frame).
//
// The shadow pass writes depth; with PCF (the type set in renderer.ts) its colour attachment is
// never sampled, and the colour's alpha matters only to an alpha test (the override copies the
// source's alphaTest; it does not copy alphaHash or opacity). So for a source material with
// alphaTest 0, not transparent, no castShadowNode, no mask node and no alpha map, the colour node
// changes no depth written: it is dropped (null), and the shadow pass builds the plain depth shader,
// shared by every such material with the same geometry layout, side and position node. The depth
// node and the position node (skinning, vertex animation) are kept as three computes them.
//
// Relies on three r187 internals (Renderer._getShadowNodes, shadowMap.transmitted, shadowMap.type);
// if they are missing, or shadows are VSM or transmitted, nothing changes. `?shadowcolour=keep`
// (diagnosis A/B) leaves three's behaviour.

import * as THREE from "three/webgpu";

interface ShadowNodes {
  colorNode: unknown;
  depthNode: unknown;
  positionNode: unknown;
}

interface MaterialLike {
  alphaTest?: number;
  transparent?: boolean;
  alphaMap?: unknown;
  castShadowNode?: { isNode?: boolean } | null;
  maskNode?: { isNode?: boolean } | null;
  maskShadowNode?: { isNode?: boolean } | null;
}

/** True when the shadow pass's colour node cannot change the depth it writes for this material. */
export function shadowColourIsInert(m: MaterialLike): boolean {
  return (m.alphaTest ?? 0) === 0 && m.transparent !== true && !m.alphaMap && !m.castShadowNode?.isNode && !m.maskNode?.isNode && !m.maskShadowNode?.isNode;
}

/** Counters for the diagnosis tools: shadow draws whose colour node was dropped, and kept. */
export const shadowColourStats = { dropped: 0, kept: 0 };

export function patchShadowColour(renderer: THREE.WebGPURenderer): boolean {
  const r = renderer as unknown as { _getShadowNodes?: (m: unknown) => ShadowNodes; shadowMap: { type: number; transmitted?: boolean }; __hpShadowColour?: boolean };
  if (typeof r._getShadowNodes !== "function" || r.__hpShadowColour) return !!r.__hpShadowColour;
  const orig = r._getShadowNodes.bind(renderer);
  // One stripped copy per three cache entry (three replaces the entry when the material's version changes).
  const stripped = new WeakMap<ShadowNodes, ShadowNodes>();
  r._getShadowNodes = (material: unknown) => {
    const out = orig(material);
    if (out.colorNode === null || r.shadowMap.transmitted === true || r.shadowMap.type === THREE.VSMShadowMap || !shadowColourIsInert(material as MaterialLike)) {
      if (out.colorNode !== null) shadowColourStats.kept++;
      return out;
    }
    let s = stripped.get(out);
    if (!s) stripped.set(out, (s = { colorNode: null, depthNode: out.depthNode, positionNode: out.positionNode }));
    shadowColourStats.dropped++;
    return s;
  };
  r.__hpShadowColour = true;
  return true;
}
