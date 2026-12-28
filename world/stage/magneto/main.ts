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
import { mix, type V } from "./hand";
import { type State } from "./plan";
import { room } from "./room";
import { Stuff } from "./stuff";
import { record } from "./timeline";

const q = new URLSearchParams(location.search), state = (q.get("state") ?? "A") as State, W = Number(q.get("w") ?? innerWidth), H = Number(q.get("h") ?? innerHeight), url = (p: string): string => `/files/${p}`;
const scenarios = import.meta.glob("../../../sim/scenarios/magneto_[AB].json", { import: "default" }), tables = import.meta.glob("../../../sim/params/*.json", { import: "default" });
const scenario = (await scenarios[`../../../sim/scenarios/magneto_${state}.json`]()) as { paramTables: string[] }, params = await Promise.all(scenario.paramTables.map(async (f) => ({ ...((await tables[`../../../sim/params/${f}`]()) as ParamTable), file: f })));
const FROM = { A: 6, B: 27.6 }, LONG = 14;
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

/** Way of the camera: moment (s), eye, what it looks at, field of view. */
const WAY: Record<State, [number, V, V][]> = { A: [[6, [-0.62, 1.36, 1.72], [-0.6, 0.84, -0.12]], [11.5, [-0.62, 1.34, 1.6], [-0.6, 0.84, -0.12]], [17.5, [0.95, 1.34, 1.6], [0.95, 0.88, -0.12]], [20, [0.95, 1.34, 1.6], [0.95, 0.88, -0.12]]], B: [[27.6, [4.95, 1.62, 1.75], [5.05, 1.02, -0.1]], [33, [5.05, 1.6, 1.65], [5.2, 1.02, -0.1]], [40, [5.75, 1.62, 1.85], [6.45, 1.08, -0.05]], [41.6, [5.75, 1.62, 1.85], [6.45, 1.08, -0.05]]] }, FOV = 40;
const LOOK = { at: (t: number): { eye: V; at: V; fov: number } => { const l = WAY[state]; let i = 0; while (i < l.length - 2 && l[i + 1][0] <= t) i++; const a = l[i], b = l[i + 1], u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))), s = u * u * (3 - 2 * u); return { eye: mix(a[1], b[1], s), at: mix(a[2], b[2], s), fov: FOV }; } };
const look = (e: V, a: V, fov: number): void => { cam.position.set(...e); cam.lookAt(...a); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
const api: any = { state, shop, stuff, crowd, scene, renderer, men, cam, from: FROM[state], long: LONG, memory: () => renderer.info.memory, ready: false };
api.shot = async (t: number, eye?: V, to?: V, fov?: number) => { const way = LOOK.at(t); look(eye ?? way.eye, to ?? way.at, fov ?? way.fov); pose(t); post.render(); await (renderer.backend as any).device?.queue.onSubmittedWorkDone(); };
await api.shot(FROM[state]); api.ready = true; (window as any).__mag = api;
if (!q.has("still")) { const t0 = performance.now(); renderer.setAnimationLoop(() => { const t = FROM[state] + (((performance.now() - t0) / 1000) % LONG), way = LOOK.at(t); look(way.eye, way.at, way.fov); pose(t); post.render(); }); addEventListener("resize", () => { renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; }); }
