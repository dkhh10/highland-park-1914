// The kitchen table of the letter: a supper nobody has touched, a January evening in 1914 (D518 to D521). The room is IMAGINED: the letter (S437) says only that her husband came home, threw himself down and would not
// eat his supper. What stands in it is plausible for a Detroit worker's home of that winter (S450 to S452), its sizes and its order are `estimate`. Nobody is seen; his cap and his jacket hang on the chair.
//
// It is a still life: Cycles has made one picture of it per state (blender/), and here that picture is thrown from the same eye on the shapes of the things, so that the eye may creep a little and near things move against
// far ones. The things on the table are a layer of their own, for what they hide is seen as well. Alive are the steam and the lamp. The picture is ready as shown: it does not go through the hall's pipeline.
//
// For the story:  ASIDES.table = open("opening") or open("opening", seconds of the scene); ASIDES.table_end = open("end")  (story/aside.ts, D530). Each loads only its own pictures, no decoder is needed. `ready` has drawn it once, unseen; `leave` frees it.
// By itself:      const t = new Table(url); await t.ready(renderer); t.show(part, s, aspect); t.draw(renderer); t.hide().   main.ts shows it so at /table/.
// `opening` begins in the dark, the lamp is turned up (LAMP_UP), and it is then held in full light for as long as is wanted: the story cuts hard out of it. `end`: at LAMP_OUT the lamp goes down by itself, then the last
// light of the window (NIGHT_OUT), and it stays dark. No `dawn` or `dark` of the story is needed. The lower sixth of the picture is dark: two lines of text stand there.
import * as THREE from "three/webgpu";
import { clamp, exp, Fn, float, fract, max, mix, mx_noise_float, pass, positionWorld, screenCoordinate, screenUV, sin, smoothstep, sRGBTransferEOTF, texture, uniform, uv, vec2, vec3, vec4 } from "three/tsl";

export type TablePart = "opening" | "end";
export const TABLE_SECONDS: Record<TablePart, number> = { opening: 13, end: 11 };
/** `opening`: so long the lamp is turned up (s). `end`: when it begins to go down, and in how long; then when the last light of the window goes, and in how long. */
export const LAMP_UP = 1.4, LAMP_OUT = [8.3, 1.4] as const, NIGHT_OUT = [9.7, 1.3] as const;
const DIR = "stage/table/";
/** The files hold the picture as shown to the power of this: more steps for the dark, or bands would be seen on the wall. */
const LIFT = 0.62;
type Three = readonly [number, number, number];
/** The eye goes from the first place to the second, from the eye of the picture made (m: across, up, into the picture), at one pace after a soft start; `look`: how far the point it looks at goes with it (m: across, up, back).
 *  `opening` is a slow push towards the empty chair (D563): PUSH m in TABLE_SECONDS.opening; a scene of another length gives its own seconds to open(). PUSH_MOST was looked at and shows no tear; beyond it the cloth in front grows soft. */
const PUSH = 0.42; export const PUSH_MOST = 0.48;
const WAY: Record<TablePart, { from: Three; to: Three; look: Three }> = { opening: { from: [-0.030, 0.006, -0.055], to: [0.015, 0, PUSH], look: [0.03, 0.02, -0.30] }, end: { from: [0.012, -0.002, 0.030], to: [-0.012, 0.004, -0.050], look: [0, 0, 0] } };
/** Part of the way gone at second s of L: it sets off softly in the first 2 s, and goes on while the scene does. */
const gone = (s: number, L: number): number => { const t = Math.max(0, Math.min(s, L * 1.15)), a = 2; return (t < a ? (t * t) / (2 * a) : t - a / 2) / (L - a / 2); };

interface Part { at: number; points: number; indices: number; wide: 2 | 4; low: [number, number, number]; size: [number, number, number] }
interface Plan { eye: [number, number, number]; to: [number, number, number]; fov: number; aspect: number; margin: number; plate: [number, number, number]; mug: [number, number, number]; flame: [number, number, number]; parts: Part[] }
/** The layers, from far to near: the bare room; his chair with what hangs on it, and the table; what stands on it; the light on the glass chimney of the lamp, which is added to what is seen through it. */
const LAYERS = ["room", "chair", "things", "glass"] as const, GLASS = 3; type Maps = THREE.Texture[];
const soft = (x: number): number => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };

