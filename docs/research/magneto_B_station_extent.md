# Magneto line, State B: where along the line do the 14 men stand?

Historian note, 2026-12-10. Read-only check. No parameter, layout, source or decision file was
edited. I did not read `scorer/targets*` or `eval_private/`, and no KPI value was used. S001
prints some output figures on the same page as the crew sentence (p.114 to 115). I neither
used them nor copied them here.

Question from the lead: the State B layout puts 14 stations over 45 ft of a 60 ft line. That
leaves the last 15 ft toward the drive end without a man, which is the part of the line nearest
the R004 camera. Is that what the sources support?

**Short answer.** No. No source places the 14 men. The 15 ft gap at the drive end is an
arithmetic side-effect of two estimates. It is not evidence. The photograph of that end (R004)
shows men working close to the drive end and next to the finished-work racks. The best-supported
placement is an even spread over the same working length. That needs one new sim input, so it is
not a layout-only change.

## 1. How the current placement comes about (all derived or estimated)

| Value | Now | Kind | Where it comes from |
|---|---|---|---|
| `magneto.B.line.length` | 60 ft | estimate, low | Notes: "18 stations x 36 in = 54 ft + about 3 ft at each end (west-end pipe stand, east-end chain drive) = 60 ft". It was built for the **18-man** force of about 1 March 1914. |
| `magneto.B.station.zone_length` | 36 in | estimate, low | "about 3 ft per man assumed" from the R003 view. Range 30 to 60 in. State B and B_early share it. |
| `magneto.B.line.entry_length` | 3 ft | derived, low | (60 - 18 x 3) / 2. Its notes say: "The zones of the 14-man line start at the same place; its last 18 ft are then free line (the men were taken out, the line was not shortened)." |
| `magneto.B.stations.count` | 14 | estimate, low | One man per station; crew 14 (S001 pp.114-115). |
| Scenario zone rule | contiguous zones from `entry_length` | sim rule | `sim/scenarios/magneto_B.json` transport `zones` {start, length}; test `sim/test/magneto.test.ts` l.141-146 asserts `atM = start + k x zone`. |
| Layout stations | `along = entry + (k + 0.5) x zone` | layout | `world/layout/magneto_B.json` stations s01 to s14. The trough props are hard-coded at X 533.7 to 573.5. |

Result: the zones run from 3 ft to 45 ft (X 533 to 575). The man at s14 is centred at 43.5 ft
(X 573.5). From 45 ft to 60 ft (X 575 to 590) nobody works, and the drive prop is at X 590. The
gap is 15 ft. The `entry_length` note says "18 ft", which is an arithmetic slip: 60 - 3 - 14 x 3
= 15 ft.

The finished-work racks are placed at X 583.5 and X 590.5 (R004). That puts them 10 to 17 ft
from the man whose station includes op29, "Remove finished flywheel magneto to rack" (station 14,
`magneto.B.st14`). The current layout is therefore inconsistent with its own racks.

**Confidence that the 45 of 60 ft placement is unsourced: high.** It follows from (a) a line
length derived from the 18-man crew and (b) the assumption that the four men who left were the
last four zones. No source states (b).

## 2. What each source says

S001 = Arnold and Faurote, *Ford Methods and the Ford Shops* (1915), public domain (US, 1915;
`docs/sources.md` S001). Page images were read on the intern's 300-ppi render of the IA copy
(`docs/reference/intern_2026-12-08/raw/zip1/FordMethods_requested_pages/`, files `..._IAleaf0131_p109.jpg`
and `..._IAleaf0132_p110.jpg`; these equal S001 leaves 132 and 133). The text was read on the OCR
(`S001_pages.txt`, leaves 134 to 138), cross-checked against the verified quotes in
`sim/params/magneto_B.json`.

| # | Fact | Source, printed page (leaf) | Exact words | Date it applies to | Confidence |
|---|---|---|---|---|---|
| T1 | Crew at installation: 18 | S001 p.114 (137) | "18 men were assembling" | about 1 March 1914 | high (already verified in params) |
| T2 | Four men removed; 14 remain | S001 pp.114-115 (137-138) | "4 men were taken out of the line" ... "14 men working 8 hours" | between about 1 March and May 1914 | high on the words; **silent on which men or positions** |
| T3 | The line was not described as shortened or rebuilt after T2 | S001 pp.114-115 | (nothing) | | medium (absence) |
| T4 | Line length | none | **not found**: searched S001 pp.107-115 (leaves 129-138) on the OCR and the p.109 and p.110 page images | | |
| T5 | Spacing of men or zones on the 1914 line | none | **not found**: same search | | |
| T6 | Where along the line the men stand | none | **not found**: same search. S001 says nothing about the line's ends except the captions below | | |
| T7 | Chain drive at the east end | S001 p.110 caption (133) | "Eastern End of Flywheel-Magneto Assembling Line, Showing Part of Chain Drive" | spring 1914 (published Engineering Magazine July 1914) | high |
| T8 | Old pipe stand at the west end | S001 p.109 caption (132) | "at this end the old pipe construction yet remains in place" | spring 1914 | high |
| T9 | The chain "hurrying the slow men, holding the fast men back from pushing work on to those in advance" | S001 p.114 (137) | as quoted | March to May 1914 | high (wording); it describes contiguous men handing work on, not a fixed geometry |

