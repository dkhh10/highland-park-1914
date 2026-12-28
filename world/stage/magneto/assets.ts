// Parts, machines and surfaces of the project's own asset files, with the materials of its library (world/materials/library.json).
import * as THREE from "three/webgpu";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import raw from "../../materials/library.json";
import { loadLibrary, resolveMaterial, standardMaterialOptions } from "../../src/materials/library";

const lib = loadLibrary(raw as never), loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), pictures = new THREE.TextureLoader(), textures = new Map<string, Promise<THREE.Texture>>(), materials = new Map<string, Promise<THREE.Material>>();
function texture(url: string, srgb: boolean, u: number, v: number): Promise<THREE.Texture> {
  const id = `${url} ${u} ${v}`; let t = textures.get(id); if (!t) textures.set(id, (t = pictures.loadAsync(url).then((x) => { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(u, v); x.flipY = false; x.anisotropy = 8; if (srgb) x.colorSpace = THREE.SRGBColorSpace; return x; }))); return t;
}
export function material(url: (p: string) => string, name: string): Promise<THREE.Material> {
  let m = materials.get(name); if (m) return m; m = (async () => {
    const r = resolveMaterial(lib, name); if (!r) { console.warn("no material", name); return new THREE.MeshStandardNodeMaterial({ color: 0x777777 }); }
    if (r.kind === "factor") { const x = new THREE.MeshStandardNodeMaterial(standardMaterialOptions(r) as never); x.name = name; return x; }
    const s = r.slot.id, [albedo, normal, orm] = await Promise.all([texture(url(`tex/${s}.albedo.webp`), true, r.uvScale, r.uvScaleV), texture(url(`tex/${s}.normal.webp`), false, r.uvScale, r.uvScaleV), texture(url(`tex/${s}.orm.webp`), false, r.uvScale, r.uvScaleV)]);
    const { color, ...o } = standardMaterialOptions(r, { albedo, normal, orm }) as { color: number[] }, x = new THREE.MeshStandardNodeMaterial(o as never); x.color.setRGB(color[0], color[1], color[2]); x.aoMap = null; x.name = name; return x;
  })(); materials.set(name, m); return m;
}
export interface Piece { name: string; geo: THREE.BufferGeometry; mat: THREE.Material }
/** The finest level of an asset, every primitive in the asset's own axes. `skip`: children left out. */
export async function pieces(url: (p: string) => string, path: string, skip?: RegExp): Promise<Piece[]> {
  const g = await loader.loadAsync(url(path)); g.scene.updateMatrixWorld(true); const out: Piece[] = [], jobs: Promise<void>[] = [];
  g.scene.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; let n: THREE.Object3D | null = m, name = ""; while (n) { name = `${n.name}|${name}`; n = n.parent; } if (!/_lod0/.test(name) || (skip && skip.test(name + (m.material as THREE.Material).name))) return; const geo = m.geometry.clone(); for (const a of ["position", "normal", "uv", "uv1"]) { const b = geo.getAttribute(a); if (b && !(b.array instanceof Float32Array)) { const f = new Float32Array(b.count * b.itemSize); for (let i = 0; i < b.count; i++) for (let j = 0; j < b.itemSize; j++) f[i * b.itemSize + j] = b.getComponent(i, j); geo.setAttribute(a, new THREE.BufferAttribute(f, b.itemSize)); } } geo.applyMatrix4(m.matrixWorld); if (!geo.getAttribute("uv")) geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(geo.getAttribute("position").count * 2), 2)); jobs.push(material(url, (m.material as THREE.Material).name).then((mat) => { out.push({ name, geo, mat }); })); });
  await Promise.all(jobs); return out;
}
/** Many of one asset. */
export class Many {
  readonly meshes: THREE.InstancedMesh[]; n = 0; private readonly m = new THREE.Matrix4();
  constructor(scene: THREE.Object3D, list: Piece[], readonly most: number) { this.meshes = list.map((p) => { const i = new THREE.InstancedMesh(p.geo, p.mat, most); i.castShadow = i.receiveShadow = true; i.frustumCulled = false; i.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(i); return i; }); }
  begin(): void { this.n = 0; }
  add(x: number, y: number, z: number, yaw = 0, q?: THREE.Quaternion): void { if (this.n >= this.most) return; if (q) this.m.makeRotationFromQuaternion(q); else this.m.makeRotationY(yaw); this.m.setPosition(x, y, z); for (const i of this.meshes) i.setMatrixAt(this.n, this.m); this.n++; }
  end(): void { for (const i of this.meshes) { i.count = this.n; i.instanceMatrix.needsUpdate = true; } }
}
