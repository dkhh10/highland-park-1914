# Facts and estimates: the short piece of the magneto line (`world/stage/magneto`)

A test of hands on small parts, not yet the room. Source ids: `docs/sources.md`; `magneto.*`: `sim/params/magneto_*.json`.

## 1. Sourced

| Shown | Source |
|---|---|
| 1913: low line, rails 27 in above the floor; 1914: 35 in, with a chain | S001 p.111, `magneto.A/B.line.height` (A: medium confidence) |
| 1913: men on one side only; the wheel is slid on by hand | S001, S107 |
| 1914: men on both sides; the chain carries the wheel, 44 in/min | S001, `magneto.B.conveyor.speed` |
| Which operation runs where, when it begins and ends, when a wheel moves on | magneto simulation, states A and B |
| Flywheel, V magnets, bolts 3/8-24, sixteen of each | S001 p.278, S311, S136 |
| Magnets come in trays, one tray per motor | S144 p.313 |
| Open sheet-metal troughs of loose bolts and washers under the rail across from the men, 1913 | S107 (photo R001) |
| 1913: bolts run down with bit braces | S107, S144 |
| 1914: geared hand drivers with a box head | S001 p.110 (photo R003; low confidence as to the operation) |

## 2. Reconstructed or estimated

| Shown | Reasoning |
|---|---|
| What each man does (four magnets, lay true, two bolts, supports) | the historian's reconstruction in the simulation tables. S107 with S144 suggests that one man may have laid all 16 magnets |
| Order of the hand movements in an operation | motion elements (MTM) stretched to the operation time of the simulation; that time is never changed |
| The slide or push of 0.75 s | the simulation moves a row in no time; the seconds are taken from the operation that follows |
| Men 31 in apart in 1913 | the table has 21.2 in (estimate from a photo, low confidence); widened to give these figures room for their elbows, 21.2 in was not tried (D393) |
| Sides of the men in 1914 | `magneto.B.stations.side_14`, low confidence |
| Place of the magnet tray, of the laid-down tool, how full a trough is | within reach of the man |
| 1914: tray and trough on his own side of the line | carried over from 1913 |
| In 1913 the braced bolts are those across the wheel from the man | there the crank clears his coat |
| Postures, how far a back bends, where the head turns | solved so that both wrists reach the work |
| Wall, windows, benches, floor and their distance | the plant's usual bay; no view of this bay is identified |
| Dress and faces | the hall's crowd |

## 3. Known gaps

The far end of the room is empty. Tools have no sound. No output or labour figure is shown.
