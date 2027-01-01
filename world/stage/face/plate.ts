// The one near look into the man's face (scene "caught", D630). Hundreds of men who move at once cannot have skin, lashes and a beard of single hairs; for three seconds one man can:
// he was drawn beforehand, picture by picture, from the same invented head, the same place and the same eye as in the hall (world/blender/stage/face), and lies here over the live hall, whose
// own drawing of him steps aside. Nothing of the plant is in it: no work, no time, no number. Where the file or the pipeline is missing, the man of the hall stands there as before.
import * as THREE from "three/webgpu";

/** What the last pass of the pipeline needs: how much of it shows, the picture, and where it lies: left, top, width, height, in heights of the whole picture at the eye's own angle, from the middle. */
export interface FaceLook { on: number; tex: THREE.Texture; rect: THREE.Vector4 }
interface Head { fps: number; count: number; rect: [number, number, number, number]; sizes: number[] }
/** Pictures made ready ahead of the one that shows: a third of a second. */
const AHEAD = 10;

export class FacePlate {
  private head: Head | null = null; private parts: Blob[] = []; private readonly ring = new Map<number, ImageBitmap | Promise<void>>(); private at = -1; private loading: Promise<void> | null = null;
  readonly look: FaceLook = { on: 0, tex: new THREE.Texture(), rect: new THREE.Vector4(0, 0, 1, 1) };
  constructor(private readonly url: string, private readonly missing: (what: string) => void) { const t = this.look.tex; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.premultiplyAlpha = true; t.flipY = false; }
  /** Loads the file and the first pictures; again costs nothing. */
  ready(): Promise<void> {
    return (this.loading ??= (async () => {
      const r = await fetch(this.url); if (!r.ok) throw new Error(`no file ${this.url}`);
      const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as Head; let o = 4 + n;
      this.parts = h.sizes.map((s) => { const q = new Blob([b.slice(o, o + s)], { type: "image/webp" }); o += s; return q; }); this.look.rect.set(...h.rect); this.head = h; await this.fill(0);
    })().catch((e: Error) => { this.missing(`face: ${e.message}`); }));
  }
  private fill(i: number): Promise<unknown> {
    const wait: Promise<void>[] = []; for (const [k, p] of this.ring) if ((k < i || k > i + AHEAD) && !(p instanceof Promise)) { if (k !== this.at) p.close(); this.ring.delete(k); }
    for (let k = i; k < Math.min(i + AHEAD, this.head!.count); k++) { const p = this.ring.get(k); if (!p) { const q = createImageBitmap(this.parts[k], { premultiplyAlpha: "premultiply", colorSpaceConversion: "none" }).then((m) => { this.ring.set(k, m); }, () => { this.ring.delete(k); }); this.ring.set(k, q); wait.push(q); } else if (p instanceof Promise) wait.push(p); }
    return Promise.all(wait);
  }
  private index(s: number): number { return Math.max(0, Math.min(this.head!.count - 1, Math.floor(s * this.head!.fps + 1e-3))); }
  /** For films made picture by picture: until the picture of this second is there. */
  async need(s: number): Promise<void> { await this.ready(); if (this.head) await this.fill(this.index(s)); }
  /** Second `s` of the scene shows; null: another scene. True when he is drawn here, and not by the hall. */
  show(s: number | null): boolean {
    if (s === null || !this.head) { if (this.at >= 0 && this.head) { this.at = -1; void this.fill(0); } this.look.on = 0; return false; }
    const i = this.index(s); void this.fill(i); let k = i; while (k >= 0 && k > i - AHEAD && !(this.ring.get(k) instanceof ImageBitmap)) k--;
    const p = this.ring.get(k); if (p instanceof ImageBitmap && k !== this.at) { const t = this.look.tex, was = t.image as ImageBitmap | undefined; if (was && (was.width !== p.width || was.height !== p.height)) t.dispose(); t.image = p; t.needsUpdate = true; this.at = k; }
    this.look.on = this.at >= 0 ? 1 : 0; return this.look.on > 0;
  }
}
