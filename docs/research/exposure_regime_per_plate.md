# Exposure regime per matched plate (D235 conflicts C1 and C2)

Historian, branch `hist-exposure`, 2026-12-21. Research and documents only: no code, render, bake or GPU.

**Rules kept.** Only G facts were read from the eight matched photographs (D223 ruling 1): motion, ghosting,
shadow direction and hardness, specular points, whether detail registered, lamps, line hardware, clothing.
No brightness, contrast or tone value was taken from any of them as a target, and nothing below proposes a
model value. The plates were viewed as local copies (`docs/reference/photos/`, `photoCrop` of each camera
file); crops were made in the scratchpad only, nothing was copied into a tracked path. `eval_private/`,
`docs/predictions/` and the two excluded research files were not read or grepped. One NARA catalogue read
and two web searches (nothing usable) were made; no download.

**Regimes** (from `daylight_at_depth.md` §3): (a) daylight time exposure only; (b) daylight time exposure
with flash fill; (c) flash as the main light, shutter open only briefly (open flash, S367 p.132).

**Builds on** `flash_practice_r18.md` §1.1, `photo_process_plates.md` §2-3 and `hist_r11.md` §1 (earlier
readings, re-checked here). New in this run: the spoked-wheel test on R001 (§2.1), a reading of who looks
at the camera in R001, a time component found in R002 as well as R003, dating per plate from line hardware
and S001's dated text (§3), and the comparison with the model's settings (§5).

## 1. Table

Frame locations: `u, v` in pixels of the stored file named in the camera's `photoFile`; for S001 files,
page pixels. "Seen" = seen on 2x to 4x crops; "measured" = script in `exposure_regime_scripts/`.

