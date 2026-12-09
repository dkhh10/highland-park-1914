import type * as THREE from "three";

/** What a decoded image offers: a size and, for an ImageBitmap, close(). */
export interface SwapImage {
  width: number;
  height: number;
  close?: () => void;
}

/**
 * Puts a decoded image into a texture that may already be on the GPU (progressive lightmaps: the
 * half-resolution file first, the full one after the first view; tier switches re-decode at
 * another scale). three's WebGPURenderer allocates a texture's GPU storage once, at the size of
 * the first image it uploads, and writes later images into that allocation (common/Textures.js:
 * createTexture only while the default texture stands in, then updateTexture); the WebGL2
 * backend's storage is immutable too. A 4096 px atlas written over a 2048 px allocation left
 * only its top-left quarter on the GPU, so every instance sampled the light of whatever lay at
 * half its rect's coordinates. A change of size therefore disposes the GPU texture first; the
 * next draw allocates it at the new size and rebuilds the bind groups that held it.
 */
export function swapTextureImage(t: THREE.Texture, img: SwapImage): void {
  const old = t.image as SwapImage | null;
  if (old && (old.width !== img.width || old.height !== img.height)) t.dispose();
  t.image = img;
  t.needsUpdate = true;
  if (old && old !== img && typeof old.close === "function") old.close();
}
