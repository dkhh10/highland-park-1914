# How parts reached the standing chassis, 1913

Historian, 2026-12-26. S001 = Arnold and Faurote; S142, S143 = Colvin, American Machinist, 8 May and 11 Sep 1913. Read on page images, except S143 p.442 (text only: the page carries R057) and S001 p.131 (text only). No output figures here.

**Answer.** Truck men brought the parts down the aisle and left them stand by stand. That is sourced in general, and by name for axles and dashes. No source describes the last metres: hands, number of men, path, exact spot.

## What the sources say
- S001 p.135 (leaf 158), up to Aug 1913: "All components needed to make up one chassis had to be brought by hand to each chassis-assembling location."
- S001 p.136 (leaf 159): Sept 1913, 500 assemblers "supplied with components by 100 men acting as component carriers"; Aug 1913, 250 "served by 80 component carriers". No truck is named.
- S142 p.761 (leaf 888), early 1913: "Everything is delivered in proper sequence to the assembly floor by gangs of truckers."
- S143 p.443 (leaf 460), Sept 1913: dashes "are brought down on the big truck at the right, one being left beside each assembly stand, and so on with the various parts of the equipment."
- S143 p.442 (leaf 459): parts come "in lots sufficient for 50 cars each", timed to avoid stock piling up. Said of assembling units, not clearly of the chassis floor.

## Part by part
Simulation = `sim/params/chassis_estimates.json`, `chassis.A.truck.*`, all low-confidence estimates: units per truck / men per truck / seconds to put one down. Way = straight line from truck to our drawn place (`KIT_AT`, `plan.ts`; estimate).

| Part | Sourced | Certainty | Simulation | Way |
|---|---|---|---|---|
| Front axle | "A truck goes down the aisle and leaves a front axle assembly" (S142 p.761); axles "laid on the floor" (S001 p.135) | high for early 1913 | 8 / 2 / 7.3 | 2.2 m |
| Rear axle | "follow suit" (S142 p.761); some stored in the main craneway (S142 p.759) | high for early 1913 | 4 / 2 / 7.3 | 5.2 m |
| Frame | "placed in position by a third gang" (S142 p.761): truckers or assemblers, not clear; perhaps never laid beside the car. Some stored in the main craneway (S142 p.759) | medium | 4 / 2 / 7.3 | 3.5 m |
| Dash | on the big truck, one left beside each stand (S143 p.443) | high | 12 / 2 / 5.1 | 2.1 m |
| Tank | seen "beside the cars, and also on the truck" (S143 p.443); who set it down is not said | medium to high | 12 / 2 / 5.1 | 3.5 m |
| Wheels | "have appeared, already tired" (S142 p.761); carrier not named | medium, general sentence only | 4 sets / 2 / 10.3 a set | 3.0 m |
| Motor | "go into place" (S142 p.761). Trucks of 5 (S001 p.131, leaf 154) are 1914 | medium, general sentence only | 2 / 4 / 14.7 | 2.5 m |
| Radiator | not named in the passages on delivery | low, general sentence only | 8 / 2 / 5.1 | 3.3 m |

- Not found for any part: men per part, how it was held, distance from the car, size or type of truck, loading place, number of trucks. Searched: S001 pp.39, 131, 135-136; S142 pp.759-762; S143 pp.442-443; American Machinist 1913-14 text by keyword; S120; web.

## What our simulation knows
- It has this work. Each truck round names its men, part, stands and the moment each part is down (`rounds`, `dropT`, event `kit.delivered`; `sim/src/model/sim.ts`, `startRound`, `onTruck`). `drop_time` is defined as putting one unit down beside a stand, "Includes the 4 paces of the element from truck to stand" (about 3.5 m, one way).
- So `facts_cars.md` ("the simulation has no such work") is wrong for 1913 deliveries.
- It also has loading: the round's men, `load_time` per unit. It has no way back from stand to truck, no spot beside the stand, no trucks as objects.
- `choreoA.ts` (`carrierGoal`) already sends truck men to the stand, but for the front axle and the wheels only one man, where the parameter assumes two.

## The proposal: supported, details open
Truck men carrying each part from truck to stand is work the simulation contains and the sources support. Suggested showing (all estimate):
1. The truck stops level with the stand. Our lanes allow 1.9 to 5.2 m; a part appearing with the truck more than 6 m away is a fault of the picture, not of the sources.
2. The men of that round lift, carry and set down; the part touches the floor at `dropT`. One man for tank, dash, radiator; two for axles, frame, wheels; four for the motor.
3. The rear axle lies farther off than the 4 paces allow, and the way back is not in the time. Lay it nearer, or let the truck leave late and say so. Times stay frozen (D108).
4. Docks: a fixed number of trucks that stay in the hall, loaded piece by piece by the round's men, spread evenly over the simulated loading time. The number of trucks and the place have no source.
5. On screen: "Truck gangs left parts beside each stand (American Machinist, 1913). How they carried them the last metres is our estimate."

## For the lead to decide
- **By hand or by truck:** S001 says "by hand" and names no truck; S142 and S143 say truck. They fit if "by hand" means without conveyor or crane, or only the last metres (my reading, estimate).
- **Where the axles lay:** on the floor (S001 p.135); rear axle over high stands (S143 p.442); "no elaborate assembly stands" (S142 p.761). S142 describes spring 1913.
- **Frame:** laid beside the car (simulation) or put straight on the axles (possible reading of S142).

## Proposed for `docs/sources.md` (no new ids)
- **S142 addition (p.759, leaf 886, page image read 2026-12-26, archive.org).** Main craneway "for temporary storage of parts ... a few frames and rear axles being shown at the left, with storage bins for parts at the right". Good for: one store of frames and rear axles, early 1913. Rights: PD. Confidence: high (wording); the way from there to the chassis floor is not stated.
- **S001 addition (p.39, leaf 62, page image read 2026-12-26).** "the never-pausing hand-truck traffic on the floor level" (machine shop, about 1914). Good for: hand trucks as the usual floor transport. Rights: PD. Confidence: high (wording), low for the chassis floor.
- **S120 addition (Gutenberg #7213, text read 2026-12-26).** "we simply started to put a car together at a spot on the floor and workmen brought to it the parts as they were needed". "First assembling", undated, before Highland Park's 1913 routine. Rights: PD. Confidence: medium (memoir).