| Plate | Regime | Evidence (where in the frame) | Exposure time, estimate and range | Flash, and where | Lamps | Date, season, hour, sky | Confidence |
|---|---|---|---|---|---|---|---|
| R001 (NARA 1633486, S107) | **(a)** | Seen: right hand of the dark-jacketed man over the fourth flywheel is a translucent smear with studs visible through it (u 2837-2950, v 1219-1378; measured earlier: 14.5-15.1 px boundaries against 2.1 px on a stud); a far-right capped head registered in two positions, upright and bent, both translucent (u 3540-3680, v 600-770); most other hands sharp, including the knit-cap boy's and the spectacles man's knuckles. Men aware of the camera: the mustache man (u about 3400-3530, v 560-750) and a man in the far row left of centre (u about 1650-1780, v 560-700) look into the lens. No shadow thrown away from the lens; light from above (cap tops, wheel tops). Far field legible tens of metres deep. Large six-spoked wheel on an overhead shaft (centre about u 1760, v 110): spokes sharp, measured §2.1. | **Lower bound 0.02-0.33 s** (hand, from `photo_process_plates.md` §2). **Estimate 0.3-6 s** (low): the men mostly held still, so the plate has no upper bound; S368 p.35 "a second or two" for skylit factories; Bennett 3-6 s at f/8 on 200 H&D in the best light (S368 p.49), longer if stopped down. | **No.** No frontal fall-off, no lens-facing hot spots, no cast shadow away from the camera. A weak fill (b) is not excluded but nothing shows it. | Pendant dome lamps at upper right (about u 2840-3800, v 0-460), bulbs not lit (bulbs read darker than the air behind; D165). | THF "April 1913" (S103); S001 p.112 line "ready for work, about May 1, 1913"; NARA "1913" (S107). Low pipe line (S001 p.111), so before the new high line of about 1 March 1914 (S001 p.114). Cold-season clothing (knit cap, jackets, coats). **Range April 1913 to February 1914; most likely April-May 1913** (archive date with clothing). Hour: no evidence. Sky: no sun patch or hard window shadow in frame; light diffuse. | regime medium-high; time low; date medium |
| R002 (S001 p.109, leaf 132) | **(c)**, with a visible daylight share | Seen: white coat and apron of the left man lit frontally; room black within 1-2 m behind the men; the right-hand figure (page u about 720-790, v 470-560) a soft translucent streak, and heads at the top edge smeared: a time component beyond the flash burn. No far-room detail registered. | Flash burn 1/80-1/7 s (S323, S324). Shutter open: **lower bound about 0.1-0.3 s** (a translucent figure needs a move of a body width during the open time; walking or turning speeds 0.3-1 m/s, estimate). Upper bound none from the plate; open-flash practice closes the lens "immediately after" (S367 p.132), order 1 s. | Yes. Side: not readable (no legible cast shadow). | None in frame. | After about 1 March 1914 (caption: "at this end the old pipe construction yet remains in place", which presupposes the new line); text printed in Engineering Magazine July 1914 (S106; S001 p.111 = Jul 1914 p.519), so before about June 1914. Light clothing (white coat, aprons). **Range March-June 1914, most likely March-May** (Arnold's visit, see R110). Hour, sky: no evidence. | regime medium; time low; date medium |
| R003 (S001 p.110 upper, leaf 133) | **(c)**, with a visible daylight share | Seen: a capped head overlapping a bespectacled face with the face visible through the cap (page u 615-700, v 255-320): one figure in two positions. Near and far-row men lit frontally, aprons graded with distance; men's image-right sides darker, body shadows image-right on the bench front (lamp left). Room behind black; no far-room detail. | Flash as R002. Shutter open: **lower bound about 0.15-0.3 s** (a head displaced by about its own height, 0.15-0.25 m, at 0.5-1 m/s; estimate); 0.3-1.3 s at slower head speeds. No upper bound. | Yes, left of the lens (low; shop_se.json `sideReading` low). | None seen. | Chain-driven high line, State B (same page as R004): after about 1 March 1914; July 1914 issue, so before about June 1914. Aprons and shirt sleeves. **March-June 1914.** Hour, sky: no evidence. | regime medium; time low; date medium |
| R004 (S001 p.110 lower, leaf 133) | **(a)**; (b) not excluded | Seen: the man at centre (page u 495-535, v 1005-1150) is a translucent figure, a pale streak running down from a light bib with the line's verticals showing through, and no sharp copy of him: no flash-frozen image of the one man who moved. Even legibility from 3 to about 10 m; beam grid overhead legible; no fall-off from the lens. Caption: "The chain is belt-driven to a worm shaft with worm gear on the outside (rear) end of sprocket shaft" (page image): a running drive is in or near the frame, but no pulley face or lacing is resolved at 133 ppi, so it is no clock. | **Not measurable** (blur below the copy's 5-6 px floor). Estimate as for R001's regime: 0.3-6 s (low). | Not evident. A fill flash would add near-field frontal light; at 133 ppi it cannot be excluded. | Lamp state not determinable (a small bright point near page u 530, v 917 is unresolved; hist_r11 "a dome possibly lit" not confirmed). | Caption "Showing Part of Chain Drive": after about 1 March 1914 (S001 p.114, page image); July 1914 issue. **March-June 1914.** Hour, sky: no sun patch seen. | regime low-medium; date medium |
| R108 (S001 p.19, leaf 40) | **(c)**, short | Seen: near man's face lit frontally; nose and cap-brim shadows image-right (lamp left); steep fall-off along the row; the room beyond the near men shows no registered detail, but the roof glazing at the top registers with its bars (directly seen sky needs only a short open time). Raised-tool man blurred (page u about 520, v 880), near hand slightly blurred: fast motion within the burn suffices (1-2 m/s for 1/20-1/7 s gives 5-30 cm). No ghost (no second position). | Flash burn 1/80-1/7 s. Shutter open: not bounded; any open time from the burn to about 1 s fits. | Yes, left of the lens (low). | None seen. | Low pipe line (State A hardware), so after about May 1913 and before the high line of about 1 March 1914 (`hist_r11.md` §1a). Coats, high collar, caps: cold month. **Range May 1913 to February 1914; by clothing, spring 1913 or October 1913-February 1914** (low). Hour: none. Sky: glazing evenly bright with bars, no sun patch on the floor in view; sky condition not determinable (glazing orientation open, D235 C5). | regime medium; date low |
| R110 (S001 p.105, leaf 128) | **(c)** | Seen: near inspector's sleeve and the bench parts lit frontally; upright piston rods throw shadows image-right and down (lamp left and above); specular points on the pistons in the lower centre; the inspector's hat (page u about 375, v 980) soft, consistent with motion during the burn; middle men sharp. The far field at the top shows heads and machines, but at 8-15 m the flash itself can reach them, so this does not show a long daylight share. No ghost. | Flash burn; shutter open not bounded (burn to about 1 s). | Yes, left and above (medium). | None in frame. | New-style piston bench (7 men), changed "less than two months ago" (p.105) in a chapter whose motor passage is dated "now, May 8, 1914" (p.117, OCR); writer's "three weeks of study and photograph-taking" (p.104). July 1914 issue (p.103 = Jul 1914 p.512). Shirt sleeves. **March-May 1914** (medium). Hour, sky: no evidence. | regime medium; date medium |
| R111 (S001 p.107 upper, leaf 130) | **(c)** | Seen: light shirts near the lens and along the bench lit frontally; room beyond the bench row without registered detail; a distant multi-pane window at top right registers with mullions (page u 640-838, v 170-197): directly seen glazing again. No motion seen. Cast shadows not legible. | Flash burn; shutter open not bounded. | Yes; side not readable (`sideReading` none). | None in frame. | As R110 (same job, one of "three photographs", p.108). **March-May 1914.** Sky: window not blown, no sun patch seen; not determinable. Sash open or closed: not resolvable. | regime medium; date medium |
| R112 (S001 p.107 lower, leaf 130) | **(c)**, short | Seen: undersides of the overhead disc reflector and girder lit from below (page u about 300-500, v 760-790): light from below the subject's eye level, which daylight from a sawtooth roof cannot give; specular points on the pistons on their upper image-left sides; sleeve and parts shadows image-right (lamp left); background figures soft (u 410-505, v 870-915), motion or focus not separable. | Flash burn; shutter open not bounded. | Yes, left of and above the lens (low). | The disc reflector over the bench is lit from below by the flash; its own lamp state not determinable. | As R110. **March-May 1914.** Hour, sky: no evidence. | regime medium-high; date medium |

