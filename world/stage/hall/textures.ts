// Loads the scanned layers (one opaque WebP per layer: albedo, normal.xy + roughness, height + cavity)
// into two texture arrays, so the whole hall runs on one set of bindings.

import * as THREE from "three/webgpu";
import type { LayerInfo } from "./constants";

export interface LayerTextures {
  /** rgb albedo (sRGB), a height or paint mask */
  albedo: THREE.DataArrayTexture;
  /** r, g normal.xy, b roughness, a cavity */
  normal: THREE.DataArrayTexture;
  layers: LayerInfo[];
}

async function pixels(url: string, w: number, h: number): Promise<Uint8ClampedArray> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const bmp = await createImageBitmap(await res.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  const c = new OffscreenCanvas(w, h);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return g.getImageData(0, 0, w, h).data;
}

async function layersOf(files: string[], layers: LayerInfo[], srcPx: number, px: number, anisotropy: number): Promise<LayerTextures> {
  const n = files.length, S = px * px * 4;
  const A = new Uint8Array(S * n), N = new Uint8Array(S * n);
  await Promise.all(files.map(async (f, i) => {
    const d = await pixels(f, px, px * 2.5);
    const o1 = px * px * 4, o2 = px * px * 8, half = px / 2;
    for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
      // glTF-style v: flip rows so that v grows upwards
      const s = ((px - 1 - y) * px + x) * 4, t = i * S + (y * px + x) * 4;
      const hs = o2 + (Math.min(half - 1, (px - 1 - y) >> 1) * px + x) * 4;
      A[t] = d[s]; A[t + 1] = d[s + 1]; A[t + 2] = d[s + 2]; A[t + 3] = d[hs];
      N[t] = d[o1 + s]; N[t + 1] = d[o1 + s + 1]; N[t + 2] = d[o1 + s + 2]; N[t + 3] = d[hs + 1];
    }
  }));
  const mk = (data: Uint8Array, srgb: boolean) => {
    const t = new THREE.DataArrayTexture(data as Uint8Array<ArrayBuffer>, px, px, n);
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true; t.anisotropy = anisotropy;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { albedo: mk(A, true), normal: mk(N, false), layers };
}

async function plainOf(url: string, opts: { srgb?: boolean; repeat?: boolean; aniso?: number; flipY?: boolean }): Promise<THREE.Texture> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const bmp = await createImageBitmap(await res.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none", imageOrientation: opts.flipY ? "flipY" : "none" });
  const t = new THREE.Texture(bmp);
  t.flipY = false;
  t.wrapS = t.wrapT = opts.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
  t.anisotropy = opts.aniso ?? 1;
  t.colorSpace = opts.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Two places have the same surfaces (hall, magneto room): each file is loaded and kept once. */
const layered = new Map<string, Promise<LayerTextures>>(), plain = new Map<string, Promise<THREE.Texture>>();
export function loadLayers(files: string[], layers: LayerInfo[], srcPx: number, px: number, anisotropy: number): Promise<LayerTextures> { const k = `${files[0]} ${files.length} ${px}`; let t = layered.get(k); if (!t) layered.set(k, (t = layersOf(files, layers, srcPx, px, anisotropy))); return t; }
export function loadPlain(url: string, opts: { srgb?: boolean; repeat?: boolean; aniso?: number; flipY?: boolean }): Promise<THREE.Texture> { const k = `${url} ${JSON.stringify(opts)}`; let t = plain.get(k); if (!t) plain.set(k, (t = plainOf(url, opts))); return t; }

/** Two grey pictures of the same size as red and green of one texture: a light map with a second layer needs no texture more. */
export async function twoGreys(red: string, green: string): Promise<THREE.Texture> {
  const [a, b] = await Promise.all([red, green].map(async (u) => {
    const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); const m = await createImageBitmap(await r.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" }), c = new OffscreenCanvas(m.width, m.height).getContext("2d", { willReadFrequently: true })!; c.drawImage(m, 0, 0); return c.getImageData(0, 0, m.width, m.height);
  })), d = new Uint8Array(a.width * a.height * 2); for (let i = 0; i < a.width * a.height; i++) { d[i * 2] = a.data[i * 4 + 1]; d[i * 2 + 1] = b.data[i * 4 + 1]; }
  const t = new THREE.DataTexture(d, a.width, a.height, THREE.RGFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
}