export class Table {
  readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 20);
  /** Bytes loaded, and how long until the first picture could be made (ms). */ readonly weight = { bytes: 0, ms: 0 };
  private plan: Plan | null = null; private loading: Promise<void> | null = null; private post: THREE.RenderPipeline | null = null; private things: { dispose(): void }[] = []; private made: THREE.WebGPURenderer | null = null;
  private maps: Partial<Record<TablePart, Maps>> & { night: Maps } | null = null; private readonly nodes: any[] = [];
  private readonly u = { throwing: uniform(new THREE.Matrix4()), lamp: uniform(0), night: uniform(0), time: uniform(0), steam: uniform(0), flame: uniform(new THREE.Vector2(0.5, 0.5)), glow: uniform(0), aspect: uniform(16 / 9) };
  /** `parts`: what is wanted of it; the pictures of the other part are then not loaded. */ constructor(private readonly url: (path: string) => string, private readonly parts: readonly TablePart[] = ["opening", "end"]) { this.scene.background = new THREE.Color(0, 0, 0); }

  /** Loads and makes everything; the next draw() shows a picture at once. Calling it again costs nothing. */
  ready(renderer: THREE.WebGPURenderer): Promise<void> { return (this.loading ??= this.load(renderer).catch((e) => { this.loading = null; throw e; })); }
  private async file(name: string): Promise<Blob> { const r = await fetch(this.url(DIR + name)); if (!r.ok) throw new Error(`table: ${name} ${r.status}`); const b = await r.blob(); this.weight.bytes += b.size; return b; }
  private async picture(name: string): Promise<THREE.Texture> {
    const t = new THREE.Texture(await createImageBitmap(await this.file(`${name}.webp`), { imageOrientation: "flipY", colorSpaceConversion: "none" })); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; this.things.push(t); return t;
  }
  private async load(renderer: THREE.WebGPURenderer): Promise<void> {
    const t0 = performance.now(); this.weight.bytes = 0;
    const [plan, bin, ...maps] = await Promise.all([this.file("table.json").then((q) => q.text()).then((q) => JSON.parse(q) as Plan), this.file("table.bin").then((q) => q.arrayBuffer()), ...["night", ...this.parts].flatMap((n) => LAYERS.slice(0, n === "night" ? GLASS : 4).map((k) => this.picture(`${n}_${k}`)))] as const) as [Plan, ArrayBuffer, ...THREE.Texture[]];
    this.plan = plan; const of = (i: number): Maps => maps.slice(GLASS + i * 4, GLASS + (i + 1) * 4); this.maps = { night: maps.slice(0, GLASS) }; this.parts.forEach((k, i) => { this.maps![k] = of(i); });
    const from = new THREE.PerspectiveCamera(plan.fov, plan.aspect, 0.1, 20); from.coordinateSystem = THREE.WebGPUCoordinateSystem; from.position.set(...plan.eye); from.lookAt(...plan.to); from.updateMatrixWorld(); from.updateProjectionMatrix(); this.u.throwing.value.multiplyMatrices(from.projectionMatrix, from.matrixWorldInverse);
    plan.parts.forEach((p, i) => this.scene.add(this.shape(bin, p, i)));
    this.steam(plan.plate, 0.17, 0.46, 1, 0); this.steam(plan.mug, 0.06, 0.24, 0.55, 7.3);
    this.grade(renderer); this.show(this.parts[0], 2); this.made = renderer; await renderer.compileAsync(this.scene, this.camera); this.draw(renderer); await (renderer.backend as unknown as { device?: GPUDevice }).device?.queue.onSubmittedWorkDone(); this.weight.ms = performance.now() - t0;
  }
  /** The picture made, thrown on the shapes of one of the LAYERS. */
  private shape(bin: ArrayBuffer, p: Part, layer: number): THREE.Mesh {
    const g = new THREE.BufferGeometry(), q = new Uint16Array(bin, p.at, p.points * 3), v = new Float32Array(q.length); for (let i = 0; i < q.length; i++) v[i] = p.low[i % 3] + (q[i] / 65535) * p.size[i % 3];
    const at = p.at + Math.ceil((p.points * 6) / 4) * 4; g.setAttribute("position", new THREE.BufferAttribute(v, 3)); g.setIndex(new THREE.BufferAttribute(p.wide === 2 ? new Uint16Array(bin, at, p.indices) : new Uint32Array(bin, at, p.indices), 1));
    const m = new THREE.MeshBasicNodeMaterial({ side: layer === GLASS ? THREE.FrontSide : THREE.DoubleSide, fog: false, toneMapped: false, ...(layer === GLASS ? { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } : {}) }), c = this.u.throwing.mul(vec4(positionWorld, 1)), w = c.xy.div(c.w).mul(0.5).add(0.5);
    const lit = texture(this.maps![this.parts[0]]![layer], w), night = layer === GLASS ? null : texture(this.maps!.night[layer], w), back = (t: any): any => sRGBTransferEOTF(t.rgb.pow(vec3(1 / LIFT))); this.nodes.push({ node: lit, layer });
    m.colorNode = night ? back(lit).mul(this.u.lamp).add(back(night).mul(this.u.night)) : back(lit).mul(this.u.lamp); this.things.push(g, m); const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
  }
  /** Steam over something hot: thin veils that rise, turn and tear, lit by the lamp from the side. */
  private steam(at: [number, number, number], width: number, height: number, much: number, seed: number): void {
    const g = new THREE.PlaneGeometry(width * 2, height).translate(0, height / 2, 0), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, toneMapped: false }), t = this.u.time;
    m.colorNode = Fn(() => {
      const p = uv(), y = p.y, x = p.x.sub(0.5).mul(2), rise = t.mul(0.115), q = vec3(x.mul(0.9), y.mul(1.5).sub(rise.mul(1.6)), t.mul(0.05).add(seed));
      const turn = vec2(mx_noise_float(q.mul(1.7)), mx_noise_float(q.mul(1.7).add(vec3(5.2, 1.3, 0)))).mul(y.mul(0.95).add(0.12)), sway = sin(y.mul(4).sub(t.mul(0.55)).add(seed)).mul(0.13).mul(y);
      const X = x.add(turn.x).add(sway), Y = y.sub(rise).add(turn.y.mul(0.28)), veil = (k: number, s: number): any => { const n = mx_noise_float(vec3(X.mul(k), Y.mul(k * 0.62), t.mul(0.07).add(s + seed))); return exp(n.mul(n).mul(-46)); };
      const wisps = veil(2.3, 0).mul(0.6).add(veil(4.1, 9).mul(0.4)).mul(smoothstep(-0.15, 0.45, mx_noise_float(vec3(X.mul(1.3), Y.mul(1.1), t.mul(0.06).add(3 + seed))).add(0.12)));
      const spread = float(0.36).add(y.mul(0.34)), form = exp(x.add(sway).div(spread).pow(2).mul(-2.2)).mul(smoothstep(0, 0.12, y)).mul(float(1).sub(y).pow(1.5)).mul(smoothstep(1, 0.8, max(x, x.negate())));
      const body = wisps.mul(0.85).add(0.12).mul(form);
      return vec3(1, 0.62, 0.30).mul(body).mul(this.u.steam).mul(0.20 * much).mul(mix(1.25, 0.8, p.x));
    })();
    this.things.push(g, m); const o = new THREE.Mesh(g, m); o.position.set(...at); o.onBeforeRender = () => undefined; o.name = "steam"; o.renderOrder = 5; this.scene.add(o);
  }
  /** Light that spreads round the flame in the eye, darker corners and foot, and a little grain, which also hides the steps of the dark. */
  private grade(renderer: THREE.WebGPURenderer): void {
    const post = new THREE.RenderPipeline(renderer), shot = pass(this.scene, this.camera, { samples: 4 }), u = this.u; post.outputNode = Fn(() => {
      const p = screenUV, c = shot.getTextureNode().rgb.toVar(), d = p.sub(u.flame).mul(vec2(u.aspect, 1)), r = d.dot(d);
      c.addAssign(vec3(1, 0.52, 0.18).mul(exp(r.mul(-190)).mul(0.11).add(exp(r.mul(-14)).mul(0.022)).mul(u.glow)));
      const e = p.sub(vec2(0.5, 0.46)).mul(vec2(1, 1.1)); c.mulAssign(clamp(float(1.04).sub(smoothstep(0.12, 0.62, e.dot(e).sqrt().mul(0.86)).mul(0.34)), 0, 1)); c.mulAssign(float(1).sub(smoothstep(0.80, 1.0, p.y).mul(0.55)));
      const n = fract(sin(screenCoordinate.xy.floor().dot(vec2(12.9898, 78.233)).add(fract(u.time.mul(24).floor().mul(0.317)).mul(91.7))).mul(43758.5453)).sub(0.5), k = c.r.add(c.g).add(c.b).div(3); c.addAssign(n.mul(k.sqrt().mul(0.016).add(0.0011))); return vec4(max(c, vec3(0)), 1);
    })(); this.post = post; this.things.push(post);
  }
  /** The picture at second s of this part. `aspect`: of the window; in a high one the plate and the chair stay in the middle and the sides are cut. */
  show(part: TablePart, s: number, aspect = 16 / 9, seconds = TABLE_SECONDS[part]): void {
    const p = this.plan, u = this.u; if (!p) return; const c = this.camera, L = seconds, way = WAY[part], k = gone(s, L), off = way.from.map((v, i) => v + (way.to[i] - v) * k), aim = new THREE.Vector3(...p.to).addScaledVector(new THREE.Vector3(...way.look), k);
    const ahead = new THREE.Vector3(...p.to).sub(new THREE.Vector3(...p.eye)).normalize(), side = new THREE.Vector3(-ahead.z, 0, ahead.x).normalize(); c.position.set(...p.eye).addScaledVector(side, off[0]).addScaledVector(ahead, off[2]); c.position.y += off[1]; c.lookAt(aim);
    // as much as the picture made has at its sides and above
    const high = 2 * Math.atan(Math.tan((p.fov * Math.PI) / 360) / (p.margin * (16 / 9 / p.aspect))), wide = Math.tan(high / 2) * (16 / 9); c.aspect = aspect; c.fov = (2 * Math.atan(Math.min(Math.tan(high / 2) * 1.06, wide / aspect)) * 180) / Math.PI; if (aspect < 16 / 9) c.fov = (high * 180) / Math.PI; c.updateProjectionMatrix(); c.updateMatrixWorld();
    const live = 1 + 0.018 * Math.sin(s * 5.3) * Math.sin(s * 2.1 + 1) + 0.012 * Math.sin(s * 11.7 + 2), up = part === "opening" ? soft((s - 0.15) / (LAMP_UP - 0.15)) : 1 - soft((s - LAMP_OUT[0]) / LAMP_OUT[1]);
    u.lamp.value = up * live; u.night.value = (1 - up) * (part === "opening" ? soft(s / 0.6) : 1 - soft((s - NIGHT_OUT[0]) / NIGHT_OUT[1]));    // the pictures with the lamp hold the window's light too
    u.time.value = s + (part === "opening" ? 20 : 60); u.steam.value = part === "opening" ? up : 0; u.aspect.value = aspect; u.glow.value = up * live * (part === "opening" ? 1 : 0.6);
    const f = new THREE.Vector3(...p.flame).project(c); u.flame.value.set(f.x / 2 + 0.5, 0.5 - f.y / 2); for (const n of this.nodes) n.node.value = this.maps![part]![n.layer]; this.scene.traverse((o) => { if (o.name === "steam") o.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(c.position.x - o.position.x, c.position.z - o.position.z)); });
  }
  /** Makes the picture, on the page itself, or into `target`. The settings of the renderer are left as they were. */
  draw(renderer: THREE.WebGPURenderer, target: THREE.RenderTarget | null = null): void { if (!this.post) return; const tone = renderer.toneMapping, was = renderer.getRenderTarget(), space = renderer.outputColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace; /* the hall's renderer is set to linear, for the hall makes its own curve: in the story the table came out without the last step, dark and orange */ renderer.setRenderTarget(target); this.post.render(); renderer.setRenderTarget(was); renderer.toneMapping = tone; renderer.outputColorSpace = space; }
  /** Gives back what it holds on the graphics chip. */
  hide(): void { for (const t of this.things) t.dispose(); this.things = []; this.nodes.length = 0; this.scene.clear(); this.post = null; this.plan = null; this.maps = null; this.loading = null; this.made = null; }
  get there(): boolean { return this.made !== null; }
}

/** One part as a scene of the story (story/aside.ts, D530), its way spread over `seconds`: `ASIDES.table = open("opening")`, `ASIDES.table_end = open("end")`. */
export const open = (part: TablePart, seconds = TABLE_SECONDS[part]) => async (url: (p: string) => string) => {
  const table = new Table(url, [part]);
  return {
    ready: (pipe: { renderer: THREE.WebGPURenderer }): Promise<void> => table.ready(pipe.renderer),
    picture(pipe: { renderer: THREE.WebGPURenderer }, camera: THREE.PerspectiveCamera, s: number, _dt: number): void { table.show(part, s, camera.aspect, seconds); table.draw(pipe.renderer); },
    leave(_pipe: unknown): void { table.hide(); },
  };
};
