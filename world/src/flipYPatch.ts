// WebGL2 flip-Y uniform patch (frontend performance review, D081 item 3); installed by renderer.ts.

import * as THREE from "three/webgpu";

/**
 * WebGL2 backend only (frontend performance review, D081 item 3). On GLSL (flip-Y) backends three
 * r187 gives every texture node a `_flipYUniform` updated per OBJECT (TextureNode.setupUV): its
 * callback (an `instanceof ImageBitmap` test and the texture's flags) runs for every textured
 * material of every draw of every pass, every frame. A CPU profile of the WebGL2 medium tour put
 * it near the top of the main thread's self time (the callback, its wrapper and the `image`
 * getter), on a frame whose main-thread work is about 13 ms of the 16.7 ms period. Its value
 * depends on the texture alone (`baseNode.value`), not on the object, so updating it once per
 * render call gives the same value to every draw: the uniform stays in its group and is uploaded
 * with the object's uniforms as before; only the callback runs once per pass instead of once per
 * draw. Same pixels; the WebGPU backend has no flip-Y uniform and is not touched.
 * Relies on three r187 internals (TextureNode.setupUV, `_flipYUniform`); if they are missing,
 * nothing changes.
 */
let flipYPatched = false;
export function patchFlipYUniformPerRender(): boolean {
  if (flipYPatched) return true;
  const proto = (THREE as unknown as { TextureNode?: { prototype: { setupUV?: (b: unknown, uv: unknown) => unknown; getBase?: () => unknown } } }).TextureNode?.prototype;
  const upd = (THREE as unknown as { NodeUpdateType?: { OBJECT: string; RENDER: string } }).NodeUpdateType;
  if (!proto || typeof proto.setupUV !== "function" || typeof proto.getBase !== "function" || !upd) return false;
  const orig = proto.setupUV;
  proto.setupUV = function (this: { getBase(): { _flipYUniform?: { updateType?: string } | null } }, builder: unknown, uvNode: unknown) {
    const out = orig.call(this, builder, uvNode);
    const u = this.getBase()._flipYUniform;
    if (u && u.updateType === upd.OBJECT) u.updateType = upd.RENDER;
    return out;
  };
  flipYPatched = true;
  return true;
}
