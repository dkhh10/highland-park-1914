// The kitchen table by itself in the browser: /table/ plays both parts in turn; ?still waits to be asked (window.__table.shot(part, second)), as tools/table_shot.ts does.
import * as THREE from "three/webgpu";
import { Table, TABLE_SECONDS, type TablePart } from "./index";

const q = new URLSearchParams(location.search), renderer = new THREE.WebGPURenderer({ antialias: false }); renderer.setPixelRatio(Number(q.get("ss") ?? Math.min(2, devicePixelRatio))); renderer.setSize(innerWidth, innerHeight); document.body.appendChild(renderer.domElement); await renderer.init();
const table = new Table((p) => `/files/${p}`); await table.ready(renderer);
const shot = async (part: TablePart, s: number): Promise<void> => { table.show(part, s, innerWidth / innerHeight); table.draw(renderer); await (renderer.backend as any).device?.queue.onSubmittedWorkDone(); };
(window as any).__table = { table, shot, renderer, seconds: TABLE_SECONDS, weight: table.weight };
if (!q.has("still")) { const t0 = performance.now(), all = TABLE_SECONDS.opening + TABLE_SECONDS.end; renderer.setAnimationLoop(() => { const t = ((performance.now() - t0) / 1000) % all, first = t < TABLE_SECONDS.opening; table.show(first ? "opening" : "end", first ? t : t - TABLE_SECONDS.opening, innerWidth / innerHeight); table.draw(renderer); }); addEventListener("resize", () => renderer.setSize(innerWidth, innerHeight)); }
