// Build-time table of what the background layer's and the dressing's assets are made of, served as the
// virtual module "virtual:hp-standins" (fe-first-view-5mb, D121 ruling 2).
//
// Why: both layers follow the first view (World.FIRST_VIEW_GATE "bg", "dress"), so their files are not
// among the first view's downloads; but their render states (node materials, pipelines) must still be
// built behind the loading screen, not in frames the visitor sees (D102). world/src/standIn.ts builds,
// from this table, stand-in assets with the same node tree, LOD names, materials and vertex layout as
// each file (one triangle per primitive), and the world warms them during pre-show. Read from the files
// themselves (the GLB's JSON chunk only: no geometry is decoded), so the table cannot go stale.
//
// Per asset: the scene's root nodes; nodes [name, mesh index or -1, children, extras flags]; meshes
// [name, extras flags, primitives [attribute signature indices, material index, mode]]; materials
// [name, doubleSided]; the bounding box from the manifest. Attribute signatures are shared:
// "SEMANTIC,itemSize,componentType,normalized,byteStride".

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";

interface Gltf {
  scene?: number;
  scenes: { nodes?: number[] }[];
  nodes: { name?: string; mesh?: number; children?: number[]; extras?: Record<string, unknown> }[];
  meshes: { name?: string; extras?: Record<string, unknown>; primitives: { attributes: Record<string, number>; material?: number; mode?: number }[] }[];
  materials?: { name?: string; doubleSided?: boolean }[];
  accessors: { type: string; componentType: number; normalized?: boolean; bufferView?: number }[];
  bufferViews: { byteStride?: number }[];
}

const ITEM: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

/** The JSON chunk of a .glb (first chunk, type JSON). */
export function glbJson(buf: Buffer): Gltf {
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error("not a glb");
  const len = buf.readUInt32LE(12);
  if (buf.readUInt32LE(16) !== 0x4e4f534a) throw new Error("first chunk is not JSON");
  return JSON.parse(buf.subarray(20, 20 + len).toString("utf8")) as Gltf;
}

/** Flags of extras that assets.ts split() reads (pick, fill, spin); spin keeps its axis. */
function flags(x: Record<string, unknown> | undefined): Record<string, unknown> | 0 {
  if (!x) return 0;
  const o: Record<string, unknown> = {};
  if (x.pick) o.pick = true;
  if (x.fill) o.fill = true;
  if (x.spin && typeof x.spin === "object") o.spin = { axis_gltf: (x.spin as { axis_gltf?: unknown }).axis_gltf ?? [0, 0, 1] };
  return Object.keys(o).length ? o : 0;
}

export interface StandInTable {
  sigs: string[];
  assets: Record<string, {
    roots: number[];
    nodes: [string, number, number[], Record<string, unknown> | 0][];
    meshes: [string, Record<string, unknown> | 0, [number[], number, number][]][];
    mats: [string, boolean][];
    bbox: [number[], number[]] | null;
  }>;
}

export function standInTable(repo: string, ids: Iterable<string>): StandInTable {
  const manifest = JSON.parse(readFileSync(resolve(repo, "assets", "manifest.json"), "utf8")) as { assets: { id: string; file: string; bbox_m?: { min: number[]; max: number[] } | number[] }[] };
  const byId = new Map(manifest.assets.map((a) => [a.id, a]));
  const sigs: string[] = [];
  const sigIdx = new Map<string, number>();
  const sig = (s: string) => {
    let i = sigIdx.get(s);
    if (i === undefined) sigIdx.set(s, (i = sigs.push(s) - 1));
    return i;
  };
  const assets: StandInTable["assets"] = {};
  for (const id of [...new Set(ids)].sort()) {
    const e = byId.get(id);
    if (!e || !e.file.endsWith(".glb")) continue;
    const g = glbJson(readFileSync(resolve(repo, e.file)));
    const b = e.bbox_m;
    const bbox: [number[], number[]] | null = !b ? null : Array.isArray(b) ? [b.slice(0, 3), b.slice(3, 6)] : [b.min, b.max];
    assets[id] = {
      roots: g.scenes[g.scene ?? 0]?.nodes ?? [],
      nodes: g.nodes.map((n) => [n.name ?? "", n.mesh ?? -1, n.children ?? [], flags(n.extras)]),
      meshes: g.meshes.map((m) => [
        m.name ?? "",
        flags(m.extras),
        m.primitives.map((p) => [
          Object.entries(p.attributes)
            .map(([sem, ai]) => {
              const a = g.accessors[ai];
              const stride = a.bufferView !== undefined ? g.bufferViews[a.bufferView]?.byteStride ?? 0 : 0;
              return sig(`${sem},${ITEM[a.type] ?? 1},${a.componentType},${a.normalized ? 1 : 0},${stride}`);
            })
            .sort((x, y) => x - y),
          p.material ?? -1,
          p.mode ?? 4,
        ]),
      ]),
      mats: (g.materials ?? []).map((m) => [m.name ?? "", !!m.doubleSided]),
      bbox,
    };
  }
  return { sigs, assets };
}

/** Asset ids named in the layer files (any manifest id that occurs as a JSON string in them). */
export function idsInLayouts(repo: string, files: string[]): string[] {
  const manifest = JSON.parse(readFileSync(resolve(repo, "assets", "manifest.json"), "utf8")) as { assets: { id: string }[] };
  const known = new Set(manifest.assets.map((a) => a.id));
  const out = new Set<string>();
  for (const f of files) for (const m of readFileSync(f, "utf8").matchAll(/"([a-z]+\.[A-Za-z0-9_.]+)"/g)) if (known.has(m[1])) out.add(m[1]);
  return [...out].sort();
}

export function standInPlugin(repo: string, layoutFiles: string[]): Plugin {
  const id = "virtual:hp-standins";
  const resolved = "\0" + id;
  return {
    name: "hp-standins",
    resolveId(s) {
      return s === id ? resolved : null;
    },
    load(s) {
      if (s !== resolved) return null;
      for (const f of layoutFiles) this.addWatchFile(f);
      this.addWatchFile(resolve(repo, "assets", "manifest.json"));
      return `export default ${JSON.stringify(standInTable(repo, idsInLayouts(repo, layoutFiles)))};\n`;
    },
  };
}
