// npm run phone:record -- --code "<result code>" --device "<device text>" --by "<who>" [--round NN] [--dry-run]
//
// Enters the owner's phone run (docs/qa/phone_run.md) for check 6. Parses the `?perf=1` result
// code (version HP6/2, scorer/lib/phone.ts), verifies its checksum, its device CRC against the
// device text, its internal consistency and that its build commit exists in this repository, then
// writes docs/qa/phone/round-NN.phone.json (NN = the next QA round unless --round; a second run
// for the same round gets -2, -3, ...). Never overwrites a record. The figures stay
// owner-reported: nothing here can verify that the phone measured them.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT } from "../sim/node/files";
import { nextRound } from "./lib/round";
import { buildRecord, buildRelation, OWNER_REPORTED_NOTE, PHONE_DIR, qualifiesForLoads, parsePhoneCode } from "./lib/phone";

function arg(argv: string[], name: string): string | null {
  const i = argv.indexOf(name);
  return i >= 0 && i + 1 < argv.length ? argv[i + 1] : null;
}

/** Full hash of a short commit, or null when it does not name exactly one commit here. */
export function resolveCommit(root: string, short: string): string | null {
  try {
    return execFileSync("git", ["rev-parse", "--verify", "--quiet", `${short}^{commit}`], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || null;
  } catch {
    return null;
  }
}

export function recordFileName(dir: string, round: number): string {
  const base = `round-${String(round).padStart(2, "0")}`;
  for (let k = 1; ; k++) {
    const f = `${base}${k === 1 ? "" : `-${k}`}.phone.json`;
    if (!existsSync(join(dir, f))) return f;
  }
}

function main(argv: string[]): number {
  const code = arg(argv, "--code"), device = arg(argv, "--device"), by = arg(argv, "--by");
  const roundArg = arg(argv, "--round");
  const dry = argv.includes("--dry-run");
  if (!code || !device || !by) {
    console.error('usage: npm run phone:record -- --code "<result code>" --device "<device text>" --by "<who entered it>" [--round NN] [--dry-run]');
    return 2;
  }
  const root = REPO_ROOT;
  const parsed = parsePhoneCode(code);
  if (!parsed.ok) {
    console.error(`Refused: the code does not verify.\n${parsed.problems.map((p) => `- ${p}`).join("\n")}`);
    return 1;
  }
  const full = resolveCommit(root, parsed.code.commitShort);
  if (!full) {
    console.error(`Refused: build commit ${parsed.code.commitShort} is not a commit of this repository (misread, or built from an unpushed branch: fetch it first).`);
    return 1;
  }
  const qaDir = join(root, "docs", "qa");
  const round = roundArg ? Number(roundArg) : nextRound(qaDir);
  if (!Number.isInteger(round) || round < 1) {
    console.error(`Refused: --round ${roundArg} is not a round number`);
    return 2;
  }
  const b = buildRecord({ rawCode: code, rawDevice: device, enteredBy: by, enteredAt: new Date().toISOString(), round, commit: full });
  if (!b.ok) {
    console.error(`Refused:\n${b.problems.map((p) => `- ${p}`).join("\n")}`);
    return 1;
  }
  const r = b.record;
  const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
  const rel = buildRelation(root, r.commit, head);
  const q = qualifiesForLoads(r);
  const dir = join(root, PHONE_DIR);
  const file = recordFileName(dir, round);
  console.log(`Phone run: ${r.browser}; screen ${r.device.screen ?? "?"}; ${r.tier}/${r.backend}; ${r.viewport}`);
  console.log(`  median ${r.medianFps} fps, 1 % low ${r.low1Fps} fps, ${r.frames} frames over ${r.code.durationS} of ${r.code.requestedS} s, ${r.longFrames} over 100 ms`);
  console.log(`  load: ready ${r.code.readyS ?? "-"} s, built ${r.code.builtS ?? "-"} s, complete ${r.code.completeS ?? "-"} s; tour complete: ${r.tourComplete ? "yes" : "NO"}`);
  console.log(`  build ${r.commit.slice(0, 10)}${r.code.dirtyBuild ? " (MODIFIED TREE: never counted)" : ""}; against HEAD ${head.slice(0, 10)}: ${rel.status} (${rel.detail})`);
  console.log(`  qualifies for "phone loads": ${q.loads ? "yes" : `no (${q.why})`}`);
  console.log(`Note: ${OWNER_REPORTED_NOTE}.`);
  if (dry) {
    console.log(`(--dry-run: would write ${PHONE_DIR}/${file})`);
    return 0;
  }
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, file), JSON.stringify(r, null, 2) + "\n", { flag: "wx" });
  console.log(`Wrote ${PHONE_DIR}/${file}`);
  return 0;
}

const isMain = process.argv[1] && /scorer[\\/]phone_record\.ts$/.test(process.argv[1]);
if (isMain) process.exit(main(process.argv.slice(2)));
