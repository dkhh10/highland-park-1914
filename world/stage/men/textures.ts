// Maps of one man. The three head/arm maps have row 0 at v = 1, the outfit maps at v = 0.
import * as THREE from "three/webgpu";
import type { ManTextures } from "./manMaterial";
const urls = import.meta.glob("../../../assets/stage/men/*.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
let url = (n: string): string => { const k = Object.keys(urls).find((u) => u.endsWith("/" + n)); if (!k) throw new Error("missing " + n); return urls[k]; };
/** The stage serves the maps itself (StageContext.assetUrl); the test scene takes them through vite. */
export function mapsFrom(f: (name: string) => string): void { url = f; }
const L = new THREE.TextureLoader();
async function map(n: string, srgb: boolean, flip: boolean): Promise<THREE.Texture> { const t = await L.loadAsync(url(n)); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = flip; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }
let fab: Promise<THREE.DataArrayTexture> | null = null;
function fabrics(): Promise<THREE.DataArrayTexture> { return (fab ??= (async () => { const b = await createImageBitmap(await (await fetch(url("fabrics.webp"))).blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" }); const c = new OffscreenCanvas(b.width, b.height).getContext("2d")!; c.drawImage(b, 0, 0); const n = b.width, d = b.height / n, t = new THREE.DataArrayTexture(new Uint8Array(c.getImageData(0, 0, n, b.height).data.buffer), n, n, d); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t; })()); }
export async function loadManTextures(m: string): Promise<ManTextures> {
  const [head, headN, arm, armN, mac, mac2, f] = await Promise.all([map(`head_${m}_col.webp`, true, true), map(`head_${m}_nrm.webp`, false, true), map(`arm_${m}_col.webp`, true, true), map(`arm_${m}_nrm.webp`, false, true), map(`outfit_${m}_mac.webp`, false, false), map(`outfit_${m}_mac2.webp`, false, false), fabrics()]); return { head, headN, arm, armN, mac, mac2, fabrics: f };
}
