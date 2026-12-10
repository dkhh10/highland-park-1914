# What the far hall held: evidence from the slice-1 plates

Historian, 2026-12-10 (Opus 5.5). For the lighting and environment owners. Blind to KPI
targets and scores (no `scorer/targets*`, no `eval_private/`; the July 1914 photographs were
not opened). No geometry or camera was changed.

**Question.** The model shows an empty, lit hall with end-wall windows beyond the slice-1
area. The plates show a dense overhead and a crowded floor. What stood there, by depth?

**Short answer.**
1. No plate shows an end wall or a wall window. In every view the far field is closed at
   about 20 to 80 ft by men, hangings, overhead members or machines.
2. Above eye height there is a dense overhead: many parallel horizontal members (shafts or
   pipes) with pulleys and lamps. It is brightest where the camera looks east into the
   roof glazing.
3. By the Feb 1914 plan, other buildings and bays enclose the slice-1 area on all four
   sides, so no sourced end wall can look outdoors (section 3).
4. The sawtooth glazing in this block most probably faced east. That is an inference from
   four photographs. No text says so (section 2).

## 1. Method and limits

- **Plates.** Crops are the `photoCrop` of each camera file in `world/cameras/`. All pixel
  values below are plate-crop pixels (u right, v down, origin top left of the crop).
- **Reading.** Zooms were made with `world/cameras/tools/plate_grid.mjs`. Contrast-stretched
  copies were used for the dark plates (R111, R112). Scratch images are in the session
  scratchpad and are not committed.
- **Resolution.** The S001 halftone screen repeats about every 5 plate px. Anything smaller
  than about 10 px cannot be resolved. Machine *types* cannot be identified in these plates;
  only masses, lines and highlights can.
- **Distances and heights.** These come from the current camera poses: f from hfov, the
  horizon row from pitch. Every pose is low to medium confidence
  (`matched_cameras_slice1.md`), so the distances are rough, about ±50 %. A height or a
  distance is always conditional on an assumed value of the other; the assumption is
  stated each time.
- **Rights.** R004, R108, R110, R111 and R112 are S001 plates (Arnold and Faurote, 1915,
  US publication): public domain, may ship. R001 (S107, NARA 1633486) is used for
  comparison only: public domain, may ship.
- **Dates.** The photographs are undated in S001.
  - R108 shows 1913 hardware (State A).
  - R004 is the 1914 chain line ("Eastern End", S001 p.110, leaf 133), spring 1914.
  - R110 to R112 show the piston-and-rod benches of "this same assembling department"
    (S001 p.111, leaf 134). They are used for State B (1914).
  - R001 is 1913 (NARA; THF dates it "April 1913").

Horizon rows (the camera height in the image) used below: R108 v 272.6; R004 v 163; R110 v 24;
R111 v 151; R112 v 150. Anything above the horizon row is higher than the lens.

## 2. Per view

### R108, S001 p.19 (leaf 40), State A, 1913: looking ENE (yaw 22.7°), lens 4.3 ft

Caption (page image): "Assembling the Flywheel Magneto. A Characteristic Example of Team
Work. The work is moving toward the back of the picture, approaching completion by successive
operations as it passes from team to team."

| Band | Region (u, v) | What is there | Confidence |
|---|---|---|---|
| Overhead, glazing | u 150-770, v 0-100 | Bright glazing panes with mullions, crossed by diagonal steel members (truss webs). Elevation 14-18°, bearing yaw 23-39°. If the glass is 13-20 ft high, it is 27-63 ft away, over about X 548-580, Y 160-178. So it is **roof glazing above and just north of the line**, not a wall. | medium (glazing); low (distance) |
| Overhead, member 1 | u 170-770, v 150 falling to 108 left to right (a dash at u 30-180, v 130-150 belongs to it) | A long row of bright elongated dashes, each 15-40 px long and 4 px high. Pass 2 showed it runs N-S, because it shares a vanishing point with the glazing edges. Two readings fit the geometry: **(a)** a polished line shaft or pipe at about 8 ft over X ≈ 543, running **N-S**; **(b)** a row of lamps or a valley member at about 12 ft over X ≈ 563. | low |
| Overhead, member 2 | u 190-300, v 75-85 | A second, shorter dashed bright line under the glazing, further away. | low |
| Column | u 125-140, v 0-300 | Full-height column, matched to model column (542.55, 161.5) in pass 2. | medium |
| Mid / far, above heads | u 0-774, v 100-300 | A nearly uniform **dark field**. No machines, belts or wall can be resolved in it; a few isolated specks (for example u 195, v 150). Two readings, as in D020 item 2: a dark hanging behind the men, or the unlit far hall. Both may be partly true. | low |
| Far end of the line | u 500-700, v 220-330 | Dark upright shapes beyond the last visible men: line stands or machines. | low |
| Floor, right | u 600-774, v 330-614 | Light floor, open. Two white cloth bundles at u 540-580, v 370-470 and u 730-774, v 370-440 (rags or aprons; near to mid distance, on the trough side). | medium (open floor); low (bundles) |
| End wall | none | Not in frame. | high (absent) |