Neither photograph on p.110 can be dated to the 18-man or to the 14-man crew. Both were
published in July 1914 and taken in spring 1914 (confidence that the crew size is undatable:
high).

## 3. What the photographs show (counted blind to any KPI)

Method: I cropped the 300-ppi page render (the photographs are about 150 ppi underneath),
applied a gamma curve, and enlarged the result. I estimated distances by perspective from figure
heights (man about 1.7 m) and the 35 in rail top, using HFOV about 55 deg (photo index) and the
horizon at the men's eye line. Treat every distance as ±25 % or worse.

### R003, "Middle of Flywheel-Magneto Assembling Line" (S001 p.110 upper, leaf 133)

- **Men visible:** 9 to 11. There are four men in light aprons, in profile, in a row receding to
  the left, with one or two fainter figures behind them. Two men bend over the work with
  box-headed geared drivers and face the camera. One more man with spectacles stands behind them
  on the right. Two dark-clad figures stand on the near side with their backs to the camera, at
  the right edge.
- **Spread:** the figures cover about 2 m to 8+ m from the camera along the line. That is about
  6 m (20 ft) for about 10 men. The four apron men recede at roughly 1 to 1.5 m (3 to 5 ft)
  apart by their apparent heights (about 500, 400 and 300 px on the crop). This fits 36 in per
  man and also fits about 46 in. The photo cannot separate the two. Confidence: low.
- **Ends:** neither end of the line is in the picture, so R003 says nothing about an empty end.

### R004, "Eastern End ..., Showing Part of Chain Drive" (S001 p.110 lower, leaf 133)

- **Men visible:** 6 to 8, consistent with the photo index ("about 6"). From the right:
  1. A man in a long light apron stands at the near end of the visible group, beside the line.
     He is about 5.5 to 6 m from the camera (image height about 450 px).
  2. A man in light overalls stands with his arm on the work, about 6 to 7 m away.
  3. Two or three heads are close behind him.
  4. One dark figure is motion-blurred in front of the left column. He is probably walking
     (aisle traffic or a worker).
  5. One or two light figures stand beyond the left column, farther down the line.

  There may be one dark shape behind the near section of the line at rail level, which could be
  a bent head. Low confidence; I did not count it.
- **Near section of the line (drive end):** a gray-iron section with a panelled standard (a
  rectangular frame, possibly the drive housing; not identifiable) runs from the right edge of
  the picture back to the apron man. A heap of light parts lies on it, and the tall racks of
  finished flywheels stand directly behind it. **No man stands clearly at this section.** Its
  visible length is about 2 to 2.5 m (7 to 8 ft) along the line, by perspective. Any part
  nearer the camera is outside the frame: the rail top leaves the bottom edge at about 2 m from
  the lens. Confidence: low-medium that a short drive-end stretch is unmanned; low on its length.
- **Men relative to the racks:** the racks begin about at the apron man and extend toward the
  camera. So the men work up to the racks, and the unmanned stretch is the stretch alongside
  the racks and the drive.
- **Men relative to the near round columns:** the two round pipe columns at the left and right
  edges have image widths of about 50 to 55 px. At 6 to 10 in diameter they are about 5 to 7 m
  from the camera, i.e. roughly level with the nearest men. Confidence: low. In the current
  model (camera file `world/cameras/R004.json`: columns at X ≈ 602, camera X 608) the nearest
  man (s14, X 573.5) is about 28 ft west of those columns. With the even spread in section 4 he
  would be about 16 ft west. Neither matches "roughly level". The difference sits in the camera
  and column-grid estimates as much as in the stations. I report it and do not resolve it.
- **Not resolvable:** the line's actual east end, the drive sprocket, the chain, the flywheel
  pitch, and which side of the line the men are on. On the last point I see men on the camera's
  left of the near section, but I could not tie that reliably to a compass side.

### R002, "West End ..." (S001 p.109, leaf 132), for comparison

Men work right at the first pipe stand at the loading end: one on each side, hands at the work,
with more men behind. This fits the 3 ft `entry_length`. Confidence: medium.

### R006 and section K

R006 (S001 p.285, leaf 308) shows the combined transmission-and-magneto line of mid to late 1914
(post-B): chain elevator and chutes, no line men countable along a straight line. It is not
evidence for the April 1914 station extent. Section K lists no other State B magneto-line
photograph (R002, R003, R004 only; R108 and R001 are 1913 hardware).

Rights: R002, R003, R004 and R006 are S001 halftones, public domain, `PD-ship` in the photo
index. No other image was used.

## 4. Assessment

1. **The 15 ft unmanned drive end is not sourced** (high). It is the remainder of a line length
   that was itself derived from 18 x 36 in, after assuming the four removed men were the last
   four zones.
