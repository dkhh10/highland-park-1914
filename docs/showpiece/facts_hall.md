# Facts and estimates of the hall

One line per thing the visitor sees. *Source id* resolves in `docs/sources.md`; *estimate* says so.
Dimensions come from `world/layout/plant.json` through `world/blender/stage/hall/derive.ts`; the kit
(`world/blender/stage/hall/`) types none of them again. Photos gave facts, never tone or colour.

## 1. Building, the same in both years

| Shown | Status |
|---|---|
| Ground storey of the John R building, X 742.5 to 818 ft, Y 3 to 763 ft; 20-ft bays, three aisles of 25 ft, two rows of columns | S106 p.20 and p.672 (dimension strings) |
| Both years stand in the same fabric | 1914: plan. 1913: estimate (D247, D248); no source places the 1913 rows |
| Column: 20-in chamfered shaft, flare from 9.25 ft, 5-ft block; clear height 12 ft, floor to floor 13 ft | estimate (`plant.json`) |
| Flat slab without beams, reinforced concrete, concrete floor | S001 p.23 (floor); slab form: estimate from the plates |
| Steel sash 16 x 8.5 ft in every bay of the east wall, 15 x 5 panes, sill 3 ft; two pivoted vents per window, open in about 55 of 100 windows | sash and glazing S001 p.24 (75 % glass, double strength); division, vents and share open: estimate |
| Lowest row of panes obscured, the rest clear | S304 (print of the John R front) |
| Red brick spandrels and light concrete piers outside, limewashed brick and concrete inside | outside R023, S304; inside: estimate |
| Dark dado, 3.5 ft on columns, 3 ft on walls | dado: plates; heights: estimate |
| Age: two to three years. Whole limewash, unevenly brushed, greyed by soot towards the soffit; board marks, plain on walls and columns, on the soffit only a joint here and there under the coats, boards across the hall, a pour joint every third bay; hairline drying cracks; about one repaired place in twenty fields of 2.7 m; hand grease at 1.3 m; scrapes at 0.36, 0.66 and 0.95 m (hub, truck deck, boxes); a few drips; sound paint on sash and steel with dust and putty smears | age: S004 (finished about 1911), ruling D250; form boards of 4 to 10 in by 8 to 16 ft with staggered ends, their direction, pour joints and every mark: estimate; none is copied from a plate |
| Floor: a sound trowelled slab with tooled joints on the column lines and half-way between them, oiled and stained | concrete S001 p.23; joints, stains: estimate |
| Traces of traffic: truck lanes burnished darker and smoother, thin tracks of iron wheels up the lanes and in to the stands, drips where cars stand, black under the lines of 1914, foot dirt at door D, at the three enclosures and the ends | estimate; lanes and stands follow `world/stage/core/plan.ts` |
| Door D: 14 x 10 ft opening at Y 606 to 620 ft; two plank leaves folded back outside | opening S106 p.672; leaves: estimate |
| Three enclosures on the west wall, 20 ft deep, Y 185-207, 389-410, 588-611 | S106 p.20, S001 leaf 47; purpose unknown (D128); brick, plank doors, height: estimate |
| West wall with the same piers and sash as the east wall, dirty, shut, the machine shop behind it (one storey, sawtooth roof, steel posts, overhead countershafts, belt-driven machines: S001 pp.23-24, 405-406; what is seen of it is drawn in the shader: pitch, heights, machines, brightness: estimate); closed brick at the enclosures | estimate, low to medium: the west front was finished as an outer face of piers and sash before the shop was built against it (S004 photographs 1 and 2, `docs/research/audit57.md` section 3, K5). Against it: the plan draws a plain line, R011 shows one small window. One switch, `WEST_SASH` in `layout.py`, closes the wall again |
| Plain brick walls at the south and north end | estimate; no plan shows an end wall |
| No radiators on the first floor | S001 p.24 (first floors heated "indirectly") |
| Pits under the three starting drives, 1914 only, 20 x 3.5 x 3.5 ft, steps at the south end | S001 p.147, p.150; size: estimate |

## 2. Services

| Shown | Status |
|---|---|
| Pendant lamps in enamelled shades, not lit | unlit by day: `docs/research/air_and_lamps.md`; form, height, spacing: estimate |
| Shorter lamp cords over the three lines in 1914 | estimate; follows D249 (nothing fixed hangs over the lines) |
| Pipes, hangers, conduit, slate switch panels with open knife switches | estimate |
| No line shaft, belts, motors or machine tools | removed in round 2: no photograph or plan puts them in this room (D250) |

## 3. Things in the room

All placements are estimates. They keep clear of the rows, lines, truck lanes, docks and waiting
places of `world/stage/core/plan.ts`.

