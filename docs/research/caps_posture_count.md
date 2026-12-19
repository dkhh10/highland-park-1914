# Headwear and working posture on Ford shop floors, 1914: a count across non-scored photographs

Historian, 2026-12-19, branch `hist-caps` from `main` 13195859. QA round 19 item "Crowd builder 1"
(one cap family at one lean at R001, R108, R110) and D194 ("cap and lean variety from sources").
This note gives counts and recommended target shares. It changes no code and no crowd parameter;
the crowd agent applies the shares.

## 1. Method

Same method as the r34 shirt-tone count (`docs/sources.md`, "Added by crowd r34", on branch
`crowd-r34`): by eye, whole photographs, working floors only (offices, the hospital, exteriors,
crowds in the street and the women's department left out), every man whose head or body can be
read, and **no man matched to any man in our views**.

- **Images.** S001 page images extracted from the local PDF
  (`docs/reference/S001/raw/fordmethodsandf00faurgoog.pdf`, git-ignored; 970 x 1452 px per page,
  150 ppi). Leaf = PDF page. Each photograph was cropped from its page, contrast-stretched
  (0.3 % clip) and enlarged 1.3x to 1.6x (Lanczos) in the session scratchpad. S147 from the intern
  spread images (`docs/reference/intern_2026-12-08/raw/zip1/FactoryFacts_oldcarbrochures_spreads/`,
  git-ignored). Nothing was downloaded; no image was added to the repository; no web request.
- **Selection.** A page classifier (share of the page darker than grey 165 after a box blur)
  picked 207 candidate photo pages among leaves 24 to 306; contact sheets of these were read and
  every working-floor photograph with men was put on a list. Of these, 52 photographs on 43
  leaves were counted (section 2). Leaves 307 to 471 were not read for this count (contact sheets
  built but not viewed), and about 20 more photographs with men among leaves 24 to 306 were left
  out for time (for example leaves 26, 45, 59, 61, 101, 102, 110, 114, 115, 174, 180, 193, 208 to
  213, 284, 288, 300). The sample is the motor and transmission departments, the chassis line and
  its sub-lines, and the machine shop, roughly in proportion to what the book prints.
- **Scored plates excluded.** R001 (NARA 1633486), R002 to R004 (leaves 132, 133), R108 (leaf 40),
  R110 to R112 (leaves 128, 130) were removed from the candidate list before any contact sheet was
  built and were not opened for this count. Leaf 40 appeared once as a 330 px thumbnail on a first
  contact sheet that had wrong leaf numbers; nothing was read or counted from it. They are **not
  counted separately** here; an earlier count of them exists (`docs/research/hist_r18.md` section 2;
  `docs/research/clothing_mix_plates.md`) and is not used below.
- **Classes** (a man is counted once per category; "unknown" when that part cannot be read):
  - Headwear: flat cap; soft felt hat (a brim all round, soft crown); bowler or derby (a brim all
    round, hard round crown); bareheaded (hair visible, no brim or peak); other (straw boater,
    close skullcap). Eight-panel against six-panel or plain caps could not be told apart on any
    plate (section 5); a visibly full, baggy crown was noted but is not a class.
  - Cap set: level (peak horizontal, cap on the crown); pulled down or forward (peak at or below
    the brows, cap low on the head); pushed back (forehead clear, peak up); peak turned (sideways
    or back).
  - Posture: upright (trunk within about 10 degrees of vertical); shallow forward lean from the
    hips (about 10 to 30 degrees); deep lean (more than about 30 degrees, head over the work);
    one elbow or forearm resting on the bench; crouching or kneeling; seated (stool or seat).
    Angles by eye, not measured. A man walking or carrying counts as upright.
  - Sleeves: rolled (forearm bare above the wrist) or down (cuff at the wrist, or a jacket);
    only where an arm is clear.
- **State.** S001's photographs were taken for the Engineering Magazine serial of 1914; captions
  date some (leaf 27, February 1914), the motor and chassis chapters describe the spring 1914
  practice. Plates are marked `B` (spring 1914), `B?` (1914, place in the year not fixed, or
  mid-1914) or `post-B` (the conveyors chapter, dated by its text to October 1914). S147 is
  1915-16 (post-B) and is reported apart. No non-scored photograph with men of September 1913 was
  found in the local material (the two American Machinist 1913 page images
  opened, S144 p.314 and S143 p.442 in `docs/reference/periodicals/american-machinist/`, show
  machines, benches and the stationary chassis floor without men; pp.313 and 351 were not opened).
- **Uncertainty.** Each cell is a by-eye call; a second viewer would differ by about one man in
  ten on head kind and more on lean depth. Intervals in section 3 are 90 % plate-bootstrap
  intervals (photographs resampled, 2,000 draws), which carry the clustering of men within a
  photograph. They do not carry reader error or the selection biases in section 5.

## 2. Photographs used and excluded

Used: 52 photographs (S001, 43 leaves; 228 men) and 1 photograph of S147 (7 men, reported
apart). One row per photograph. Id: L = S001 leaf, a/b = upper/lower photograph on the page,
FF = S147. Abbreviations: cap = flat cap; up = upright; lean-s / lean-d = shallow / deep forward
lean; unk = not readable. "Spring 1914" follows the dating in `docs/reference/photo_index.md` and
the chapter text (motor and chassis chapters). Department is the work shown: "sub-line" = motor, transmission,
front-axle and steering-gear assembly lines; "bench" = flat-top assembly benches.

| Id | Source, printed page (leaf), subject | Date | Dept | Men | Head | Posture | Sleeves |
|---|---|---|---|---|---|---|---|
| FF-p17 | S147 p.17 "Rear Axle Assembly" (R077) | c.1915-16 | sub-line | 7 | cap 5 unk 2 | up 4 lean-s 3 | - |
| L134 | S001 p.111 (leaf 134) assembling transmission casings (R028) | spring 1914 | bench | 5 | cap 3 unk 2 | up 4 unk 1 | down 1 |
| L136a | S001 p.113 upper (leaf 136) first ops motor assembling (R029) | spring 1914 | sub-line | 4 | cap 2 bare 2 | up 3 lean-s 1 | down 3 |
| L136b | S001 p.113 lower (leaf 136) op 10 cleansing cylinders (R030) | spring 1914 | sub-line | 1 | bare 1 | up 1 | down 1 |
| L137a | S001 p.114 left (leaf 137) op 14 valve seats | spring 1914 | machine | 1 | cap 1 | lean-s 1 | down 1 |
| L137b | S001 p.114 right (leaf 137) op 15 grinding valves | spring 1914 | machine | 1 | bowler 1 | up 1 | rolled 1 |
| L141 | S001 p.118 (leaf 141) ops 29-34 (R113) | spring 1914 | sub-line | 8 | cap 4 bare 2 felt 1 unk 1 | up 3 lean-s 5 | down 1 rolled 1 |
| L142 | S001 p.119 (leaf 142) op 35 running crank shaft | spring 1914 | sub-line | 4 | cap 2 bare 1 felt 1 | up 3 lean-s 1 | rolled 1 |
| L143a | S001 p.120 upper (leaf 143) ops 44-47 cam-shaft bench (R114) | spring 1914 | bench | 4 | cap 1 bare 1 unk 2 | up 3 lean-s 1 | down 1 |
| L143b | S001 p.120 lower (leaf 143) ops 48-57 motor line (R115) | spring 1914 | sub-line | 6 | cap 3 bare 2 unk 1 | up 2 lean-s 4 | down 3 rolled 1 |
| L144 | S001 p.121 (leaf 144) op 58 motor line | spring 1914 | sub-line | 5 | felt 4 unk 1 | up 2 lean-s 2 unk 1 | down 2 |
| L145a | S001 p.122 upper (leaf 145) op 59 (R031) | spring 1914 | sub-line | 4 | cap 1 bare 2 unk 1 | lean-s 4 | down 1 rolled 2 |
| L145b | S001 p.122 lower (leaf 145) op 72 (R031) | spring 1914 | sub-line | 6 | cap 3 unk 3 | up 2 lean-s 2 lean-d 1 unk 1 | down 2 |
| L146 | S001 p.123 (leaf 146) op 76 | spring 1914 | sub-line | 5 | cap 2 bare 3 | up 2 lean-s 1 lean-d 2 | - |
| L147 | S001 p.124 (leaf 147) op 84 (R116) | spring 1914 | sub-line | 7 | bare 1 unk 6 | up 4 lean-s 1 unk 2 | - |
| L148b | S001 p.125 lower (leaf 148) numbering and trying motor | spring 1914 | sub-line | 7 | cap 3 bare 1 felt 1 unk 2 | up 2 lean-s 3 unk 2 | down 2 |
| L148a | S001 p.125 upper (leaf 148) globe-joint cap screws | spring 1914 | sub-line | 7 | cap 3 unk 4 | up 3 lean-s 2 lean-d 2 | down 1 |
| L149 | S001 p.126 (leaf 149) cylinder-bore finish (R032) | 1914, undated; posed | machine | 3 | cap 2 unk 1 | up 2 unk 1 | down 2 |
| L164a | S001 p.141 upper (leaf 164) frames on springs (R009) | spring 1914 | chassis | 6 | cap 1 bare 2 felt 1 unk 2 | up 3 lean-s 2 unk 1 | down 2 |
| L164b | S001 p.141 lower (leaf 164) press operator (R010) | spring 1914 | chassis | 3 | cap 1 felt 2 | up 2 lean-s 1 | down 2 rolled 1 |
| L165 | S001 p.142 (leaf 165) placing axles under frames | spring 1914 | chassis | 10 | cap 2 unk 8 | up 3 lean-s 5 lean-d 2 | down 1 |
| L168 | S001 p.145 (leaf 168) after taking dash assembly | spring 1914 | chassis | 8 | unk 8 | up 4 lean-s 1 lean-d 3 | - |
| L169a | S001 p.146 upper (leaf 169) radiator (R012) | spring 1914 | chassis | 1 | unk 1 | unk 1 | - |
| L169b | S001 p.146 lower (leaf 169) wheels (R013) | spring 1914 | chassis | 7 | cap 2 bare 1 unk 4 | up 5 lean-s 2 | down 2 |
| L170 | S001 p.147 (leaf 170) workman in pit (R014) | spring 1914 | chassis | 4 | cap 1 bare 2 unk 1 | up 3 pit 1 | down 1 |
| L171b | S001 p.148 lower (leaf 171) filling radiator, starting motor (R016) | spring 1914 | chassis | 7 | cap 1 bare 4 felt 1 unk 1 | up 5 lean-d 1 seated 1 | down 1 rolled 1 |
| L167 | S001 p.144 (leaf 167) lowering motor to chassis | spring 1914 | chassis | 2 | cap 2 | lean-s 1 crouch 1 | down 2 |
| L166 | S001 p.143 (leaf 166) chassis lines looking NW (R011) | spring 1914 | chassis | 11 | cap 2 unk 9 | up 8 lean-s 3 | down 1 |
| L176b | S001 p.153 lower (leaf 176) body-and-top line south end (R026) | spring 1914 | chassis (body line) | 4 | cap 2 unk 2 | up 2 lean-s 1 unk 1 | - |
| L027 | S001 p.6 (leaf 27) tool-making dept | Feb 1914 (caption) | machine | 5 | bare 3 unk 2 | up 2 lean-s 2 unk 1 | rolled 1 |
| L048 | S001 p.25 (leaf 48) special tools, semi-skilled tenders | 1914, undated | machine | 4 | cap 3 unk 1 | up 3 unk 1 | rolled 2 |
| L062 | S001 p.39 (leaf 62) close placing of machine tools | 1914, undated | machine | 5 | cap 4 unk 1 | up 2 lean-s 3 | down 2 |
| L063 | S001 p.40 (leaf 63) automatic screw machines | 1914, undated | machine | 1 | unk 1 | up 1 | - |
| L108 | S001 p.85 lower (leaf 108) crank-case brazing | 1914, undated | machine | 2 | bare 2 | up 2 | down 1 rolled 1 |
| L111 | S001 p.88 (leaf 111) crank-case op 37 | 1914, undated | machine | 1 | cap 1 | lean-d 1 | down 1 |
| L112 | S001 p.89 (leaf 112) lathe, turn trunnion | 1914, undated | machine | 3 | cap 2 bare 1 | up 3 | down 2 |
| L113 | S001 p.90 (leaf 113) crank-case op 40 | 1914, undated | machine | 1 | cap 1 | up 1 | down 1 |
| L215a | S001 p.192 upper (leaf 215) assembling steering arm, front axle | 1914, undated | bench | 3 | cap 2 unk 1 | up 1 lean-s 1 lean-d 1 | down 2 |
| L215b | S001 p.192 lower (leaf 215) rotary brazing machine | 1914, undated | machine | 3 | bare 2 unk 1 | up 2 lean-s 1 | down 1 rolled 1 |
| L214 | S001 p.191 upper (leaf 214) chain-driven front-axle line (R034) | mid-1914 (B?) | sub-line | 13 | bare 8 other-boater 1 other-skullcap 1 unk 3 | up 9 lean-s 4 | down 2 rolled 2 |
| L281a | S001 p.258 upper (leaf 281) fender dept presses | 1914-15 (B?) | machine | 5 | cap 2 unk 3 | up 4 unk 1 | - |
| L281b | S001 p.258 lower (leaf 281) fender dept | 1914-15 (B?) | machine | 4 | cap 3 bare 1 | up 2 lean-s 2 | - |
| L223 | S001 p.200 (leaf 223) finish-straightening crank shafts | 1914, undated (B?) | machine | 6 | cap 4 bare 1 unk 1 | up 2 lean-s 4 | down 3 |
| L296 | S001 p.273 (leaf 296) lathes and press, thrust washers | chapter dated Oct 1914 (post-B) | machine | 6 | bare 3 felt 1 unk 2 | up 5 lean-s 1 | down 2 |
| L298 | S001 p.275 (leaf 298) piston gravity slide | chapter dated Oct 1914 (post-B) | machine | 5 | cap 2 unk 3 | up 4 unk 1 | - |
| L028 | S001 p.7 lower (leaf 28) front board and steering gear team | 1914 | sub-line | 7 | cap 5 unk 2 | up 2 lean-s 5 | down 3 |
| L103 | S001 p.80 (leaf 103) op 18 cylinder (R117) | 1914, undated | machine | 1 | cap 1 | up 1 | down 1 |
| L104 | S001 p.81 (leaf 104) op 21 cylinder (R118) | 1914, undated | machine | 4 | cap 1 unk 3 | up 4 | down 1 |
| L105 | S001 p.82 (leaf 105) op 28 cylinder | 1914, undated | machine | 1 | cap 1 | lean-s 1 | rolled 1 |
| L192 | S001 p.169 (leaf 192) front-axle fork-end drilling | 1914, undated | machine | 1 | bare 1 | up 1 | down 1 |
| L195a | S001 p.172 upper (leaf 195) hub spring perch | 1914, undated (B?) | machine | 3 | unk 3 | up 1 lean-s 2 | - |
| L196b | S001 p.173 lower (leaf 196) Reed-Prentice lathes | 1914, undated (B?) | machine | 2 | bare 1 unk 1 | up 2 | - |
| L211 | S001 p.188 (leaf 211) inspecting rough axle bodies | 1914, undated (B?) | machine | 1 | bare 1 | lean-s 1 | down 1 |

Looked at and not counted (no man readable, or men too small): S001 leaves 160, 161, 171 upper,
172, 194; S147 pp.20-21; two American Machinist 1913 page images (S144 p.314 figs 8-11 and S143
p.442 fig 11), which show no men. The other two local AM 1913 images (pp.313, 351) were not opened.

Excluded and not opened for this count: the eight scored plates R001, R002, R003, R004, R108,
R110, R111, R112 (S001 leaves 40, 128, 130, 132, 133; NARA 1633486).

## 3. Counts

Percentages are of the men readable in that category. "Benches and sub-assembly lines" is the
class nearest the magneto shop (bench and line work at about waist height, the same assembling
department as the magneto line, S001 p.111); the flat-top benches alone (3 photographs, 12 men)
are too few to stand alone and are pooled with the sub-lines.

### 3.1 Headwear kind

All S001 photographs (52 photographs, 228 men):

| Department | Photos | Men | Heads read | Flat cap | Bare | Soft felt | Bowler | Boater | Skullcap | Head unknown |
|---|---|---|---|---|---|---|---|---|---|---|
| benches and sub-assembly lines | 17 | 96 | 67 | 34 (51 %) | 24 (36 %) | 7 (10 %) | 0 | 1 (1 %) | 1 (1 %) | 29 |
| machine shop | 24 | 69 | 46 | 28 (61 %) | 16 (35 %) | 1 (2 %) | 1 (2 %) | 0 | 0 | 23 |
| chassis and body line | 11 | 63 | 27 | 14 (52 %) | 9 (33 %) | 4 (15 %) | 0 | 0 | 0 | 36 |
| **all** | 52 | 228 | **140** | **76 (54 %)** | **49 (35 %)** | **12 (9 %)** | **1 (1 %)** | **1 (1 %)** | **1 (1 %)** | 88 |

90 % plate-bootstrap intervals, all: cap 44-65 %, bare 26-44 %, soft felt 4-15 %, bowler 0-2 %.

Spring-1914 core only (plates marked `B`; 43 photographs, 183 men, 111 heads read): cap 65
(59 %), bare 34 (31 %), soft felt 11 (10 %), bowler 1 (1 %). By department: benches and
sub-lines 60 / 28 / 12 / 0 %; machine shop 63 / 33 / 0 / 4 %; chassis 52 / 33 / 15 / 0 %.

Sensitivity: one photograph carries much of the bare share. Leaf 214 (front-axle chain line,
probably mid-1914) shows 8 bare heads and a boater and a skullcap; without it, all S001:
cap 76, bare 41, felt 12, bowler 1 of 130 (58 / 32 / 9 / 1 %). The soft felt hats also
cluster: 4 of the 12 are on leaf 144 (op 58, motor line).

S147 (rear-axle line, c.1915-16; 1 photograph, 7 men): cap 5, unknown 2.

### 3.2 How the cap sits

Of the 76 flat caps: level 60, pulled down or forward 11, pushed back 0, peak turned 0,
unknown 5. Of the 71 readable: **level 85 %, pulled down 15 %, pushed back 0 %, turned 0 %.**
Soft felt hats (12): level 7, pulled down 2, pushed back 2, unknown 1.
A full, baggy crown (the eight-panel look) was noted on 8 of the 76 caps, most of them near
the camera; the rest read as snug, low caps. This is a lower bound: at the size of most heads
the crown shape cannot be read.

### 3.3 Working posture

All S001 photographs (posture read for 213 of 228 men):

| Department | Photos | Men | Read | Upright | Shallow lean | Deep lean | Elbow on bench | Crouch / kneel | Seated | In pit |
|---|---|---|---|---|---|---|---|---|---|---|
| benches and sub-assembly lines | 17 | 96 | 89 | 46 (52 %) | 37 (42 %) | 6 (7 %) | 0 | 0 | 0 | 0 |
| machine shop | 24 | 69 | 64 | 45 (70 %) | 18 (28 %) | 1 (2 %) | 0 | 0 | 0 | 0 |
| chassis and body line | 11 | 63 | 60 | 35 (58 %) | 16 (27 %) | 6 (10 %) | 0 | 1 (2 %) | 1 (2 %) | 1 (2 %) |
| **all** | 52 | 228 | **213** | **126 (59 %)** | **71 (33 %)** | **13 (6 %)** | **0** | **1** | **1** | **1** |

90 % plate-bootstrap intervals, all: upright 53-65 %, shallow lean 27-40 %, deep lean 3-10 %.
No man in 228 rests an elbow or forearm on a bench (with 0 of 213, the share is under about
1.5 %, rule of three). The one seated man sits on a chassis at the end of the line (leaf 171);
the crouching man has one foot up on the line rail while lowering a motor (leaf 167); a stool
stands at a lathe in the tool room (leaf 27), unoccupied.

Spring-1914 core only (170 read): upright 57 %, shallow 34 %, deep 8 %, other 2 %; benches and
sub-lines 49 / 43 / 8 %; machine shop 74 / 24 / 3 %.
Five machine-shop photographs are posed portraits at the machine (leaves 48, 103, 112, 113,
149; 12 men, all upright or unknown). Without them the machine shop reads upright 65 %,
shallow 33 %, deep 2 % (54 read).

Lean and headwear are not linked in the count: capped men lean (shallow or deep) or crouch in 32 of 76
read, bareheaded men in 18 of 49 (one of them in the pit).

Text on posture, already in the ledger (S001 p.111, leaf 134, page image; `docs/research/hist_r18.md`
section 1.3): the first magneto assembling line "was built 8 inches lower than it should have
been. The correct height for the magneto assembling ... is 35 inches above the floor"; "A
stooping posture very soon tires the workman, and greatly reduces his efficiency." This dates
the low line to the first moving line (spring and summer 1913, State A) and its correction to
before spring 1914. It is a reason to expect more bending at the State A magneto line than at
State B, but it gives no share.

### 3.4 Sleeves

Read for 73 of 228 men: **down 57 (78 %), rolled 16 (22 %)**. Benches and sub-lines 78 / 22 %
(32 read), machine shop 74 / 26 % (27), chassis 86 / 14 % (14). Most sleeves are hidden by
distance, by the line or by the man's own body; those that read are mostly near the camera.
Most rolled sleeves that can be seen sit at or above the elbow.

## 4. Confidence

| Quantity | Confidence | Why |
|---|---|---|
| Cap is the most common headwear; bare heads about a third; soft felt hats under one in ten; bowlers rare | medium | 140 heads in 52 photographs; the order of the three classes holds in every department and in the plate bootstrap |
| Each headwear percentage | low-medium | interval about plus or minus 10 points; 39 % of heads unreadable; strong clustering by photograph |
| Department differences in headwear | low | within the intervals; felt hats look commoner on the lines and the chassis, rarer in the machine shop |
| Cap set (level 85 %, down 15 %) | low-medium | 71 caps; "pushed back" can hide under "level" at small size |
| Eight-panel against plain cap | not measurable | see section 5 |
| Posture shares | medium for the order (upright > shallow > deep), low for each value | flash photographs stop the work (section 5) |
| Elbow on bench, seated, kneeling are rare | medium | 0, 1 and 1 of 213 |
| Sleeves | low | 32 % of men readable, near men only |
| State A (September 1913) | none from this count | no non-scored photograph with men of 1913 found locally |

## 5. What the reproduction and the photographs limit

- **Halftone size.** S001 photographs are 300 to 800 px wide on the scan; a far man's head is
  8 to 15 px, a near man's 30 to 60 px. Below about 15 px a dark cap and dark hair look alike;
  such heads were put to "unknown", not guessed. This may bias the read heads towards men near
  the camera, who are more often posed and more often capped.
- **Cap construction.** No plate resolves cap panels or seams; eight-panel against six-panel or
  plain cannot be told on any of the 76 caps. Only crown fullness can be seen, and only near.
- **Bowler against soft felt.** Told only by crown shape at near range; one clear bowler
  (leaf 137). A far bowler would have been read as "felt" or "unknown".
- **Flash and exposure.** Most interior plates are flash-lit or long daylight exposures. Men
  stop or slow for the exposure, and moving men blur out of the count. Upright is therefore
  over-represented, and the lean shares are lower bounds for men actually working.
- **Choice of photographs.** The authors picked plates that show machines and methods; group
  scenes along a line (the sub-lines, the chassis line) are nearer a random sample of postures
  than single-operator machine portraits.
- **Lean depth.** "Shallow" and "deep" are by eye on figures often cut by the bench or the line;
  a second reader would move a few men between the two.

## 6. Recommended target shares for the crowd (to be applied by the crowd agent)

These are distribution targets for the whole crowd of a state, not for any man or view.
Estimates from the count above; mark them `estimate` with this note as reasoning.

### 6.1 Headwear, State B (all departments in one distribution)

Mapped onto the existing `char_style.HEADWEAR` keys (`hat_bowler` is a soft felt hat since crowd
pass 8, so the felt share goes there):

| Key | Recommended | From | Current State B (main) |
|---|---|---|---|
| `cap_flat` (level) | 0.45 | cap 0.55 x level 0.85 | 0.17 |
| `cap_flat_low` (pulled down) | 0.08 | cap 0.55 x down 0.15 | 0.08 |
| `cap_flat_back` (pushed back) | 0.02 | not seen; floor kept as "plausible, not evidence" | 0.06 |
| `cap_knit` | 0.01 | not seen; one close skullcap (leaf 214, mid-1914) | 0.02 |
| `hat_bowler` (soft felt) | 0.09 | soft felt 9-10 % | 0.05 |
| `none` (bare) | 0.35 | bare 31-35 % | 0.62 |

Confidence low-medium (each share plus or minus about 0.10). A true bowler (hard crown) is about
1 % and has no piece; leave it out or give it to the felt piece.

If the crowd distinguishes departments, the count allows a little more felt at the chassis and
the sub-lines (about 0.12 to 0.15) and less in the machine shop (about 0.02), with caps taking
the difference. The evidence for this split is weak (low).

### 6.2 Headwear, State A (September 1913)

No non-scored photograph of 1913 with readable men was found. Two options for the chief
architect:
- (a) use the State B shares of 6.1 for State A as well (same workforce seven months earlier;
  `estimate`, low); or
- (b) keep the current State A weights, which were set from R001 and R108, both scored plates
  (`char_style.HEADWEAR_BY_STATE["A"]`, crowd pass 8 / r07).
Option (b) rests on scored plates, which D194 ruling 3 and D082 do not allow as a basis for a
distribution. Season may matter (the hist_r11/hist_r18 reading puts R001 and R108 in a cold
month), but no non-scored source measures it. Recommendation: (a), unless a dated 1913
non-scored photograph is found.

### 6.3 Posture, men at benches and lines (both states)

| Pose | Benches and sub-assembly lines (magneto shop, piston bench) | Machine shop | Chassis line |
|---|---|---|---|
| upright | 0.50 | 0.68 | 0.57 |
| shallow forward lean from the hips (about 10-30 degrees) | 0.41 | 0.30 | 0.27 |
| deep forward lean (over 30 degrees) | 0.08 | 0.02 | 0.10 |
| elbow or forearm on the bench | 0.00 to 0.01 | 0.00 | 0.00 |
| crouching or kneeling | 0.01 | 0.00 | 0.02 |
| seated | 0.00 | 0.00 (a stool may stand by a lathe) | 0.02 (on the chassis, end of line) |
| in pit | - | - | 0.02 (the pit station only) |

Confidence: medium that a large minority (about 40 %) of bench and line men lean forward, and
that elbow-on-bench and seated work are rare; low for each value. The upright shares are upper
bounds (flash exposures). For State A at the magneto line, S001 p.111 says the 1913 line was
8 in too low (35 in correct); a larger deep-lean share there is plausible but not counted.
Whether to give State A more deep lean is an estimate the chief architect should rule on; this
note gives no number for it.

### 6.4 Sleeves

Rolled about 0.2 to 0.25 of men in shirt sleeves, down the rest (low). Rolled sleeves sit at or above
the elbow.

## 7. Conflicts found

1. **State B bare-head share.** The current State B weights (`none` 0.62, caps 0.31) come from
   the scored flash plates (hist_r18 section 2: 13 bare of 21 readable heads on R002, R003, R110,
   R111, R112; 10 of the 13 on the piston-bench plates R110 to R112). The non-scored count gives
   bare 31-35 % and caps 54-59 % (140 heads). Both readings are by eye on S001 halftones of the
   same months. The difference may be partly department (the piston bench) and partly the small
   sample; it is not a disagreement between sources but between two samples of the same source.
   Under D194 ruling 3 the non-scored count is the one to use; logged here for the chief
   architect.
2. **Pushed-back caps.** `char_style` keeps `cap_flat_back` at 0.15 in the pooled weights from
   R001 ("R001 shows all three"). None of 71 readable caps in the non-scored plates is pushed
   back. R001 is a scored plate and was not looked at here.
3. **Leaf 214 date.** S001 p.191 (leaf 214) shows the chain-driven front-axle line; the chapter
   text (p.193, leaf 216, OCR only, not checked on the page image) reads "The moving-assembly line
   began working June 1, 1914", so the photograph is after State B. It is counted as `B?`; without it the bare share falls from 35 % to 32 %.

## 8. Rights

S001 (Arnold and Faurote 1915): US public domain, recorded in `docs/sources.md`. S147 (Ford
Factory Facts, 1915): US public domain, recorded. American Machinist 1913 (S143, S144):
US public domain, recorded. Nothing new was used; no image enters the repository.
