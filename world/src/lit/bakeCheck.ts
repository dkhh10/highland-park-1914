// Does the lightmap file belong to the assets that were loaded? (Platform-free; tested in
// world/test/bakeCheck.test.ts.)
//
// A lightmap texel is addressed through an asset's TEXCOORD_1 (and, for instanced assets, the
// instance order of expandEnvInstances), so a bake made for an older UV2 layout lights the
// wrong texels without any error. The runtime therefore uses a bake only when it can show that
// the bake was made for the shipped files:
//
//  - the bake id (`bakeId`, else `bake.bakeId`, else `bake.id`) is one of the bakes that
//    world/lighting/shop_se.json defines (`bakes[].id`), and equals a manifest entry's
//    `lightmapBakeId` where an entry carries one;
//  - every asset the bake addresses (each key of `instances`, plus the shell asset when the
//    shell atlas is to be used) has a recorded hash, and the hash equals the SHA-256 of the
//    .glb bytes the runtime loaded. Recorded hashes are read from any of
//    `assets[id].sha256`, `assets[id]` (string), `assetHashes[id]`, `inputs.assets[id].sha256`,
//    `inputs.assets[id]` (string), `instances[id].assetSha256`, `atlases.shell.assetSha256`;
//    an optional "sha256:" prefix and letter case are ignored.
//
//  - light pass 45 (D198 gap): the floor mask is a bake input too (the floor's albedo in the bounce
//    of every part), so when the caller passes the loaded mask's hash (`floorMask`), the file must
//    be the one the bake record names (`floorMask.sha256`), and every bake part that reads the
//    floor's albedo must have been baked with that mask (`floorMask.bakedWith[part]` equals
//    `floorMask.pixelSha256`). A stale mask is a stale bake (checkFloorMaskInput).
//  - light pass 46 (D204 ruling 3): the layout is a bake input too. When the caller passes the digest
//    of the placements it lays out (`layout`, lit/layoutDigest.ts), every bake part must have been baked
//    with that layout (`layout.bakedWith[part]`): a placement moved, turned, scaled or re-tagged after
//    the bake makes the bake stale (checkLayoutInput).
//
// Anything else is "rejected": the caller lights everything with the probes, warns on the
// console and reports the reasons in lighting(). The check is all-or-nothing on purpose: the
// atlases are baked together (light bounces between the assets), so a partly stale bake is a
// stale bake.

export interface BakeCheck {
  status: "verified" | "rejected" | "forced";
  bakeId: string | null;
  reasons: string[];
  /** Per baked asset: hash comparison result. */
  assets: Record<string, "match" | "mismatch" | "no-hash" | "not-loaded">;
  /** Optional low-resolution atlas files (first view), by atlas name. */
  lowRes: Record<string, string>;
  /** Light pass 45: the floor mask as a bake input (present when the caller passed its hash). */
  floorMask?: FloorMaskCheck;
  /** Light pass 46: the layout as a bake input (present when the caller passed its digest). */
  layout?: LayoutCheck;
}

export type InputState = "match" | "mismatch" | "no-hash" | "not-loaded";

/** Light pass 46: was every bake part baked with the layout the caller lays out? */
export interface LayoutCheck {
  /** The caller's digest: "match" when every part matches it, "not-loaded" when it could not be computed. */
  digest: InputState;
  /** Per required bake part: `layout.bakedWith[part]` against the caller's digest. */
  parts: Record<string, Exclude<InputState, "not-loaded">>;
  reasons: string[];
}

/** Light pass 45: is the shipped floor mask the one every bake part was baked with? */
export interface FloorMaskCheck {
  /** The loaded file against `floorMask.sha256`. */
  file: InputState;
  /** Per required bake part: `floorMask.bakedWith[part]` against `floorMask.pixelSha256`. */
  parts: Record<string, Exclude<InputState, "not-loaded">>;
  reasons: string[];
}

type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj | null => (x && typeof x === "object" && !Array.isArray(x) ? (x as Obj) : null);
const str = (x: unknown): string | null => (typeof x === "string" && x.length > 0 ? x : null);

