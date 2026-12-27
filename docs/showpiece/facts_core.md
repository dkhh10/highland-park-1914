<!-- HANDOVER core, 26 December. Delete when done.
Tested as f4d904e9, all 33 stage tests on a frozen copy: green but clash (71 rows), contact (1), stock (3), idle (1), bodies, hall.clear.
Done: F70 (all 100 ways of 1913 clear of kits, 4 cm or more, way.test.ts); F69 empty stand; finish line of D260 asserted by clash.test and contact.test ("the guided walk"). F75 (driver calls wait for car and man, leave.test.ts). stage-men 7b21a646 is merged.
RED, known cause, not to be loosened: stock 0/3, one row each: `motor chassis.B.L2.stock.motors/0/1` at 234.0 s appears in view. Line 2 has one stock place under its runway; no room for a second (pier, leading man, men of line 3). Needs a delivery in the simulation. hall.clear 2/4, 10 rows, the same as on f70846f9: 7 times a walking man 11 to 16 cm in coat5 at a column, broom 16, fire bucket 6, hoist_plank 7 (w161, also after the men's merge).
M6 LEADING MAN: proven, neither place nor clock of core (0 cm, 0 degrees off his place, palms 0 cm off, lines 1 to 3). His left foot is in the air 0.83 s while the middle of his body is 35 to 42 cm beyond the standing foot. Cause is the step inside the clip: world/blender/stage/men/hoistclips.py `up1 = m0 + .55 * d, m1 + .05 * d` lifts the foot after the body has gone over. Moving the step or the place in core made it worse (five tries). Measured before the merge of 7b21a646; that line is unchanged in it, not measured again. Men: step earlier, then a new pack.
HOIST: depth left: L1 thigh 5 cm, shin 8; L2 shin 10 in the cradle at the end; L3 thigh 10 (1.1 s).
CLASH 1913, first 20 s: most depth is the motor crew w164 to w166 (legs through wheel, frame and brackets of the car they seat it in, and into each other while walking) and w167 in the front wheel. Kits of 1913 were placed so that no waiting man stands in one but small parts and rear axle (there before F70: 7300 and 3800 man-s in 600 s over all 100 stands).
F68 (choreoB.ts moveCars, fetching, carriersAt): cause: one crew at a time, the next sets out only when the one before has put its frame down; crews are free from 31 to 137 s of each cycle. Not on the guided walk. Plan: let the next crew follow as soon as the stack is clear; carry with handling, also the last 3.8 m onto the line. Open too: line end to stack, frames out of nothing under the presses, axles of op 3 without hands.
THREE COLUMNS: not run. bodies.ts must count regular rounds only (every 8 s), extra pictures only for hits; then cA, cB, HEAD one at a time. Walking 300 to 1017 man-s in 240 s not explained; most is op 2 on the side lines.
LEAD'S ORDERS OPEN: idle exceptions only shrink; the waiting 1913 crew looks at the man it waits for; films M1, M6, M2 last.
PLATFORM MAN in `start`: place was the cause for his legs (14 cm farther out: rail and guard clear on all three lines). Left: line 1 chain 6 cm in the trunk for 1.2 s, line 2 0.1 s; and he straightens for 0.6 s and bends again when `start` ends: clip and hand-over, not looked into.
RED contact, one row: bracket of kit.35.frame appears at 9.0 s, 13 m away: nobody lays a kit down in the simulation (facts_cars.md).
RED idle, one row: 1913, op 2, w22 waits 8.5 s at the frame of stand 54 (limit 8): the third man w23 comes late, held up by others on his way (0.8 m/s for the last 5 m). Not solved; the limit stays.
BODIES (core/test/bodies.test.ts) red in both years, measured 26 December: 1913 714 rows (f70846f9: 704), 1914 196 (192). It counts single pictures of passing men too, see THREE COLUMNS.
DASH KIT of 1913: a waiting man at 1.1/-1.65 touches it (166 man-s in 600 s over 100 stands); w167 has 6 cm of shin in the steering column (walk 0 to 10 s, 3 m). 1.36/-1.3 frees him but blocks stands 51, 61, 89; turned by 180 degrees he would have to spin it round.
TOOLS (build/stage/w10, not in git): snap.sh frozen copy, allways.ts ways, inkit.ts men in kits, walk13.ts clash list for other kit places. sim/ and scorer/ frozen, build/stage/vA and vB stay.
-->
# Facts and estimates of the stage core (choreography, sun, start position)

One line per thing the visitor sees. *Source id* resolves in `docs/sources.md`; *estimate* says so.
The simulation supplies who does what and when; this file covers where. Nothing here feeds the
simulation. Numbers live in `world/stage/core/plan.ts` and `ops.ts`.

## 1. From the simulation, unchanged

| Shown | Source |
|---|---|
| Operation, state, start and end of every man, gang, car and truck; belt positions, stops, milestones; stock levels | `sim/scenarios/slice2/chassis_A_sep1913.json`, `chassis_B.json` through `view()` |
| Worker values: pace 1.0, spread 0.49, allowance 0.083, the chassis set of record; nothing fitted on the magneto line | D010 (d), D013 F5, D253; `core/record.ts`, test `record.test.ts` |
| Opening state: the plant after one full shift | D021 |
| Line axes, rail heights, zones, 327 ft of chain, starting drive, door D, John R track | S106 p.672, S001 pp.139-150; `world/src/johnR.ts` |
| Columns, facade pitch, walls, west shafts | S106 p.20, S001 leaf 47 (both Feb 1914); D128 |
| Wheelbase 100 in, gauge 56 in | S001 p.20 |
| Frame width 23.2 in | scaled by the cars builder from S131 (Page 1915) p.34 Fig. 5, 23.2 in, about +-0.5 in; see docs/showpiece/facts_cars.md on branch stage-cars |

Shares of the men's time, 20 minutes after the opening state, one seed (`waiting` = no car, no part or blocked):

| | working | walking | resting | waiting |
|---|---|---|---|---|
| 1913, fitted values (wrong, before D253) | 22.5 % | 21.5 % | 0.0 % | 56.0 % |
| 1913, values of record | 22.7 % | 21.0 % | 0.1 % | 56.2 % |
| 1914, fitted values (wrong, before D253) | 18.2 % | - | 0.0 % | 81.8 % |
| 1914, values of record | 24.2 % | - | 0.0 % | 75.8 % |

Resting stays near nothing although the allowance is 8.3 %: in the simulation a man's waiting time counts against the rest he is
owed (`restOwed`), and nearly everybody waits longer than that. Waiting is large in this model, with estimated operation times.

## 2. September 1913

| Shown | Status |
|---|---|
| Two rows of 50 stands at 12-ft centres, gangs moving from stand to stand | S001 pp.135-136 |
| The rows stand in this hall, Y 120 to 720 ft, row 0 in the east bay, row 1 in the middle bay | estimate (D247, D248) |
| Chassis crosswise to the row; radiators towards each row's truck aisle | estimate (D247): lengthwise leaves 1 to 2 ft between neighbours |
| Shafts and columns already as on the 1914 plan | estimate (D248) |
| Place, side and posture of each man of a gang; changes of place inside an operation | estimate; S001 gives gang and work, not places |
| Who fetches a part and how: one man for tank, dash, muffler and radiator, two for an axle, three for frame and motor (`CREW`); sets out 14 s before the part goes on, raises it in the last 0.9 s before he leaves the stock, 7 s before (`CARRY`) | estimate; S001 pp.135-136 gives only that parts were brought by hand |
| Order in which kits go onto the car inside operation 4 (engine .08, dash .28, tank .42, muffler .58, radiator .72, small parts .90 of the operation) | estimate; the simulation times only the whole operation |
| The dash of 1913 is taken up from the outside, not from the car's side, where the front wheel is | estimate |
| Kits lie beside the stand; which kit lies where (`KIT_AT`, `KIT_BOX` in `plan.ts`: chosen so that pushed cars pass and waiting men do not stand in them) | estimate; that everything was brought by hand is S001 pp.135-136 |
| The three men who bring the 1913 motor: the one in front goes round ahead of the front wheel (0.16 m), the one at the crank case steps back 0.18 m past its other side, the one at the gear case comes straight in; at the pile the two at the side stand 0.08 m further apart each (`aside` in `crew.ts`) | estimate, so that nobody walks through the wheel |
| Men leave the car through the gap between its parts in which they stand (`GAPS` in `choreoA.ts`) | estimate |
| Truck aisles, docks at the south end, return through the west bay, order of the trucks | estimate; stock locations and distances are not stated in S001 |
| Two men of an idle gang push the finished chassis to the north end or along the aisle, out through door D and to the end of the street, at a walk; it moves only while both are at their places: one at its left, who steers and pushes, one behind (`PUSH` in `handling.ts`); he takes hold 0.6 s and leans against it 0.5 s before it rolls (estimates); the lane out of the west row is at X 772.7 ft, so that he has 0.35 m to the columns (estimate); they come back in through the door | estimate; the way out of the 1913 rows is not known (S142 pp.761-762 names a truck under the wheels, no men) |
| 1914, operation 33 (`wheels.ts`, phases and grips in `handling.ts`): one man on each side, front wheel, then rear. He fetches the first wheel while he waits and holds it ready at his hand, the second inside the operation. What is over or short of the usual times goes into starting, running down and tightening the nut | two men, wheels and nuts: S001 p.149; front first: S143; a man who holds wheels ready beside a row: R013; phases, order within the operation and places: estimate |
| One stock of wheels in the simulation is shown as four: rows between lines 1 and 2, between 2 and 3 and west of line 3, and the wheels of the man east of line 1. Together they are the simulated number | two chutes between the lines: S001 plan; the split and the places: estimate |
| The man east of line 1 has no room for a row (wall): he rolls his first wheel up by hand along the last 1.35 m north of the hub, after his hand has lain on it for 0.6 s (`ALONG`, `HOLD` in `wheels.ts`). Where it comes from before that is not shown | estimate; known gap |
| The ride, 1913: the visitor goes on foot, eyes 1.64 m above the floor, steps of 0.68 m that raise them by 0.012 m, at most 1.25 m/s, slower where time runs fast (`core/ride.ts`); one way along the window side of one car, with the light behind him: where time is left out he and the car stand still; where he stands at each job is chosen for the view | estimate; walking of today's adults, no source for a visitor of 1913 |
| The ride, change of year: the empty hall of 1914 with its line goes over into the hall at work, in 1.1 s from the visitor on; the men are seen at their places from the first moment (`core/change.ts`). Only in the free walk with a car of one's own do the men who wait within 7 m ahead and 1.6 m beside him walk the last 1.9 m to their places, in 1.55 s | estimate; staging, no source says how a shift took its places |
| The ride, 1914: he stands above line 1 (eye 2.2 m) while the car goes out under him to its motor; then goes with it, 1.05 m behind its middle, 2.42 m above the floor; at the front wheels he comes off on the left, goes round the man there (2.4 to 2.5 m) and stays 3 m ahead of the car; from the same place he sees it finished, lets it by and goes after it on the floor (1.64 m) to 2.8 m outside the wall (`STANDS` in `core/ride.ts`). Over the heads because on the floor beside the line men's backs hid the wheels (search over places, and a draft film) | estimate; places of the camera, not of a visitor of 1914 |
| Finished cars roll without a skid (`way.ts`): the rear axle follows the way, circle 2.8 m at the rear axle, 42 degrees at the front wheels, turned over 0.9 m of way; where the aisle is too short the men shift the car back, some more than once; 4 cm of room or more to walls, columns, shafts, cars and every kit, at all 100 stands. A kit lower than 0.25 m may pass between the wheels | wheelbase 100 in and tread 56 in: S001 p.20. Turning circle: estimate, no figure found (S131 gives neither circle nor lock). Reason for 2.8 m: with 3.0 m 22 of the 100 stands have no way out, with 3.27 m 41 have none. Shifting back: estimate |
| Lanes along the window wall (1913): finished cars X 813.8, returning trucks X 815.1, men beside a truck on the side away from the piers | estimate; free of the piers (face X 818.0), checked in motion |
| How fast a man turns: walking 183, standing 149, with a load 126 degrees a second; from 126 degrees on he stops and turns first | estimate within measured values of today's healthy adults, Sensors 2022, 22, 9322, table 2 (row in facts_men.md) |
| A walking man sees others 1.4 m ahead, keeps 0.56 m from middle to middle and steps aside at up to 0.7 m/s | estimate |
| Waiting men of 1913 stand in single rows along the column lines, 0.8 m apart, clear of what stands at the columns | estimate; that they wait and how many comes from the simulation |
| Men with a truck go behind it in single file, 0.75 m apart | estimate; the truck is 0.58 m wide (cars), between columns and shafts there is no room beside it |
| Trucks load in 20 places at the south end, none beside a column; they cross to the west bay in bays without a shaft | estimate; places in the picture only, no time or count of the simulation depends on them |
| Carriers without a truck stand from X 746.5 ft eastwards, clear of the rack beside them | estimate |
| The tank of a 1913 kit lies 0.22 m behind the middle of the car | estimate, so that the man at it is not in the way of the motor men |
| The wheel row between lines 2 and 3 of 1914 stands 0.45 m further south than the others and holds 16 | estimate, so that nobody has to stand in the column to take its last wheels; the wheels of all rows together are the stock of the simulation |
| Men go round the coats and buckets at the north and south faces of the columns, 0.30 m deep | estimate; things placed by hall |
| The man on the platform sets his feet 14 cm farther out while the motor goes down the last bit (way 0.34 to 0.37 m) | estimate, so that his legs stay clear of rail and guard iron when he bends over the tail |
| Finished cars of 1914 are parked at the kerb of John R Street in a row, up to three stay; when all places are taken the farthest is gone, and those more than 45 m from a visitor on foot. After the last operation, so outside the simulation | estimate |
| Waiting gangs stand along the column lines; they rest only while the simulation has them rest | estimate |

**The first gang of a 1913 stand waits while the simulation says it works.** Until the first axle is on the stand there is nothing there to
work at, so the men who do not fetch an axle stand and wait (D253). In the simulation the first operation starts at once for the whole gang.
Seen over 200 s: the operation takes 5.5 s (median, 7.8 at most), the first axle is on the stand after 5.1 s (6.3 at most, sometimes only after the
operation's end), and a man stands waiting for about 1 s or less (median), 7.2 s at most. Picture only: the event log of the simulation is the same with and without it.

**Points slid along the same part, 1913** (`places.ts`, search in `core/test/search.ts`). Only operations 4 ("add remaining components") and 5 ("completion"):
their texts name no fixed place. In every other operation the hands stay at the point. Reason where the last column is smaller than the one before it: so much less of the
body, clothes included, of the man who fits worst (up to 20 men take turns at one place) is in a part. Where it is not smaller (4,1,4; 4,4,5) the search preferred the slid place
on its other conditions (distance to other men, face to the work, free way in and out); which one decided is not recorded. 26 of the 30 men of these operations are slid, all estimates.

| Operation, stretch, man | Part | Hands now (m ahead of mid wheelbase / to the left) | Slid | Depth at the point itself | Depth now |
|---|---|---|---|---|---|
| 4, 1, 2 | side rail | 0.75 / 0.25 | 15 cm | 9 cm | 5 cm |
| 4, 1, 3 | side rail | -0.85 / 0.27 | 50 cm | 7 cm | 2 cm |
| 4, 1, 4 | side rail | 0.75 / -0.25 | 15 cm | 1 cm | 1 cm |
| 4, 2, 2 | side rail | 0.15 / 0.25 | 45 cm | 9 cm | 5 cm |
| 4, 2, 3 | side rail | -0.05 / -0.33 | 30 cm | 7 cm | 1 cm |
| 4, 3, 1 | side rail | 0.25 / -0.25 | 35 cm | 9 cm | 6 cm |
| 4, 3, 3 | side rail | -0.75 / 0.27 | 40 cm | 5 cm | 4 cm |
| 4, 3, 4 | rear axle | -1.35 / -0.50 | 50 cm | 10 cm | 5 cm |
| 4, 4, 1 | side rail | -0.55 / 0.27 | 20 cm | 8 cm | 5 cm |
| 4, 4, 2 | side rail | 0.15 / 0.25 | 45 cm | 9 cm | 5 cm |
| 4, 4, 4 | side rail | 0.05 / -0.25 | 55 cm | 8 cm | 4 cm |
| 4, 4, 5 | side rail | -0.65 / -0.33 | 30 cm | 0 cm | 0 cm |
| 4, 5, 2 | side rail | -0.05 / -0.33 | 30 cm | 8 cm | 4 cm |
| 4, 5, 3 | side rail | 0.15 / 0.25 | 45 cm | 9 cm | 5 cm |
| 4, 5, 4 | side rail | -0.45 / 0.27 | 10 cm | 5 cm | 3 cm |
| 4, 5, 5 | side rail | 0.85 / -0.25 | 25 cm | 6 cm | 4 cm |
| 4, 6, 1 | side rail | 0.15 / 0.25 | 45 cm | 9 cm | 8 cm |
| 4, 6, 2 | front cross member | 1.31 / 0.20 | 20 cm | 4 cm | 3 cm |
| 4, 6, 3 | side rail | 0.05 / -0.25 | 55 cm | 9 cm | 5 cm |
| 4, 6, 4 | side rail | -0.75 / -0.33 | 40 cm | 10 cm | 8 cm |
| 5, 1, 1 | front cross member | 1.31 / -0.30 | 30 cm | 9 cm | 1 cm |
| 5, 1, 2 | side rail | -0.45 / -0.33 | 10 cm | 7 cm | 2 cm |
| 5, 1, 3 | side rail | 0.95 / 0.25 | 35 cm | 5 cm | 0 cm |
| 5, 2, 1 | side rail | -0.75 / 0.27 | 40 cm | 4 cm | 2 cm |
| 5, 2, 2 | front cross member | 1.31 / -0.20 | 20 cm | 4 cm | 2 cm |
| 5, 2, 3 | side rail | 0.75 / -0.25 | 15 cm | 4 cm | 1 cm |

**Drawn and simulated truck trips differ.** The simulation's trip distance is a frozen input
(D108) that does not depend on the stand. The drawn path does. A truck keeps the simulated
departure and arrival, so its drawn speed varies; it is capped at 1.9 m/s and a truck that is
late catches up while unloading.

## 3. April 1914

| Shown | Status |
|---|---|
| Three chain lines, 45 operations, men per operation, men moving with the car inside their zone | S001 pp.142-150, S106 p.672 |
| Work point of an operation on the chassis | the part is named by S001: operations 3 to 8 p.144, 9 to 11 p.145, 12 to 28 p.147, 29 to 35 p.149, 36 to 45 p.150; the point is where that part sits on our model. The exact spot and how the men of one operation share it: estimate |
| Sides of 1914 that are named: 37 right-side bolts, 42 left-side bolts | S001 p.150 |
| Muffler work (19, 28) at the right, steering column and gear (22, 32) at the left | follows from where these parts sit on the model; not stated in S001 |
| With the wheels on (1914, operations 36, 38, 39, 40, 44) a man at the front axle stands ahead of the wheel (1.92 m before mid wheelbase) and turns back to his work; at the steering rod he stands behind the wheel (0.52 m) | estimate; checked: the straight way from hip and shoulder to the work crosses no wheel. Where a column or the car ahead keeps him from that place he waits; beside line 3 the columns stand too close, so these men work from the left (the side is an estimate) |
| Who helps to set the motor of 1913 down stands in his exact place 0.6 s before it comes down | estimate |
| At the front axle the man of operation 39 works opposite the radiator man (38), who is still at the same car; on line 3, where only the left side is free, 38 keeps the place and 39 waits | estimate; no open source names a side for operations 36, 38, 39, 40 or 44 (looked up in `chassis_open.md` and in the operation texts of S001 in `sim/params/chassis_B.json`) |
| Tank, dash and radiator of 1914 are in a man's hands for 4.6 to 6.1 s; the test asks for at least 4 pieces of each in 240 s, each 4 to 15 s in hands | measured; limits are estimates. Before the men fetched only when their operation begins, nine of them stood for 150 to 200 s with the part in their hands, and the old limit (more than 1000 pictures) counted that waiting, see the table below |
| A man steps up to 0.22 m nearer to the frame when a neighbour keeps him from standing opposite his part, and only before the wheels are on (operation 33) | estimate |
| Side of the car, posture, man's distance 1.02 m from the line axis | estimate |
| Three men of operation 3 carry the next frame from the stack to the head of the line | estimate; S001 gives the men, not the path |
| The 1914 motor on its hoist, operation 10 (`hoist.ts`): two chain blocks side by side, slings round both ends, runways across the lines; one man on a raised platform beside the rear end with his hand on the tail, one ahead of the motor with a foot on the rail and his hands on the front end | S001 p.144 = S147 p.23, plate "Lowering Motor to Place on Chassis" |
| **Deviation from that plate:** the man ahead of the motor has his foot on the LEFT rail, the plate shows the right one; our motors come over from the west, so he comes from there | estimate (D263) |
| The first man leads the motor over by its front end and stays at that end; nobody leads at the tail, because between brackets, guard irons and tank a man stands up to 16 cm deep in them (measured 24 December). Who works which hand chain, height of the platform (0.20 m), times and speeds | estimate |
| Places and postures of all men of 1914 and 1913 (`places.ts`): found by search with the drawn bodies, not set by hand; eyes 0.3 to 0.6 m from the work, 0.10 m of air between heads, different postures for neighbours | estimate |
| A man who walks and gets less than 0.25 m farther in one second looks for a free way round everything within 3.2 m (`free.ts`); no spell on the spot may be longer than 4 s (`spot.test.ts`, F65) | estimate |
| Whoever puts dash, tank or radiator on first turns to the car, to within 3 degrees | estimate |
| A finished chassis runs on to the starting drive; the man of operation 45 drives it out through door D into John R Street | start on the drive: S106 p.672; that this man drives, and that he goes straight to the next car if one stands ready while he walks back (F75; none stands longer than 60 s without him, leave.test.ts): estimate; exit and direction: estimate from the plan |
| The driver gets on by the step at the car's side (`BOARD_STEPS` in `board.ts`: reach, grip, lift, move, seat, release); the car starts only after that, and at the kerb he gets off the same way backwards, with the car standing. After the last operation, so outside the simulation | estimate |
| Walking and driving speeds (men up to 1.8 m/s, cars up to 1.8 m/s) | estimate |
| How a man goes (`agent.ts`, `walkTo` in `wheels.ts`): setting off he turns with his first steps, at 0.3 m/s while his way lies more than 70 degrees beside him and 0.6 m/s down to 40, up to 240 degrees a second (Sensors 2022, 22, 9322, as in `men/stance.ts`); then he faces where his way goes 0.2 s later, and turns to his work while he arrives. A way of up to 0.6 m he goes in side steps, at 0.6 m/s at most, and so the last 0.35 m. After putting on the radiator he steps back past the front wheel before he turns. Before 23 December he walked 35 to 110 degrees beside where he faced, and his thigh swung into the wheel (F53) | estimate, except the turn |
| How late the gang of 1913 has the front axle on its car: 8 s after the end of the operation in the median of the late ones (23 of 32), at most 22 s; the rear axle 8 s, at most 12 s. For most of the cars it is up to 11 s; the last six lose another 6 to 11 s because the gang meets others at a corner of the middle aisle and they squeeze past one another. The operation of 5.5 s in the median (D261) is too short for the way, the lifting and the setting down at a man's pace; time and crew stay as they are. The visitor sees them come late; no axle moves without hands | measured on the picture, 420 s at 30 pictures a second, one seed, 24 December; a question for the historian |
| To the next heavy part of 1913 a man walks at up to 2.1 m/s when he would be late otherwise (`BRISK_WALK`), about where walking turns into running; only when its operation has begun without him up to 2.6 m/s | estimate |
| The heavy parts of 1913 are on the car some seconds after the simulated end of their operation, because it is shorter (3 to 6 s) than the way of the crew. Median of those that are late, 420 s from second 1262: front axle 10.6 s, rear axle 7.7 s, at most 16.3 s; frame and motor in time. None may be on without hands, and the median stays under 12 s: `crews.test.ts` (F35) | measured; the limit is an estimate |
| Who takes hold of a part comes from his own place to his place at the part within half a second, on a way that only gets shorter, no faster than a man steps; from then on he stands exactly there. Before, he had to be there in the same picture: that was a jump of up to 26 cm (`stance.test.ts`) | estimate |
| A hand truck of 1913 stands until the man who pushes it is back at the bar; so its men are called from the loading 5 s before the way has to begin, and it leaves 2 s earlier than the way takes (`choreoA.ts`). When the parts are at the stand is the simulation's | estimate |
| The first wheel stands at the car before operation 33 begins, whatever the stagger of the man | estimate |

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

Tank, dash and radiator: the first man of operations 8, 18 and 38 takes the part from the table at the foot of its slide when his operation
begins, puts it on straight away and works on it for the rest of the operation (`FETCHED`, `fetchInHand`). Until then he waits with empty hands. The
operations last 23 to 83 s here, table to car about 7 s. Before 23 December he took it after the last car and stood with it in his arms for 94 to 113 s.
Platform and slide: S106 p.672, S001; that this man fetches it, and when: estimate.

Phases of tank, dash and radiator in one man's hands (`FETCH_STEPS` in `fetch.ts`): reach 0.6 s, grip 0.3 s, lift 1.3 s, carry and wait
as long as it takes, seat 2.4 s, let go 0.5 s. They fill the operation and never change its time. All estimates.

A waiting man takes the next part in his hand when a car comes within 1.8 m (`HELD` in `ops.ts`): the
parts are S001's, that he holds them ready is an estimate. Otherwise a waiting man only stands, looks at the car that comes from the
south and walks back to meet it; nothing he does may read as work (D253).

### Hands on the named part, waiting men, frame line (24 December)

| what | value | basis |
|---|---|---|
| Work points (`LINE_OPS`, `PLACES` in `ops.ts`) | on a drawn surface of the part that the operation names, 5 cm at the most; `named.test.ts` holds the list of parts | the part: S001 pp.135-136, 142-150; the exact point on it: estimate |
| Before | 55 of 163 men of 1914 in the measured window had their point more than 5 cm from any drawn part, up to 25 cm (operations 35, 38); operation 7 was at the rear irons, 14 and 15 on the side rail, 33 inside the wheel, 41 half a metre from the globe | measured 24 December; they had been set by eye |
| Operation 3 | at the rear-spring shackles: the axle hangs 15 cm lower than on the finished car until it is on | S001 names the shackles |
| Operation 10 after the hoist | one man at the front seat of the motor, the other at the universal joint, at the places where the hoist leaves them | S001 names motor and universal joint; who does which: estimate |
| Operation 39 | at the lower hose; the upper one lies in the middle behind the radiator, out of reach from the side | estimate |
| Operation 41 | S001: "In pit". The hall has no pit, so the man works from the floor and no place is free for him | **open**: deviation from the source |
| Waiting man of 1914 between two men at work | steps back from the car until he is clear of both; beside the platform of the hoist down to the floor | estimate |
| 1913, men who push the car out | wait 0.6 m outside their places until 0.9 s before step 5 is done | estimate |
| 1913, tank and muffler | brought by the man whose own place it is at that time (men 3 and 5 of the gang) | S001: carried by hand; who: estimate |
| Frame line of 1914 | the frame moves evenly, 3.3 m during operation 1 and 2.1 m during operation 2, then 0.2 m/s to the end of the line; median pace 0.20 m/s, never above 0.35. The men go with it, hands on it | "On moving line", chain-driven, to the south: S001 p.142, leaf 164; lengths and pace: estimate, the times are the simulation's |
| Man on the platform of the hoist, after the slings are off | he waits 3.1 s until the empty chains have risen past him (way of the car 0.385 to 0.48 m), then works at the universal joint until his operation ends, 12 to 13 s; the same on all three lines, measured. Up to 5 cm (line 1), 10 cm for 0.8 s (line 2) and 10 cm for 1.1 s (line 3) of leg in guards and brackets are left | place found by search (`places.ts`), posture: estimate. Before, he stood still for all 18 s (D263) |
| A man at work is not drawn waiting for more than 2 s | exceptions with reason and longest time in `core/test/idle.test.ts`: hoist, second man at a table, crews that lift together, nothing on the stand yet | the lead's rule, 24 December |
| 1913: when a man leaves for a heavy part | each by his own way (1.2 m/s, the way 1.35 times the straight line, 1.2 s to spare); the crew lifts as soon as all are there | estimate; before, all left at once and the nearest stood at the motor for up to 10 s |
| Crew of operation 1 | the press man stays at the press on the outer side of the line, his hand on its bolster; the two handlers go with the frame | "one press man and two chassis-frame handlers", S001 p.142; where each stands: estimate |
| Crew of operation 2 on the frame line | they walk beside the frame with their hands on it while it goes evenly along the line, then walk back to the next one (measured in the picture: median 0.20 m/s, most 0.35) | crew and time: the simulation; that the frame moves evenly during the work: estimate |
| Hands of the men of operation 3 at the frame stack | under the side member, 0.30 m from the middle of the frame, at the height the frame lies at | estimate; before, the middle of the frame, where there is no metal |
| Loaders at the docks, 1913 | at the free end of the truck, both hands on the load; no part in their hands | where they stand: estimate. The simulation knows the time of loading but no moment for a single part, so the load is on the truck from the start of its round: open point |
| Side of operations 21, 29 and 34 | left at the pedals (21), right at the feed pipe and the carburetor (29, 34): where the drawn part is. The search had kept the men on the side they happened to stand on | S001 names the part, not the side; side from the model of the car |
| Axles of operation 3 | they come up to the springs only when the men are at them (from 36 % of the operation on); before, they rose by themselves while the men still walked | D259; shares of the time: estimate. Open: they come along under the frame from the south end without hands |
| Motor of operation 10 after a cut | a car past the hoist has its motor in the frame at once; before, the opening of 1914 showed two cars without a motor and men working on nothing | fault of our own, no source needed |
| Frame line, open | the frame appears under the presses out of nothing, and goes from the end of the line to the stack with nobody at it | S001 does not say how frames are brought or taken off |

`points.test.ts` is gone since 24 December. It drew straight lines from the hip and shoulder of an upright man, `bodies.test.ts` measures the body as it is drawn, with
forearms, for every man at every point where he stands for 1.5 s or longer, in the same four minutes. On the state before the table it shows man w136 of operation 36
in the front wheel (forearm 4 cm) and in the bridge post (11 cm).

## 3a. Paths of light (`world/stage/trace/`)

An interpretation, and labelled so on screen, in the historian's words (D252, `facts_workforce.md` section 3, S422 to S424):
"Light paths: our interpretation, inspired by Frank and Lillian Gilbreth's motion photographs of 1913. We know of no evidence
that Ford used them here." The panel also says that the ways between the work places are our estimate.

| Shown | Status |
|---|---|
| Continuous lines: orange on the floor under each man, blue over the dash of each car; a disc under each man. They begin with one man who is about to fetch a part (1913) or one car on a chain (1914), then his gang, then the hall; the clock runs ahead meanwhile (up to 60x and 30x) and covers the same length of plant time in both years (`STORY` in `overlay.ts`, test) | choice; the man and the car are picked from the live state (`Director.focus`) |
| 1914 only, said on screen: men who fetch stock are missing (the simulation of 1914 does not contain that walking), so the picture is somewhat too calm | D253 |
| Who works at which car or zone, when he walks, when a car moves | simulation |
| The way a man takes between two places, the place of the line on a car (over the dash) | estimate (choreography) |
| Window of 600 s of simulated time; older pieces go out | choice |

## 3b. The change of year and the guided walk

| Shown | Status |
|---|---|
| The change is a cut between two dates about seven months apart, shown in slow steps: men, stands and cars of the one year go, plant, cars and men of the other come. The words name the two months. It does not claim that the hall was rebuilt like that, or how long it took | staging |
| Order: the clock comes to rest (1.0 s), men go, the plant changes from the visitor's feet to the ends of the hall, cars come, men come, the clock takes up (about 8 s in all; again after the first time: 1.1 s). Each step runs through the hall as a wave; at one place a thing is half there for about 0.2 s | staging |
| First moments: the 1913 simulation is entered 1212 s after its opening state, shortly before three men set out for a motor; the 1914 one at 63 s | choice of a moment; what happens is the simulation's |
| The guided walk (about 104 s, `tour.ts`): one motor carried and set by hand, a finished car pushed out, the lines of 1913; from the same place the change; then a motor from the hoist, the lines of 1914, wheels, radiator, a car driven off. The eye is 1.66 m above the floor but for the views of the lines and the change, which are taken from 9.6 ft. For the hoist the visitor stands south-west of the drop: from the north the man who waits there would stand before the motor, and he is not moved for the picture (D253). Views change through dark (0.4 to 0.5 s in the film) | staging |
| Viewpoints of the walk: the views of the lines from 10.1 ft (3.1 m) above the floor; the 1913 car pushed out is seen from X 803, Y 636 ft, a gap between two stands, with the eye on the middle of the car and its two men; at the first motor the eye walks 1.5 m nearer after 4 s; the radiator of 1914 is seen from X 776.5, Y 465.4 ft, beyond its slide, 2.6 to 3.3 m from the man, where rays from the eye reach both his hands longest | choice of a view; nothing stands or happens there for it |
| A finished 1913 car counts for the push-out once it is within 2.2 m of the window wall inside the hall | choice of a moment |
| Before each view the unseen plant runs on until that work is being done: a gang about to fetch its motor (`Director.lift`), a car that reaches operation 10 (`untilDrop`), operations 33 and 38 on line 3, a car on its way out. Only a moment is looked for; no man is given work | live state |
| How long the plant ran on, 1913 first view excepted: 39, 82, 92 and 2 s of its time (one seed) | measured, `core/test/led.ts` |
| How the motor travels inside operation 10 | estimate, see facts_cars.md |
| Where the two men of operation 10 stand (agreed 24 December, not yet built): one outside the line on a low platform along the rail, beside the rear end of the motor and next to the tank, upright, arms down and forward, hands at the motor's rear end; the other in the gap between this car and the one ahead, turned back to the motor, one foot up on the rail, the other lower between the rails, hands at the motor's front end | read from the photograph S001 p.144 "Lowering Motor to Place on Chassis" = S147 p.23 "Installing Motor on Final Assembly Line", medium confidence (small print, one moment) |
| On which side the platform lies: the car's right. In the picture it is the near side; the hall is seen towards the south-west and the line runs north. Our stock motors stand at the left | reading of the picture; that all three lines were alike: estimate |
| Height of the platform 0.2 m | estimate from the picture: its legs against the height of the man on it give about 0.16 to 0.21 m, its top against the rail (24.5 to 26.75 in) about 0.28 m |
| That the man in the gap also works the hand chain, and draws the motor over the line with it | estimate; in the picture the chains hang beside him, his hands are at the motor |
| Free width of that gap at the height of axles and frames: 1.09 m (cars 3.81 m apart, front end of the one at 1.31 m, rear axle of the next at 2.40 m) | measured on our model |

Traffic of 1913, two faults of the choreography found and mended on 23 December: two finished cars that came to door D from both ends of the aisle
waited for each other for ever (from about 600 s on), and trucks that met at crossings did the same (none moved after 800 s). Cars now go
by the length of way they have left; a truck that has stood 6 to 12 s before another that stands too goes on past it. The paths may then cross
within a metre: about one pair in the hall at any moment.

## 3c. The free walk with one car (`need.ts`, `follow.ts`, `mount.ts`)

The words are put together from the state of the simulation and of the choreography; nothing is said that neither of them has. No count of cars, no time, no distance is shown (D253).

| Shown | Status |
|---|---|
| 1914: what the men of each operation do ("Men lower the motor into the frame"; "a man" or "men", no number), operations 3 to 45 | S001 pp.142-150, by the operation's own entry in `sim/params/chassis_B.json` (S001 pp.142, 144, 145, 147, 149, 150); shortened. Operation 45, one driver: same |
| 1914: "The chain carries your car to the next men": the car is between two operations | layout of the simulation: where the stations lie on the line is an estimate (section 3) |
| 1914: the part named as the next is one of nine: axles, tank, motor, dash, muffler, wheels, radiator, water, drive-off; the pans under the motor are not named as next, for they cannot be seen where they go on (F136); operations that put nothing big on are only told while they run | S001 pp.144-150; the choice is ours |
| 1914: "Two men wait up the line", "Its man is still at another car" | live state of the simulation |
| 1913: order axles, frame, wheels, motor, dash, tank, muffler, radiator, small parts, water and gasoline | estimate, as in section 2 (the simulation has steps, the order inside one is ours, `KIT_USED_AT`) |
| 1913: "axle crew", "frame crew", "wheel crew", "motor crew", "finishing crew" | names ours. That crews went from car to car: S142 p.761, S143 p.443; that they were split like this: estimate |
| 1913: "None has been sent yet", "is on its way", "is here", "waits for the motor"; how many men work | live state of the simulation (gang and its state) |
| 1913: "at the stock", "Four men come to put it on a truck", "is being put on a truck", "on a truck, on the way here", "lies ready beside the car" | live state (round of the truck, delivery); that everything was brought to the stands by hand: S001 pp.135-136; trucks, routes and loading: estimate |
| 1913: who takes the part, and when | choreography, estimate |
| "Goes on", "brings", "drives out", "push it out" | only while the choreography has hands at the part, or the car moves (F125, test own.test.ts) |
| 1913: the muffler is brought by the second man in a crew of four, by the fifth in one of five | estimate; that a man of this crew puts it on is the simulated operation, until 26 December nobody was drawn doing it |
| 1913: a pushed car is "outside, finished" 14 m from the door; the men push it on, the visitor stays | estimate; where the cars were put is not simulated, the choreography takes them out of the picture at the end of the street |
| "They also fill it up; the picture does not show that." | water and gasoline (both years) are in the simulated operations; no can or hose is drawn in anybody's hands |
| 1914: "Men and part were here before your car came"; "tank: ready" | said when the men of the operation were free before the car reached them (live state); that the stock never runs out: estimate, as in section 3 |
| 1913: "your car waits", "muffler: awaited" | live state: no crew at the car, or the crew lacks a part, or the way out is not clear. How long is not said (chassis results are sealed) |
| "The same step" after the change of year | only for the same part; otherwise the page says that the other year has no such step and names the nearest (frame: axles; small parts: radiator) |
| Finished car of 1914: the chain carries it on, its driver gets on at the end of the line | S001 p.150 has the operation; the simulation ends it while the car is still on the chain, the choreography has the driver get on where the chain ends: estimate |
| The mark of a part at the stock stands over the pile, not over one certain piece | the simulation does not tell the pieces of a pile apart |
| Time runs faster when the visitor asks for it, up to 20 times life while nobody works on his car and up to 12 while men work, with its rate as the sign; at life pace while hands bring or set a named part. It is one run: nothing is left out. What then goes faster than 8 m/s against the hall leaves its light behind for about 0.3 s, as in a long exposure; hall, cars and men at their places stay sharp (D299) | staging, all values estimates, chosen from pictures |
| What is said to be done to his car is what the hands of the men in the picture do at that moment: "takes", "brings", "puts on" by the phase of the grip, the work of an operation only while somebody in the picture is at it, "a man" or "men". When nobody is, the page only says where the car is (D300) | live state of the choreography |
| The other year at the same step: it is the car he left there, at the moment he left it or later, "later" when time was left out; only when he has none there, or it has left the hall, another one at that step, and the page says so. The car of 1913 and that of 1914 are different cars | staging; "seven months": as in 3b |
| 1914: "A man takes the gasoline tank from the rack.", "A man brings ...", "A man puts on ...", then "Men fix the gasoline tank." | the operations are S001 pp.144-147; which hand does what inside one is the choreography's: estimate |
| 1914: "The body goes on later, outside in the street" | S001 p.139 (bodies slid down an incline, men lifted them onto the chassis), pp.151, 156 (chute on John R street, body set on there; `chassis_open.md`). For 1913 S001 has nothing (item 13 there): nothing is said |
| Water and gasoline of 1913, starting the motor of 1914 | told while the men are at it, no mark and no key of their own, for little of it is drawn |
| He stands on his car over the rear end of the frame, 2.25 m high, the same in both years; a step back, a lean forward, bent under the platforms (`mount.ts`); stem and outline of the marks; the room he makes for passing men on foot (`yield.ts`) | staging, all values estimates, chosen from pictures (D292). Nobody rode on a car in the plant; the page does not say so |
| End of a year: "It stood in one place, and men and parts came to it." (1913); "The men and the parts kept their places, and the chain brought the car to them." (1914) | 1913: S001 pp.135-136 (parts brought to the stands by hand); that crews went from car to car: S142 p.761, S143 p.443. 1914: S001 pp.139, 142-150. No number, no word that one year was faster (D267, D270) |
| 1913: "It begins when all its parts are; the muffler is not here yet" | live state: the simulated crew begins only when every part of its operation lies at the stand |
| "Its driver waits until the way is clear" (1914) | live state of the choreography: the car stands before the door |
| 1914: the man takes the muffler from the pile beside the line; on line 1 it is not announced | the operation is S001 pp.144-147; pile, way and grip: estimate (D290) |
| After an ended year: "Your car of 1913 is finished. This is another one, of 1914." | live state; that the new car is near its beginning is staging |
| "Men fix the pans under the motor, out of sight." and the other work under the motor (1914, operations 30 and 31) | operations: S001 pp.144-150; "out of sight" is what the picture shows: the work is hidden below the motor |
| "It is at another step: the dash with the steering wheel.", "It is finished." after a change of year | live state of the car he left there |
| 1913: the way through the hall is shown whole, faster than life when the visitor asks for it | staging; the way itself is an estimate (section 2) |
| "Go along with a car, or back to it" (key C) | staging |

## 4. Light and visitor

| Shown | Status |
|---|---|
| 15 September 1913 and 15 April 1914, 08:30 local solar time, about 28 and 34 degrees high | same sun as the hall's bake (`hall_light.md`); month from the scenario, day and hour estimates |
| Sun intensity 7 (1 = 6,000 lux) and colour behind the glass, 10 outside | `hall_light.md` section 3, estimate |
| Penumbras: sun disc 0.53 degrees | physics |
| Haze: extinction 0.005 per m at the floor to 0.010 under the soffit, albedo 0.5 | upper part of the bracket in `docs/research/air_and_lamps.md` (0.001-0.005 and 0.003-0.012); estimate |
| Exposure adapts to about 80 % of the brightness change, from 1.2 to 80; two fifths by the light at the visitor's place, three fifths by what he looks at, so that a turn of the head changes less | estimate, an eye and not a camera. Until 26 December it stopped at 9: most views west of the window bay stood at that stop |
| Where the eye opens beyond 3 (its value at the windows), bright places follow only in part, dark ones are lifted a little more; up to 3 the picture is as before | estimate: each part of an eye adapts to what it sees |
| Light at 1.5 m: about 2,000 lux at the windows, 150 to 250 lux in the west bay | baked (`hall_light.md`), 1 = 6,000 lux is an estimate |
| Eye height 1.66 m, start at X 806.5 Y 287 ft | choice: beside a standing car in 1913, between lines 1 and 2 in 1914 |

## 5. Cost of a frame

Paired: version A (before round 2, 8f535d81) and version B by turns in one run, 8 blocks of 24 frames, camera moving, simulation
running, 2560 x 1440, high tier (render scale 0.55), hall and cars real, men still stand-ins, M2, 22 December 2026, load 5-13.
`tools/stage_ab.ts`; median ms, difference = median of the block-by-block differences.

| View | main thread A | B | B - A | GPU A | B | B - A |
|---|---|---|---|---|---|---|
| 1913 start | 7.9 | 4.8 | -3.1 | 13.9 | 12.1 | -3.8 (quarters -9.7 to -1.1) |
| 1913 along | 9.2 | 5.3 | -3.8 | 15.0 | 22.3 | -0.2 (quarters -55 to +8: disturbed) |
| 1914 start | 8.2 | 3.7 | -4.2 | 15.2 | 13.2 | -1.9 (quarters -52 to -1.1) |
| 1914 along | 7.9 | 4.0 | -3.8 | 13.7 | 12.4 | -1.5 (quarters -2.7 to -1.3) |

After this run the chain, rails and tank got their finest level back up to 2.6 m; that is not in these numbers.
Targets: main thread 6 ms, met in all four views; GPU 11 ms, not met (best quarter 11.4-12.8).

- Main thread: hall and cars draw through one `DrawPool` each (`core/pool.ts`), so three.js handles a few meshes instead of
  hundreds. Render bundles would gain at most the 0.1-0.2 ms that recording draws still takes (CPU profile, 1914 start: 3.4 ms a
  frame, `writeBuffer` 0.9, draw 0.12), and a bundle would freeze a draw list that changes every frame: not used.
- GPU: cars are the largest part of the scene pass (4.4 of 7.8 ms in 1914, 1.7-2.5 of 5.9 in 1913). Levels of detail now
  change at half the distance they did (the finest ends at 1.3 m), except tank, chain and rails, where straps and round rollers were lost. The sun shadow costs 0.7 ms, so caching its static part would gain little: not done.
- **GPU numbers count only when every frame waits for the GPU.** With frames in the queue the work of other programs lands inside
  our passes. The table of 22 December that stood here before (13.8 ms) was measured with a queue.

### Men in motion, the GPU's clock (26 December)

Before is 9163518b. M2, 2560 x 1440 unless said otherwise; torn outlines at 1600 x 900.

**Why men broke up.** One part off at a time, consecutive pictures of the 1913 aisle: the teeth stay without occlusion, reflections, haze and at full render size, and go without
history. A place kept its past unless a nearer thing *that moved* had left it; a leg or a cart that comes out from behind a man who *stands* took his dark
edge along once in every picture. Now the past is dropped where the two have moved differently (more than 0.3 pixels), whichever of them it was. The steps of one to two pixels that
remained are the coarse pixels themselves (0.55): men's outlines are drawn once more at the size of the finished picture, four samples a pixel, and what is man and
what is not are gathered apart and put together along that line. Not a cause: the place of a man a frame ago. In 300 pictures of each year no man was given another man's; those
beyond 14 m who stand are posed every second or third picture, and their last pose is the one that was shown.

`core/test/torn.ui.ts` counts pixels at the outlines that nothing in the settled picture of the same poses explains:

| % of the outlines | man walks past at 3 m | across 1913 | end 1913 | aisle 1913 | start 1914 |
|---|---|---|---|---|---|
| before | 0.81 | 0.83 | 0.45 | 0.15 | 0.32 |
| now | 0.38 | 0.50 | 0.35 | 0.05 | 0.17 |
| limit | 0.6 | 0.65 | 0.4 | 0.1 | 0.25 |

**The clock.** Passes that do the same work in every picture (bloom, curve and lens: the yardstick) take between 1.4 and 2.0 ms within one minute: the chip lowers its clock until a
picture just fits. The GPU milliseconds of one view therefore range from 10.5 to 15 and say little. Divided by the yardstick ("one clock", `tools/stage_ab.ts`) the
quarters lie 0.3 ms apart instead of 3. Medians, before and now by turns, load 160 to 170:

| ms | GPU as read | | at one clock | |
|---|---|---|---|---|
| | before | now | before | now |
| 1913 start | 13.53 | 15.46 | 11.44 | 11.94 |
| 1913 along | 13.45 | 14.91 | 10.83 | 11.68 |
| 1913 near | 15.49 | 16.66 | 10.35 | 11.25 |
| 1913 across | 14.87 | 15.83 | 11.43 | 11.33 |
| 1913 end | 16.10 | 15.77 | 12.00 | 11.97 |
| 1913 between | 16.78 | 18.00 | 12.17 | 11.96 |
| 1914 start | 14.06 | 13.60 | 13.27 | 12.88 |
| 1914 along | 14.41 | 14.97 | 10.69 | 10.97 |
| 1914 near | 12.34 | 13.44 | 11.04 | 11.22 |
| 1914 across | 13.97 | 14.29 | 10.04 | 10.47 |
| 1914 end | 13.38 | 14.82 | 10.68 | 11.08 |
| 1914 between | 13.86 | 14.17 | 10.21 | 10.72 |

The governor took a slow clock for a dear scene and went down to pictures that saved nothing. It now reads its time by the yardstick. What the steps save at one clock (1914 start, 1914 between,
1913 start, 1913 between; frame 13.3, 10.9, 13.1, 13.3): 0.52 and 0.95 of the size 0.67, 0.54, 0.23, 0.16; 0.46 and 0.8: 1.64, 1.95, 1.27, 0.88; 0.42 and 0.7: 2.27, 2.41, 2.90, 0.82. Men's two finest meshes at
half their distances: 1.18, 0.22, 0.07, 1.28, and no difference that can be seen side by side at 3 m. So men get coarser meshes sooner (`core/detail.ts`): 0.65 of the distance at the start, 0.4 below it. Two steps down are left, 0.52 (6 %) and 0.46 (13.5 %): with steps of 3 % the governor could not tell a gain from noise and wandered. The meshes of the cars save as much again, but the straps of the tank and the round of the tyres go: not used.
Outlines cost 0.5 ms and 0.4 more in the scene pass, which overlaps with them. Vertices send the place once instead of four times (`light()` in `pipeline.ts`): -0.9 ms at the 1914 start, not measurable elsewhere.

In 1913 the late pictures come from the main thread: it reads 17 to 20 ms while the GPU needs 11 to 13. The governor went down for that as well. Now it goes down only when the GPU is the slower of the two,
and a slow main thread does not keep it from coming back to its start.

Live, the ride with one car, Chrome window. Median 16.7 and p95 33.3 to 33.5 ms in every run of the table.

| | load | levels, share of the ride (render size) | longest picture, over 100 ms |
|---|---|---|---|
| before | 86 to 169 | 3 to 6 (0.48 to 0.42): 100 % | 150 ms, 5 |
| before | 62 to 50 | 4 and 5 (0.46, 0.44): 85 % | 100.2 ms, 1 |
| before | 64 to 74 | 2 (0.50) 41 %, 4 (0.46) 46 % | 83 ms, 0 |
| before | 37 to 98 | 5 (0.44): 78 % | 83 ms, 0 |
| now | 86 | 0 (0.55) 55 %, 1 (0.52) 45 % | 83 ms, 0 |
| now | 73 to 96 | 0 (0.55) 52 %, 1 (0.52) 48 % | 83 ms, 0 |

Nine more runs with earlier forms of the governor: four of them had one to three pictures over 100 ms (up to 184), at loads of 27 to 165. None fell on a change of level where that was recorded; the cause is not found.

### Edges, light on the men, tone curve (round 4)

Torn edges: share of the picture that differs by more than 24 of 255 from the same moment settled, 1600x900, 60 steps a second. Old view of the aisle with one
part off at a time: all on 1.62 %, contact occlusion off 1.58, reflections off 1.54, haze off 1.79, full resolution 1.19, no history 6.42. So the cause is the
history of the temporal upscaling around things that move, at 0.55 of the size. Now, with the last tone curve: aisle 1.62 to 1.09 %, walking visitor 2.71 to
1.72, west 0.72 to 0.42. A tone curve that shows more in the shade also shows more of the difference, so the gain in edges alone is not smaller than that.

Cost of the new upscaling, local exposure and probe light together, 1440p, old and new by turns, five rounds, load 17 to 21: 1914 start +0.67 ms (quarters 0.65 to
0.73; frame 17.53), 1913 start +0.64 (0.20 to 0.90; frame 13.71). An earlier run at load 40 gave +0.46 for 1914. The upscaling itself costs no more than before.

Local exposure after that round was found to flatten the sun: of the light between the darkest and the brightest 5 % of the picture, 5.8 stops were left at the
1913 start, 4.5 at the 1914 start and 5.3 in the aisle, against 8.0, 6.9 and 8.4 without it. It is now 0.08 for the dark, 0.1 for the bright and 0.2 for things near by
(was 0.3, 0.35, 0.25); with 0.05, 0.1, 0.2 it measured 7.5, 5.9 and 7.3. The numbers are chosen by eye in our own hall, not by a photograph.

See-through skins (dark under a tyre, painted marks): until 23 December they wrote over the floor's normals, roughness and bounce light, and the floor became a pale mirror
in the shape of the patch. `skin()` in `pipeline.ts` blends these as well; cost 0.00 ms (quarters -0.08 to 0.01).

Cost, 1914 start, 1440p: upscaling -0.42 ms (the history of a coarse pixel is asked once and not nine times), curve and lens -0.50 (the screen curve is read from a
grid of 48 x 48 x 48 colours, at most 3 of 255 off in two views). A coarser fifth level of the cars -0.84. Together the 1914 start now takes
14.41 ms (was 17.18), the 1913 start 12.06, at full quality, every frame waiting for the GPU, load 48 to 62. Of the 14.41, men take about 2.3, the hall 4.9, the cars 1.9. Without gain: fewer samples of the sun's shadow (12 to 8 and 8 to 6), a loop-free shadow filter.

Tone curve: contrast 1.2 around 0.18 as before, but with a shoulder; the old one cut off everything above 0.75. Chosen by the shape of the curve, not by a photograph.

Reach: a man of 1914 stands so that his work is 0.78 m before him or nearer (estimate; an arm's length with a slight bend). Heavy parts of 1913 are carried by a
group at 0.45 m/s and held 0.7 s over their place (estimates, `HAUL` in `ops.ts`); the men's places at the part are estimates too, set by where the hands lie. A loaded man whose way lies beside where he faces goes in side steps of at most 0.75 m/s until he has turned. A group with a part goes at 0.7 m/s on the average at most when the operation is short, unless a man of it comes late (estimate). Loaded and sideways faster than 0.9 m/s: 4 to 6 % of that time in 1913, before 6 to 8 % (two stretches of 110 s, seed 1). A hand truck has one man at the
bar, 1.65 m behind its centre, since the bar is 0.58 m wide; the others of its crew walk at the sides (estimates).

Open: a cool gloss on the floor in the shade beside sun patches, also under a car or a truck. It stays with reflections off and with haze off; it comes from the
hall's analytic reflection of the window wall and the sky near the sun (`hall/ambient.ts`), which does not know that something stands between.

### What each pass costs, and what holds the frame rate (round 3)

Start views, 2560 x 1440, render scale 0.55, stand-in men, every frame waits for the GPU, 23 December 2026, load 70-104, after cars round 2:

| ms | scene | temporal upscaling | curve and lens | sun shadow | glow | combine | contact occlusion | haze | floor reflection | exposure | sum |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1914 | 5.83 | 2.53 | 0.97 | 0.83 | 0.61 | 0.52 | 0.42 | 0.34 | 0.29 | 0.02 | 12.4 |
| 1913 | 4.93 | 2.84 | 1.09 | 0.68 | 0.69 | 0.62 | 0.47 | 0.40 | 0.41 | 0.03 | 12.2 |

With the real men (work in progress in stage-men after 38b49d20, load 26-29, another run): 1914 start 16.4 ms (scene 9.07), 1914 along 13.4,
1913 start 14.2, 1913 along 12.0 (lowest quarters 15.7, 13.2, 12.3, 11.7). The governor's lowest level takes 3.40 ms off the 1914 start (by turns, quarters 3.17
to 3.59): about 13 ms. The full picture with real men does not fit 60 pictures a second at the 1914 start; at a lower level it does.

Before cars round 2 the 1914 scene pass was 7.65 ms (another run, so not a paired number).
Switching a pass off, by turns with the full picture (1914 start, before cars round 2): occlusion 0.41, haze 0.36, reflection 0.23, haze with half its
steps 0.17, glow 0.17 ms. What bought least was a drift of the colours towards the corners: dropped (two reads of the full picture; its saving is
not measured on its own). Occlusion and reflections stay at every level, because the floor changes its tone without them.

(Levels and savings of 23 December; replaced on 26 December, see above.) `core/governor.ts` moved between nine levels: render scale 0.67 / 0.61 / **0.55 (start)** / 0.52 / 0.50 / 0.48 / 0.46 / 0.44 / **0.42 (lowest)**; below the start the
settled picture goes from 1 to 0.70 of the window's size and the haze to half its steps. Against the start the levels save (1914 start, by turns):
0.83, 1.29, 1.79, 2.28, 2.63, 3.16 ms; the two finer ones cost 1.19 and 2.21 ms more. In 1913 the same run was too disturbed to give numbers.
- Down: more than 15 % of 90 frames late **and** the lower quarter of our own GPU times above 12.5 ms. A step that does not shorten our passes is given back.
- Up: one level after 10 s without need (doubling up to 160 s when it had to come down again), after 4 s when our passes are short.
- Visible? Still picture, one level against the next: mean difference 1.56-1.84 of 255, where two frames of one level differ by 1.16; mean brightness moves by
  0.25 at the first step and 0.1 or less at the others. The first step also squeezed the picture by half a pixel to a pixel at its edges (the camera took
  its aspect from the rounded render size): mended.
- Live, guided walk at 1440p, 100 s, other programs busy (load 121): one step down after 10 s, given back after 18 s, none after that; median 16.7, p95 66.7, p99 133 ms.

Uploads: `DynamicDrawUsage` makes three.js send an attribute again without a new version. The pools of hall and cars were sent once a frame all the same; the
paths of light were sent whole, 4.2 MB in every frame while they were on. Flag removed: 6.01 to 1.65 MB a frame with the paths, 1.80 to 1.64 without
(1914; of the rest about 1 MB are the stand-in men). Main thread and GPU without the paths: no difference that can be measured.

Live smoothness (`tools/stage_smooth.ts`: our page by turns with an empty page that only clears the screen, three rounds of 8 s):

| | frames late | over 60 ms | longest |
|---|---|---|---|
| 1913 | 46 % | 35 % | 200 ms |
| 1914 | 15 % | 11 % | 150 ms |
| empty page | 26 % | 21 % | 233 ms |

In the late frames of ours the main thread was free, no pipeline was made and the longest garbage collection took 3.9 ms; the GPU
finished 160-450 ms after the submit. The empty page has the same stretches, so at least most of them come from other work on the GPU;
which program is not known. 1913 was late more often than the empty page and 1914 less often: with three rounds that may be chance or
our heavier frame, this is not separated. Median and p99 of single live runs (`core/test/shell.ui.ts --size 2560x1440`): 1913 16.7 / 16.8 ms
at load 12 and 66.7 / 150 at load 21; 1914 16.8 / 167 and 16.7 / 16.8 in the same two runs.

Parts of 1914 in hands, 240 s, pictures at 10 per second in the phases lift, move and seat (reason for the change of `cars/test/supply.test.ts`):

| state | pieces | tank | dash | radiator | longest in one man's hands |
|---|---|---|---|---|---|
| before (868148aa) | 27 | 6524 | 6687 | 6076 | 201 s |
| men fetch when the operation begins (e8b16625) | 18 | 304 | 278 | 354 | 6 s |
| 09746b45 | 18 | 304 | 278 | 362 | 6 s |
