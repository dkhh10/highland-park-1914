import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { cameraFileSha256, checkCameraStamp, sha256Hex, STALE_MESSAGE } from "../ui/fixed_points_guard";

const REPO = resolve(__dirname, "..", "..");

describe("fixed-point stale-reference guard", () => {
  it("accepts a camera whose file hash equals the recorded one", () => {
    const h = sha256Hex("camera bytes");
    const v = checkCameraStamp("R003", h, h);
    expect(v.stale).toBe(false);
    expect(v.message).toBe("");
  });

  it("reports a changed camera file as a stale reference, naming the camera and both hashes", () => {
    const dir = mkdtempSync(join(tmpdir(), "hp-guard-"));
    mkdirSync(join(dir, "world", "cameras"), { recursive: true });
    const f = join(dir, "world", "cameras", "R999.json");
    writeFileSync(f, '{"position":{"X":1,"Y":2,"Z":3}}');
    const recorded = cameraFileSha256(dir, "R999");
    expect(checkCameraStamp("R999", recorded, cameraFileSha256(dir, "R999")).stale).toBe(false);
    writeFileSync(f, '{"position":{"X":1,"Y":2,"Z":4}}');
    const now = cameraFileSha256(dir, "R999");
    const v = checkCameraStamp("R999", recorded, now);
    expect(v.stale).toBe(true);
    expect(v.message.startsWith(STALE_MESSAGE)).toBe(true);
    expect(v.message).toContain("R999");
    expect(v.message).toContain(recorded.slice(0, 12));
    expect(v.message).toContain(now.slice(0, 12));
  });

  it("treats a missing recorded hash as stale (unattested points do not pass)", () => {
    const v = checkCameraStamp("R003", undefined, sha256Hex("x"));
    expect(v.stale).toBe(true);
    expect(v.message).toContain("no camera hash recorded");
  });

  it("the committed fixture stamps every camera with a sha256 and lists at least one point, unless the camera is a stale reference", () => {
    const fx = JSON.parse(readFileSync(resolve(REPO, "scorer", "ui", "fixed_points.json"), "utf8")) as { cameras: Record<string, { cameraSha256?: string; points: { id: string; world: number[] }[] }> };
    for (const [id, c] of Object.entries(fx.cameras)) {
      expect(c.cameraSha256, id).toMatch(/^[0-9a-f]{64}$/);
      // A camera listed without points is only allowed as a stale reference (it then fails the check
      // as stale); a current camera must carry points.
      if (c.points.length === 0) expect(checkCameraStamp(id, c.cameraSha256, cameraFileSha256(REPO, id)).stale, `${id} has no points and is not stale`).toBe(true);
      else expect(c.points.length, id).toBeGreaterThan(0);
      for (const p of c.points) expect(p.world.length, `${id}/${p.id}`).toBe(3);
      expect(() => cameraFileSha256(REPO, id), id).not.toThrow();
    }
  });
});
