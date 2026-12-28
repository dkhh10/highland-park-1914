// A short piece of the magneto line in its two states (?state=A|B): the test of hands on small parts. Runs by itself in the browser; tools/magneto_shot.ts
// asks it for single pictures at given times. What is shown is a function of time only, read off the simulation when the page opens.
import * as THREE from "three/webgpu";
import { bloom } from "three/examples/jsm/tsl/display/BloomNode.js";
import { ao } from "three/examples/jsm/tsl/display/GTAONode.js";
import { mrt, normalView, output, pass, vec4 } from "three/tsl";
import type { ParamTable } from "../../../sim/src/index";
import { loadCrowd } from "../men/index";
import { Crew } from "./crew";
import { FIRST, MEN, SECONDS } from "./plan";
import { Shop } from "./jobs";
import { type V } from "./hand";
import { type State } from "./plan";
import { room } from "./room";
import { Stuff } from "./stuff";
import { record } from "./timeline";

const q = new URLSearchParams(location.search), state = (q.get("state") ?? "A") as State, W = Number(q.get("w") ?? innerWidth), H = Number(q.get("h") ?? innerHeight), url = (p: string): string => `/files/${p}`;
const scenarios = import.meta.glob("../../../sim/scenarios/magneto_[AB].json", { import: "default" }), tables = import.meta.glob("../../../sim/params/*.json", { import: "default" });
const scenario = (await scenarios[`../../../sim/scenarios/magneto_${state}.json`]()) as { paramTables: string[] }, params = await Promise.all(scenario.paramTables.map(async (f) => ({ ...((await tables[`../../../sim/params/${f}`]()) as ParamTable), file: f })));
const FROM = { A: 7.4, B: 27.6 }, LONG = { A: 10.6, B: 14 }[state];
const shop = new Shop(state, record(state, scenario, params, FIRST[state], MEN, SECONDS));

const renderer = new THREE.WebGPURenderer({ antialias: false }); renderer.setPixelRatio(Number(q.get("ss") ?? Math.min(2, devicePixelRatio))); renderer.setSize(W, H); renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = Number(q.get("exp") ?? 1.1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; document.body.appendChild(renderer.domElement); await renderer.init();
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, W / H, 0.05, 80);
await room(scene, renderer, url, state, shop);
const stuff = await Stuff.load(scene, url, state, shop), crowd = await loadCrowd(url, 1); scene.add(crowd.group);
crowd.group.children[1].layers.set(0); (crowd.group.children[1] as any).material.colorWrite = false; (crowd.group.children[1] as any).material.depthWrite = false;
const crew = new Crew(crowd, shop, state), men = crew.men;
const pose = (t: number): void => { crew.pose(t, cam.position); stuff.show(t, men.map((m) => m.solved)); };
// the picture: colour with shade in the corners (between fingers and parts)
const post = new THREE.RenderPipeline(renderer), beauty = pass(scene, cam, { samples: 4 }); beauty.setMRT(mrt({ output, normal: normalView })); const shade = ao(beauty.getTextureNode("depth"), beauty.getTextureNode("normal"), cam); shade.radius.value = 0.09; shade.thickness.value = 0.4; shade.distanceExponent.value = 1.4; const plain = q.get("ao") === "0"; const lit: any = plain ? beauty.getTextureNode() : (beauty.getTextureNode() as any).mul(vec4(shade.getTextureNode().r.mul(0.75).add(0.25).xxx, 1)); post.outputNode = lit.add(bloom(lit, 0.03, 0.2, 1.0));

/** The shots: from this moment (s) on, beside man k (from 0; along the line from his place, height, across), eye, target, field of view. Fixed cameras and cuts: a man on the visitor's side of the
 *  line hides the work from the front, a cap hides it from above, so each job is seen from three quarters (D395). */
interface Shot { t: number; k: number; eye: V; at: V; fov: number }
const SHOTS: Record<State, Shot[]> = {
  A: [{ t: 7.4, k: 2, eye: [1.0, 1.45, 1.75], at: [-0.2, 0.85, -0.1], fov: 44 }, { t: 9.3, k: 1, eye: [0.6, 1.2, 1.0], at: [0, 0.86, 0.08], fov: 40 }, { t: 13.4, k: 4, eye: [0.62, 1.12, 0.95], at: [0, 0.9, 0.1], fov: 38 }],
  B: [{ t: 27.6, k: 2, eye: [-1.6, 1.8, 0.85], at: [0.4, 0.95, -0.35], fov: 50 }, { t: 29.8, k: 2, eye: [0.7, 1.5, 1.05], at: [0, 1.2, -0.1], fov: 48 }, { t: 34.2, k: 4, eye: [-0.8, 1.5, 1.05], at: [0, 1.25, -0.05], fov: 46 }],
};
const LOOK = { at: (t: number): { eye: V; at: V; fov: number } => { const l = SHOTS[state], s = [...l].reverse().find((x) => x.t <= t + 1e-6) ?? l[0], x = shop.x[s.k]; return { eye: [x + s.eye[0], s.eye[1], s.eye[2]], at: [x + s.at[0], s.at[1], s.at[2]], fov: s.fov }; } };
const look = (e: V, a: V, fov: number): void => { cam.position.set(...e); cam.lookAt(...a); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
const api: any = { state, shop, stuff, crowd, scene, renderer, men, cam, from: FROM[state], long: LONG, memory: () => renderer.info.memory, ready: false };
api.shot = async (t: number, eye?: V, to?: V, fov?: number) => { const way = LOOK.at(t); look(eye ?? way.eye, to ?? way.at, fov ?? way.fov); pose(t); post.render(); await (renderer.backend as any).device?.queue.onSubmittedWorkDone(); };
await api.shot(FROM[state]); api.ready = true; (window as any).__mag = api;
if (!q.has("still")) { const t0 = performance.now(); renderer.setAnimationLoop(() => { const t = FROM[state] + (((performance.now() - t0) / 1000) % LONG), way = LOOK.at(t); look(way.eye, way.at, way.fov); pose(t); post.render(); }); addEventListener("resize", () => { renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; }); }
