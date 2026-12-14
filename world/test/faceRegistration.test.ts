// crowd r15 follow-up: the painted face features sit on the head geometry. world/blender/check_face_registration.py
// projects the moustache (from the shipped texture and the generator's layer), lip line, brows and lid lines of
// every face tile through each body's lod0 head chart to 3D and compares them with landmarks measured on the skin
// (char_face_landmarks.py) and the brow and lash geometry. This test holds its report to the shipped files
// (a stale report fails) and to the 4 mm tolerance.
import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const REPO = resolve(__dirname, "..", "..");
const REPORT = join(REPO, "renders", "dev", "crowd", "r21", "face_registration.json");   // crowd r21: b1's new head part
const sha = (p: string) => createHash("sha256").update(readFileSync(p)).digest("hex");

describe("face texture registration", () => {
  const rep = existsSync(REPORT) ? JSON.parse(readFileSync(REPORT, "utf8")) : null;
  it("report exists", () => expect(rep, REPORT).toBeTruthy());
  if (!rep) return;
  it("was made for the shipped face texture and glbs", () => {
    expect(rep.webpSha256).toBe(sha(join(REPO, "assets", "char", "tex", "tex.char.face.webp")));
    // crowd r21: and the shared skin texture of the head part, when one ships
    const skin = join(REPO, "assets", "char", "tex", "tex.char.skin.albedo.webp");
    if (existsSync(skin)) expect(rep.skinWebpSha256).toBe(sha(skin));
    for (const b of ["b1", "b2", "b3", "b4", "b5"])
      expect(rep.glbSha256[b], b).toBe(sha(join(REPO, "assets", "char", `char.worker.${b}.glb`)));
  });
  it("covers five bodies, four faces and every feature", () => {
    const bodies = new Set(rep.rows.map((r: { body: string }) => r.body));
    expect([...bodies].sort()).toEqual(["b1", "b2", "b3", "b4", "b5"]);
    const feats = new Set(rep.rows.map((r: { feature: string }) => r.feature));
    for (const f of ["moustache", "brow_l", "brow_r", "lidline_l", "lidline_r", "lipline_middle", "lipline_end_l", "lipline_end_r"])
      expect(feats.has(f), f).toBe(true);
    expect(Object.keys(rep.worstPerFaceMm).length).toBe(4);
  });
  it("every painted feature within 4 mm of its landmark", () => {
    expect(rep.tolMm).toBe(4);
    for (const r of rep.rows) expect(r.mm, `${r.body} face ${r.face} ${r.feature} (${r.source})`).toBeLessThanOrEqual(4);
  });
  it("no moustache on the nose (under 2 % of its weight above the nose base)", () => {
    for (const r of rep.rows.filter((x: { feature: string }) => x.feature === "moustache"))
      expect(r.onNoseShare, `${r.body} face ${r.face} (${r.source})`).toBeLessThan(0.02);
  });
});