### R004, S001 p.110 lower (leaf 133), State B, spring 1914: looking W (yaw 178.7°), lens 5.2 ft

Caption (page image): "Eastern End of Flywheel-Magneto Assembling Line, Showing Part of Chain
Drive. The chain is belt-driven to a worm shaft with worm gear on the outside (rear) end of
sprocket shaft." Left of the image is south; right is north.

| Band | Region (u, v) | What is there | Confidence |
|---|---|---|---|
| Overhead, south half | u 0-310, v 10-110 | **At least 6 to 8 parallel horizontal round members** that converge on the line's vanishing point (about 330, 165), so they run **E-W, parallel to the line**. If they are 8.25-10 ft high, they lie about 5 to 16 ft south of the camera (Y ≈ 134-145). Reading: line shafts and pipes. Some have pale highlights along their length. | medium (direction); low (identity, height) |
| Overhead, small objects | u 240-350, v 30-60; u 420-600, v 10-60 (out of focus) | Short bright lozenges: pendant lamp reflectors, or pulleys. | low |
| Belt | u 400-470, v 0-150 | A thin line, slanting and slightly curved, from the top edge down towards the drive end. The caption says the chain is belt-driven at this end. Reading: the drive belt (one strand visible), or a cable. | low-medium |
| Verticals | u 345-365, v 100-140 | Three thin parallel verticals: belts or rods. | low |
| Columns | u 105-130 (round, collar at v ≈ 110); u 590-640 (two verticals) | Pipe columns of row X 582.25 (matched in pass 1). | medium |
| Mid, south of axis | u 220-310, v 115-160 | A **pale flat panel** with horizontal streaks, above and behind the men. It is left of centre, so it stands **south of the line axis** at any distance: Y ≈ 142-148 for 30-80 ft. If its top is at 8.5 ft, it is about 45 ft west (X ≈ 563). Reading: a hung sheet or a board. | low |
| Mid, north of axis | u 400-590, v 30-130 | Dark field above the flywheel racks, with nothing resolved: a hanging, or unlit space. | low |
| Stock | u 460-640, v 130-210 | Stacked flywheel racks (line equipment, already noted as F7). | medium |
| End wall | none | Not seen. The view closes at about 30-80 ft. The west end of the block is Craneway No. 1 at X 427-483, about 125 ft away, and it is not visible. | high (absent) |

### R110, S001 p.105 (leaf 128), State B, 1914: looking E (yaw 4°), lens 7 ft, pitch -19°

Caption (page image): "Piston-and-Rod-Assembling Bench with Men at Work. South bench, looking
east; inspector at left front."

The top edge of the frame is only about 2° above the horizon. **The overhead and any wall
above about 7 to 9 ft are outside the frame.**

| Band | Region (u, v) | What is there | Confidence |
|---|---|---|---|
| Far, centre | u 270-640, v 0-110 | **At least 15 to 20 heads**: men crowd both sides of the bench as it continues east, at about 20-60+ ft. | medium |
| Far, left (north) | u 0-270, v 20-110 | Long pale rods and slides, slanting: at least one more bench parallel to the subject, with parts on it. | low |
| Far, right (south) | u 680-754, v 30-130 | Rows of short horizontal highlights: parts in racks, or machines. | low |
| Verticals | u 530-540, v 0-100 (thin pole); u 635-655, v 0-80 (pale, wider) | A pipe and a column. | low-medium |
| End wall | none | Not in frame. | high (absent) |

### R111, S001 p.107 upper (leaf 130), State B, 1914: looking ENE (yaw 25°), lens 6 ft

Caption (page image): "North Bench for Piston and Rod Assembling. Looking from the southwest
corner; inspector at the left front."

