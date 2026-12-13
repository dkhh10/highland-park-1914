// WebGL2 flip-Y uniform patch (world/src/flipYPatch.ts, frontend performance review): after
// TextureNode.setupUV on a flip-Y (GLSL) builder, the shared flip-Y uniform is updated once per
// render call instead of once per object, and still computes the same value from the texture.
import { describe, expect, it } from "vitest";
import * as THREE from "three/webgpu";
import { texture, uv } from "three/tsl";
import { patchFlipYUniformPerRender } from "../src/flipYPatch";

// Node has no ImageBitmap; three's flip-Y callback tests `instanceof ImageBitmap`.
(globalThis as { ImageBitmap?: unknown }).ImageBitmap ??= class ImageBitmap {};

describe("flip-Y uniform patch (WebGL2 backend)", () => {
  it("installs and turns the per-object update into a per-render one with the same value", () => {
    expect(patchFlipYUniformPerRender()).toBe(true);
    const tex = new THREE.Texture();
    const node = texture(tex) as unknown as { setupUV(b: unknown, uv: unknown): unknown; getBase(): { _flipYUniform: { updateType: string; update(f: unknown): unknown; value: unknown } | null } };
    node.setupUV({ isFlipY: () => true }, uv());
    const u = node.getBase()._flipYUniform;
    expect(u).not.toBeNull();
    expect(u!.updateType).toBe(THREE.NodeUpdateType.RENDER);
    u!.update({});
    expect(u!.value).toBe(false); // a plain texture: no flip
    const rt = new THREE.RenderTarget(4, 4);
    const n2 = texture(rt.texture) as unknown as typeof node;
    n2.setupUV({ isFlipY: () => true }, uv());
    const u2 = n2.getBase()._flipYUniform!;
    u2.update({});
    expect(u2.value).toBe(true); // a render-target texture flips, as before
  });

  it("leaves non-flip-Y (WGSL) builders without the uniform", () => {
    const node = texture(new THREE.Texture()) as unknown as { setupUV(b: unknown, uv: unknown): unknown; getBase(): { _flipYUniform: unknown } };
    node.setupUV({ isFlipY: () => false }, uv());
    expect(node.getBase()._flipYUniform).toBeNull();
  });
});
