// Maps of the crowd as texture arrays: one layer per outfit, head or pair of arms. Pictures are drawn to the layer size
// here, so a file may be larger or smaller. Head and arm maps have row 0 at v = 1, outfit maps at v = 0.
import * as THREE from "three/webgpu";
import type { CrowdTextures } from "./crowdMaterial";

type Url = (name: string) => string;
async function picture(url: string): Promise<ImageBitmap> { const r = await fetch(url); if (!r.ok) throw new Error(`men: no map ${url}`); return createImageBitmap(await r.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" }); }

async function array(urls: string[], w: number, h: number, srgb: boolean, flip: boolean): Promise<THREE.DataArrayTexture> {
  const data = new Uint8Array(w * h * 4 * urls.length), c = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true })!; c.imageSmoothingQuality = "high";
  for (let i = 0; i < urls.length; i++) { const b = await picture(urls[i]); c.setTransform(1, 0, 0, flip ? -1 : 1, 0, flip ? h : 0); c.drawImage(b, 0, 0, w, h); b.close(); data.set(c.getImageData(0, 0, w, h).data, w * h * 4 * i); }
  return finish(new THREE.DataArrayTexture(data, w, h, urls.length), srgb);
}
function finish(t: THREE.DataArrayTexture, srgb: boolean): THREE.DataArrayTexture { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; }
/** The fabrics tile and come as one strip of squares. */
async function fabrics(url: string): Promise<THREE.DataArrayTexture> {
  const b = await picture(url), n = b.width, d = b.height / n, c = new OffscreenCanvas(n, b.height).getContext("2d")!; c.drawImage(b, 0, 0);
  const t = finish(new THREE.DataArrayTexture(new Uint8Array(c.getImageData(0, 0, n, b.height).data.buffer), n, n, d), false); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
/** outfits, skins (heads) and arms: names of the map layers in the order the part headers count them. */
export async function loadCrowdTextures(url: Url, outfits: string[], heads: string[], arms: string[]): Promise<CrowdTextures> {
  const f = (kind: string, l: string[], what: string) => l.map((m) => url(`${kind}_${m}_${what}.webp`));
  const [head, headN, arm, armN, mac, mac2, fab] = await Promise.all([
    array(f("head", heads, "col"), 1024, 512, true, true), array(f("head", heads, "nrm"), 1024, 512, false, true), array(f("arm", arms, "col"), 512, 512, true, true), array(f("arm", arms, "nrm"), 512, 512, false, true),
    array(f("outfit", outfits, "mac"), 1024, 1024, false, false), array(f("outfit", outfits, "mac2"), 512, 512, false, false), fabrics(url("fabrics.webp"))]);
  return { head, headN, arm, armN, mac, mac2, fabrics: fab };
}