| Band | Region (u, v) | What is there | Confidence |
|---|---|---|---|
| Overhead, glazing | u 440-465, 540-590, 615-660, 715-750; all v 8-45 | **Bright panes with mullions**, at elevation 9.5-12° and bearing yaw -4 to +19°, that is, roughly east. If the glass is 13-20 ft high, it is 38-76 ft away, over about X 597-635, Y 122-137 (above Motor Assembly and Block Test on the Feb 1914 plan). At that height it cannot be a wall window at X 741: the panes would have to be about 40 ft high. So it is roof glazing. | medium (glazing); low (distance) |
| Overhead, objects | u 100-380, v 20-70 | Bright clusters **above the lens**: elevation about 9°, that is, 9-15 ft high at 20-55 ft. Reading: pulleys, hangers and lamps of the overhead. | low |
| Overhead, member | u 615-754, v 80-95 | A long bright horizontal, 8-10 ft high at 20-40 ft: a shaft or pipe. Its direction cannot be decided. | low |
| Verticals | u 100-110, v 0-90; u ≈ 425, v 30-90 | Pipes or columns. | low |
| Mid | v 110-250 | Men at the bench and beyond, on both sides. | medium |
| Between the panes | u 0-754, v 40-110 | Dark overhead. No structure is resolved. | - |
| End wall | none | Not in frame. | high (absent) |

### R112, S001 p.107 lower (leaf 130), State B, 1914: looking NE (yaw 35°), lens 5.6 ft

Caption (page image): "Another View of the North Bench for Piston and Rod Assembling. Showing
four assembling shelves at the left; the inspector, also at the left, is trying the stiffness
of the rod movement."

| Band | Region (u, v) | What is there | Confidence |
|---|---|---|---|
| Near overhead | u 445-754, v 10-38 | A **large horizontal cylinder**, 20-28 px thick, at elevation about 10°. If it is about 8 ft high, it is about 14 ft away and about 6 in thick: a large pipe or a shaft close to the camera. Its direction cannot be decided. | low |
| Near / mid overhead | u 205-280, v 5-85 | A horizontal disc about 75 px wide, with a vertical rod below it. Reading: a lamp shade, or a pulley on a vertical spindle. | low |
| Mid overhead | u 300-754, v 55-100 | **Rows of cylindrical and conical bright objects above the lens**, at elevation 4-8°, that is, 7-13 ft high at 20-50 ft. Cone shapes at u 710-740, v 55-70; cylinders at u 520-560, v 75-90. Reading: **countershafts with flat and cone pulleys** (cone pulleys belong to belt-driven machine tools). | low-medium |
| Vertical | u 450-470, v 40-125 | A post or pipe with a fitting. | low-medium |
| Vertical | u 125-135, v 0-130 | A column or pipe. | low |
| Mid floor | v 100-200 | At least 8 to 10 men beyond the bench, at about head height on the horizon. | medium |
| End wall | none | Not seen. The near cylinder covers the top right, where R111 shows glazing. | high (absent) |

### R001 for comparison (NARA S107, 1913, looking ENE; a sharp print, not a halftone)

R001 shows what the halftones blur. In full-frame px:
- a dark split pulley about 3 ft across on a shaft near the lens (x 1350-1500, y 80-230);
- rows of pulleys receding at mid distance (x 1200-1700, y 250-420);
- about 8 to 10 thin verticals across the upper band (belts or lamp cords; they cannot be
  told apart at this scale);
- a pale overhead plane crossed by diagonal members, bright and hazy into the distance
  (x 1800-3100, y 50-350);
- hung sheets at the left (x 0-1000, y 200-520).

The density of overhead shafting in R001 agrees with R004 and R112.

### What remains unknown

- The machine types beyond the benches. No plate resolves them. By the plan, the
  neighbouring departments are Block Test, Differential Gears and Transmission Cover (east
  and north), and Cylinder Machining further north (section 3). For Block Test, R080
  (Factory Facts p.19, post-B) shows test stands under a truss roof with skylights.
- Shafting direction. R004 shows E-W members over the line; R108's dashed member runs N-S;
  R112's members cannot be oriented. So shafting in both directions is possible, or the
  R108 member is not a shaft.
- Belts per bay. They cannot be counted in any S001 plate. R001 gives about 8 to 10 thin
  verticals across its frame, belts and cords together.
- Stock in the far field. None can be identified beyond the line's own racks and the bench
  parts.
- Whether the dark fields (R108 above the heads; R004 north of the axis) are hangings or
  unlit space.

## 3. Sawtooth glazing side, and what the end walls faced

