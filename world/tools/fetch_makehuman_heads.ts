// Fetch the MakeHuman CC0 head assets (skin, eye, teeth and eyebrow textures and their material
// files) used for the worker heads (owner approval D020, 2026-12-10; ledger S-id in docs/sources.md).
//
// Official source: the MakeHuman community asset pack "MakeHuman system assets", every asset marked
// CC0 on https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html, zip
// makehuman_system_assets_cc0.zip on files.makehumancommunity.org. Only the members listed in FILES
// are fetched: the zip's central directory is read with HTTP range requests and each listed member is
// fetched by range and inflated here (no unzip tool, nothing from the archive is executed). A file is
// kept only if its material (.mhmat) states a CC0 licence (checked after download, see licenceOf).
// Requests carry a generic client name and nothing else.
//
// Usage:  npx tsx world/tools/fetch_makehuman_heads.ts [--list] [--out <dir>]
// Output: $HP_MAKEHUMAN_DIR/system_assets_cc0/ (default build/vendor/makehuman/system_assets_cc0),
//         with LICENSE.CC0.txt and FETCHED.json (url, member, bytes, sha256, date) beside the files.
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { inflateRawSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const URL_ZIP = "https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip";
const PAGE = "https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html";
const UA = { "User-Agent": "generic-client" };

// explicit list (zip member paths); see docs/sources.md for why each is needed
export const FILES: string[] = [
  // skins: male, three ages, European-born workforce (the textures, their materials)
  "skins/young_caucasian_male/young_caucasian_male.mhmat",
  "skins/young_caucasian_male/young_lightskinned_male_diffuse.png",
  "skins/middleage_caucasian_male/middleage_caucasian_male.mhmat",
  "skins/middleage_caucasian_male/middleage_lightskinned_male_diffuse.png",
  "skins/old_caucasian_male/old_caucasian_male.mhmat",
  "skins/old_caucasian_male/old_lightskinned_male_diffuse.png",
  // eyes: iris textures (brown, light brown, grey, blue)
  "eyes/materials/brown.mhmat",
  "eyes/materials/brown_eye.png",
  "eyes/materials/brownlight.mhmat",
  "eyes/materials/brownlight_eye.png",
  "eyes/materials/grey.mhmat",
  "eyes/materials/grey_eye.png",
  "eyes/materials/blue.mhmat",
  "eyes/materials/blue_eye.png",
  // eyebrows: two densities (alpha textures)
  "eyebrows/eyebrow001/eyebrow001.mhmat",
  "eyebrows/eyebrow001/eyebrow001.png",
  "eyebrows/eyebrow010/eyebrow010.mhmat",
  "eyebrows/eyebrow010/eyebrow010.png",
  // teeth (texture only; used only if a mouth opens)
  "teeth/teeth_base/teeth.mhmat",
  "teeth/teeth_base/teeth.png",
  // hair (crowd pass 8, D022): the short men's cut, material and strand texture only (the mesh is
  // not used: hair under caps stays the procedural shell; the strands give it texture)
  "hair/short02/short02.mhmat",
  "hair/short02/short02_diffuse.png",
];

async function range(a: number, b: number): Promise<Buffer> {
  const r = await fetch(URL_ZIP, { headers: { ...UA, Range: `bytes=${a}-${b}` } });
  if (r.status !== 206) throw new Error(`range ${a}-${b}: HTTP ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

interface Entry { name: string; method: number; csize: number; usize: number; off: number; crc: number }

async function directory(): Promise<Entry[]> {
  const h = await fetch(URL_ZIP, { method: "HEAD", headers: UA });
  const size = Number(h.headers.get("content-length"));
  const tail = await range(Math.max(0, size - 65557), size - 1);
  let e = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (e < 0) throw new Error("no end of central directory");
  let cdSize = tail.readUInt32LE(e + 12), cdOff = tail.readUInt32LE(e + 16);
  const z64 = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x06, 0x06]));   // zip64 record
  if (cdOff === 0xffffffff && z64 >= 0) {
    cdSize = Number(tail.readBigUInt64LE(z64 + 40));
    cdOff = Number(tail.readBigUInt64LE(z64 + 48));
  }
  const cd = await range(cdOff, cdOff + cdSize - 1);
  const out: Entry[] = [];
  for (let p = 0; p + 46 <= cd.length && cd.readUInt32LE(p) === 0x02014b50;) {
    const method = cd.readUInt16LE(p + 10), crc = cd.readUInt32LE(p + 16);
    let csize = cd.readUInt32LE(p + 20), usize = cd.readUInt32LE(p + 24);
    const nl = cd.readUInt16LE(p + 28), xl = cd.readUInt16LE(p + 30), cl = cd.readUInt16LE(p + 32);
    let off = cd.readUInt32LE(p + 42);
    const name = cd.subarray(p + 46, p + 46 + nl).toString("utf8");
    // zip64 extra field
    let q = p + 46 + nl;
    const xe = q + xl;
    while (q + 4 <= xe) {
      const id = cd.readUInt16LE(q), len = cd.readUInt16LE(q + 2);
      if (id === 1) {
        let r = q + 4;
        if (usize === 0xffffffff) { usize = Number(cd.readBigUInt64LE(r)); r += 8; }
        if (csize === 0xffffffff) { csize = Number(cd.readBigUInt64LE(r)); r += 8; }
        if (off === 0xffffffff) { off = Number(cd.readBigUInt64LE(r)); r += 8; }
      }
      q += 4 + len;
    }
    out.push({ name, method, csize, usize, off, crc });
    p += 46 + nl + xl + cl;
  }
  return out;
}

async function member(e: Entry): Promise<Buffer> {
  const lh = await range(e.off, e.off + 29);
  if (lh.readUInt32LE(0) !== 0x04034b50) throw new Error(`${e.name}: bad local header`);
  const start = e.off + 30 + lh.readUInt16LE(26) + lh.readUInt16LE(28);
  const raw = e.csize ? await range(start, start + e.csize - 1) : Buffer.alloc(0);
  const data = e.method === 0 ? raw : e.method === 8 ? inflateRawSync(raw) : null;
  if (!data) throw new Error(`${e.name}: compression method ${e.method} not supported`);
  if (data.length !== e.usize) throw new Error(`${e.name}: size ${data.length} != ${e.usize}`);
  return data;
}

/** licence of a MakeHuman material/asset text file: the system assets carry the header
 *  "This asset was explicitly released as CC0 in september 2020"; a "license <x>" line also counts */
export function licenceOf(text: string): string | null {
  if (/explicitly released as CC0/i.test(text)) return "cc0";
  const m = text.match(/^\s*license\s+(.+?)\s*$/im);
  return m ? m[1].toLowerCase() : null;
}

/** texture file names a material refers to (diffuseTexture, normalmapTexture, ... lines) */
export function texturesOf(text: string): string[] {
  return [...text.matchAll(/^\s*\w*[Tt]exture\s+(\S+)\s*$/gm)].map((m) => m[1].split("/").pop()!);
}

async function main() {
  const args = process.argv.slice(2);
  const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
  const base = process.env.HP_MAKEHUMAN_DIR ?? join(repo, "build", "vendor", "makehuman");
  const out = args.includes("--out") ? args[args.indexOf("--out") + 1] : join(base, "system_assets_cc0");
  const dir = await directory();
  // the pack may nest everything under one top folder: match on the path tail
  const find = (want: string) => dir.find((e) => e.name === want || e.name.endsWith("/" + want));
  if (args.includes("--list")) {
    const pat = args[args.indexOf("--list") + 1];
    for (const e of dir) if (!pat || e.name.includes(pat)) console.log(e.usize, e.name);
    return;
  }
  if (args.includes("--show")) {   // print a small text member (licence inspection)
    const e = find(args[args.indexOf("--show") + 1]);
    if (!e || e.usize > 300000) throw new Error("not found or too large");
    console.log((await member(e)).toString("utf8"));
    return;
  }
  mkdirSync(out, { recursive: true });
  const log: Record<string, unknown>[] = [];
  const got = new Map<string, Buffer>();
  for (const f of FILES) {
    const e = find(f);
    if (!e) { console.log("missing in pack:", f); continue; }
    const data = await member(e);
    got.set(f, data);
    log.push({ member: e.name, file: f, bytes: data.length, sha256: createHash("sha256").update(data).digest("hex") });
  }
  // licence gate: a material is kept if it states CC0 itself; a texture only if a CC0 material in its
  // folder names it
  const ok = new Set<string>();
  for (const [f, d] of got) {
    if (!f.endsWith(".mhmat")) continue;
    const t = d.toString("utf8");
    if (licenceOf(t) !== "cc0") continue;
    ok.add(f);
    for (const tex of texturesOf(t)) ok.add(join(dirname(f), tex));
  }
  for (const [f, d] of got) {
    const keep = ok.has(f);
    const rec = log.find((r) => r.file === f)!;
    rec.licence = keep ? "CC0 (material file and pack page)" : "REFUSED: no CC0 statement";
    if (!keep) { console.log("refused (no CC0 statement):", f); continue; }
    const p = join(out, f);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, d);
  }
  writeFileSync(join(out, "FETCHED.json"), JSON.stringify({ source: URL_ZIP, page: PAGE, date: new Date().toISOString().slice(0, 10),
    note: "members fetched by HTTP range from the official CC0 asset pack; never executed", files: log }, null, 1) + "\n");
  const lic = join(base, "LICENSE.ASSETS.md");
  if (existsSync(lic)) writeFileSync(join(out, "LICENSE.CC0.txt"), readFileSync(lic));
  console.log(`fetched ${log.length} of ${FILES.length} into ${out}`);
  for (const r of log) console.log(` ${r.licence}  ${r.bytes} B  ${r.file}`);
}

if (process.argv[1]?.endsWith("fetch_makehuman_heads.ts")) main().catch((e) => { console.error(e); process.exit(1); });