export function normHash(h: string | null): string | null {
  if (!h) return null;
  const s = h.trim().toLowerCase().replace(/^sha-?256:/, "");
  return /^[0-9a-f]{64}$/.test(s) ? s : null;
}

export function bakeIdOf(meta: unknown): string | null {
  const m = obj(meta);
  if (!m) return null;
  return str(m.bakeId) ?? str(obj(m.bake)?.bakeId) ?? str(obj(m.bake)?.id);
}

/** The hash a bake recorded for an asset id (null if none). */
export function recordedHash(meta: unknown, id: string): string | null {
  const m = obj(meta);
  if (!m) return null;
  const assets = obj(m.assets);
  const inputs = obj(obj(m.inputs)?.assets);
  const cands: unknown[] = [
    obj(assets?.[id])?.sha256, assets?.[id], obj(m.assetHashes)?.[id], obj(inputs?.[id])?.sha256, inputs?.[id],
    obj(obj(m.instances)?.[id])?.assetSha256,
  ];
  const shell = obj(obj(m.atlases)?.shell);
  if (shell && str(shell.asset) === id) cands.push(shell.assetSha256);
  for (const c of cands) {
    const h = normHash(str(c));
    if (h) return h;
  }
  return null;
}

/** The hash of one record (`{ sha256 }` or a bare string), normalised; null if none. */
export function recordedHashIn(rec: unknown): string | null {
  return normHash(str(obj(rec)?.sha256) ?? str(rec));
}

/** Low-resolution variants of the atlases, if the bake ships any (`fileLow`, `lowFile` or `lowRes.file`). */
export function lowResFiles(meta: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  const at = obj(obj(meta)?.atlases);
  for (const [k, v] of Object.entries(at ?? {})) {
    const a = obj(v);
    const f = str(a?.fileLow) ?? str(a?.lowFile) ?? str(obj(a?.lowRes)?.file);
    if (f) out[k] = f;
  }
  return out;
}

/**
 * The bake parts that read the floor mask (the floor's albedo in their bounce), from the records
 * the bake file holds: atlases floor, shell, inst, bg and floorLine_<state> (part floorline@<state>),
 * the coarse probes (`probes`, part probes) and the line probes (`lineProbes.<state>`, part
 * probes@<state>). Part lineao is ambient occlusion only (geometry, no albedo) and is not required.
 */
export function maskReadingParts(meta: unknown): string[] {
  const m = obj(meta);
  if (!m) return [];
  const out: string[] = [];
  const at = obj(m.atlases) ?? {};
  for (const k of ["floor", "shell", "inst", "bg"]) if (obj(at[k])) out.push(k);
  for (const k of Object.keys(at).sort()) {
    const s = /^floorLine_(\w+)$/.exec(k);
    if (s && obj(at[k])) out.push(`floorline@${s[1]}`);
  }
  if (m.probes) out.push("probes");
  for (const st of Object.keys(obj(m.lineProbes) ?? {}).sort()) out.push(`probes@${st}`);
  return out;
}

/**
 * Light pass 45 (D198 gap): the floor mask against the bake record. `loaded`: SHA-256 of the mask
 * file's bytes as fetched (null: not loaded or not hashable). The file must be the one the record
 * names (`floorMask.sha256`, written by light_finalize.py from the lossless webp it encoded), and
 * every part that reads the mask must record the same mask pixels (`floorMask.bakedWith[part]`,
 * written from each part's fragment, against `floorMask.pixelSha256`). Platform-free: the runtime
 * and the offline check (world/tools/check_bake_inputs.ts) use the same rule.
 */
export function checkFloorMaskInput(meta: unknown, loaded: string | null): FloorMaskCheck {
  return checkMaskRecord(obj(meta)?.floorMask, loaded, maskReadingParts(meta));
}

/**
 * The mask rule on one mask record (`{ sha256, pixelSha256, bakedWith }`) and the parts that must
 * have read it: the shop's (checkFloorMaskInput) and, light pass 46, the John R room's
 * (roomLight.ts checkRoomFloorMask: parts floor, shell, inst, probes).
 */
