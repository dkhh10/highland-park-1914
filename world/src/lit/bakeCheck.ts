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
}

export type InputState = "match" | "mismatch" | "no-hash" | "not-loaded";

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
  const fm = obj(obj(meta)?.floorMask);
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
  for (const p of maskReadingParts(meta)) {
    const h = normHash(str(bw[p]));
    parts[p] = !h || !px ? "no-hash" : h === px ? "match" : "mismatch";
  }
  const bad = (v: string) => Object.entries(parts).filter(([, x]) => x === v).map(([k]) => k);
  if (bad("no-hash").length) reasons.push(`no recorded floor-mask input for bake part(s) ${bad("no-hash").join(", ")}`);
  if (bad("mismatch").length) reasons.push(`bake part(s) ${bad("mismatch").join(", ")} were baked with another floor mask than the shipped one`);
  return { file, parts, reasons };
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
  const ok = reasons.length === 0;
  return { status: ok ? "verified" : inp.force ? "forced" : "rejected", bakeId, reasons, assets, lowRes: lowResFiles(meta), ...(floorMask ? { floorMask } : {}) };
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