## 2. Notes on the evidence

### 2.1 R001's spoked wheel is not a clock

Spinning pulleys would be the best clock. R001 is the only plate with pulleys resolved (photographic print,
3916 x 2826). Two kinds are in frame:

- **The large six-spoked wheel at top centre** (centre about u 1760, v 110, radius about 135 px), on a shaft
  that crosses the frame diagonally, with a hanger at its right. Measured with `prof.cjs` (10-90 % edge
  rise): spoke edges along the arc at r = 70 px rise over 8.6 and 9.2 px; the rim's radial edges, which
  rotation cannot blur, rise over 6.5 to 10 px. So the spokes carry at most about 6.5 px of rotation blur
  (quadrature against the sharpest rim edge), that is at most about 5 deg of turn. A line or counter shaft
  at about 120-250 rpm (the range is an **estimate**; no shaft speed for Highland Park is in
  `docs/sources.md` or `sim/params`, and the model's "about 70 rpm" in `build_magneto.py` is marked "not
  sourced") turns 5 deg in 0.004-0.007 s. The hand smear needs at least about 0.02 s. So **this wheel was at
  rest** during the exposure: a stopped countershaft, an idle machine's drive, or a hand wheel. It gives no
  exposure time.
- **The row of smaller pulleys behind** (about u 1600-2000, v 290-390): rings with a dark rim and hub and a
  smooth interior; no six-fold modulation was found on arcs at r = 6-36 px (`arc.cjs`). This fits spokes
  smeared by rotation, but also fits defocus (the far field's edges spread 10-12 px; a spoke there would
  be about 2-4 px wide) or web pulleys. Not determinable; no clock.
- **Belts:** a running flat belt does not blur along its own length unless it has a lacing or a mark; none
  is resolved on any plate. The R004 caption confirms a belt drive to the line's worm shaft, but the copy
  does not resolve it.

**Result:** no plate gives an exposure time from a known shaft speed. The only times come from human
motion, and these are lower bounds.

### 2.2 R001 shows a "hold still" time exposure

- Several men look into the lens, so the men knew a picture was being taken.
- Most hands are sharp to the print's own edge floor (2-4 px, about 0.07-0.13 in at 28-30 px/in). A hand
  doing work moves at least about 0.05 m/s (estimate), so a working hand stays that sharp only below about
  0.07 s. Exposures that short are far below every period figure for a skylit interior (S368 p.35, p.49;
  S320 p.231). The sharp hands therefore point to men holding still.
- One hand lingered in a smear with high coverage (0.83-0.92, `photo_process_plates.md`). One head
  registered in two discrete positions. This is the signature of men told to hold still, a few of whom
  moved.
- Reading: a posed or semi-posed daylight time exposure. Its length is not bounded from above by the plate.
  Confidence medium for the reading, low for any number. S001 p.227's "no posing" covers the commutator
  chapter only, and R001 is not an S001 plate.

### 2.3 What separates (b) from (c) on these plates, and its limit

Under (b) the daylight gets a full time exposure, so the room beyond the flash's reach should register with
detail, as it does on the two daylight plates R001 and R004. On R002, R003, R108, R111 and R112 the room
behind the near men shows **no registered detail**. Only directly seen glazing registers (R108 roof, R111
window), and directly seen glazing needs very little time. That is (c). This is a reading of whether
detail registered, not a tone level, and it is not to be turned into a tone target.

The limit: a visible daylight ghost (R002, R003) shows that the open time was long enough for a near,
light-clad figure to record by daylight. Without reading tones, it cannot say how long beyond that. The
model's own ratio (daylight share t_open/T_day = 1/27 at the subject) would also leave such a ghost above
the plate's threshold. So the ghosts confirm a daylight share, but they do not measure it.

## 3. Dates: summary for the season question

| Plate | State shown | Dated evidence | Range | Most likely | Sun altitude, Detroit, 42.4 N (arithmetic: 10:00 / noon local solar) |
|---|---|---|---|---|---|
| R001 | A, low pipe line | THF April 1913; S001 p.112 about 1 May 1913; high line about 1 Mar 1914 | Apr 1913-Feb 1914 | Apr-May 1913 | 15 Apr 48 / 57 deg; 1 May 52 / 63 deg |
| R108 | A, low pipe line | as R001 for the hardware; no archive date | May 1913-Feb 1914 | cold month (spring 1913 or Oct 1913-Feb 1914) | between 21 / 26 deg (mid-Jan) and 52 / 63 deg (May) |
| R002, R003, R004 | B, chain-driven high line | S001 p.114 about 1 Mar 1914; Engineering Magazine July 1914 | Mar-Jun 1914 | Mar-May 1914 | 1 Mar 33 / 40 deg; 15 Apr 48 / 57; 1 May 52 / 63 |
| R110, R111, R112 | B, new-style piston bench | p.105 "less than two months ago"; p.117 "now, May 8, 1914"; July 1914 issue | Mar-Jun 1914 | Mar-May 1914 | as above |

- **Hour of day:** no plate shows a clock, a sun patch or a hard window shadow. Not determinable on any plate.
- **Sky:** every plate shows diffuse light and no sun patch in frame. Because the sawtooth's facing is open
  (D235 C5), the absence of sun patches does not prove an overcast sky. Not determinable.
- **No matched plate is dated to September 1913.** The State A plates are spring 1913 (R001) or an unknown
  cold month (R108). The State B plates are early spring 1914, close to April 1914.

## 4. What stays undecidable, and why

- **The exposure time of either daylight plate.** R001's men held still, so the plate gives a lower bound
  only (0.02-0.33 s). R004's blur is below the copy's resolution. Stop, plate and lens are not recorded
  anywhere found (S001, NARA, THF records as ledgered). Conflict C1 (Bennett's 3-6 s at f/8 on 200 H&D
  against practice's "a second or two") **cannot be settled from the plates**: both readings fit R001's
  evidence. One thing does follow. R001's depth of field runs from a few feet to the middle of the line,
  with the far field softer. That points to a stopped-down lens, which S368 p.35 names as the case that
  lengthens the exposure. This is a qualitative note; the arithmetic needs the far-field distances and the
  plate size, which are not known.
- **The open-shutter time of the flash plates** beyond a lower bound on R002 and R003. No shaft or belt
  clock is resolved (§2.1).
- **(a) against (b) on R004**, and on R001 strictly speaking. A weak fill flash leaves no reading at
  133 ppi, or under R001's soft top light.
- **The lamp side on R002 and R111**, and the lamp height on any plate (no legible cast-shadow geometry).
- **Who made the plates and how.** S001 p.104 says the chapter's writer did "photograph-taking" himself
  (piston-and-rod chapter, so R110-R112 and probably the magneto pages that follow in the same chapter).
  No statement on lamp, charge, plate, stop or shutter was found. The NARA record of R001 (read 2026-12-21)
  names no maker and gives only "1913". The Spooner & Wells collection (S393) is still unread.
- **Better copies would settle most of this:** a 600-ppi HathiTrust or Engineering Magazine July 1914
  scan (seq 581-583, flagged since D1 of `flash_practice_r18.md`), and the THF print of R001.

## 5. Agreement and conflict with the model's current settings

Read from `world/lighting/shop_se.json` (`flash.perCamera`, `flash.rule.dose_src49`),
`world/src/photo1914.params.json` (`exposure`, `evaluatedNotApplied.motionBlur`,
`withdrawn.timeExposure`) and `world/cameras/R*.json`. No value is proposed here.

**Agree**
1. `perCamera.flash`: false for R001 and R004, true for R002, R003, R108, R110, R111 and R112. This matches
   the regime reading on every plate.
2. Regime (c) for every flash plate (D220's assumption, "flash replaces the long exposure"). No flash plate
   shows (b) (§2.3). On the plate evidence, **C2 resolves to (c) for all six flash plates**. Confidence:
   medium for R002, R003, R108, R110 and R111; medium-high for R112.
3. Lamps off by day (D165): agrees for R001. Not determinable for R004 and R112.
4. Lamp left for R003, R108, R110 and R112 (`sideReading`): agrees with the shadows seen. R002 and R111:
   none, as recorded.

**Conflict or gap (stated for the chief architect)**
1. **Season.** The bake sky is 15 January, 10:00, sun 20.6 deg (`daylight_at_depth.md` §5). Every camera
   file sets `timeOfDay` 10:00. The plates date to spring 1913 (R001), an unknown cold month of 1913/14
   (R108) and March-June 1914 (six State B plates). The State B plates' sun at 10:00 is about 33-59 deg
   (§3). The T_day season factor (2-4, "winter or spring forenoon") was flagged in D235 ruling 4. The dates
   above put the State B plates in early spring, not January. The hour stays unknown.
2. **R003 is not the only flash plate with a daylight share.** R002 also shows a time component (a
   translucent figure). `perCamera.R002.regime` reads "flash" only. This is a wording gap, not a number:
   both fit one t_open.
3. **t_open = 1 s for all flash plates** (`charge_src`, `dose_src49`). The plates bound it from below only:
   about 0.1-0.3 s on R002 and 0.15-0.3 s on R003, and nothing on the rest. Burn-only exposures on R110 and
   R112 are not excluded. 1 s is inside what the plates allow. It is a practice figure (S367 p.132), not a
   plate reading.
4. **C1 (T_day 27 s) is not testable on the plates.** The model's daylight plates use the shadow-percentile
   rule, so T_day acts only through the flash/daylight ratio. That ratio is not measurable without reading
   tones (§2.3).
5. **Motion on daylight plates.** `evaluatedNotApplied.motionBlur.daylight` is 0.2-2.0 s; this reading gives
   0.3-6 s (estimate, low). `withdrawn.timeExposure` was withdrawn because a 1 s exposure ghosted 7 of 8
   R001 line men against the plate's one hand. §2.2 bears on the cause D153 left open: on R001 the men held
   still for the camera. If time exposure is ever restored for stills, the subjects' behaviour (posed
   stillness, a few movers) is a G fact of the photographed moment, just as the camera pose is. Modelling
   it would be a decision for the chief architect.
6. **R004 regime**, `flash: false`: agrees, but with (b) not excluded (low-medium). Recorded so that nobody
   reads R004 as proof of "no flash".

## 6. Sources used

S001 (pp.19, 104-117, page images of leaves 133 and 137 and the existing photo crops); S103 and S107 (NARA
record re-read through a catalogue data service, 2026-12-21); S106 (dating of S001 pages by issue); S320,
S323, S324, S367, S368 (practice, as ledgered); S384 (sun altitude context only, via `daylight_at_depth.md`).
No new S-id was needed. Two ledger additions are under "Added by historian hist-exposure" in
`docs/sources.md`.

**Rights.** S001, S106, S107 (NARA, unrestricted), S320, S367 and S368 are US public domain; quotes are
short. S103 (THF) is cited only. No image was copied into the repository. The crops were made in a
scratch directory.