/**
 * light-rebake53: a room's bake settings without their prose (keys ending in _why..., _src..., _withdrawn..., or
 * "note"), as light_johnr.py bake_settings_record writes them into the bake record. Compared by value, so a changed
 * setting (aoDistance_m, samples, atlas sizes) shows as a stale input while an edited reason does not.
 */
export function bakeSettingsRecord(o: unknown): unknown {
  if (Array.isArray(o)) return o.map(bakeSettingsRecord);
  if (o && typeof o === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(o)) if (!/(_why\w*|_src\w*|_withdrawn\w*|^note)$/.test(k)) out[k] = bakeSettingsRecord(v);
    return out;
  }
  return o;
}

/**
 * light-glazing55 (D238 addendum, check gap): the material inputs of a bake. The bake reads every slot, alias, factor
 * and grime term of world/materials/library.json (light_pass.py bind_materials, build_slot_material, build_glass) and
 * the textures world/materials/gen_textures.py makes from them. The record is library.json without prose (keys src,
 * src*, *_src*, *_why*, *_withdrawn*, note, notes, reason), as canonical JSON (keys sorted), hashed; gen_textures.py
 * is hashed as a file. A change of either marks the bake stale. Prose keys may change freely.
 */
export function materialRecord(o: unknown): unknown {
  if (Array.isArray(o)) return o.map(materialRecord);
  if (o && typeof o === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(o)) if (!/^(src\w*|notes?|reason)$|(_src\w*|_why\w*|_withdrawn\w*)$/.test(k)) out[k] = materialRecord(v);
    return out;
  }
  return o;
}

