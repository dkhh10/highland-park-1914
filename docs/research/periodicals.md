# Period periodicals 1913-1915: sources found and open questions (i) to (viii)

Historian agent, 2026-12-08. Inputs: S001 (local), American Machinist 1913-1914 (local, Internet
Archive), The Engineering Magazine 1914 (read online at HathiTrust, not held locally).
File inventory and fetch instructions: `docs/reference/periodicals/README.md`.

Nothing here was written to `sim/`, `scorer/`, `docs/sources.md`, `docs/status.md` or
`docs/decisions.md`. Output-level figures (units per day, labour minutes per unit, intervals)
are recorded only as evidence and are marked **[output]**; they must not become inputs.

## 1. What was found and how far it was verified

| Source | Status | Verification level |
|---|---|---|
| American Machinist vols. 38-41 (1913-1914), Fred H. Colvin's Ford series | Held locally (OCR text per leaf; 7 page images) | Quotes below marked [img] were read on the page image; the rest are from the Internet Archive OCR, which is clean for this journal |
| The Engineering Magazine v.47 (Apr-Sep 1914), Arnold's "Ford Methods and the Ford Shops" chapters I to V | Located at HathiTrust (`mdp.39015011400986`); read through HathiTrust's OCR via its in-volume search and text-only page view (Firecrawl, 10 calls) | OCR text only. **No magazine page image was seen.** Quotes marked [HT-OCR]. OCR of this Michigan copy is good, but two-column pages are sometimes merged out of order; I flag each place where I reassembled a sentence |
| The Engineering Magazine v.48, v.49 (Oct 1914 - Sep 1915) | Located (HathiTrust and Google Books ids in the README); not read | none |
| Ford Factory Facts 1915 | Located (HathiTrust `mdp.39015071538675`); not read | none |
| Ford Factory Facts 1912 | Not found | |
| Second scan of S001 with intact fold-outs | HathiTrust `mdp.39015002059551` / Google Books `9_ggAAAAMAAJ` (known before); no other scan found on archive.org | not checked |
| Iron Age, Machinery, Motor Age 1913-14 | Issue scans exist on archive.org; text layers grepped for "Highland Park" (see section 4) | |
| Horseless Age, Automobile Topics, The Automobile, Ford Times | Not found on archive.org by title; not searched further | |

Key structural finding: **S001 is a close reprint of the magazine text.** Every S001 passage I
compared (pp. 103, 111, 136, 139, 142 of S001) reads the same in the magazine, including the
suspect numbers. The magazine therefore dates each passage (issue month) but does not correct
the typos; the errors were already in the 1914 magazine printing. S001 p.103 = magazine Jul
1914 p.512; S001 p.111 = Jul 1914 p.519; S001 pp.136-142 = Aug 1914 pp.672-679.

## 2. Answers to questions (i) to (viii)

### (i) Record day: 29 or 30 April 1914; "2,080 hours" vs 93 minutes

Not settled. Both readings are already in the magazine, in two consecutive issues:

- Engineering Magazine v.47, **July 1914, p.512** (seq 576) [HT-OCR]: "on April 29, 1914, with the
  chassis chain-driven while assembling, 1212 Ford chassis were assembled [on] three parallel
  elevated-rail assembling lines, by 2,080 hours of labor, giving one chassis assembled for each
  93 minutes of labor, as compared with 840 minutes of labor in September". (OCR places "on"
  after the date line; the bracketed word is my reassembly.) Same page: "The stationary chassis
  assembling in 1913 took 600 feet in length of floor space, while on April 29, 1914, the
  assembling lines were only 300 feet long." = S001 p.103.
- Engineering Magazine v.47, **August 1914, p.677** (seq 753) [HT-OCR]: "On these three high lines,
  on April 30, 1914, 1,212 chassis assemblies were completed in one 8-hour day, each chassis
  being assembled in 1 hour 33 minutes of one man's time, as against 12 hours 28 minutes, the
  best time with stationary chassis assembling, September, 1913; 93 minutes as against 728
  minutes". = S001 p.139.