2. **That assumption conflicts with the project's own reconstruction** (medium). The 14-man
   grouping (`magneto.B.stations.grouping_14`) merges operations along the whole line (op06-08,
   op09-10, op13-14, op15-16, op17-19, op20-21, op22-23, op24+28+29), not only at the finish
   end. A regrouping over the whole line implies that the men were re-placed over the whole
   line.
3. **The last man must be at the racks** (medium). Station 14 holds op29 "remove ... to rack".
   R004 puts the racks of finished work at the east end beside the drive, and in R004 men stand
   up to the racks. Any placement should put s14 next to the racks. The current one does not.
4. **R004 supports only a short unmanned drive stretch**, about 7 to 8 ft visible (low), which
   is mostly the drive and the rack frontage. It does not support 15 ft of open line plus
   racks. Caveat: R004 may show the 18-man crew (undatable), which in the model also fills the
   line to 57 ft. So R004 is consistent with both crews having men near the drive end, and it
   gives no evidence for a crew packed toward the west.
5. **Best-supported placement: an even spread of 14 zones over the same working length**
   (3 ft to 57 ft), so that the last man stands beside the racks and the drive-end clearance
   equals the loading-end clearance (3 ft plus the drive). Confidence: low, but higher than the
   current placement, which has no support and two arguments against it. Shortening the line to
   45 ft for State B is not supported: S001 says men were "taken out of the line", not that the
   line was cut.

Numbers for an even spread (inputs only; with 36 in zones the centre-to-centre pitch is
(54 - 3) / 13 = 3.92 ft ≈ 47 in):

| Station | Zone start (ft from west end) | Centre (ft) | Plant X (line starts at X 530) |
|---|---|---|---|
| s01 | 3.0 | 4.5 | 534.5 (unchanged) |
| s07 | 26.5 | 28.0 | 558.0 |
| s14 | 54.0 | 55.5 | 585.5 (beside rack02 at X 583.5; drive at X 590) |

## 5. What would change (proposals only; nothing was edited)

**This is not a layout-only change.** The sim places zones from `entry_length` and
`zone_length` contiguously (scenario `zones`, engine `atM`, test l.141-146). Zone positions
decide where a flywheel is when each man starts it, and the distance from the last zone to the
line end. Drawing the men somewhere other than their sim zones would make the view disagree with
the simulation. Two input-side options, neither chosen from any output:

- **Option C (recommended): keep 36 in zones and add a zone pitch.**
  - New param `magneto.B.station.zone_pitch` = 47 in, kind `derived`, confidence low, from
    (`line.length` - 2 x `entry_length` - `zone_length`) / (`stations.count` - 1) = (720 -
    72 - 36) / 13 = 47.1 in. Source: notes of `magneto.B.line.length` (3 ft at each end). The
    reasoning is in this note, section 4.
  - The scenario `zones` gets `pitch`. The engine places zone k at `start + k x pitch`, with a
    dead gap of 11 in between zones (smaller than the 18 in follow tolerance, so a man can still
    follow into it).
  - The layout `along.step` points at `zone_pitch`. The s01 to s14 trough and board props are
    re-derived from it.
  - B_early keeps contiguous 36 in zones (18 x 36 in = 54 ft already fills the line).
  - The reach per man (36 in) and its feasibility check are unchanged.
- **Option B (simpler, changes station slack): set the State B zone length to 46 in** (54 ft /
  14 = 46.3 in) as a new State B-only id, e.g. `magneto.B.station.zone_length_14`. B_early
  stays at 36 in. This changes how long each man can work before the flywheel leaves his zone,
  i.e. a behavioural input, and it is further from the R003 "about 3 ft" reading. Not preferred.

Either option needs:
- A decision entry (next free id after D017): "State B station extent: even spread", recording
  the conflict "first 14 of 18 zones (current, derived)" against "spread over the line (this
  note)", and the fact that it was decided blind to KPI values.
- A scorer re-run, because the zone positions are sim inputs.

Separate small edits:
1. `sim/params/magneto_B.json`, `magneto.B.line.entry_length` notes: "its last 18 ft are then
   free line" should read 15 ft. Under option C or B the sentence goes.
2. `world/layout/magneto_B.json`: racks stay at X 583.5 and 590.5. Under either option s14 lands
   beside them, so no rack move is needed. The `sides` reasoning line about op29 stays valid.
3. `world/cameras/R004.json` and `docs/reference/photo_index.md` R004: add the observation that
   the near round columns and the nearest men are at about the same distance from the camera
   (5 to 7 m, low). The camera-to-column offset (6 ft) and the column grid should be rechecked
   by the environment builder. This is not a station question.
4. Station count (14), operation times and the grouping stay unchanged: no source bears on them
   here.

## 6. What would settle it

The July 1914 Engineering Magazine plates (HathiTrust `mdp.39015011400986`, seq 581 to 583;
protocol `docs/research/protocol_em_july1914_photos.md`) are the same photographs at a better
screen. They might resolve the drive housing, the line end and the man count at the east end.
They would still not show the whole line. No plan or text of the line's station layout is known.