/** Canonical JSON text (object keys sorted at every level), for hashing. */
export function canonicalJson(o: unknown): string {
  if (Array.isArray(o)) return `[${o.map(canonicalJson).join(',')}]`;
  if (o && typeof o === 'object') return `{${Object.keys(o).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson((o as Record<string, unknown>)[k])}`).join(',')}}`;
  return JSON.stringify(o);
}

/** Deep equality of two JSON values (key order ignored). */
export function jsonEqual(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => jsonEqual(v, b[i]));
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a).sort(), kb = Object.keys(b).sort();
    return jsonEqual(ka, kb) && ka.every((k) => jsonEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
  }
  return a === b;
}

export function checkMaskRecord(record: unknown, loaded: string | null, required: readonly string[]): FloorMaskCheck {
  const fm = obj(record);
  const reasons: string[] = [];
  const want = normHash(str(fm?.sha256));
  const have = normHash(loaded);
  const file: InputState = !want ? "no-hash" : !have ? "not-loaded" : want === have ? "match" : "mismatch";
  if (file === "no-hash") reasons.push("the bake record names no floor-mask hash (floorMask.sha256), so the mask cannot be shown to be the one baked");
  else if (file === "not-loaded") reasons.push("the floor mask was not loaded or not hashable");
  else if (file === "mismatch") reasons.push("the floor mask differs from the one the bake record names (floorMask.sha256): re-bake after a mask change");
  const px = normHash(str(fm?.pixelSha256));
  const bw = obj(fm?.bakedWith) ?? {};
  const parts: FloorMaskCheck["parts"] = {};
  for (const p of required) {
    const h = normHash(str(bw[p]));
    parts[p] = !h || !px ? "no-hash" : h === px ? "match" : "mismatch";
  }
  const bad = (v: string) => Object.entries(parts).filter(([, x]) => x === v).map(([k]) => k);
  if (bad("no-hash").length) reasons.push(`no recorded floor-mask input for bake part(s) ${bad("no-hash").join(", ")}`);
  if (bad("mismatch").length) reasons.push(`bake part(s) ${bad("mismatch").join(", ")} were baked with another floor mask than the shipped one`);
  return { file, parts, reasons };
}

/**
 * Light pass 46: the bake parts whose scene held the layout's placements: every mask-reading part
 * and the line AO (lineao: ambient occlusion of the geometry around the line, so placements matter
 * to it although the mask does not).
 */
export function layoutReadingParts(meta: unknown): string[] {
  const out = maskReadingParts(meta);
  if (obj(meta)?.lineAO) out.push("lineao");
  return out;
}

/**
 * Light pass 46 (D204 ruling 3): the layout against the bake record. `digest`: SHA-256 of the
 * canonical placement list the caller lays out (lit/layoutDigest.ts layoutLines; null: not
 * computed). Every layout-reading part must record that digest (`layout.bakedWith[part]`, written
 * by light_finalize.py from each part's fragment, layout_digest.py). Platform-free: the runtime
 * (envBuild.ts) and world/tools/check_bake_inputs.ts use the same rule.
 */
export function checkLayoutInput(meta: unknown, digest: string | null): LayoutCheck {
  const bw = obj(obj(obj(meta)?.layout)?.bakedWith) ?? {};
  const have = normHash(digest);
  const reasons: string[] = [];
  const parts: LayoutCheck["parts"] = {};
  for (const p of layoutReadingParts(meta)) {
    const h = normHash(str(bw[p]));
    parts[p] = !h ? "no-hash" : !have ? "mismatch" : h === have ? "match" : "mismatch";
  }
  const bad = (v: string) => Object.entries(parts).filter(([, x]) => x === v).map(([k]) => k);
  if (!have) reasons.push("the layout digest of the placed scene was not computed");
  if (bad("no-hash").length) reasons.push(`no recorded layout input for bake part(s) ${bad("no-hash").join(", ")}`);
  if (have && bad("mismatch").length) reasons.push(`bake part(s) ${bad("mismatch").join(", ")} were baked with another layout than the placed one (a placement moved, turned, scaled, re-tagged, added or removed since): re-bake`);
  const digestState: InputState = !have ? "not-loaded" : Object.values(parts).every((v) => v === "match") ? "match" : bad("no-hash").length && !bad("mismatch").length ? "no-hash" : "mismatch";
  return { digest: digestState, parts, reasons };
}

/**
 * Light pass 46: the John R room's floor mask is a bake input too (light_johnr.py: its mean oil sets the
 * floor's albedo in the bounce of every part). The room parts that read it: the atlases present and the probes.
 */
export function roomMaskReadingParts(meta: unknown): string[] {
  const m = obj(meta);
  if (!m) return [];
  const at = obj(m.atlases) ?? {};
  const out = ["floor", "shell", "inst"].filter((k) => obj(at[k]));
  if (m.probes) out.push("probes");
  return out;
}

/**
 * Light pass 46: the floor reflection table (lightmap.json floorRefl, light pass 38) is a derived output of
 * the bake: M is the shipped SH probe specular, T path-traced panoramas of the baked scene. Its record names
 * the inputs it was built from (`floorRefl.inputs`):
 *  - probesSH:   SHA-256 of the SH half floats it was built against (probes.json sh.sha256 = probesSH.sha256);
 *  - specWindow: the SH specular window (probes.json sh.specWindow.sigma) its M used;
 *  - floorMask:  the floor-mask pixels of the panorama scene (floorMask.pixelSha256);
 *  - layout:     the layout digest of the panorama scene (layoutDigest.ts);
 *  - bakeAssets: SHA-256 of the bake record's asset hashes (bakeAssetsText: env and background .glb files).
 * Any input that differs from the current one makes the table stale: the runtime then leaves it off
 * (the floor takes the plain SH probe specular) and reports it; world/tools/check_bake_inputs.ts fails.
 */
export type FloorReflInput = "probesSH" | "specWindow" | "floorMask" | "layout" | "bakeAssets";
export const FLOOR_REFL_INPUTS: readonly FloorReflInput[] = ["probesSH", "specWindow", "floorMask", "layout", "bakeAssets"];

/** The text whose SHA-256 is `floorRefl.inputs.bakeAssets`: one "env|id|sha" or "bg|id|sha" line per recorded asset, sorted. */
export function bakeAssetsText(meta: unknown): string {
  const m = obj(meta);
  const lines: string[] = [];
  for (const [id, r] of Object.entries(obj(m?.assets) ?? {})) lines.push(`env|${id}|${recordedHashIn(r) ?? ""}`);
  for (const [id, r] of Object.entries(obj(obj(m?.background)?.assets) ?? {})) lines.push(`bg|${id}|${recordedHashIn(r) ?? ""}`);
  return lines.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).map((s) => `${s}\n`).join("");
}

/** The SH window as recorded (numbers rounded to 1e-6, joined by commas). */
export const specWindowKey = (w: unknown): string | null => (Array.isArray(w) && w.every((x) => typeof x === "number") ? w.map((x) => String(Math.round((x as number) * 1e6) / 1e6)).join(",") : null);

export interface FloorReflCheck {
  ok: boolean;
  inputs: Partial<Record<FloorReflInput, InputState>>;
  reasons: string[];
}

/** The table's recorded inputs against the current ones; inputs the caller leaves undefined are not checked. */
export function checkFloorReflInputs(meta: unknown, current: Partial<Record<FloorReflInput, string | null>>): FloorReflCheck {
  const fr = obj(obj(meta)?.floorRefl);
  const rec = obj(fr?.inputs) ?? {};
  const inputs: FloorReflCheck["inputs"] = {};
  const reasons: string[] = [];
  if (!fr) return { ok: false, inputs, reasons: ["the bake has no floor reflection table"] };
  for (const k of FLOOR_REFL_INPUTS) {
    if (current[k] === undefined) continue;
    const want = k === "specWindow" ? specWindowKey(rec[k]) : normHash(str(rec[k]));
    const have = k === "specWindow" ? current[k] : normHash(current[k] ?? null);
    inputs[k] = !want ? "no-hash" : !have ? "not-loaded" : want === have ? "match" : "mismatch";
  }
  const bad = (v: string) => Object.entries(inputs).filter(([, x]) => x === v).map(([k]) => k);
  if (bad("no-hash").length) reasons.push(`the floor reflection table records no ${bad("no-hash").join(", ")} input`);
  if (bad("not-loaded").length) reasons.push(`current ${bad("not-loaded").join(", ")} not available for the floor reflection table check`);
  if (bad("mismatch").length) reasons.push(`the floor reflection table was built from another ${bad("mismatch").join(", ")} than the shipped one: regenerate it (renders/dev/light/pass46/scripts)`);
  return { ok: reasons.length === 0, inputs, reasons };
}

export interface BakeCheckInput {
  /** Bake ids the lighting definition knows (world/lighting/shop_se.json bakes[].id). */
  knownBakeIds: string[];
  /** SHA-256 (hex) of each loaded asset's .glb bytes; null when not loaded or not hashable. */
  loaded: Record<string, string | null>;
  /** Shell asset id when the shell atlas would be used (its hash is then required too). */
  shellAsset?: string | null;
  /** Manifest entries' `lightmapBakeId`, where present. */
  manifestBakeIds?: Record<string, string>;
  /** Debug override (URL ?lightmaps=unverified): use the bake anyway, status "forced". */
  force?: boolean;
  /**
   * Light pass 45: SHA-256 of the loaded floor mask file (null: not loaded or not hashable).
   * Omitted (undefined): the mask is not checked (callers that do not load it).
   */
  floorMask?: string | null;
  /**
   * Light pass 46: SHA-256 of the placed layout (lit/layoutDigest.ts; null: not computed).
   * Omitted (undefined): the layout is not checked.
   */
  layout?: string | null;
}

export function checkBake(meta: unknown, inp: BakeCheckInput): BakeCheck {
  const reasons: string[] = [];
  const assets: BakeCheck["assets"] = {};
  const bakeId = bakeIdOf(meta);
  if (!bakeId) reasons.push("the lightmap file names no bake id");
  else if (inp.knownBakeIds.length && !inp.knownBakeIds.includes(bakeId)) reasons.push(`bake id "${bakeId}" is not one of the bakes in world/lighting/shop_se.json (${inp.knownBakeIds.join(", ")})`);
  for (const [id, b] of Object.entries(inp.manifestBakeIds ?? {})) if (bakeId && b !== bakeId) reasons.push(`manifest entry ${id} was lit by bake "${b}", the lightmap file is "${bakeId}"`);
  const ids = [...Object.keys(obj(obj(meta)?.instances) ?? {})];
  if (inp.shellAsset) ids.push(inp.shellAsset);
  let noHash = 0;
  for (const id of ids) {
    const want = recordedHash(meta, id);
    const have = inp.loaded[id] ?? null;
    if (!want) {
      assets[id] = "no-hash";
      noHash++;
    } else if (!have) assets[id] = "not-loaded";
    else assets[id] = want === have ? "match" : "mismatch";
  }
  if (noHash) reasons.push(noHash === ids.length ? "the lightmap file records no asset hashes, so it cannot be shown to match the loaded UV2 layouts" : `no recorded hash for ${noHash} of ${ids.length} baked assets`);
  const mism = Object.entries(assets).filter(([, v]) => v === "mismatch").map(([k]) => k);
  if (mism.length) reasons.push(`baked for other files than the loaded ones: ${mism.join(", ")}`);
  const nl = Object.entries(assets).filter(([, v]) => v === "not-loaded").map(([k]) => k);
  if (nl.length) reasons.push(`not loaded or not hashable: ${nl.join(", ")}`);
  let floorMask: FloorMaskCheck | undefined;
  if (inp.floorMask !== undefined) {
    floorMask = checkFloorMaskInput(meta, inp.floorMask);
    reasons.push(...floorMask.reasons);
  }
  let layout: LayoutCheck | undefined;
  if (inp.layout !== undefined) {
    layout = checkLayoutInput(meta, inp.layout);
    reasons.push(...layout.reasons);
  }
  const ok = reasons.length === 0;
  return { status: ok ? "verified" : inp.force ? "forced" : "rejected", bakeId, reasons, assets, lowRes: lowResFiles(meta), ...(floorMask ? { floorMask } : {}), ...(layout ? { layout } : {}) };
}

/**
 * Optional dominant light direction per probe (the probe file may gain one). Accepted fields:
 * `dominantDirection`, `direction`, `dominant`, `dir`, as a flat array of 3 or 4 numbers per
 * probe or an array of [x, y, z(, w)] tuples, in the probes' world frame (`frame`), pointing
 * TOWARDS the light (`directionConvention: "propagation"` flips it). w = strength (1 if absent).
 * Returns x, y, z, w per probe, or null when absent or malformed.
 */
export function probeDirections(probes: unknown, count: number): Float32Array | null {
  const p = obj(probes);
  if (!p) return null;
  const raw = p.dominantDirection ?? p.direction ?? p.dominant ?? p.dir;
  if (!Array.isArray(raw) || !raw.length) return null;
  const flip = str(p.directionConvention) === "propagation" ? -1 : 1;
  const out = new Float32Array(count * 4);
  if (Array.isArray(raw[0])) {
    if (raw.length !== count) return null;
    for (let i = 0; i < count; i++) {
      const t = raw[i] as number[];
      if (!Array.isArray(t) || t.length < 3 || !t.slice(0, 3).every(Number.isFinite)) return null;
      out.set([t[0] * flip, t[1] * flip, t[2] * flip, Number.isFinite(t[3]) ? t[3] : 1], i * 4);
    }
    return out;
  }
  const stride = raw.length === count * 4 ? 4 : raw.length === count * 3 ? 3 : 0;
  if (!stride || !raw.every((x) => Number.isFinite(x))) return null;
  for (let i = 0; i < count; i++) {
    const b = i * stride;
    out.set([raw[b] * flip, raw[b + 1] * flip, raw[b + 2] * flip, stride === 4 ? raw[b + 3] : 1], i * 4);
  }
  return out;
}