**Text evidence.**
- S001 p.24, leaf 45 (page image read): roofs are "flat except on the machine shop and
  foundry, which are saw-toothed. The exterior walls of all factory buildings show about 75
  per cent of glass, double strength, in steel sash."
- Ridge direction in this block: **N-S**. Source: the Feb 1914 second-floor plan (S001 leaf
  47), measured in `magneto_location.md` §2.1. Confidence medium. So the glass faced east
  or west.
- Which of the two: **not found.** I searched the S001 OCR for "saw-tooth", "sawtooth",
  "skylight", "north light", "roof light", "monitor", "window" and "glass". The hits are
  p.24 (above), the foundry (p.331, leaf 354, "saw-tooth roof lighting"; p.338, leaf 361; OCR, printed pages
  by leaf offset) and the new
  buildings' roofs, none about the machine shop's orientation. I also searched
  `docs/sources.md`, `architecture.md` and `magneto_location.md`.

**Photo evidence** (rule: in a sawtooth roof, the glass is seen when the camera looks the way
the glass faces):

| View | Date | Looking | Overhead shows |
|---|---|---|---|
| R108 | 1913 | ENE (23°) | bright glazing at bearings 23-39° |
| R111 | 1914 | ENE (25°) | bright panes at bearings -4 to +19° |
| R001 | 1913 | ENE (25.5°) | bright, hazy overhead plane |
| R004 | 1914 | W (179°) | dark, opaque overhead with members |
| R003 | 1914 | NNW | dark overhead (as stated in the `plant.json` glazingFaces note; not re-read here) |

**Ruling offered:** the glazing faced **east** (plant east; plant north is about 15° west of
true north, so the glass faced roughly true east-north-east). Confidence low-medium. This
agrees with the current `plant.json` estimate (`glazingFaces: "E"`), and adds R111 as a
second 1914 view.

Two caveats:
- the camera yaws rest on the line's W-to-E flow and on the captions;
- R111's panes lie over the Motor Assembly and Block Test area, far from both craneways,
  so they are not craneway glazing.

**End walls.** Not found: no source describes or shows an end wall of the south-east block.
Searched: the S001 OCR ("window", "glass", "wall"), `architecture.md`, `magneto_location.md`
and the five plates. What the plan implies (S106 p.20, 20 Feb 1914, scaled ±5 ft;
`architecture.md` §1.3):

- **East:** the block runs to X 741, the west wall of the John R building. That building is
  four storeys of reinforced concrete. Its ground floor holds Rear Axle Assembly
  (Y 55-208) and Final Assembly (Y 208-585). An east "end wall" seen from the magneto line
  is therefore the face of another building. At most, ground-floor openings there would
  look **into the John R building**, not outdoors.
- Between the line and that wall (X 627-741) lie Block Test (X 627-691, Y 62-160) and
  Differential Gears (X 691-728, Y 106-206).
- **West:** Craneway No. 1 (X 427-483, two 5-ton cranes, glazed roof, low confidence). There
  is no outside wall; the west half of the shop lies beyond it.
- **South:** the north face of the Manchester wing (Y 30), a multi-storey building. Its
  windows would look onto the shop, not the reverse.
- **North:** the block runs to Craneway No. 2 (Y 568-621).

So the slice-1 area had no outward-facing end wall. Daylight came from the sawtooth roof,
plus whatever reached it from the craneways.

## 4. Conflicts with the model and earlier notes (for the chief architect)

1. **Lit end-wall windows have no source.** Every view closes at about 20-80 ft. By the plan,
   the walls at 100-200 ft are other buildings or craneways. Proposed: replace the far end
   with the John R building's blank or borrowed-light wall at X 741 (east) and the Craneway
   No. 1 opening at X 483 (west). Fill the space between with not-simulated overhead and
   floor content (D014 rules).
2. **The far overhead is dense in the plates and sparse in the model.**
   - R004 shows at least 6 to 8 E-W members over the south half of the line, at about 8-10 ft.
   - R112 shows rows of pulleys, including cone pulleys, at 7-13 ft.
   - R001 shows pulleys and about 8 to 10 belt or cord drops per frame.
   - The model's background stops at X ≈ 655.
3. **Shafting direction.** `plant.json` has E-W shafts only. R108's long dashed member runs N-S
   if it is a shaft (reading a). Both readings stand until a sharper print decides it.
4. **R004's pale panel lies south of the line axis.** D020 and the model hang sheets only on
   the north side. Low confidence: the panel may be a board, not a sheet.
5. **The R108 dark field** (D020 item 2) is still undecided between hanging and unlit hall.
   Nothing here settles it.