Arithmetic (mine): 2,080 h x 60 / 1,212 = 103 min, not 93; 1,212 x 93 / 60 = 1,879 h.
2,080 h / 8 h = 260 men; 1,879 h / 8 h = 235 men. "728" is a misprint for 748 (12 h 28 min)
in the magazine too, and "840 minutes" (= 14 h) is a different baseline from "12 hours 28
minutes" for the same "September 1913". Conclusion: the conflicts in D001 originate in the
magazine; the magazine version does not choose between them. Only Ford's records (S127,
Acc. 922) or a third independent account can settle them.

New, related evidence not in S001 (grep of the S001 OCR found none of it):
Engineering Magazine v.47, **May 1914, pp.202-203** (seq 258-259; text "at the time of this
writing, March 9, 1914") [HT-OCR, p.203 read in full]: "[In the month of December, 1912, the
best chassis-assembling record] was 14 hours of one man's time. In April, 1913, this chassis
assembling time, best record, had been reduced to 9 hours ... In March, 1914, on one, best,
chassis assembling line, the maximum chassis assembling time was 2 hours, while the best time
was 1 hour and 24 minutes of one man's time-84 minutes as against 540 minutes best time eleven
months previously." (The bracketed opening is from the p.202 search snippet, whose OCR is
scrambled: "In the month of December, 1912, the Ford shops does not in any way the best
chassis-assembling record"; read the page image before citing.) **[output]** This is
consistent with Aug 1914 p.674-675 (first high line 27 Feb 1914; "the best time for one chassis
assembling being only 84 minutes, while the worst time was 2 hours") and adds two dated points
(Dec 1912: 14 h; Apr 1913: 9 h, both "best record"). It **conflicts** with the reading that 14 h
was the general figure "up to September, 1913" (S001 p.103; magazine p.512): the May article
says 14 h was the December 1912 best.

### (ii) "Each operation is performed in 7 minutes and 36 seconds"

Same wording in the magazine. Engineering Magazine v.47, **August 1914, p.679** (seq 755,
805) [HT-OCR, two-column OCR reassembled]: "The work is so divided among the assemblers that
each operation is performed in 7 minutes and 36 seconds, turning out 300 complete chassis
assemblies on each chassis-assembling line in 8 hours of working time, save in case of
operations 1 and 2." Confirms S001 p.142 word for word. No different reading exists in the
original printing; the D001 interpretation (misprint for 1 min 36 s = 480/300) remains an
inference. Not image-checked.

### (iii) Chain speed, chassis spacing, line length in spring 1914

- Chain speed: Aug 1914 p.679 [HT-OCR]: "The dash-assembly line travels 72 inches per minute;
  the front-axle assembling line 189 inches per minute, and the body-and-top assembling line 144
  inches per minute. The speed of the chassis-assembling line is 72 inches (6 feet) per
  minute." Present tense in an article published August 1914; no date for the speed itself.
  Same as S001 p.142. Same page: "the moving-assembly speed is varied to suit exactly each
  individual assembling job"; magneto line "originally speeded at 60 inches per minute, which
  proved much too fast. The next speed tried, 18 inches per minute, was found to be as much too
  slow. The third guess, 44 inches per minute, answered so well that it is yet retained."
- Line length: 300 ft on 29 April 1914 (Jul 1914 p.512, quoted above); plan dimension "327"
  (Aug 1914 p.672 plan, OCR of the drawing, also "32'6"" read by OCR). The magazine repeats the
  S001 conflict; it does not resolve it.
- Line history (Aug 1914 p.673) [HT-OCR]: rope-and-windlass trial "on a moving assembly line 250
  feet long" (undated, "dull season"); 7 Oct 1913 line "150 feet long"; "The assembling line was
  lengthened by degrees to 300 feet" by 1 Dec 1913; 30 Dec 1913 two lines "pushed along by
  hand"; 14 Jan 1914 one line chain driven; 19 Jan 1914 four lines, one chain driven, wheels on
  early, rear wheels in "3-wheeled cradles"; 27 Feb 1914 "the first high line of rails with
  chain drive was used", rails "26¾ inches above the shop floor" (p.674). Same as S001.
- Rail heights (Jul 1914 p.521) [HT-OCR]: first high line "26¾ inches high; two other chassis
  lines were installed each 24½ inches high, one on each side of the middle 26¾-inch rail-line."
- **Chassis spacing on the chain: not found** (searched v.47 "chassis" all 69 hits; American
  Machinist 1913-1914 OCR). Stationary spacing Sept 1913: "12 feet chassis-to-chassis centers"
  (Aug 1914 p.673 = S001).

### (iv) Per-operation times

- Chassis assembly: **none** in either journal. The Aug 1914 operation list (pp.679-685) gives
  men per operation and "600 in 8 hours" for ops 1-2 only, as S001 does.
- Magneto assembly: **none** per operation. Colvin's magneto article (AM v.39, 21 Aug 1913,
  pp.311-316) covers making the magnets and coils and testing, not the assembling line, and
  gives no assembly times. Process facts there: "from 13,000 to 15,000 magnets per day"; coil
  winder "winding eight coils at once"; "32 windings for each magneto, or about 25,000 per day"
  (pp.311, 313) **[output-like rates; not operation times]**.
- Motor assembly: the magazine (Jul 1914, pp.528-532, seq 592-596) prints the 84-operation motor
  list with a men column and a time column (e.g. "84. Paint motor-remove from line"); this is
  the list S001 already reprints. Not re-transcribed. Totals: Jul 1914 headnote p.507 (seq 571)
  [HT-OCR]: "In October, 1913, 594 minutes were required to assemble a Ford motor. In May,
  1914, 237 minutes only were needed for the same assembly. The fly-wheel magneto assembly
  time has been cut within the same period from 20 minutes to a trifle over 7 minutes. In the
  piston and rod assembly 14 men are doing more and better work than 28 men did a few months
  ago." **[output]** Conflicts with S001 (see section 3, C3, C4).
- Machining: Colvin gives few times (searched the instalments for "min.", "per hour", "per
  day"); Arnold (May 1914 p.203) refers to "the 45 minutes required to machine" a cylinder.
  Not extracted further; outside slices 1 and 2.

### (v) Stationary chassis assembly, mid-1913

Colvin, American Machinist v.38 no.19, **8 May 1913, pp.761-762** [img p.761; p.762 OCR]
(visit early 1913, before any moving line):
- "And the assembling. Sixty cars in all stages, grow to completion before your eyes. There are
  no elaborate assembly stands. A truck goes down the aisle and leaves a front axle assembly.
  The rear axles, which include the drive shaft, follow suit. Then a frame is placed in
  position by a third gang and the real work of assembling begins. This is divided into
  several gangs, each doing its allotted work, and no more, and then moving to the next frame
  or stand. The method is similar to that used in assembling locomotives at the Baldwin and
  other plants" (p.761).
- "Everything is delivered in proper sequence to the assembly floor by gangs of truckers."
  Order given: springs to axles and frames; motors placed and coupled to drive shaft; dashboard
  assemblies; steering gear; exhaust pipes and mufflers laid on the floor; wheels "already
  tired"; hand brakes; felt washers; hubs greased; differential housings greased; gasoline tank;
  body; footboard and fenders; "A special truck, Fig. 8, is run under the rear wheels" (p.761).
- "Each man or gang does his own part and goes to the next stand to repeat the operation
  there." **[output]** "a car averages to go through the door about every 40 sec. of the 9-hr.
  day, into the testing department" (p.762); "the daily output of 800 automobiles" (p.761).
- Parts kitting (p.759-760): small parts "put up in lots sufficient for 50 automobiles"; e.g.
  "400 [valves] are held in a rack".

Colvin, American Machinist v.39 no.11, **11 Sep 1913, pp.442-443** [img p.442]:
- "the various parts are delivered to the assemblers in lots sufficient for 50 cars each, and
  the delivery is timed so as to avoid undue accumulation of stock around the delivery stands".
- "the keynote of the whole work is simplicity, even to the assembling horses or stands shown.
  With the high stands in position, the rear-axle assembly is laid over them, the differential
  casing being supported by the short horse shown. Then the frame is laid on the tall horses ...
  Further up the line they have not reached the same stage of completion, although the motors
  and dash assembly are in position on the first four. Beyond this only the engine is in
  place".
- p.443: after the engine, dashboard, then gasoline tanks; "The dashboard assemblies are brought
  down on the big truck at the right, one being left beside each assembly stand, and so on
  with the various parts of the equipment. The front wheels are placed in position first ...
  and, finally, the body and mud guards."
- Fig. 11, "Where Automobiles Are Assembled at the Rate of One in 40 Seconds": public-domain
  photograph of the stationary line (horses, frames, wheels, gasoline tank on floor, long bay
  with mushroom-capital concrete columns and windows on the right). Saved:
  `docs/reference/periodicals/american-machinist/AM1913-09-11_p442_fig11_stationary-chassis-assembly.png`.
  Photo date unknown, before 11 Sep 1913; probably the same visit as the May article.
- **Men per chassis: not given by Colvin.** Staffing remains S001's (Aug 1913: 250 + 80 carriers;
  Sept 1913: 500 + 100 on 100 locations, Aug 1914 p.673 = S001 p.136).

### (vi) Building and floor of magneto, motor and chassis assembly

- Magneto and motor assembly in the same department: Jul 1914 p.519 [HT-OCR] "It was in this
  same assembling department that the first moving assembly line, that for assembling the Ford
  fly-wheel magneto, was installed" (context: the motor assembling department). Also in S001
  p.111 (leaf 134); I found no earlier note of it in the project files. Building and floor are
  still not named.
- Chassis lines: inside the shop, exit door "D" onto John R Street (Aug 1914 p.672 plan caption,
  = S001 p.140). No floor named beyond that.
- Colvin, 8 May 1913, p.759: "The present machine shop is 862½ ft. long by 643 ft. wide" and "a
  new shop, 1700 ft. long and two stories high, is now being contracted for" [OCR]. Main
  craneway photo, Fig. 5 (p.760) [img]. Heating "by overhead hot-air ducts in the old part, but
  in the new portion it comes up around the steel columns" (p.760) [img].
- **Plans**: Engineering Magazine v.47, Apr 1914, p.20 (seq 38): "General plan of Ford Motor
  Company's Highland Park, Detroit, plant. Ground floor only", drawing dated Feb 1914, with the
  note "A map on a larger scale, with floor plans of the second, third, and fourth stories,
  will be shown next month" (May 1914). The OCR of the drawing lists foundry, aluminium
  foundry, new six-storey buildings under construction, loading docks, monorail, Woodward and
  Oakland avenues. **Not obtained** (PDF and image endpoints blocked); it is printed on a
  magazine page, so it may be complete. This is the single most useful item for a human to
  fetch. Seq numbers for the May 1914 upper-floor plans were not located.

### (vii) Magneto line in 1913

- Colvin's magneto article (AM 21 Aug 1913) is silent on the moving line: it describes magnet
  forming, hardening (six counterweighted clamps), grinding, charging ("enabling two men to
  work continuously at the same stand"), coil winding and pressing, field assembly "in the
  assembling blocks ... nuts screwed on by means of the bit-brace nut wrenches", field testing,
  insulating and impregnating, and a magneto test rig. No staffing or line description.
- Engineering Magazine Jul 1914 pp.517-523 [HT-OCR] (= S001): first line "built 8 inches lower
  than it should have been"; correct height "35 inches above the floor"; west end "the first of
  the Ford sliding assembly lines, and at this end the old pipe construction yet remains in
  place"; middle shows "the gray-iron and angle-bar construction now adopted"; east end chain
  "belt-driven to a worm shaft with worm gear". Before the line, one-man assembly, "35 to 40
  completed assemblies per 9-hour day". Line "placed in work with 29 men, splitting the one-man
  operations into 29 operations" **[output]** "132 magneto assemblies per hour, or 1,188 per
  9-hour day ... 13 minutes 10 seconds". High chain line "about March 1, 1914": 18 men, 1,175
  in 8 h; then "14 men working 8 hours assembled 1,335 magnetos". Speeds 60, 18, then 44 in/min
  (p.679).
- Start date conflict persists inside the magazine: "installed, ready for work, about May 1,
  1913" (Jul 1914 p.521) vs "About April 1, 1913, the first sliding assembly line ... was placed
  in work" (Aug 1914 p.673).

### (viii) Shifts and hours

- **Early 1913** (AM 8 May 1913, p.760) [img]: "the working hours are varied to divide the
  traffic. The first day gang starts to work at 6 a.m.; the second at 6:30 and a third at 7
  o'clock. They also leave a half-hour apart at night ... The night gangs come to work in the
  same order, the first beginning about 4 in the afternoon and coming in a half-hour apart.
  They work 9 hours a day or 54 hours a week, the night gang getting in its half day on
  Saturday afternoon." Plant-wide; assembly not singled out. **[output]** p.762 ties the
  800 cars to "the 9-hr. day".
- **January 1914** (AM v.40, 15 Jan 1914, p.125, editorial) [img]: "The announcement that the
  Ford plant is to run 24 hours a day in three shifts of eight hours each". An announcement,
  not a description of practice.
- **January 1914, second report** (The Iron Age v.93 no.2, 8 Jan 1914, editorial "The Ford
  Profit Distribution", p.150 by position between headers p.149 and p.151; OCR, not image
  checked): the company "will run 24 hours a day, substituting three eight-hour shifts for two
  of nine hours each". This independently confirms that the plant ran **two 9-hour shifts in
  late 1913** (plant-wide; assembly departments not named), consistent with Colvin's day and
  night gangs of May 1913.
- **9 March 1914** (Engineering Magazine May 1914, pp.201-202) [HT-OCR]: "Factory workers may
  work in one, two or three shifts"; "At the time of this writing, March 9, 1914, the
  core-makers, the heat-treating men, the watchmen ... are working three shifts, the full 24
  hours." Heading: "MACHINISTS, CAR ASSEMBLERS, TESTERS, SHIPPING AND STORES-RECEIVING FORCE,
  LABORERS, AND TRUCKERS, WORKING TWO SHIFTS". "Shift I. Start at 6:30 a. m., stop at 10:30 a.
  m.; take 30 minutes of their own time for lunch, start at 11:00 a. m., and stop for day at
  3:00 p. m." (= S001's March 9 rule). Photo caption p.21: "Shifts start and stop at various
  hours in different departments as the flow of work requires."
- **April 1914**: nothing new. The record is "in one 8-hour day" (Aug 1914 p.677); no source
  says how many chassis shifts ran on 29/30 April.

## 3. Conflicts for the chief architect (both readings, with citations)

- **C1 Record-day date and labour.** 29 April, 2,080 h, 93 min, vs 840 min (Eng. Mag. Jul 1914
  p.512 = S001 p.103) vs 30 April, 1 h 33 min, vs 728 min (Eng. Mag. Aug 1914 p.677 = S001
  p.139). Not resolved by the magazine.
- **C2 Stationary baseline.** 14 h "up to September 1913" (Jul 1914 p.512) vs 14 h as the
  December 1912 best and 9 h as the April 1913 best (May 1914 pp.202-203) vs 12 h 28 min for
  August 1913 (Aug 1914 p.673).
- **C3 Motor assembly labour.** 594 min "October, 1913" and 237 min "May, 1914" (Eng. Mag. Jul
  1914 headnote p.507) vs 594 min "November, 1913" and about 230 min "now, May 8, 1914" (S001
  p.116, OCR "^30 ininiitcift", read the image) and S001 p.116 own arithmetic "237 minutes and 52
  seconds" (S001 OCR line 4041).
- **C4 Men to assemble 1,000 motors a day.** 1,100 men "a year and a half previously" and 500
  men "In March, 1914" (Eng. Mag. May 1914 p.203) vs 1,100 men in "October, 1913" and 472 men
  working 8 hours on "May 8, 1914" (S001 p.116).
- **C5 Magneto line start.** About 1 May 1913 (Jul 1914 p.521) vs about 1 April 1913 (Aug 1914
  p.673): both in the magazine.
- **C6 Car output early 1913.** **[output]** Colvin: 800 cars a day, one every 40 s of a 9-h day
  (AM 8 May 1913 pp.761-762); 1,336 cars "finished and shipped" on "one day in January"
  [1913] (p.757, OCR). Compare S001 Aug 1913 (6,182 in 26 days = 238 per day). The two are
  probably not comparable (season, and Colvin may count total plant output in a busy month);
  flagged, not resolved.
- **C7 40-second interval in 1914.** Eng. Mag. Aug 1914 p.685, OCR reassembled across a column
  break: "with new cars coming out of the shop door at 40-second intervals, the street was
  filled with cars" (early practice before the John R Street track). **[output]** At 300 per
  line per 8 h on three lines the interval would be 32 s. Image check needed.

## 4. Other journals checked

Iron Age, Machinery and Motor Age issues dated April 1913 to December 1914 on archive.org
(`sim_chiltons-iron-age_*`, `sim_machinery_*`, `sim_motor-age_*`): text layers downloaded to
the scratchpad (not kept) and grepped for "Highland Park" and Ford-plus-assembling. 207 issues;
39 mention Highland Park. Motor Age hits are news items (branch assembly plants, races,
deliveries), none on Highland Park assembly methods. Iron Age hits are mostly trade notes; one
useful item: the 8 Jan 1914 editorial (see (viii)), which also points to an Iron Age article of
1 Jan 1914 "describing the new system put in effect at the Ford works in October" [1913]
(wage and skill classification); not read. Machinery (monthly) 1913-14: no Highland Park hit.
A text grep can miss articles with bad OCR; this is a screen, not a proof of absence.

Not searched: Horseless Age, Automobile Topics, The Automobile (not found under those titles
on archive.org), Ford Times, Engineering Magazine v.48-49 (Faurote's later chapters on the
foundry, body work and shipping), Ford Factory Facts 1915.

## 5. What a human should fetch by hand (browser; all public domain, full view)

1. Engineering Magazine v.47 (`mdp.39015011400986`), seq 38 (p.20, ground plan Feb 1914) and
   the May 1914 upper-floor plans (around seq 230-258): page images at full resolution.
2. Same volume, page images of seq 258-259, 507/571, 576, 585-587, 672-679 (seq 748-755) and
   765, to image-verify the quotes in this file.
3. Engineering Magazine v.48 and v.49 (ids in the README): Faurote's continuation.
4. Ford Factory Facts 1915 (`mdp.39015071538675`).
5. S001 1919 printing (`mdp.39015002059551`) to compare its fold-out plans with the Google scan.
Alternative route for 1-5: Google Books ids in the README ("Download PDF" in a US browser).

## 6. Proposed additions to sources.md

Merged into docs/sources.md on 2026-12-08; ids there are authoritative.

Mapping (old -> new): S140 -> S106 (same work, merged); S141 -> S106 (same series, v.48 and v.49 merged); S142-S148 unchanged.

- **S140 Arnold, H. L., "Ford Methods and the Ford Shops", The Engineering Magazine (New York),
  v.47 (Apr-Sep 1914), chapters I-V (Apr, May, Jun, Jul, Aug 1914).** Public domain (US 1914).
  HathiTrust `mdp.39015011400986` (also `umn.31951d00131835a`, `njp.32101049911546`), record
  https://catalog.hathitrust.org/Record/000553694 ; Google Books `Re_NAAAAMAAJ`. Good for: dating
  every S001 passage by issue; May 1914 pp.202-203 time records (not in S001); Feb 1914 ground
  plan p.20. Confidence: high (primary). Read via OCR only so far. (Replaces the "not yet
  located" note in S106; S106 could instead be updated to point here.)
- **S141 The Engineering Magazine v.48 (Oct 1914-Mar 1915) and v.49 (Apr-Sep 1915),
  continuation of the same series (Arnold, then Faurote).** Public domain. HathiTrust
  `mdp.39015011400994`, `mdp.39015012357193` (and Princeton copies); Google Books `WfDNAAAAMAAJ`,
  `i_HNAAAAMAAJ`. Not read. Confidence: not assessed.
- **S142 Colvin, F. H., "Building an Automobile Every 40 Seconds", American Machinist v.38
  no.19, 8 May 1913, pp.757-762.** Public domain. https://archive.org/details/sim_american-machinist_january-2-june-26-1913_38
  (leaves 884-889). Good for: shifts and hours early 1913; stationary gang method; parts kitting
  in 50-car lots. Confidence: high (eyewitness, dated).
- **S143 Colvin, F. H., "Special Machines for Auto Small Parts", American Machinist v.39 no.11,
  11 Sep 1913, pp.439-443, incl. Fig. 11 photograph of stationary chassis assembly.** Public
  domain; the photograph may be shipped. https://archive.org/details/sim_american-machinist_july-3-december-25-1913_39
  (leaves 456-460). Confidence: high.
- **S144 Colvin, F. H., "Methods Employed in Making the Ford Magneto", American Machinist v.39
  no.8, 21 Aug 1913, pp.311-316.** Public domain. Same item, leaves 316-321. Good for: magnet and
  coil making, field assembly, test rigs (slice 1 props). Confidence: high.
- **S145 Colvin, F. H., Ford machining series, American Machinist v.38-39 (May-Sep 1913):**
  cylinders (22 May), crankshafts and rods (26 Jun), camshafts (3 Jul), crank cases and
  transmission covers (10 Jul), transmissions (17 Jul), milling and grinding (Aug). Public
  domain. Same two items. Good for: slice 3-4 machines. Confidence: high.
- **S146 American Machinist v.40 no.3, 15 Jan 1914, p.125, editorial "Distributing $10,000,000
  Profits to Workers".** Public domain. https://archive.org/details/sim_american-machinist_january-1-june-25-1914_40
  (leaf 128). Good for: announcement of three 8-hour shifts. Confidence: high (as an
  announcement only).
- **S148 The Iron Age v.93 no.2, 8 Jan 1914, editorial "The Ford Profit Distribution", p.150.**
  Public domain. https://archive.org/details/sim_chiltons-iron-age_1914-01-08_93_2 . Good for:
  two 9-hour shifts before January 1914, three 8-hour shifts announced. Confidence: medium
  (editorial summary of a company statement; OCR only). Lead: Iron Age 1 Jan 1914 article on the
  Ford October 1913 labour system (`sim_chiltons-iron-age_1914-01-01_93_1`), not read.
- **S147 Ford Motor Co., "Ford Factory Facts" (1915).** Public domain. HathiTrust
  `mdp.39015071538675`, https://catalog.hathitrust.org/Record/003138476 . Not read.