| Shown | Status |
|---|---|
| Painted letters and numbers on every column | "sectional letters and numbers, conspicuously painted on columns": S001 p.36; about 15 in high: R016. The scheme used here (row letter, bay number) and the lettering: estimate |
| Danger signs at the switch panels | "Danger signs ... are everywhere in evidence": S001 p.438; wording layout and colour: estimate |
| Notices | estimate; drawn without readable text, so no text is invented |
| Chalk tallies | estimate |
| 1913: timber bin racks, shelves and tool crib along the whole west bay | S143 (stock near the assemblers); that it stood in this bay, and every form: estimate |
| 1914: in the west bay stock that waits for the lines: wheels on edge in timber racks, gasoline tanks in piles, crates, bins; repair benches | that parts came from other departments: S106 p.20, S001 pp.139-150; that wheels and tanks waited in this bay, racks and piles: estimate. The stock beside the lines belongs to the cars module |
| 1914: benches with dinner pails, coat rails and a wash trough with five taps and a roller towel along the west wall | estimate; no source found for where the men of this floor washed or ate |
| 1914: the change against 1913 | estimate from the change of method: parts come down beside the lines (S001 pp.139-150) |
| Stock rooms south of the 1914 line start and north of door D | rooms of other departments on the plan (S106 p.20); contents: estimate |
| Scrap bin with rod ends; pails on hooks | dossier section 4 (R017, R018); position: estimate |
| Jackets, long coats, waistcoats, aprons, caps, derbies, soft hats on rails and column nails | estimate; cut and cloth of ordinary working clothes, hung by cloth simulation (`cloth.py`); stitched edges and seams, pocket flaps, buttons and holes placed on the pattern: estimate |
| At the feet of the columns, at most 0.3 m deep: nail kegs, boxes, tins, oil cans, planks, waste; under the window sills: boxes, kegs, tins, rags | estimate |
| On the floor: nuts, washers, bolts, split pins, chips, wire, rags, cotton waste, spilled tins, sweepings, chalk tallies | estimate; under and beside the three lines of 1914 and between the horses of 1913 most. The line-side racks, benches, stocks and tools belong to the cars module |
| 1914: low plank platform beside the motor hoist of each line, outside the rail on the car's right (`hoist_plank`) | that one man of operation 10 stands on a low platform along the rail: S001 p.144 "Lowering Motor to Place on Chassis" = S147 p.23, as read by core (facts_core.md), medium confidence. Top 0.20 m, width 0.45 m, length 1.8 m, two boards on three pairs of short legs, 0.50 to 0.95 m from the line's axis, z -83.05 to -84.85: estimate; the length and the last place so that the men of operation 11 stand beside it, not in it |
| Red fire buckets, brooms, spades, wooden buckets, barrels, ladders, stools, lantern, jugs, sawdust | estimate |
| Window aisle: in 1913 nothing stands on its floor, for the finished cars are rolled along it; tins, pails, oil cans and jugs lie on the sills, brooms and spades lean on the piers. In 1914 kegs and boxes stand under the sills only beyond the ends of line 1, whose men have no more than a step to the wall. The columns between the lines and rows carry coats, and pails in 1913, nothing larger on the floor | estimate; checked against the ways of cars, trucks and men by `world/stage/hall/test/clear.test.ts` |

## 4. Outside

| Shown | Status |
|---|---|
| John R Street 60 ft wide, buildings, docks and tracks east of it | S106 p.20 (`plant.json`); heights: estimate |
| New six-storey buildings W and X as open concrete frames: 1913 the first one or two storeys, 1914 the full height with brick begun | under construction in both years: ground broken early July 1913, "approaching completion" early 1914, completed about 20 August 1914 (S001 p.391, p.37); how far each part stood, forms, props, hoist towers: estimate |
| Three storeys above the hall, brick with continuous piers and an overhanging cornice (seen from the street only) | four storeys and form: S004; storey heights, sash: estimate |
| Heat treatment 1 and 2, motor test, aluminium foundry, foundry: brick walls with piers, sills and set-back sash, roof monitors | footprints and names S106 p.20; elevations, monitors: estimate |
| Body chute on the street, 1914: trestle with platform and sliding way, the track under it | incline from the second floor S001 p.139; place about X 823-842, Y 368-411 (S106 p.672, X +-15 ft); timber form, heights, empty platform: estimate. The endless belt and gallows frame of the caption p.151 are later or undated and are left out |
| Angle-iron track on the street from door D 233.5 ft to the south, 1914 only | S001 pp.139-140, S106 p.672 (rails about 11 and 16 ft from the wall); section of the irons and cross timbers: estimate. No source gives the spacing of the irons: the plan reading is about 5 ft, too coarse to tell 56 from 60 in; it is set by the car's 56-in gauge (S001 p.20), tyres on the flat legs, upright legs just inside them |
| Yard tracks ending at the street, docks 1 to 3 with roofs | S106 p.20; forms: estimate |
| Bumpers with heaped cinders at the track ends, ties sunk in cinder ballast, planked crossings, spare ties, wagon ruts and puddles | estimate |
| Two kinds of 36-ft wooden box car: vertical sheathing with truss rods; horizontal boards behind outside steel posts and braces. No lettering | estimate; both kinds were in use by 1913, no source shows which stood here |
| Around the hall, seen only from above: a plain dark surface where the machine shop and the rest of the plant stood | gap, not modelled |
| Beyond the yard, more than 300 m away: frame houses, three stacks, poles, in haze; the foundry group at S106 p.20 | backdrop: estimate, no source shows this view |
| Brick paving (bricks on edge, about 8 by 3.5 in) with wheel tracks and puddles, 5-ft sidewalk flags, kerbs, poles, wires, hydrants, freight | estimate |
| Not shown: the tank conveyor along the kerb (S106 p.672), the bodies and the men at the chute, and finished cars with bodies on John R Street (S001) | gap |
| Twelve chassis along the far kerb of John R Street, facing south, both years | that chassis stood out here: faulty ones went "across the street" to the Hospital (S001 p.156, c. mid-1914); number, places and that it was so in September 1913: estimate |

## 5. Light

Values, sources and estimates: `docs/showpiece/hall_light.md` section 6.
