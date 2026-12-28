# Runtime format of the men, and whether it scales

Written before building (paper numbers); section 5 holds what the prototype measured.

## 1. Need

About 600 men in the 1913 hall, about 150 in view within 25 m. Men's budget on the high tier (M2,
1440p): 3.5 ms GPU with shadows, 25 MB download. Playback at any rate, clip blending, hands that can
be moved to a target, correct motion vectors.

## 2. Why not a plain vertex animation texture

One outfit has about 8,500 cloth vertices near the camera. Position and normal at 30 fps for three
4-second clips: 8,500 x 360 x 10 B = 31 MB for one outfit. Twelve outfits and twelve clips are about
1.5 GB. A plain VAT does not close, and it cannot be blended or bent towards a target.

## 3. Chosen format: skinned base plus a small residual basis ("SRB")

The simulated cloth position is pulled back through the inverse of ordinary bone skinning into the
rest pose. What remains (folds, swing, lag, sag) is small and strongly correlated in time, so a few
principal components carry it:

    p(v, t) = Skin( rest(v) + sum_k w_k(t) * B_k(v) ),  k = 1..K
    n(v, t) = normalize( SkinRot( n0(v) + sum_k w_k(t) * N_k(v) ) ),  same for ambient occlusion

- Per vertex: 26 B static; per component 8 B (dx dy dz ao, nx ny nz spare, 8 bit each, one scale per component).
- Per clip frame: 54 bones (rotation and translation) plus K weights: about 1.2 kB. A 4 s clip: 145 kB raw.
- Clip blending and hand targets act on bones and weights, before skinning. The fold pattern follows.
- Motion vectors: the previous frame's bones and weights go through the same basis values, so the
  second position costs arithmetic but no second fetch.
- Bone palettes and weights are resolved on the CPU for visible men only (about 200 x 54 bones, below
  1 ms) and uploaded; that also works on WebGL2 through a data texture.
- LODs are index lists over one vertex set (simplification keeps original vertices), so a LOD costs
  only its indices, and far LODs read fewer components (24 / 16 / 6 / 0).

## 4. The numbers on paper

**Triangles, 1913 worst view**

| Range | Men in view | Triangles each | Total |
|---|---|---|---|
| 0 to 4.5 m | 8 | 30,000 | 240,000 |
| 4.5 to 10 m | 30 | 9,000 | 270,000 |
| 10 to 25 m | 112 | 2,500 | 280,000 |
| over 25 m | 270 (0.6 of 450) | 600 | 160,000 |
| Sun shadow, one LOD lower, about 1.6 cascades | | | 350,000 |
| **All** | | | **1.3 M** |

At 1.0 to 1.5 M simple triangles per millisecond on an M2 this is about 1.1 ms. Basis reads: about
270,000 vertices x 192 B = 52 MB per frame, about 0.5 ms at 100 GB/s. Fragments: 150 men cover
about 12 % of a 1440p frame, about 0.45 M pixels x 1.5 overdraw, about 1.2 ms. Sum about 2.8 ms of 3.5.

**Download for the full crowd**

| Item | Count | Each | Sum |
|---|---|---|---|
| Outfit on a build (mesh, K = 24 basis, 60 % after compression) | 12 | 1.15 MB | 13.8 MB |
| Head mesh and maps (1k colour, 1k normal, WebP) | 16 | 0.35 MB | 5.6 MB |
| Outfit maps (dirt, wear, seams, fold normal) | 12 | 0.15 MB | 1.8 MB |
| Fabric tiles, hands, boots, hair, caps | | | 2.5 MB |
| Clips (bones and weights) | 14 | 0.08 MB | 1.1 MB |
| **All** | | | **24.8 MB** |

It closes, without reserve. Levers if it does not: K = 16 (-4 MB), 10 outfits (-2.3 MB).
Variety: 12 outfits x 16 heads x headwear x 6 tints x dirt seed, scale 0.95 to 1.05.

## 5. Measured on the prototype (three men, one clip each)

Produced by `world/blender/stage/men/bake.py`, `pack.ts`, `basis_test.py` and `tools/men_shot.ts`.

