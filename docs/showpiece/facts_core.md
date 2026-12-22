# Facts and estimates of the stage core (choreography, sun, start position)

One line per thing the visitor sees. *Source id* resolves in `docs/sources.md`; *estimate* says so.
The simulation supplies who does what and when; this file covers where. Nothing here feeds the
simulation. Numbers live in `world/stage/core/plan.ts` and `ops.ts`.

## 1. From the simulation, unchanged

| Shown | Source |
|---|---|
| Operation, state, start and end of every man, gang, car and truck; belt positions, stops, milestones; stock levels | `sim/scenarios/slice2/chassis_A_sep1913.json`, `chassis_B.json` through `view()` |
| Opening state: the plant after one full shift | D021 |
| Line axes, rail heights, zones, 327 ft of chain, starting drive, door D, John R track | S106 p.672, S001 pp.139-150; `world/src/johnR.ts` |
| Columns, facade pitch, walls, west shafts | S106 p.20, S001 leaf 47 (both Feb 1914); D128 |
| Wheelbase 100 in, gauge 56 in | S001 p.20 |
| Frame width 23.2 in | scaled by the cars builder from S131 (Page 1915) p.34 Fig. 5, 23.2 in, about +-0.5 in; see docs/showpiece/facts_cars.md on branch stage-cars |

## 2. September 1913

| Shown | Status |
|---|---|
| Two rows of 50 stands at 12-ft centres, gangs moving from stand to stand | S001 pp.135-136 |
| The rows stand in this hall, Y 120 to 720 ft, row 0 in the east bay, row 1 in the middle bay | estimate (D247, D248) |
| Chassis crosswise to the row; radiators towards each row's truck aisle | estimate (D247): lengthwise leaves 1 to 2 ft between neighbours |
| Shafts and columns already as on the 1914 plan | estimate (D248) |
| Place, side and posture of each man of a gang; changes of place inside an operation | estimate; S001 gives gang and work, not places |
| Who fetches a part and how: one man for tank, dash, muffler and radiator, two for an axle, three for frame and motor (`CREW`); sets out 14 s before the part goes on, lifts it 7 s before (`CARRY`) | estimate; S001 pp.135-136 gives only that parts were brought by hand |
| Order in which kits go onto the car inside operation 4 (engine .08, dash .28, tank .42, muffler .58, radiator .72, small parts .90 of the operation) | estimate; the simulation times only the whole operation |
| Kits lie beside the stand; which kit lies where | estimate; that everything was brought by hand is S001 pp.135-136 |
| Truck aisles, docks at the south end, return through the west bay, order of the trucks | estimate; stock locations and distances are not stated in S001 |
| Two men of an idle gang push the finished chassis to the north end or along the aisle and out through door D | estimate; the way out of the 1913 rows is not known (S142 pp.761-762 names a truck under the wheels, no men) |
| Waiting gangs stand along the column lines | estimate |

**Drawn and simulated truck trips differ.** The simulation's trip distance is a frozen input
(D108) that does not depend on the stand. The drawn path does. A truck keeps the simulated
departure and arrival, so its drawn speed varies; it is capped at 1.9 m/s and a truck that is
late catches up while unloading.

## 3. April 1914

| Shown | Status |
|---|---|
| Three chain lines, 45 operations, men per operation, men moving with the car inside their zone | S001 pp.142-150, S106 p.672 |
| Work point of an operation on the chassis | follows from the part S001 names |
| Side of the car, posture, man's distance 1.02 m from the line axis | estimate |
| Three men of operation 3 carry the next frame from the stack to the head of the line | estimate; S001 gives the men, not the path |
| A finished chassis runs on to the starting drive; the man of operation 45 drives it out through door D into John R Street | start on the drive: S106 p.672; that this man drives: estimate; exit and direction: estimate from the plan |
| Walking and driving speeds (men up to 1.8 m/s, cars up to 1.8 m/s) | estimate |

**Zones and the plan's supply points** (metres from the south end of a line). The simulation places
the operations evenly (`chassis.B.station.zone_length`, estimate); the 1914 plan shows where parts came down.

| Operation | Simulated zone | Supply point on the plan |
|---|---|---|
| 8 tank | 10-12 | 15.5-16.7 |
| 10 engine | 14-16 | 36-41 |
| 18 dash | 31-33 | 52-53 |
| 33 wheels | 61-63 | 80-82 |
| 38 radiator | 71-73 | 83-85 |

