// Scorer v0.5 (QA round 06 critic notes N6, N7, N9): each change makes the scorer more correct or
// stricter. The phone path has its own file (phone.test.ts).

import { describe, expect, it } from "vitest";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { canonicalWaypoints, readTour, tourReview, tourSha256, type TourFile } from "../checks/check4_visual";

const REPO = join(__dirname, "..", "..");
const FX = join(__dirname, "fixtures");
const TOUR05 = JSON.parse(readFileSync(join(FX, "round05_tour.json"), "utf8")) as TourFile;
// round 05's W01 and W06 share a pose (invalid as a set); the hash tests use the other nine
const NINE: TourFile = { ...TOUR05, waypoints: TOUR05.waypoints.filter((w) => w.id !== "W06") };

function layoutRoot(): string {
  const root = mkdtempSync(join(tmpdir(), "hp-v05-"));
  mkdirSync(join(root, "world", "layout"), { recursive: true });
  for (const f of ["plant.json", "magneto_A.json", "magneto_B.json", "magneto_B_early.json"]) copyFileSync(join(REPO, "world", "layout", f), join(root, "world", "layout", f));
  return root;
}

describe("tour approval tied to the waypoint content (N9.3)", () => {
  it("the hash ignores notes, key order and waypoint order, and changes with any pose value", () => {
    const h = tourSha256(NINE);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    const reordered: TourFile = { ...NINE, waypoints: [...NINE.waypoints].reverse().map((w) => ({ notes: "other words", hfov_deg: w.hfov_deg, target: w.target, position: w.position, state: w.state, id: w.id }) as TourFile["waypoints"][number]) };
    expect(tourSha256(reordered)).toBe(h);
    const moved: TourFile = { ...NINE, waypoints: NINE.waypoints.map((w, i) => (i === 3 ? { ...w, target: { ...w.target, Z: w.target.Z + 0.1 } } : w)) };
    expect(tourSha256(moved)).not.toBe(h);
    const restated: TourFile = { ...NINE, waypoints: NINE.waypoints.map((w, i) => (i === 0 ? { ...w, state: "B" } : w)) };
    expect(tourSha256(restated)).not.toBe(h);
    expect(canonicalWaypoints(NINE)).not.toMatch(/notes/);
  });

  it("approvedBy alone is not enough; a wrong or stale hash lapses the approval; the matching hash approves", () => {
    const root = layoutRoot();
    const r0 = tourReview(root, { ...NINE, approvedBy: "chief architect (test)" });
    expect(r0.status).toBe("not_run");
    expect(r0.reason).toMatch(/not tied to content/);
    const r1 = tourReview(root, { ...NINE, approvedBy: "chief architect (test)", approvedSha256: "0".repeat(64) });
    expect(r1.status).toBe("not_run");
    expect(r1.reason).toMatch(/approval lapsed/);
    const r2 = tourReview(root, { ...NINE, approvedBy: "chief architect (test)", approvedSha256: tourSha256(NINE).toUpperCase() });
    expect(r2.status).toBe("ok");
    // a waypoint moved after approval
    const moved: TourFile = { ...NINE, approvedBy: "chief architect (test)", approvedSha256: tourSha256(NINE), waypoints: NINE.waypoints.map((w, i) => (i === 0 ? { ...w, position: { ...w.position, X: w.position.X + 1 } } : w)) };
    expect(tourReview(root, moved).status).toBe("not_run");
    // a builder's own approval still does not count, hash or not
    expect(tourReview(root, { ...NINE, approvedBy: "frontend agent", approvedSha256: tourSha256(NINE) }).status).toBe("not_run");
  });

  it("the committed tour.json's approval carries no hash, so 4c is not run until re-approved (intended)", () => {
    const t = readTour(REPO);
    expect(t.ok).toBe(true);
    if (!t.ok) return;
    const r = tourReview(REPO, t.tour);
    if (typeof t.tour.approvedSha256 !== "string") expect(r.reason).toMatch(/not tied to content/);
    else if (t.tour.approvedSha256 !== tourSha256(t.tour)) expect(r.status).toBe("not_run");
  });
});