**Size**

| Man, clip | Vertices (simulated cloth) | Triangles LOD 0 to 4 | File | gzip |
|---|---|---|---|---|
| A, work | 76,077 (13,537) | 91,131 / 44,597 / 8,297 / 2,017 / 434 | 2.82 MB | 2.05 MB |
| B, walk | 87,420 (13,857) | 100,799 / 49,443 / 8,386 / 2,116 / 454 | 3.00 MB | 2.20 MB |
| C, push | 130,870 (17,139) | 136,361 / 67,221 / 8,257 / 2,090 / 517 | 3.73 MB | 2.46 MB |

Maps: 2.95 MB for all three, of which 0.37 MB are fabric tiles that every outfit shares. This is over the
paper budget twice: LOD 0 has 3 to 4.5 times the 30,000 triangles planned, mostly hair ribbons (32,000 to
90,000 vertices per man), and a man's file is about twice the planned outfit.

**Accuracy of the cloth** against the simulation, rms / 99th percentile in mm, own basis per clip:

| K | A work | B walk | C push |
|---|---|---|---|
| 0 (bone skinning only) | 7.6 / 23 | 14.4 / 48 | 37.8 / 168 |
| 16 | 1.6 / 5.2 | 1.3 / 4.0 | 2.2 / 7.9 |
| 24 | 1.2 / 3.8 | 0.7 / 2.2 | 1.2 / 4.5 |

**One basis for several clips.** The paper assumed K = 24 for all clips of an outfit. That does not hold.
Outfit A on walk, push and work needs K = 48 for 1.0 to 1.3 mm rms; K = 24 gives 2.4 to 2.7 mm.
More clips will need more. Counter-measure, tested offline, not built into the runtime: keep the moving part
on a quarter of the vertices and interpolate, which by itself costs 1.3 to 1.6 mm rms for a quarter of the data.

**GPU, 150 men, 1440p, 4x MSAA, headless Chrome.** Timestamp queries were unusable: the
cheapest setting measured slowest, because other jobs shared the machine. Frames sent back to back, best burst of
six, two rounds (`--thru 40`), measured on an earlier build, before the clothing fixes of the final one; not repeated since:

| Setting | Round 1, ms | Round 2, ms |
|---|---|---|
| No men | 3.25 | 1.65 |
| 150 men (673,000 triangles before shadows) | 4.85 | 5.90 |
| without shadows | 4.08 | 15.12 |
| without basis reads | 4.42 | 14.53 |
| flat material | 6.50 | 3.91 |
| all at LOD 4 | 3.65 | 12.53 |
| 1280 x 720 | 4.25 | 3.12 |

The spread is larger than the effects, so no single factor can be named as dominant. Lowest crowd minus lowest
empty frame is 3.2 ms against a budget of 3.5 ms, without the 270 men beyond 25 m. That is an indication, not a pass: it has
to be repeated on an idle machine. CPU for poses and upload: 0.4 to 0.8 ms per frame.

**What it means for the full crowd (estimate, from the numbers above).** Heads, boots, hands and hair must be shared
files, not part of every outfit; hair at LOD 0 must fall to about a quarter of its ribbons. With K = 48 on a quarter of
the vertices an outfit comes to roughly 1.4 MB, so 12 outfits, 16 heads and shared parts are nearer 30 MB than 25 MB.
Ten outfits and 12 heads fit the budget. The runtime for shared parts and carrier vertices does not exist yet.

## 6. The full crowd: one pool

**Parts instead of whole men.** One man is an outfit on a body (with hands, boots, badge), a head (with hair and
headwear) and at times a tool. `assets/stage/men/crowd.bin` holds all of them; `world/stage/men/crowd.ts` draws them.

- One vertex buffer, one index buffer (all parts, five LODs each), one basis buffer, one table buffer, one material
  (`crowdMaterial.ts`) with the maps as texture arrays. Ten outfits are ten ranges, not ten objects.
- Two render objects: the men, and their shadows on `SHADOW_LAYER`. Each issues one indirect draw per part and LOD
  that is in use.
