# Facts and estimates: the magneto room (`world/stage/magneto`)

All 29 stations of 1913 and 14 of 1914. Source ids: `docs/sources.md`; `magneto.*`: `sim/params/magneto_*.json`.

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
| The push of 1913: one wheel out, the next in, in one movement; he goes 0.18 m along | the simulation times the push and moves the row in one moment at its end; where it has no push, 0.75 s are taken from the operation that follows (D392, D432) |
| How long a reach takes; a handful of bolts and washers for four magnets, magnets two at a time when time is short | MTM-1 reach table; how much a man took at a time is not known (D430) |
| 1914: ledge with tray and trough, rim level with the rails | 62 mm higher than the asset (D430) |
| How fast a tool is cranked, and where its crank stops | at most 2.6 and 3.2 turns a second; clear of arm and wheels (D431) |
| The first man of 1913 draws his wheels out of a crate beside him | how they came to him is not known (D432) |
| Men 31 in apart in 1913 | the table has 21.2 in (estimate from a photo, low confidence); tried and not taken: a wheel in work and one waiting need 29.3 in (D413) |
| Sides of the men in 1914 | `magneto.B.stations.side_14`, low confidence |
| Place of the magnet box, of the board for the brace, how full a trough is; 1913: man 0.40 m and trough 0.34 m from the middle of the slide | within reach of the man; trough distance inside the 0.33 to 0.45 m read off the photo (D015, D438) |
| 1913: he reaches down into the trough with one arm after the other, and steps up to the slide for it | one man does so in R001; that all did is assumed (D438) |
| Boxes with the magnets of several motors in layers of sixteen | the sources speak of trays, one motor each (S144); how they were changed is not known, so none is changed in view (D440) |
| 1914: tray and trough on his own side of the line | carried over from 1913 |
| Which bolts a man takes, and which way he turns the wheel | so that the tool stands clear of his coat and face; the next to those already down (D417) |
| Crank of the geared driver: circle 6 in wide | MTM crank table by diameter (D416) |
| Both hands fetch the tool and lay it down; where it lies; the driver turns the wheel on while it stands on a bolt | no source; clear of the wheels (D417, D439) |
| Waiting: hands down, weight on one leg | after about 1.7 s without work (D418); breath, change of leg, glances at the next wheel, the neighbour and up the line (D433, D440) |
| 1914: men step up to 0.25 m along, with their wheel and between two wheels | follows where the simulation has them work (D418, D430) |
| Postures, how far a back bends, where the head turns | solved from the joints of trunk and arms, outside the own body, clear of tool and wheels (D415) |
| Place of the room, end walls, racks, benches, stock, distance of the line from the windows (12 ft) | six bays of the same building as the hall (20 ft bays, 12 ft clear); where the line stood is not known (D407) |
| Crates with a pile of wheels at both ends | how wheels came to the line and left it is not known; so none appears or is gone (D412) |
| Clamps set like supports, brass screws with them, loading and inspecting as hands on the rim | no movement of their own yet (D410) |
| Chain, its dogs, the run that comes back below, sprockets at both ends | D010; both ends turn with the chain's speed |
| Tone of magnets, chain and wood; bounced light in the dark half | set by eye (D409, D410) |
| The line of light round one wheel (key C) | a mark for the visitor, not a thing of the plant (D436) |
| Which wheel is shown, from where, and how fast time runs (1913 at the pace of life, 1914 five times as fast) | chosen; the way, men and times are the simulation's (D442, D443, D447, D448). It is not the same wheel in both years |
| Bare chain between two wheels in 1914 | the gap is the simulation's; that wheels are pushed by a dog of the chain is an estimate (D010) |
| Loudness of every sound | D411; the moments are those of the simulation |
| Dress and faces | the hall's crowd |

## 3. Known gaps

The room shows 600 s of 1913 and seconds 120 to 475 of 1914, then the picture cuts back. The bolts in the troughs do not visibly get less. Nobody is seen bringing magnets. The screws of the tool turn fewer times than a real bolt of this length would need when time is short. Where the simulation leaves too little time, a few operations are up to a third faster than the reach table. No output or labour figure is shown.