Ruling D249: men, cars **and** supply equipment stand at the simulated zone. `ZONES` in `plan.ts` reads
the zones from the scenario; `ZONE_NOTE` is the sentence the viewer shows for it.

Tank, dash and radiator: the first man of operations 8, 18 and 38 takes the part from the platform over the line (radiators for
lines 1 and 2 from the table at the foot of the slide), holds it until his car is there and puts it on after about a third of the
operation (`FETCHED`). Platform and slide: S106 p.672, S001; that this man fetches it, and when: estimate.

A waiting man takes the next part in his hand when a car comes within 1.8 m (`HELD` in `ops.ts`): the
parts are S001's, that he holds them ready is an estimate.

## 3a. Paths of light (`world/stage/trace/`)

An interpretation, and labelled so on screen. The form follows the chronocyclegraphs of Frank B. and Lillian M. Gilbreth (small lamps
on the hands, a current interrupted at a steady beat, one long exposure; general knowledge, **no entry in `docs/sources.md` yet**).
The Gilbreths did not make one at Highland Park, and the panel does not say they did.

| Shown | Status |
|---|---|
| One dash = 0.5 s of simulated time, lit for 62 % of it, thick end in front; a lamp that stands swells with the time it stands | choice |
| Who works at which car or zone, when he walks, when a car moves | simulation |
| The way a man takes between two places, the height of his hand (about 1.04 m, or the work point), the place of the lamp on a car (1.32 m over the wheels' plane) | estimate (choreography) |
| Window of 600 s of simulated time; older dashes go out | choice |

## 4. Light and visitor

| Shown | Status |
|---|---|
| 15 September 1913 and 15 April 1914, 08:30 local solar time, about 28 and 34 degrees high | same sun as the hall's bake (`hall_light.md`); month from the scenario, day and hour estimates |
| Sun intensity 7 (1 = 6,000 lux) and colour behind the glass, 10 outside | `hall_light.md` section 3, estimate |
| Penumbras: sun disc 0.53 degrees | physics |
| Haze: extinction 0.005 per m at the floor to 0.010 under the soffit, albedo 0.5 | upper part of the bracket in `docs/research/air_and_lamps.md` (0.001-0.005 and 0.003-0.012); estimate |
| Exposure adapts to about 80 % of the brightness change, within three stops | estimate, an eye and not a camera |
| Eye height 1.66 m, start at X 806.5 Y 287 ft | choice: beside a standing car in 1913, between lines 1 and 2 in 1914 |

## 5. Cost of a frame

GPU milliseconds (median) on the M2 for 2560 x 1440 output, high tier (render scale 0.55), hall and cars real,
men still stand-ins, 60 frames per view, 22 December 2026, machine load 69-80 from other projects.
Every pass ran about twice as slow in part of the frames (p90 of the whole frame 24-28 ms); the 10 % best took 10.4-13.4 ms.

| Pass | 1913 start | 1914 start | range over six views |
|---|---|---|---|
| scene | 5.8 | 7.2 | 4.4-7.3 |
| temporal upscaling | 2.6 | 2.7 | 2.6-3.1 |
| curve and lens | 1.1 | 1.2 | 1.1-1.3 |
| bloom | 0.7 | 0.7 | 0.7 |
| contact occlusion | 0.4 | 0.4 | 0.4-0.5 |
| sun shadow | 0.4 | 0.3 | 0.3-0.6 |
| combine | 0.4 | 0.4 | 0.4 |
| haze and shafts | 0.3 | 0.3 | 0.2-0.4 |
| floor reflection | 0.3 | 0.3 | 0.2-0.4 |
| **whole frame** | **13.8** | **13.8** | **13.8-14.8** |

The target of 13.5 ms is just missed, and the real men still have to fit. Measure again with
`tools/stage_shot.ts --cam start --size 2560x1440 --gpu 60`.

Live in the browser at 2560 x 1440 (`world/stage/core/test/shell.ui.ts --size 2560x1440`, same day, load 20-80), the
result changed from run to run: median 16.7 ms in most runs, but also 33 ms and once 83 ms, with single frames up to
200 ms. The main thread needs 13-15 ms a frame there, about two thirds of it three.js submitting the draws. In the slow
stretches the main thread was mostly idle, so the wait was for the GPU; other programs used it too, and how much is
theirs was not separated. At 1600 x 900 the median was 16.7 ms in five of
six WebGPU measurements (two of the six with stand-in hall and cars) and 33 ms in the sixth.