- Everything a man needs in a frame is one block of 182 rows (vec4) in one palette buffer: 54 bones and one tool x 3, 32 cloth
  weights, 8 face weights, place, head offset, 4 colour factors, 4 more face weights. The buffer is a ring of five full frames, so a
  block stays readable for three frames: the last one serves motion vectors, and a man who stands 18 m or more away is
  worked out only every second or third frame and drawn from his last block in between. Who walks moves in every frame.
- The instance attribute is four numbers: block now, block of the last frame, part, number of movements to read.
- The table holds per part: scales, map layers, offsets and the look of each of the 18 materials.

- From vertex to pixel travel only uv, normal and occlusion (two vec4) and one flat number with man, part and material.
  Colours, looks and map layers are read from the buffers in the pixel. A tile GPU stores every number that travels
  for every triangle (finding of the cars builder, `world/stage/cars/surface.ts`).
- The tool bone: where wrench, hammer or brace is in every frame is part of the clip, so a tool never turns with the
  wrist. The rag hangs on the left hand.

**File.** `uint32` header length, JSON header, then Meshopt blocks. Written by `crew.py` and `packcrew.ts`:

    crowdclips.py A B C D        clips of the four bodies
    crowdclips.py extra A B C D  later clips and all marks, without touching the simulated clips
    wardrobe.py <outfit> <clip>  cloth simulation, about 100 s each
    crewheads.py                 twelve heads: mesh, twelve face movements, maps
    crew.py bodies | outfit <names> | tools | list | pictures
    npx tsx world/blender/stage/men/packcrew.ts

