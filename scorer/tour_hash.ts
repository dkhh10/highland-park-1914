// npm run tour:hash [-- --file world/cameras/tour.json]
//
// For the approver of the check-4c tour (the chief architect or the QA critic, never the builder
// who chose the waypoints): prints the SHA-256 of the canonical waypoint list (every waypoint
// without its "notes", sorted by id, keys sorted) and whether tour.json's current approval still
// covers it. The approver writes the hash as "approvedSha256" next to "approvedBy" after looking at
// the renders of exactly these waypoints. This script writes nothing.

import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { REPO_ROOT } from "../sim/node/files";
import { canonicalWaypoints, TOUR_APPROVERS, TOUR_COMMENTARY_FIELDS, tourSha256, type TourFile } from "./checks/check4_visual";

const argv = process.argv.slice(2);
const i = argv.indexOf("--file");
const file = i >= 0 ? resolve(argv[i + 1]) : join(REPO_ROOT, "world", "cameras", "tour.json");
const tour = JSON.parse(readFileSync(file, "utf8")) as TourFile;
const sha = tourSha256(tour);
console.log(`${sha}  (${(tour.waypoints ?? []).length} waypoints of ${file}; canonical list ${canonicalWaypoints(tour).length} bytes, without ${TOUR_COMMENTARY_FIELDS.join(", ")})`);
for (const w of [...(tour.waypoints ?? [])].sort((a, b) => (a.id < b.id ? -1 : 1))) {
  console.log(`  ${w.id} ${w.state}  at (${w.position.X}, ${w.position.Y}, ${w.position.Z}) -> (${w.target.X}, ${w.target.Y}, ${w.target.Z})  hfov ${w.hfov_deg}`);
}
const by = typeof tour.approvedBy === "string" ? tour.approvedBy : null;
const rec = typeof tour.approvedSha256 === "string" ? tour.approvedSha256.trim().toLowerCase() : null;
if (!by) console.log("Approval: none (no approvedBy).");
else if (!TOUR_APPROVERS.test(by)) console.log(`Approval: approvedBy ${JSON.stringify(by)} names neither the chief architect nor the QA critic.`);
else if (!rec) console.log(`Approval by ${by} is NOT tied to content (no approvedSha256): check 4c is not run until the approver records "approvedSha256": "${sha}".`);
else if (rec !== sha) console.log(`Approval by ${by} has LAPSED: it covers ${rec}, the waypoints are now ${sha}.`);
else console.log(`Approval by ${by} covers these waypoints.`);
