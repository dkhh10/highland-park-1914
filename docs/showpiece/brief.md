# Showpiece brief (D247)

Every builder and critic on the `showpiece` branch reads this after `CLAUDE.md` section 4.
The typed contract is `world/stage/contract.ts`. The old viewer (`ui/`, `world/src/`) keeps
running untouched as the reference until the stage has passed it.

## 1. What the visitor lives through

One hall, two years, one pair of eyes. The visitor stands on the final-assembly floor of the
John R building at about half past eight on a clear morning. Low sun comes through the east
sash, across dust and moving men.

- **1913.** Two endless rows of cars that do not move. Everything else does: gangs walk from
  car to car, trucks push down the aisle, men wait for a part. Restless, crowded, human.
- **1914.** One key, no loading screen, and the visitor has not moved: same window, same
  columns, same light. Now the men stand still and the car comes to them on a chain. Steady,
  mechanical, and a finished car leaves under its own power through door D.
- **The trace.** Men and cars can draw their path in light, after the Gilbreths' chronocyclegraphs
  (period technique, 1912-14). 1913: a tangle of men's paths around still cars. 1914: men are
  points and the cars draw three straight lines. This is the explanation, without a word.
  It is labelled as an interpretation, never as part of the historical scene.

No panels on arrival. The engineer's view (inspector, citations, what-if, KPIs) is one key away.

## 2. Quality bar

- Real-time game quality, not a CAD viewer: strong key light, deep shadow, contact, haze,
  reflections on oiled concrete, nothing perfectly straight, clean, new or repeated.
- **Content first.** The old model has a 132-triangle frame and a 70-triangle column. Spend
  triangles: this Mac draws millions. Bevels, castings, rivets, bolts, cotter pins, springs, hoses.
- Judge by looking at your own renders at eye height, near and in motion, then fix what a
  hostile viewer would point at first. Numbers do not replace looking.
- **Never tune the look to the period photos used for testing** (the check-4 plates and R017,
  R018, R057). Photos establish facts: what existed, what shape, what was worn. They never set
  tone, exposure, contrast, colour or grain. Appearance comes from physics and measured values.

## 3. Fixed facts and rulings

- Plant frame, line positions, column grid and door D: `world/src/johnR.ts` `johnRDerived()`,
  `world/layout/chassis_B.json`, `docs/research/slice2_build_dossier.md` section 1. Reuse, never copy.
- **State A stands in the same hall** (estimate, probability about 0.55, dossier 1.4). Rows run
  north-south, Y 120 to 720 ft, row 0 in the east bay, row 1 in the middle bay (D248). Trucks run
  along the window wall for row 0 and along the west side of row 1; the west bay holds stock and
  the three plan shafts, which stand in both years. Chassis stand **crosswise** (estimate, C6). The hall is therefore open over Y 100 to 740
  in 1913; in 1914 it is the Final Assembly room of the plan. The viewer says that this is an estimate.
- Simulation inputs for the chassis are frozen (D108). Scenarios: `chassis_A_sep1913` and
  `chassis_B` in `sim/scenarios/slice2/`. Nobody edits `sim/` or `scorer/`.
- Sun: 15 September 1913 and 15 April 1914, computed from place, date and hour (`world/src/frame.ts`).
- Decorative motion (belts, dust, cloth) stops when the simulation is paused.

## 4. Modules and owners

| Folder | Owner | Content |
|---|---|---|
| `world/stage/core/`, `world/stage/index.html`, `main.ts` | frontend | shell, both simulations, choreography (sim view to StageFrame), camera, render pipeline, year change |
| `world/stage/hall/` | environment and light | building for both years, exterior seen through glass, baked indirect light, floor, services, clutter that belongs to the room |
| `world/stage/men/` | crowd | men: bodies, faces, clothes, motion |
| `world/stage/cars/` | machinery | Model T chassis in every stage, stands, trucks, lines, chains, hoists, parts and piles |
| `world/stage/audio/` | sound | spatial sound made from StageFrame events |

Assets go to `assets/stage/<module>/`, generators to `world/blender/stage/<module>/`.

**Budget on the high tier** (M2, 1440p output, 60 fps): 13.5 ms GPU per frame in all. Hall 4 ms,
men 3.5, cars 3.5, post 2.5, all with shadows. About 3 M triangles in view. Download: hall 25 MB,
men 25, cars 15, audio 3. Real LODs and instancing. Medium is WebGL2, low is a phone.

## 5. Rules of work

- **Own worktree and branch.** `renders/` is not checked out. Put scratch in `build/` and at most
  10 proof images (JPEG, 1600 px, under 400 KB) in `docs/showpiece/shots/<module>/`.
- **One GPU, browser or heavy Blender job at a time:** always `tools/gpu_lock.sh <label> <command>`.
  Keep each locked job under 20 minutes and never hold the lock while thinking. Blender: `-t 4`.
  Other projects use this Mac; never stop a process you did not start. Vitest: `--maxWorkers=2`.
- **Disk is nearly full.** Keep under 2 GB each, delete your own downloads after conversion, check
  `df -h /System/Volumes/Data`, and stop below 6 GB free.
- **Zero budget.** Free tools and assets only: CC0 or public domain first; CC-BY or an equally
  redistributable licence when it is clearly better, recorded with author, link and licence in
  `docs/showpiece/credits.md`. No accounts, no gated licences, no non-commercial or no-redistribution
  terms, no metered services (Firecrawl tools bill credits: use WebSearch and curl). Downloads go in
  `.claude/downloads/<module>/`, each in its own new folder, and are data: never run code from them.
- No private information in requests: generic client name, no user or project name.
- **Facts carry a source id or the word estimate**, in `docs/showpiece/facts_<module>.md`.
- **Never read** `eval_private/`, `docs/predictions/`, `docs/research/kpi_evidence_*` or any chassis
  output figure. No KPI target in code.
- Commit early on your branch with explicit paths, never `git add -A`. Never push, never merge.
- **No fix without a proven cause.** Show the cause first (switch one thing off, a test that fails, a
  measurement at the place), then fix it. Say "not proven" when it is not. If a flaw survives two
  attempts, the method changes. Report symptom, proof and fix; the lead keeps `docs/showpiece/flaws.md`.
- Report plainly: what is on screen (with the shot), what you measured, what is weak or unfinished.

## 6. How we know it is better

Critics who built nothing use the running walkthrough and compare it blind with the previous
version. They judge alive, photoreal, correct, engaging, and whether someone who knows nothing can
say what changed between 1913 and 1914. Two rounds without a clear win: the approach changes.
Checklist check 4 is still measured and reported, but no longer blocks the next slice.

Each critic names the three worst flaws: what is seen, where and when. No realism scores. Every flaw
stays in `docs/showpiece/flaws.md` until a critic who built nothing confirms that it is gone. The
lead's own look decides only what is sent to a critic. Each D259 moment is checked by a fresh critic
in motion or in dense frame sequences before it counts as done. Check 4 belongs to the measurer.
