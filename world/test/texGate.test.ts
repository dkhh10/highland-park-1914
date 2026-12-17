// fe-first-view-5mb: which tiling textures wait for the first view (world/src/lit/texGate.ts), and the
// stand-in colours they are drawn with meanwhile (world/materials/tex_means.json, world/tools/tex_means.ts).
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { openTexGate, texStandInColour, texWaits, type TexGate } from "../src/lit/texGate";

const REPO = resolve(__dirname, "..", "..");
const MEANS = JSON.parse(readFileSync(resolve(REPO, "world", "materials", "tex_means.json"), "utf8")) as { means: Record<string, number[]>; sha256: Record<string, string> };

describe("texture gate", () => {
  it("before the first view: albedo loads, normal and ORM wait; a stand-in's material waits whole", () => {
    expect(texWaits("albedo", { open: false, deferAll: false })).toBe(false);
    expect(texWaits("normal", { open: false, deferAll: false })).toBe(true);
    expect(texWaits("orm", { open: false, deferAll: false })).toBe(true);
    expect(texWaits("albedo", { open: false, deferAll: true })).toBe(true);
  });

  it("after the first view nothing waits", () => {
    for (const k of ["albedo", "normal", "orm"]) expect(texWaits(k, { open: true, deferAll: true })).toBe(false);
  });

  it("opening runs the waiting downloads once, in order, and later requests are not queued", () => {
    const ran: number[] = [];
    const g: TexGate = { open: false, deferAll: false, queue: [() => ran.push(1), () => ran.push(2)] };
    expect(openTexGate(g)).toBe(2);
    expect(ran).toEqual([1, 2]);
    expect(g.queue.length).toBe(0);
    expect(openTexGate(g)).toBe(0);
  });

  it("stand-in colours: the file's mean, a neutral value for an unknown file", () => {
    expect(texStandInColour("mat.env.wood_block.normal", "normal")).toEqual(MEANS.means["mat.env.wood_block.normal"]);
    expect(texStandInColour("nosuch.normal", "normal")).toEqual([128, 128, 255, 255]);
    expect(texStandInColour("nosuch.orm", "orm")).toEqual([255, 128, 0, 255]);
  });

  it("tex_means.json has an entry for every shipped assets/tex file, taken from that file (else: npx tsx world/tools/tex_means.ts)", () => {
    const dir = resolve(REPO, "assets", "tex");
    const files = readdirSync(dir).filter((f) => f.endsWith(".webp"));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const id = f.replace(/\.webp$/, "");
      expect(MEANS.sha256[id], id).toBe(createHash("sha256").update(readFileSync(resolve(dir, f))).digest("hex"));
      expect(MEANS.means[id]?.length, id).toBe(4);
    }
    expect(Object.keys(MEANS.means).sort()).toEqual(files.map((f) => f.replace(/\.webp$/, "")).sort());
  });
});
