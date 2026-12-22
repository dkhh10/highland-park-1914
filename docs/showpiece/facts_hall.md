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
| Board marks, patches, flaking, soot, stains, hand grease, cracks, puddles | estimate; none is copied from a plate |
| Door D: 14 x 10 ft opening at Y 606 to 620 ft; two plank leaves folded back outside | opening S106 p.672; leaves: estimate |
| Three enclosures on the west wall, 20 ft deep, Y 185-207, 389-410, 588-611 | S106 p.20, S001 leaf 47; purpose unknown (D128); brick, plank doors, height: estimate |
| West wall with the same piers and sash as the east wall, dirty, shut, the machine shop glimmering behind it; closed brick at the enclosures | estimate, low to medium: the west front was finished as an outer face of piers and sash before the shop was built against it (S004 photographs 1 and 2, `docs/research/audit57.md` section 3, K5). Against it: the plan draws a plain line, R011 shows one small window. One switch, `WEST_SASH` in `layout.py`, closes the wall again |
| Plain brick walls at the south and north end | estimate; no plan shows an end wall |
| No radiators on the first floor | S001 p.24 (first floors heated "indirectly") |
| Pits under the three starting drives, 1914 only, 20 x 3.5 x 3.5 ft, steps at the south end | S001 p.147, p.150; size: estimate |

## 2. Services

| Shown | Status |
|---|---|
| Pendant lamps in enamelled shades, not lit | unlit by day: `docs/research/air_and_lamps.md`; form, height, spacing: estimate |
| Shorter lamp cords over the three lines in 1914 | estimate; follows D249 (nothing fixed hangs over the lines) |
| Pipes, hangers, conduit, slate switch panels with open knife switches | estimate |
| Line shaft over the west bay with hangers, pulleys, belts, two group motors, four or five sensitive drills and two or three emery stands per year | estimate; no source shows machine tools in this room. The shaft turns at 180 rpm (estimate) and stops with the clock |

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
| 1914: the west bay half empty: repair benches, overflow stock | estimate from the change of method: parts come down beside the lines (S001 pp.139-150) |
| Stock rooms south of the 1914 line start and north of door D | rooms of other departments on the plan (S106 p.20); contents: estimate |
| Scrap bin with rod ends; pails on hooks | dossier section 4 (R017, R018); position: estimate |
| Coats, derbies, soft hats, caps on rails and column nails | estimate |
| Red fire buckets, brooms, spades, wooden buckets, barrels, ladders, stools, lantern, jugs, rags, waste, sawdust, dropped nuts, washers, split pins | estimate |

## 4. Outside

| Shown | Status |
|---|---|
| John R Street 60 ft wide, buildings, docks and tracks east of it | S106 p.20 (`plant.json`); heights: estimate |
| Buildings W and X at full height | they were under construction in 1914 (S001 p.391): simplification, seen only from the south end |
| Sidewalk, kerb, poles, wires, boxcars, crates | estimate |
| Not shown: the tank conveyor along the kerb (S106 p.672) and the finished cars parked on John R Street (S001) | gap |

## 5. Light

Values, sources and estimates: `docs/showpiece/hall_light.md` section 6.
