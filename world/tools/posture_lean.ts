// Crowd r34 follow-up (D196 ruling 2): the trunk lean of every posture variant of every at-line clip, per body,
// measured on the shipped bone textures (assets/char/vat/char.worker.<b>.bones.bin, the far crowd's skinning
// matrices). Lean = the angle from vertical of the chest joint's up axis (glTF +Y) in the model frame, frame by frame,
// averaged over the clip; the matrices are pose x inverse(bind) and the bind pose stands upright (idle.stand measures
// about 2 deg), so the angle is the trunk's forward (or sideways) inclination as the historian's count reads it
// ("upright: trunk within about 10 deg of vertical; shallow lean 10 to 30 deg; deep lean over 30 deg";
// docs/research/caps_posture_count.md section 2). The runtime ranks a clip's variants by this lean
// (world/src/crowdPosture.ts) and draws each man's rank from his department's distribution.
//
//   npx tsx world/tools/posture_lean.ts            writes assets/char/char.worker.posture.json
//   npx tsx world/tools/posture_lean.ts --check    exit 1 when the file differs from the bone textures
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = resolve(REPO, "assets/char/char.worker.posture.json");

function half(h: number): number {
  const s = h & 0x8000 ? -1 : 1;
  const e = (h >> 10) & 0x1f;
  const f = h & 0x3ff;
  if (e === 0) return s * 2 ** -14 * (f / 1024);
  if (e === 31) return f ? NaN : s * Infinity;
  return s * 2 ** (e - 15) * (1 + f / 1024);
}

interface BonesMeta { file: string; joints: number; width: number; height: number; clips: Record<string, { row: number; frames: number }> }

export function measurePosture(repo = REPO) {
  const anim = JSON.parse(readFileSync(resolve(repo, "assets/char/char.worker.anim.json"), "utf8"));
  const chest = (anim.joints as string[]).indexOf("chest");
  const bodies: Record<string, Record<string, Record<string, number>>> = {};
  for (const [bid, B] of Object.entries<{ bones: BonesMeta; clipVariants: Record<string, Record<string, string>> }>(anim.bodies)) {
    const bn = B.bones;
    const buf = readFileSync(resolve(repo, bn.file));
    const u16 = new Uint16Array(buf.buffer, buf.byteOffset, buf.byteLength / 2);
    const texel = (row: number, col: number, ch: number) => half(u16[(row * bn.width + col) * 4 + ch]);
    const lean = (clip: string): number | null => {
      const c = bn.clips[clip];
      if (!c) return null;
      let sum = 0;
      for (let f = 0; f < c.frames; f++) {
        const r = c.row + f;
        // rows 0-2 of the 3x4 matrix in texels 3j, 3j+1, 3j+2; column 1 (the image of +Y) is channel 1 of each
        const x = texel(r, 3 * chest, 1), y = texel(r, 3 * chest + 1, 1), z = texel(r, 3 * chest + 2, 1);
        sum += (Math.acos(Math.max(-1, Math.min(1, y / Math.hypot(x, y, z)))) * 180) / Math.PI;
      }
      return sum / c.frames;
    };
    const out: Record<string, Record<string, number>> = {};
    for (const [base, vars] of Object.entries(B.clipVariants ?? {})) {
      const row: Record<string, number> = {};
      for (const [v, clip] of Object.entries(vars)) {
        const l = lean(clip);
        if (l !== null) row[v] = +l.toFixed(1);
      }
      out[base] = row;
    }
    bodies[bid] = out;
  }
  return {
    schema: "char-posture/0.1",
    generator: "world/tools/posture_lean.ts (from the bone textures of char.worker.anim.json)",
    definition: "mean over the clip's frames of the angle from vertical of the chest joint's up axis (deg); per body, per at-line clip, per posture variant (bodies.<b>.clipVariants)",
    bodies,
  };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const text = JSON.stringify(measurePosture(), null, 1) + "\n";
  if (process.argv.includes("--check")) {
    const cur = readFileSync(OUT, "utf8");
    if (cur !== text) { console.error("char.worker.posture.json is stale: run npx tsx world/tools/posture_lean.ts"); process.exit(1); }
    console.log("char.worker.posture.json matches the bone textures");
  } else {
    writeFileSync(OUT, text);
    console.log("wrote", OUT);
  }
}