Clips of a body are stored as a quaternion and a shift per bone, 30 frames a second for gaits, 15 for the rest. Cloth
movements smaller than 0.15 mm are rounded away. Clips without a simulation (`carry`, `sit`, `line_hammer`, `line_tap`, `line_brace`, `line_fit`'s sisters) take their
cloth weights from the simulated poses most like theirs.

**Hands.** `Body.reach` in `crowdclips.py` tries which way round a fist sits on its bar, how far it turns about it, where
the elbow points and, for a flat hand, where the fingers point, and takes the way that spares the wrist. An elbow that
would turn the shoulder by more than 95 degrees is thrown out. A turn of a bone by about 180 degrees between two frames, or against the
bone beside it, makes the blend of the two matrices collapse: the cloth offsets there grow to metres and one frame fills
the screen with black. `test/packed.test.ts` reads `crowd.bin` and fails on such a jump.

**Where he stands.** `stance.ts` puts a man within 0.26 m of the choreography's place, by number, with his own facing. His feet
stay planted; he leans after the moving car with his hands on the work and then makes a step. Who carries, pushes or
drives is drawn exactly at the choreography's place, because the cars module draws the part there.

**Who a man is.** `cast.ts` deals outfit and head by worker number, the same in both years and for the whole run: men
whose numbers differ by up to 3 share neither, and heads made for the stout body stay on it. `face.ts` gives twelve
weights as a pure function of number, time and clip.

**Two traps, both met here.**

- 8-bit skin weights add up to 1 only within 1/255. Skinning straight into world coordinates multiplies that error by
  the distance from the origin: about a metre at x = 245 m, seen as spikes on near men. Skin around the man's own
  origin and add his place afterwards, once.
- Never set `DynamicDrawUsage` on a storage buffer attribute. three.js 0.187 (`Attributes.update`) then uploads the
  whole buffer again for every mesh and pass that binds it. `needsUpdate` with an update range uploads once.

**Clips** and what they serve. `clipOf(pose, year, t)` in `world/stage/men/timing.ts` is the only place that chooses;
`tools/men_census.ts` counts how often each is needed. Waiting clips are estimates within D253: no sorting, no talking.

| Clip | Serves | Blow |
|---|---|---|
| `stand_rest`, `stand_look`, `stand_hips`, `stand_fold`, `stand_watch`, `stand_wipe` | wait, rest: weight on one leg, hands on hips, arms folded, looking for the coming car, rag | |
| `stand_hold` | wait or carry, standing, with a part | |
| `walk`, `carry` | walk, carry | |
| `push`, `push_stand` | push_truck, moving and standing | |
| `frame_low` | 1913 work over the frame (hands 0.60 to 0.70 m) | wrench |
| `bend_low`, `kneel` | low and floor work below 0.58 m | wrench |
| `line_wrench` | over the frame, upright (0.86 m and more) | wrench |
| `line_low` | 1914 low work (0.60 to 0.86 m), stooped | wrench |
| `line_fit`, `rail_fit`, `frame_fit`, `low_fit` | bare fingers between two bouts: start a nut, feel it; fitting a part | set |
| `line_tap`, `frame_tap` | split pins, in operations whose movements have `cotter` or `nail` | tap |
| `line_hammer` | blows, in operations whose movements have `align` | hammer |
| `line_brace` | four men in ten run nuts down with a crank brace, upright work only | brace |
| `sit` | drives the finished car | |

**Waiting neighbours.** Men who stand together carry following worker numbers. Three groups of waiting clips (`WAITING`) are dealt
out by number, so men whose numbers differ by 1 or 2 never share a clip, and phases are spread by the golden ratio, so
they are never in step. A man changes between the clips of his group every 22 to 48 s. Inside a clip he stands nearly
still for 3 to 9 s, then shifts his weight in 2 to 6 s, each man with his own lengths (estimate).

**Hit marks, for the sound.** `assets/stage/men/hits.json`:

    { "version": 1,
      "clips": { "line_wrench": { "seconds": 3.7,
                                  "hits": [ { "phase": 0.208, "hand": "R", "kind": "wrench", "gain": -0.5 } ] } } }

- `phase` 0 to 1 is the moment of contact inside the loop; `gain` in dB relative to the kind. Kinds: `wrench` (jaw takes
  hold, start of a pull), `tighten` (end of the hard pull), `hammer`, `tap`, `set` (a small part put down or home),
  `brace` (one mark a turn), `heel` (`hand` is then the foot).
- `playOf(pose, year, t, speed)` gives clip and phase in one go. `clipOf(pose, year, t, speed)` and `phaseOf(pose, year, t, speed)` are pure: no three.js, no state, t = `StageFrame.t`
  in ms. Picture and sound call the same functions with the same speed. Above 2.5x everything runs at a whole fraction
  of the clock, so hands never go faster than 2.5x.
- **Rounds of work.** A man's hands follow a round of 30 to 90 s made from his number and his operation: fingers start a
  nut, two to seven pulls with short waits where the wrench is set again, a look, the next one; with taps, blows or a
  brace where the operation has them. In a wait the clip creeps on at 7 % of its pace. Bent and kneeling men have one
  clip only and pause in it. The order of clips and all lengths are estimates.
- Walk, carry and push follow the ground: `walk(gait, pose, clip, dt, speed)` moves the phase on by the way really gone.
  Whoever counts from the first frame for every man, also the far ones, gets the same steps as the picture.
- A clip without an entry in `hits.json` makes no sound of its own.
- Files are written by `world/blender/stage/men/crowdclips.py`; `world/stage/men/test/timing.test.ts` checks that they agree.

## From one clip into the next (`change.ts`)

A change takes 0.35 s between two jobs for the hands, 0.75 s down to low work or up from it, 0.85 s between two ways of
waiting and 0.9 s into the seat of a car or out of it (all `estimate`). A change that is broken off keeps the mixture he
stands in and fades it as a whole, so no limb jumps. During a climb his place, height and facing move with the same share
(`climb` in `stance.ts`), because the choreography puts him on the seat within one frame. A step shows at most 62 % of the
walking clip while he waits, 36 % while he works and 16 % at low work, else the upright walk pulls a bent man up.

## WebGL2

WebGL2 reads no storage buffers in the vertex stage and starts no draw at an instance of its choice. There the rows of
palette, part table and basis lie in textures 2,048 texels wide (`TEXELS`), and every part and level has its own mesh
with a short instance list (`Crowd.singles`). The shader is the same. The palette holds one frame, is sent whole, and
every man is worked out in every frame (`Crowd.keep` = 1); there are no motion vectors, because that path has no temporal passes.

## Stains, arms and heads after critic round 1

- **Stains.** The outfit map (`mac`, blue) says only where work soils a cut. The stain itself lies in the seventh layer
  of `fabrics` (clouds, wiping strokes, specks) and is laid over the map with a shift made from the man's own number
  (`Cast.own`, `Placed.own`), so no two men have the same stain. Amount: `soiled(n)`, about three in ten nearly clean. Estimate.
- **Cloth and skin.** Woven cloth has 30 % of the usual gloss (`setupSpecular`), skin 75 %. A second, four times
  coarser reading of the weave keeps slubs and streaks visible at the render scale of 0.55.
- **Throat.** The body's skin runs under the neck the head brings (`under_neck`) and deeper under cloth that covers it.
- **Reach.** Every working clip has its work at one height. `stand` turns both arms about the shoulders, or bends the back
  about the hips where the hands hang straight down, until the hands are at `ManPose.target` (limit 0.4 rad). `pivot` and
  `back` in `clipdata.ts` say about which line. `tools/men_contact.ts` measures what is left, per clip and operation.
- **Heads.** `crew.py level` turns the captured heads of standing, walking and driving men to 4 degrees below level.
- **Loads.** Big parts: `carry` and `hold_load`, hands 1.02 m up, 0.36 ahead, 0.24 to each side. Small ones: `stand_hold`.
- **Driver.** `sit` has its origin where he touches the tank; wheel and pedals as measured by the cars' builder.
- **Waiting.** New: `stand_tool` (wrench hanging in the hand), `stand_pocket`. Folded arms and hands on hips are rare now.
- **Sideways with a load.** `carry_side` shows when a man who carries faces across his way (`aside` in `timing.ts`); to the
  right it runs backwards. `clipOf` still says `carry`: only the picture knows the direction.
- **Heights, builds, cuts.** `sizeOf`, `widthOf` and `share` in `crowd.bin`; the feet's stride follows both sizes.

## Full crowd (23 Dec): what is left out, and how it is checked

- `crew.py hide` leaves out cloth and skin that lies covered in nearly every pose (shirt under a coat 60 %, trousers and other cloth 85 %, skin
  97 % of the poses). With few movements per outfit it would come through the coat otherwise: that was the cause of the dark holes in bent backs.
  The first index list stays in the raw file (`idx0`), so the step can run again.
- `crew.py calm` smooths a clip in which cloth snaps within one frame. Sleeves below the elbow stray at most 6 cm from where they lie in
  the other frames: in one simulation a cuff had slipped off the hand.
- `crew.py through <outfit>` measures what comes through, in cm2 of the worst frame per clip. It counts a hand laid on cloth as clean, and it still
  counts some places nobody sees, so read it against another run of the same outfit, not as an absolute size.
- An outfit keeps 24 movements of the cloth (`MOVES` in packcrew.ts) and eight of the light alone; near, middle and far levels use 32, 20 and 8 of them (`ORDER` there, `LOD_K` in crowd.ts): 24 + 8, 16 + 4, 8 + 0.
- `crew.py light` works out these eight, always as the last step after `newcomers` and `hide`: occlusion on 6 to 14 frames of every clip, minus what the cloth movements give, best eight components (`lm`, `lb`, `lw` in the raw file). Before, a clip
  without folds of its own had the light of a man with his arms down: black patches at his side and thigh when he walked fast (F129).
- The rag lies on the tool bone, which `hang` in `men/index.ts` sets upright at the left grip in every picture.
- `sit` is a simulated clip for aprons, coats, waistcoats and overalls: without it an apron stood out like a board on the driver's lap.

## Handling clips, hands and feet at run time (23 Dec)

Order in every frame, for men at LOD 0 to 2: `crowd.put` (clip, heading, size, reach by turning) -> `feet.ts` (bearing foot) -> `reach.ts` (palms on the part).

* **Clips.** `wheel_roll_r/_l`, `wheel_lift_r/_l`, `wheel_nut`, `wheel_wrench`. `_r` = the wheel is at his right hand, the right side of the car. The lift is
  built along the shared table, sampled by `tools/men_handle.ts`; `clipdata.ts` gives its `phases` (regrip, lift, seat, release) as shares of the clip. It runs
  once: its last frame never meets the first. When the table's times change, run `men_handle.ts`, `handle.py add`, `crew.py newcomers`, `hide`, `bodies`, `list`, `pictures`, `packcrew.ts`.
* **Folds without a new simulation.** `crew.py newcomers` takes the folds of the nearest simulated poses for every frame of a new clip. Good enough for one more
  clip; a pose far from all simulated ones needs its own bake (`wardrobe.py`).
* **Feet.** `standing()` reads from the clip in which frames a foot bears (low, and going back as fast as the man goes on). While it bears, heel or ball,
  whichever is lower, stays where it was drawn in the last frame, and hip, knee and ankle are solved for it; in the air the offset fades with a time constant of 0.1 s.
* **Checks.** `tools/men_wheel.ts` (palm to the tyre's surface, bend of the wrist, slide of the bearing foot, all builds and corners), `test/feet.test.ts`, `test/timing.test.ts`.
  Film: `tools/men_shot.ts --q "wheel=w7&at=fr" --clip wheel,wheelfront --secs 16`.

## Cloth that cannot tear, and a smaller file (24 Dec)

- Outfit files keep the first state of everything that is changed later: `idx0`, `pos0`, `w0`, `clips0`, `wi0`, `ww0`, `bp0`, `bn0`. Every step can run again from there.
- Clips an outfit was never simulated in, and `frame_low`, `bend_low`, `line_low`, `line_fit`, `line_wrench` since their pose changed, get no folds: the cloth hangs as on a standing man and goes with the bones.
- `under()` in `crew.py`: cloth beneath other cloth takes over the bones and the movement of what lies above it and stays at least 16 mm beneath; what nobody can see is left out. Braces take bones and movement of the shirt and lie 5 to 8 mm on it.
- Neck and chest belong to the head's file; outside the open throat they lie up to 16 mm deeper, else they come through shirt and collar on a bent man (`crewheads.py`).
- `crowd.bin.gz` lies beside `crowd.bin`. `Crowd.packed` takes the packed one and unpacks it in the browser (`DecompressionStream`), by its first bytes, not by its name; without that, or if it is missing, it takes the raw file.
- The hoist clips (`hoistclips.py`): `npx tsx tools/men_hoist.ts` writes `handle_hoist.json` from `world/stage/hoist.ts` (places, palms, feet), `handle.py add` solves them, then `newcomers` and `hide` as above.
- Order of the clip makers: `crowdclips.py extra`, `handle.py` (grips, checked against the parts), `atwork.py` (twelve work clips, last word on stance and hands), `soft.py` (free hands: no arm bone turns more than 17 degrees in 1/30 s while the hand is off the part, estimate), then `export()`. `crowdclips.py extra` writes the older versions of these clips, so `atwork.py` and `soft.py` always run after it. The build stops when a palm misses its grip by more than 1 cm, when head, neck or trunk are in a held part, or when a knee is bent more than 20 degrees at work of hip height.
- Known and left: the fingertips of the men at the 1913 motor press up to 3 cm into its lower edge while they set it down (up to 7 cm at the grip from the floor), because the hand pose is one for all three bearers.
- Bands on cloth (`crew.py under`): braces, the neck loop of the apron and its strings lie on the shirt or trousers beneath, take its bones averaged over 2 cm, and never those of the upper arm: a band spans a crease, it does not go into it. The simulated neck loop and string ends stopped 2 to 6 cm short of the apron; the loop is laid anew, corners of bib and waist are drawn to it, a bow closes the strings (cut and knot: estimates). The waist of the apron goes with the pelvis, from 16 cm below the string with the thighs.
- **Depth layers (F118).** Byte 2 of the material word = how many mm a vertex is set back along the line of sight, in depth only (`vertexNode` in `crowdMaterial.ts`, written by `packcrew.ts`). It hides skin under cloth seen from the front; at a grazing outline geometry still has to be sunk.
