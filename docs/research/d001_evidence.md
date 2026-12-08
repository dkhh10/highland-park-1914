# D001 evidence file: what do the famous Highland Park numbers measure?

Author: historian agent (Opus), 2026-12-08. Status: evidence only. No decision is made here.
Scope: the headline chassis, magneto, engine and transmission-cover figures for 1913/14,
their original wording, how later sources restate them, and arithmetic checks.

Conventions:
- S001 locators are given as **printed page (scan leaf)**. Leaf = PDF page in
  `docs/reference/S001/raw/fordmethodsandf00faurgoog.pdf`. Printed page = leaf − 23.
- Every number marked **[img]** was read from the page image, not only from the OCR.
- "Man-time" = S001's phrase "of one man's time"; it means total paid man-minutes ÷ units.
- Arithmetic marked **(calc)** is my own; it is not a source statement.

> **Leakage warning for the chief architect.** This file contains the values that will
> probably become chassis targets, which CLAUDE.md treats as holdout. Builders can read
> `docs/research/`. Consider moving the target-bearing sections (sections 4 and 5) to
> `eval_private/` once D001 is decided, or record in D001 that these numbers are public
> knowledge anyway, so the holdout protects only the exact tolerance bands and the
> chosen target values.

---

## 0. Key findings in brief

1. **S001 is the root source of almost every chassis, magneto and engine number.** Every
   secondary source I traced (Ford & Crowther 1922, Hounshell 1984, The Henry Ford,
   Ford Media, History.com, Assembly Magazine) reproduces S001's figures, usually without
   S001's definitions.
2. **In S001, every one of these times is labour content: "one man's time".** S001 computes
   each one as (men × hours) ÷ units completed. None of them is a takt time and none is a
   lead time.
3. **S001 has internal errors that matter for targets:**
   - "93 minutes as against 728 minutes" (p.139): 12 h 28 min is **748** min, not 728.
     The true ratio is 8.0×, not 7.8×.
   - p.103 gives the April 1914 record as "1,212 chassis … by 2,080 hours of labor, giving one
     chassis assembled for each 93 minutes". But 2,080 h × 60 ÷ 1,212 = **103.0 min**.
     Getting 93 min needs about 1,879 h (235 men × 8 h). One of the two numbers is a typo,
     most likely 2,080 for 1,880.
   - The record date is **April 29, 1914** on p.103 and **April 30, 1914** on p.139.
   - The stationary baseline is **14 h (840 min), "up to September 1913"** on p.103. It is
     **12 h 28 min, measured in August 1913** on p.136. On p.139 the same 12 h 28 min is
     called "the best time with stationary chassis assembling, September, 1913".
   - Magneto: one man making "35 to 40 … per 9-hour day" works out to **13.5 to 15.4 min**
     per unit, not the "nearly 20 minutes" that S001 states (p.112). The famous
     20 → 13 min 10 s step is therefore partly an arithmetic artefact.
   - Engine: there are two different spring-1914 figures. **237 min 52 s on May 4, 1914**
     (p.103) and **226 min on May 8, 1914** (p.116). The 1913 baseline of 594 min is dated
     October 1913 on p.103 and November 1913 on p.116.
4. **1,212 chassis in 8 hours was a record day.** S001 p.144 says "The high production and
   the record at that date were 1,212 automobiles assembled in one 8-hour day". In June
   1914 the normal day was **600 per day on two lines (300 per line per 8 h)** (p.142).
   Secondary sources turned the record into routine capacity ("per eight-hour shift").
5. **"A Model T every 93 minutes"** (The Henry Ford blog and K-12 guide) misreads labour
   content as an interval. On the record day the plant-wide interval was about 24 s.
   **"One flywheel every 13 minutes"** (THF blog) is the same mistake: the magneto
   interval was about 27 s.
6. **The stated line speed does not fit the record day.** S001 gives 6 ft/min for the
   chassis line, in a passage that describes the June 1914 two-line, 300-per-line
   regime. At 404 chassis per line per 8 h, 6 ft/min implies a 7.1 ft pitch. That is
   shorter than a chassis. On the record day the line must have run faster, or the 6 ft/min
   belongs only to the later regime.
7. **The August 1913 output conflicts with a THF photo caption.** S001 gives 6,182
   chassis in 26 nine-hour days, about 238 per day. The Henry Ford's photo 123091 is
   captioned "1,000 Model T chassis, one shift's output … August 1913". Both cannot hold
   with 330 men at 12.5 h each.
8. **For car assemblers, March 1914 meant two 8-hour shifts, not three.** S001 p.60
   (March 9, 1914): three shifts were worked only by core-makers, heat-treaters and
   watchmen. "Machinists, Car Assemblers, Testers, Shipping…" worked **two shifts**.

---

## 1. Evidence table (one row per number × source)

Confidence (Conf.) is my confidence in the transcription and locator, not in the
historical truth. H = verified on page image or full text. M = read from a web page
via fetch, or a short excerpt. L = search-engine snippet only.

### 1a. Chassis final assembly

| # | Number | Source | Locator | Exact quote (abridged with …) | Refers to (date) | What the source says it measures | Conf. |
|---|---|---|---|---|---|---|---|
| C1 | 600 men, 100 cars in process, 2 lines × 600 ft, 12 ft centres, 50 locations each | S001 | p.136 (leaf 159) [img] | "This routine of stationary chassis assembling was, in September, 1913, worked with two lines of assembling-floor space, 600 feet long, 12 feet chassis-to-chassis centers, 50 assembling locations in each 600-foot line, 100 cars in process of assembling in the two lines. Working in this routine 600 men were employed, 500 being assemblers who were supplied with components by 100 men acting as component carriers." | Sept 1913 | Layout, staffing, WIP (input facts) | H |
| C2 | 12 h 28 min (6,182 chassis; 330 men; 9 h × 26 d = 77,220 h) | S001 | p.136 (leaf 159) [img] | "In the month of August, 1913 (the dull season) 250 assemblers, with a stationary assembling location for each chassis, the assemblers being served by 80 component carriers, worked 9 hours per day for 26 days to turn out 6,182 chassis assemblies. Total labor hours 330 × 9 × 26 = 77,220 hours, giving 12 hours and 28 minutes for labor time on each chassis, about as good as was ever done with stationary chassis assembling." | Aug 1913 (monthly average) | "labor time on each chassis" = man-hours ÷ output, carriers included | H |
| C3 | 12½ h | S001 | p.136 [img] | "…and 12½ hours of labor time seemed altogether too much for one chassis." | Aug 1913 | labour time (rounded C2) | H |
| C4 | 5 h 50 min (rope and windlass, 250 ft, 6 assemblers travel with chassis) | S001 | p.136 [img] | "…an experiment was made with rope and windlass traction on a moving assembly line 250 feet long. Six assemblers traveled with the chassis … and the chassis-assembling time was reduced to 5 hours and 50 minutes of one man's time, over 50 per cent saving." | "in the dull season", so Aug or Sept 1913; exact date not given | one man's time (labour) | H |
| C5 | 2 h 57 min (140 assemblers, 150 ft line, 435 chassis, 9 h) | S001 | p.136 [img] | "October 7, 1913, on a moving-assembly line 150 feet long, with no helpers, components being piled at suitable locations, 140 assemblers in the line completed 435 chassis assemblies in one 9-hour day, 2 hours and 57 minutes of one man's time for each chassis assembling." | 7 Oct 1913 (one day) | one man's time | H |
| C6 | 2 h 38 min (177 men, 300 ft, 606 chassis, 9 h) | S001 | p.136 [img] | "…lengthened by degrees to 300 feet … on December 1, 1913, 177 assemblers working 9 hours turned out 606 completed chassis assemblies, about 2 hours 38 minutes of one man's time to each chassis." | 1 Dec 1913 (one day) | one man's time | H |
| C7 | < 2 h 40 min (2 lines, 191 men, 642 chassis, pushed by hand) | S001 | p.136 [img] | "December 30, 1913, working two assembling lines, 191 men completed 642 chassis assemblies in one 9-hour day, a little less than 2 hours 40 minutes of one man's time for each chassis, the cars being pushed along by hand." | 30 Dec 1913 | one man's time | H |
| C8 | first chain line | S001 | p.136 / p.137 (leaves 159–160) [img] | "January 14, 1914, one assembling line was endless-chain driven, with favorable results." / "January 19, four chassis-assembling lines were worked, only one line being chain-driven." | Jan 1914 | configuration | H |
| C9 | 84 min best, 2 h worst (first high line, rails 26¾ in) | S001 | p.138–139 (leaves 161–162) [img p.139] | "February 27, 1914, the first high line of rails with chain drive was used … at once showed great advantages, the best time for one chassis assembling being only 84 minutes, while the worst time was 2 hours." | from 27 Feb 1914 | "time for one chassis assembling". **Ambiguous**: labour or elapsed. S001 uses "chassis-assembling time" for labour elsewhere (C4). | H |
| C10 | 1,212 chassis, 8 h, 3 lines, 1 h 33 min; "93 as against 728" | S001 | p.139 (leaf 162) [img] | "On these three high lines, on April 30, 1914, 1,212 chassis assemblies were completed in one 8-hour day, each chassis being assembled in 1 hour 33 minutes of one man's time, as against 12 hours 28 minutes, the best time with stationary chassis assembling, September, 1913—93 minutes as against 728 minutes…" | 30 Apr 1914 (one day) | one man's time. Note 728 ≠ 12 h 28 min (748). | H |
| C11 | 1,212 chassis, 2,080 labour h, 93 min; 14 h = 840 min; lines 300 ft | S001 | p.103 (leaf 126) [img] | "Thus, up to September, 1913, the Ford car chassis assembling occupied 600 feet length of floor space, and required 14 hours of one man's time to assemble one chassis…" / "April 29, 1914, with the chassis chain-driven while assembling, 1,212 Ford chassis were assembled on three parallel elevated-rail assembling lines, by 2,080 hours of labor, giving one chassis assembled for each 93 minutes of labor, as compared with 840 minutes of labor in September, 1913." / "…on April 29, 1914, the assembling lines were only 300 feet long." | 29 Apr 1914; "up to Sept 1913" | "minutes of labor". 2,080 h ÷ 1,212 = 103 min (calc). | H |
| C12 | over 1,200 in one 8-hour day | S001 | p.135 (leaf 158) [img] | "…on the three Ford chassis assembling lines where over 1,200 have been put together and driven out of doors into John R Street in one single 8-hour day." | unspecified (the record day) | output per 8-h day | H |
| C13 | 1,212 = record; 600/day normal in June | S001 | p.142 & p.144 (leaves 165, 167) [img] | "…each line turning out 300 automobile assemblies in 8 hours. The Ford Highland Park shops on June 11, 1914, were turning out 600 automobiles per day, and about 400 more per day were assembled at the various Ford branches…" / "To assemble more than 600 automobiles per day, two presses and 18 men are worked in operations 1 and 2, and three automobile-assembling lines are worked. The high production and the record at that date were 1,212 automobiles assembled in one 8-hour day at the Highland Park plant." | 11 Jun 1914 (normal); record date as C10/C11 | output per day; "record" | H |
| C14 | 6 ft/min; "7 minutes and 36 seconds" per operation; 300 per line per 8 h | S001 | p.142 (leaf 165) [img] | "The speed of the chassis-assembling line is 72 inches (6 feet) per minute. The work is so divided among the assemblers that each operation is performed in 7 minutes and 36 seconds, turning out 300 complete chassis assemblies on each chassis-assembling line in 8 hours of working time, save in case of operations 1 and 2." | context = June 1914 two-line regime ("present") | line speed; per-operation time (meaning unclear, see Q4) | H |
| C15 | 45 operations; 64 men per line (ops 3–45) + 9 men side line (ops 1–2) | S001 | pp.142–150 (leaves 165–173) [img 142, 144, 145, 147, 149, 150] | Operation list "performed and men used on one automobile assembling line only". My count of the "N men" entries for ops 3–45 = **64** (op 7½ lists no man). Ops 1–2 = 3 + 6 = 9 men for 600 frames per 8 h. | June 1914 | staffing (input fact) | H (count is mine) |
| C16 | 40-second intervals at shop door | S001 | p.151 (leaf 174) [img] | "…with new cars coming out of the shop door at 40-second intervals, the street was filled with cars running up and down…" | before the John R Street track existed; probably early 1914, not dated | exit headway (interval) | H |
| C17 | 1,000 automobiles per day | S001 | p.1 ff. (leaf 24) OCR only | "The Ford Motor Company turns out one thousand automobiles per day at its Highland Park plant…" | written after 5 Jan 1914 (context: the $5 day) | output per day. Shifts not stated. | M (OCR, not imaged) |
| C18 | car assemblers on 2 shifts | S001 | p.60 (leaf 83) OCR | "At the time of this writing, March 9, 1914, the core-makers, the heat-treating men, the watchmen … are working three shifts…" / "Machinists, Car Assemblers, Testers, Shipping and Stores … Working Two Shifts. Shift I. Start at 6:30 a.m. … stop for day at 3:00 p.m. Shift II. Start at 3:30 p.m. … stop 11:40 p.m." | 9 Mar 1914 | shift pattern | M (OCR) |
| C19 | 12 h 28 min → rope 5 h 50 min → 1 h 33 min | Ford & Crowther, *My Life and Work* (1922), ch. V "Getting into Production" | Gutenberg #7213, ch. V | "About the best we had done in stationary chassis assembling was an average of twelve hours and twenty-eight minutes per chassis. … rope and windlass down a line two hundred fifty feet long. Six assemblers traveled with the chassis … reduced the time to five hours fifty minutes per chassis. In the early part of 1914 we elevated the assembly line … cut down the labour time per chassis to one hour thirty-three minutes." Also: "The chassis assembling line … goes at a pace of six feet per minute … In the chassis assembling are forty-five separate operations or stations." | undated ("early part of 1914") | "labour time per chassis" | H (full text) |
| C20 | 12½ → 5⅚ man-hours → < 3 h → 2 h 38 min → 93 man-minutes; 1,212 in 8 h | Hounshell (1984) = S014 | pp.254–255 | p.254: "man-hour figure had been slightly under twelve and a half" … "five and five-sixths man-hours" … "Man-hour figures dropped to slightly less than three hours per chassis" … 177 men: "Time: two hours, thirty-eight minutes" … after Christmas "Man-hour time increased rather than dropped". p.255: "By the end of April 1914, three lines were fully in operation … 1,212 chassis assemblies in eight hours, which worked out to ninety-three man-minutes." | Aug 1913 to end Apr 1914 | man-hours / man-minutes (correct meaning). Drops "record". | M (short excerpt read from an online copy of uncertain legitimacy; verify against a library copy) |
| C21 | every 93 minutes vs 12½ h | THF blog, M. Anderson, "Ford Methods and the Ford Shops", 22 Jul 2021 (S010) | thehenryford.org/explore/blog/ford-methods-and-the-ford-shops | "By early 1914, the various separate production lines had fused into three continuous lines … churn out a finished Model T every 93 minutes … 12½ hours per car". Also "in August 1913, to complete chassis." | "early 1914" | **interval** (wrong reading) | M |
| C22 | every 93 minutes; 12½ h | THF K-12 Research Guide: Assembly Line | askus.thehenryford.org/K12/faq/433848 | "A Model T was being produced every 93 minutes—an extraordinary improvement over 12½ hours per car under the old stationary assembly methods." | "By 1914" | interval (wrong reading) | M |
| C23 | > 1,200 chassis in 8 h, 3 lines | THF artifact THF115822 (object P.833.859, artifact 156612) (S011) | thehenryford.org/collections/explore/artifact/156612?AssetId=THF115822 | "By April 1914, three parallel chassis assembly lines were operating, and workers could put together more than 1,200 chassis in eight hours." (paraphrased by fetch tool; the opening sentence is verbatim: "Ford Motor Company began building magnetos on a crude moving assembly line in April 1913.") | Apr 1914 | capacity ("could"). Drops "record". | M |
| C24 | a bit more than 1½ man-hours vs 12½ | THF artifact THF91628 (artifact 156416, object 84.1.1660.P.833.987), photo dated 1915 | thehenryford.org/collections/explore/artifact/156416?AssetId=THF91628 | "…a Model T could be assembled in a bit more than one and a half man-hours, compared to twelve and a half man-hours…"; "Ford's experiments with a chassis line began in August 1913…" | "mid-1914" per search snippet | man-hours (correct) | M |
| C25 | 1,000 chassis = one shift, Aug 1913 | THF artifact 123091 (object 84.1.1660.P.O.716) | thehenryford.org/collections/explore/artifact/123091 | Title: "1,000 Ford Model T Chassis, One Shift's Output, outside the Highland Park Plant, 1913"; date field "August 1913". A search snippet of the record adds: "a single nine-hour shift's production in August 1913". A sister record (152166) says "One Day's Output of 1000 Cars, 1913". | Aug 1913 | output per shift | M (title and date), L (nine-hour wording) |
| C26 | > 12 h → < 3 man-hours | Ford Media, "Game Changer: Ford Celebrates 100 Years of the Moving Assembly Line", 24 Sep 2013 (S012) | archived mirror: ophelia.sdsu.edu:8443/ford/09-29-2013/news-center/press-releases-detail/ford-celebrates-100-years-of-moving-assembly-line.html (media.ford.com original now redirects) | "On Oct. 7, 1913, Ford's team rigged a rudimentary final assembly line…" / "Man hours of final assembly dropped from more than 12 hours under the stationary assembly system to fewer than three." / "In January 1914, the rope was replaced by an endless chain." | Oct 1913 | man-hours (correct). Merges the rope experiment into the 7 Oct line. | M |
| C27 | 12 h 30 → 5 h 50; 93 min | Ford.com heritage page "The Moving Assembly Line Debuted at the Highland Park Plant" (c. 2008) | mirror: ophelia.sdsu.edu:8443/ford/10-21-2008/about-ford/heritage/places/highlandpark/663-highland-park.html | "On October 7, 1913, a rudimentary final assembly line was rigged…" / "Parts and 140 assemblers were stationed along the 150-foot line." / "…production time for a single vehicle fell from 12 hours and 30 minutes to five hours and 50 minutes." / "By 1914, continuous improvement had whittled the time required for assembly to 93 minutes." | Oct 1913; 1914 | "production time for a single vehicle" (ambiguous; attaches the 5 h 50 m rope figure to the 140-man line) | M |
| C28 | 20 → 13 → 5 min; 93 man-minutes; every 24 s | History.com, "Moving assembly line at Ford" (This Day: 7 Oct; pub. 2010, upd. 2025) (S013) | history.com/this-day-in-history/october-7/moving-assembly-line-at-ford | "Average assembly time dropped from 20 minutes to 13 minutes and soon was down to five minutes." / "Within a year, further assembly line improvements reduced the time required to 93 man-minutes." / "Eventually, the company produced one Model T every 24 seconds…" | "within a year"; "eventually" | man-minutes (correct). 24 s is an interval, undated. | M |
| C29 | > 12 h → 1 h 33 min; 6 ft/min | History.com, "Ford's assembly line starts rolling" (This Day: 1 Dec; pub. 2009, upd. 2025) | history.com/this-day-in-history/december-1/fords-assembly-line-starts-rolling | "His innovation reduced the time it took to build a car from more than 12 hours to one hour and 33 minutes." / "In February 1914, he added a mechanized belt that chugged along at a speed of six feet per minute." | Dec 1913 to Feb 1914 | "time it took to build a car" (ambiguous) | M |
| C30 | < 3 h; −20 min by Dec; 93 min; > 1,200 per shift | Assembly Magazine, A. Weber, "The Moving Assembly Line Turns 100", 1 Oct 2013 | assemblymag.com/articles/91581-the-moving-assembly-line-turns-100 | "…reduced Model T assembly time to less than three hours." / "By December 1913, the line had doubled in length and 37 more assemblers were added…" / "Assembly time was further reduced by 20 minutes." / "Continuous improvement eventually whittled the time required for assembly to 93 minutes." / "…assemblers were producing more than 1,200 chassis per eight-hour shift." | Oct 1913 to 1914 | "assembly time" (ambiguous); record turned into a per-shift rate | M |
| C31 | 12 → 6 → < 3 → "2.3" (Dec) | Yahoo Autos, "Ford's Assembly Line Turns 100: How It Really Put the World on Wheels" (2013; original publisher not verified) | autos.yahoo.com/fords-assembly-line-turns-100-182000489.html (403 to fetch) | snippet: "…quickly cut completion time from 12 hours to six. It was down to slightly less than three hours by October, then to 2.3 in December." | Aug to Dec 1913 | "completion time". "2.3" is probably a garbled 2:38 (= 2.63 h). | L |
| C32 | > 12 h → < 2 h | Ford "TBT" post, 14 Aug 2025 | at.ford.com/us/en/home/news-media/news/2025/8/tbt-08-14.html | "…from more than 12 hours to less than two hours" (per complete Model T) | undated | "time … to produce" (ambiguous). Consistent only with C9 (84 min best) or C10 (93 min). | M |
| C33 | 12½ man-hours → 6 man-hours → 93 man-minutes "by end of April 1914" | Willamette Univ. course page "Mass Production" (no citations) | people.willamette.edu/~fthompso/MgmtCon/Mass_Production.html | "12 1/2 man-hours were required for each chassis." / "…cut labour time to six man-hours." / "…assembly time fell to 93 man-minutes by the end of April 1914." | Apr 1914 | man-minutes (correct; follows Hounshell) | M |

### 1b. Magneto, transmission cover, engine

| # | Number | Source | Locator | Exact quote (abridged) | Refers to | Measures | Conf. |
|---|---|---|---|---|---|---|---|
| M1 | 35–40 per 9-h day; "nearly 20 minutes" | S001 | p.112 (leaf 135) [img] | "…the Ford fly-wheel magneto had been a one-man assembly, each workman … turning out from 35 to 40 completed assemblies per 9-hour day." / "Forty assemblies per 9-hour day, best time for one-man work, gives nearly 20 minutes time to each one." | before spring 1913 | one man's time. **Arithmetic gives 13.5 min at 40/day** (calc). | H |
| M2 | 29 men, 132/h, 1,188/9 h, 13 min 10 s | S001 | p.112 [img] | "When the moving-assembly line was placed in work with 29 men, splitting the one-man operations into 29 operations, the 29 men began turning out 132 magneto assemblies per hour, or 1,188 per 9-hour day, one man's time producing one fly-wheel magneto assembly in 13 minutes 10 seconds, a saving of nearly 7 minutes…" | start: "about May 1, 1913" (p.112) or "About April 1, 1913" (p.136) | one man's time (29 × 540 ÷ 1,188 = 13.18 min ✓) | H |
| M3 | 18 men, 1,175/8 h, "a little more than 7 minutes" | S001 | p.114 (leaf 137) [img] | "A new high line with chain-drive was installed for magneto assembling about March 1, 1914, when the Ford work day had been shortened to 8 hours. … 18 men were assembling 1,175 magnetos in 8 hours, or a little more than 7 minutes of one man's time…" | about 1 Mar 1914 | one man's time (7.35 min ✓) | H |
| M4 | 60 / 18 / 44 in/min | S001 | p.114 [img]; p.140 (leaf 163) [img] | "…first made 5 feet per minute, which was much too fast; then 18 inches per minute was tried, and found much too slow; the third trial was 44 inches per minute (3 feet 8 inches), and is yet in use…" | 1913–14 | line speed | H |
| M5 | 14 men, 1,335/8 h, 5 min vs 20 | S001 | pp.114–115 (leaves 137–138) [img] | "…4 men were taken out of the line and the production was 160 in excess of previous performance; 14 men working 8 hours assembled 1,335 magnetos, making 5 minutes of one man's time assemble a magneto, as against 20 minutes when one man assembled the entire job." | after 1 Mar 1914, before writing (c. mid-1914); exact date not given | one man's time (5.03 ✓) | H |
| M6 | transmission cover 18 → 9 min 12 s | S001 | p.115 (leaf 138) [img] | "in June, 1913 … split the transmission-cover assembling into 23 operations … on flat-top metal tables" / "One man … produced from 20 to 30 assemblies per 9-hour day, 18 minutes for each one." / "At the present time 23 men … for 8 hours, complete 1,200 transmission assemblies, which gives 9 minutes 12 seconds for each assembly" | Jun 1913 → 1914 | one man's time (9.2 ✓; 18 min = 30/day) | H |
| E1 | engine 594 min → 237 min 52 s | S001 | p.103 (leaf 126) [img] | "…in October, 1913, 9,900 labor hours were required to assemble 1,000 motors in one day, which gives 9 hours 54 minutes = 594 minutes for each motor assembled; May 4, 1914, 1,003 motors, chain-driven on rails, were assembled with 3,976 labor hours, or 238,560 minutes = 237 minutes and 52 seconds … a saving of 356 minutes 8 seconds = 5 hours and 56 minutes, per motor." | Oct 1913; 4 May 1914 | labour minutes per motor | H |
| E2 | engine 594 → 226 min (1,100 men × 9 h; 472 men × 8 h) | S001 | p.116 (leaf 139) [img] | "Motor assembling on separate benches gave, in October, 1913, 1,100 men working 9 hours to assemble 1,000 motors." / "…now, May 8, 1914, 472 men working 8 hours assemble 1,000 motors." / "In November, 1913, it took nearly 594 minutes of one man's time…" / "Now, one motor is assembled in 226 minutes of one man's time…" (moved by hand on the line) | Oct/Nov 1913; 8 May 1914 | one man's time (472 × 480 ÷ 1,000 = 226.6 ✓) | H |
| X1 | magneto 20 → 13 min 10 s → 7 → 5; engine 9 h 54 → "5 h 56" | Ford & Crowther 1922 | ch. V | "…thirty-five to forty pieces in a nine-hour day, or about twenty minutes to an assembly … twenty-nine operations; that cut down the assembly time to thirteen minutes, ten seconds. Then we raised the height of the line eight inches—this was in 1914—and cut the time to seven minutes. Further experimenting with the speed … cut the time down to five minutes." / "In October, 1913, it required nine hours and fifty-four minutes of labour time to assemble one motor; six months later … this time had been reduced to five hours and fifty-six minutes." | 1913–14 | assembly time / labour time. **Engine error**: 5 h 56 min is S001's *saving*, not the new time. Also gives "April 1, 1913" for the magneto. | H |
| X2 | magneto 13 min 10 s; 5 vs 20 man-min; engine 594 → 226; cover 18 → 9 min 12 s | Hounshell 1984 | pp.248–249 | "…roughly one every thirteen minutes and ten seconds per person" / "fourteen … 1,335 flywheel magnetos in an eight-hour day—five man-minutes compared to the original twenty" / "eighteen man-minutes to nine minutes and twelve seconds" / "engine assembly from 594 man-minutes to 226 man-minutes" | 1913–14 | man-minutes (correct) | M |
| X3 | 20 → 13 → 5 min; "every 13 minutes" | THF blog 2021 (S010) | as C21 | "Instead of one worker completing one flywheel in some 20 minutes…" / "One whole flywheel came off the line every 13 minutes." / "…a finished flywheel magneto in just five minutes." | Apr 1913 → | **interval** (wrong reading; actual interval about 27 s) | M |
| X4 | 594 → 226 min | Assembly Magazine 2013 | as C30 | "…engine assembly time was slashed from 594 minutes to 226 minutes." / "…five minutes per magneto vs. 20 minutes…" | — | "assembly time" (ambiguous) | M |
| X5 | 20 → 13 → 5 | Ford.com heritage c.2008 | as C27 | "…it had taken one employee about 20 minutes to assemble a flywheel magneto." / "Divided among 29 men, the job took 13 minutes." / "It was eventually trimmed to five minutes." | Apr 1913 → | ambiguous | M |

### 1c. Output and workforce context

| # | Number | Source | Locator | Quote / content | Conf. |
|---|---|---|---|---|---|
| P1 | > 15,000 on payroll | S001 | p.1 (leaf 22) OCR | "…something over 15,000 names on the payroll…" (early 1914) | M |
| P2 | 9 h → 8 h day, announced 5 Jan 1914 | S001 | p.1 (leaf 22) OCR | "…announcement January 5, 1914, that it would … reduce the day-work hours from nine to eight." | M |
| P3 | capacity 1,200 cars per day "if urged" | S001 | end of ch. IV (leaf 150) OCR | "The Ford shops, now having reached a production capacity of 1,200 cars per day, if urged…" | M |
| P4 | parts float for 1,000 cars per day | S001 | p.63 (leaf ~86) OCR | "…a month's assembling supply at the production rate of 1,000 cars per day." | M |
| P5 | US production 1912: 170,211; 1913: 202,667; 1914: 308,162 | THF Research Guide "Ford Motor Company Production Statistics" (cites Nevins & Hill) | askus.thehenryford.org/researchguides/faq/375607 | Year labels conflict with other tables (fordmodelt.net puts 170,211 under 1913 and 202,667 under 1914). Ford's fiscal years changed (FY to 30 Sep 1913; then a short FY to 31 Jul 1914, per secondary snippets). **Unresolved.** | M (values), L (FY boundaries) |
| P6 | $2.34 for 9 h → $5 for 8 h | Ford Media 2013; THF K-12 | as C26, C22 | wage change, Jan 1914 | M |

---

## 2. Chains of transmission and where the meaning drifted

**12 h 28 min / 12½ h (stationary baseline)**
S001 p.136 (Aug 1913, 330 men incl. 80 carriers, monthly average, "labor time") →
S001 p.139 relabels it "best time … September, 1913" and converts it wrongly to 728 min →
S001 p.103 gives a different baseline, 14 h = 840 min "up to September, 1913" →
Ford & Crowther 1922 ("average of twelve hours and twenty-eight minutes per chassis",
undated) → Hounshell 1984 ("slightly under twelve and a half" man-hours) → THF ("12½ hours
per car") / Ford Media ("more than 12 hours" man-hours) / Ford heritage ("12 hours and 30 minutes",
"production time for a single vehicle").
*Drift:* the month moves from August to September; man-hours become "hours per car";
and the 840-min alternative disappears from every secondary source.

**5 h 50 min**
S001 p.136 (rope and windlass, 250 ft, 6 travelling assemblers, dull season of 1913, labour) →
Ford & Crowther (same, undated) → Hounshell ("five and five-sixths man-hours") →
Ford heritage c.2008 attaches it to the **7 Oct 1913, 140-assembler, 150-ft line** and calls it
"production time for a single vehicle". Ford Media 2013 attaches the rope to 7 Oct but
gives "fewer than three" man-hours. Willamette page rounds it to "six man-hours".
*Drift:* two distinct experiments (the rope trial and the 7 Oct line) are merged into one.

**Under 3 hours / 2 h 57 min**
S001 p.136 (7 Oct 1913, 2 h 57 min man-time) → Hounshell ("slightly less than three hours") →
Ford Media 2013 ("fewer than three" man-hours; correct meaning) → Assembly Mag ("assembly
time to less than three hours") → Yahoo Autos ("completion time … slightly less than three hours").

**2 h 38 min / "2.3 hours"**
S001 p.136 (1 Dec 1913, 177 men, 606 chassis) → Hounshell ("two hours, thirty-eight minutes") →
Assembly Mag ("…37 more assemblers … reduced by 20 minutes"; 2 h 57 → 2 h 38 = 19 min) →
Yahoo Autos ("2.3 in December"). "2.3 hours" is almost certainly 2:38 misread as a decimal.
It has no independent source.

**93 minutes / 1 h 33 min**
S001 p.103 (29 Apr 1914, "93 minutes of labor", from 2,080 h, which actually gives 103 min) and
p.139 (30 Apr 1914, "1 hour 33 minutes of one man's time") → Ford & Crowther 1922 ("labour time
per chassis … one hour thirty-three minutes", "early part of 1914") → Hounshell ("ninety-three
man-minutes", "end of April 1914") → History.com 7 Oct page ("93 man-minutes"; correct) and
THF THF91628 ("a bit more than one and a half man-hours"; correct) → History.com 1 Dec page
("time it took to build a car … one hour and 33 minutes"; ambiguous) → Ford heritage / Assembly
Mag ("time required for assembly to 93 minutes"; ambiguous) → **THF blog 2021 and K-12 guide:
"a finished Model T every 93 minutes"** (now an interval; wrong).
*Drift:* labour content → "time to build" → interval between cars. The record-day context is
lost at every step.

**Under 2 hours**
Only in the Ford TBT post 2025 ("from more than 12 hours to less than two hours"). Not
traceable to a specific S001 number. It fits the 93-min labour figure or the 84-min "best
time" (C9). It is a paraphrase with no independent value.

**1,200 / 1,212 chassis in 8 hours**
S001 p.135 ("over 1,200 … in one single 8-hour day"), p.103/p.139 (1,212; 29 or 30 Apr 1914),
p.144 ("**the high production and the record at that date**") → Hounshell ("put together 1,212
chassis assemblies in eight hours"; "record" dropped) → THF115822 ("could put together more than
1,200 chassis in eight hours"; turned into capacity) → Assembly Mag ("more than 1,200 chassis
per eight-hour shift"; turned into a routine rate).
*Drift:* a single record day becomes the normal shift output.

**A car every 24 s / 10 s / 93 min**
- 24 s: History.com ("Eventually … one Model T every 24 seconds"). 480 min ÷ 1,212 = 23.8 s,
  so it is most likely derived from the April 1914 record. Origin not found; undated.
- 10 s: refers to the mid-1920s peak, all plants (e.g. citeco.fr; a 1963 Boston Globe piece
  quoted by clickamericana). **Not a 1913/14 Highland Park figure; out of scope.** Not
  verified further.
- 93 min: the misreading of labour content (see above).
- S001 itself gives one directly observed interval: **40 s at the shop door** (C16), date
  uncertain (before the John R Street track).

**Magneto 20 → 13 min 10 s → 7 → 5**
S001 pp.112–115 (labour minutes; one-man baseline internally inconsistent) → Ford & Crowther
(adds "raised the height of the line eight inches—this was in 1914" for the 7-min step) →
Hounshell (correctly "per person", "man-minutes") → History.com ("average assembly time") →
**THF blog: "One whole flywheel came off the line every 13 minutes"** (interval; wrong).
*Date drift:* line start "about May 1, 1913" (S001 p.112) vs "About April 1, 1913" (S001
p.136, Ford & Crowther, THF, History.com "early 1913").

**Engine 594 → 226 (or 237 min 52 s)**
S001 p.103 (Oct 1913 → 4 May 1914: 237 min 52 s) and p.116 (Nov 1913 → 8 May 1914: 226 min) →
Ford & Crowther ("reduced to five hours and fifty-six minutes": an **error**, since that is the
saving) → Hounshell ("594 man-minutes to 226 man-minutes") → Assembly Mag ("594 minutes to 226
minutes").

---

## 3. Arithmetic checks

All checks are (calc). Shift length: 540 min before 12 Jan 1914 (9-h day), 480 min after
(8-h day; the magneto entry in S001 p.114 confirms 8 h by about 1 Mar 1914).

### 3.1 Recomputing S001's own labour figures

| Date | Men | Hours | Units | Men × min ÷ units | S001 states | Gap |
|---|---|---|---|---|---|---|
| Aug 1913 (26 d) | 330 | 9 | 6,182 | 77,220 h → **749.5 min** (12 h 29.5) | 12 h 28 min | −1.5 min |
| 7 Oct 1913 | 140 | 9 | 435 | **173.8 min** (2 h 54) | 2 h 57 min | +3 min |
| 1 Dec 1913 | 177 | 9 | 606 | **157.7 min** (2 h 38) | about 2 h 38 | ✓ |
| 30 Dec 1913 | 191 | 9 | 642 | **160.7 min** (2 h 41) | "a little less than 2 h 40" | +0.7 min (wrong direction) |
| 29/30 Apr 1914 | ? (2,080 h) | 8 | 1,212 | **103.0 min** from 2,080 h | 93 min | −10 min (−9.7%) |
| " " | 235 (implied) | 8 | 1,212 | 93 min needs 1,879 h | 93 min | — |
| " " direct line only | 3 × 64 + 18 = 210 | 8 | 1,212 | **83.2 min** | — | — |
| Jun 1914 normal day | 2 × 64 + 9 = 137 | 8 | 600 | **109.6 min** | not stated | — |
| magneto one-man | 1 | 9 | 35–40 | **13.5–15.4 min** | "nearly 20" | S001 inconsistent |
| magneto line 1913 | 29 | 9 | 1,188 | 13.18 min | 13 min 10 s | ✓ |
| magneto c. Mar 1914 | 18 | 8 | 1,175 | 7.35 min | > 7 min | ✓ |
| magneto later 1914 | 14 | 8 | 1,335 | 5.03 min | 5 min | ✓ |
| engine Oct 1913 | 1,100 | 9 | 1,000 | 594 min | 594 | ✓ |
| engine 4 May 1914 | (3,976 h) | — | 1,003 | 237.8 min | 237 m 52 s | ✓ |
| engine 8 May 1914 | 472 | 8 | 1,000 | 226.6 min | 226 | ✓ |
| trans. cover 1914 | 23 | 8 | 1,200 | 9.2 min | 9 min 12 s | ✓ |

Readings:
- The record-day 93 min sits between direct-line labour (83 min, 210 men) and the total
  implied by S001's own 2,080 h (103 min, 260 men). So 93 min = 235 men is plausible if the
  boundary covers the line plus about 25 indirect men. The 2,080 h (260 men) would put about
  50 men outside the 210 direct positions (John R Street drivers and inspectors, body drop?).
  **The headcount boundary decides the number to ±10%, which equals the scorer's
  full-score band.**
- The June 1914 normal day (600 per day, 2 lines) gives about 110 min with the same staffing
  list. **The 93-min figure is a best-day number.** A normal-day labour figure is about 15–20%
  higher, because staffing does not scale down with output.

### 3.2 Interval (takt) and pitch

| Situation | Units per shift | Plant interval | Per-line interval | Check |
|---|---|---|---|---|
| Aug 1913 (stationary) | 237.8 / 540 min | 2.27 min | n/a (stationary) | — |
| Sept 1913 (stationary) | not stated | — | — | — |
| 7 Oct 1913 (1 line, 150 ft) | 435 / 540 | 74.5 s | 74.5 s | — |
| 1 Dec 1913 (1 line, 300 ft) | 606 / 540 | 53.5 s | 53.5 s | — |
| 30 Dec 1913 (2 lines) | 642 / 540 | 50.5 s | 101 s | — |
| 29/30 Apr 1914 record (3 lines) | 1,212 / 480 | **23.8 s** | **71.3 s** | at 6 ft/min → pitch **7.1 ft** |
| 11 Jun 1914 normal (2 lines) | 600 / 480 | 48 s | 96 s | at 6 ft/min → pitch **9.6 ft** |
| Shop door, early 1914 | — | 40 s (observed) | — | → 720 per 8 h or 810 per 9 h |
| Magneto 1913 / 1914 / later | 1,188 / 540; 1,175 / 480; 1,335 / 480 | 27.3 s; 24.5 s; 21.6 s | single line | at 44 in/min → pitch 20.0 in; 18.0 in; 15.8 in |

- **A chassis does not fit in a 7.1 ft pitch.** The Model T wheelbase is 100 in (8.3 ft;
  general knowledge, still to be sourced), and the stationary pitch was 12 ft (C1). So on the
  record day the chain could not have run at 6 ft/min. At a 12 ft pitch the record day
  needs about 10 ft/min. **The 6 ft/min speed fits the June 1914, 300-per-line regime**
  (9.6 ft pitch, tight but possible), which is the context of C14.
- Magneto pitch of 16–20 in at 44 in/min is plausible for a flywheel-sized work piece. This is
  a consistency check for slice 1 (flywheel diameter still to be sourced).
- **"Every 93 minutes" and "every 13 minutes" are impossible as intervals.** At a 93-min
  interval, three lines would need 8 h ÷ 93 min ≈ 5 chassis per shift, not 1,212.

### 3.3 Lead time and WIP (Little's law, WIP = throughput × lead time)

- **Sept 1913 stationary:** WIP = 100 cars in process (sourced, C1). Throughput for September
  is not stated. *If* labour per chassis was 12 h 28 min with 600 men × 9 h, output ≈ 432 per
  day. With 14 h, ≈ 386 per day. Lead time = 100 ÷ (432/540 min) ≈ **125 working minutes**
  (or 140 min at 386 per day). That is about 6 men × 2.1 h per chassis. **This derivation
  uses the labour figure, so it cannot also be a target.** Avoid using it as an input or
  target (back-solving).
- **Aug 1913:** WIP not stated. 238 per day.
- **Apr–Jun 1914 chain line:** line length 300 ft (C11; the plan on p.140 is dimensioned about
  327 ft, not legible with certainty). At 6 ft/min, transit = **50 min**. At about 10 ft/min
  (record day) ≈ **30 min**. Per-line WIP at 9.6 ft pitch ≈ 31 chassis (Little: 31 × 96 s =
  50 min ✓). This covers the chain line only. Not included: frame side line (ops 1–2), John R
  Street track, body drop.
- **C9 "best time 84 min, worst 2 h"** (Feb 1914): if this were lead time, it would mean a
  line much slower than 6 ft/min, or one longer than 300 ft. If it is labour time, it fits the
  series 2 h 40 → 93 min. **I read it as labour time (medium confidence).**
- **No source gives a lead time for either state.**

### 3.4 Throughput against plant output

- 1,000 per day (S001 intro, early 1914) and 1,200 per day capacity "if urged". The record of
  1,212 in one 8-h day is consistent with "capacity if urged". If two assembler shifts were
  worked (C18), daily plant output could exceed one shift's output. **It is unresolved
  whether S001's "per day" means one 8-h shift or two shifts.**
- June 1914: 600 per day on 2 lines = 2 × 300 per 8 h. This only works as a one-shift day, or
  as a per-shift figure.
- Annual figures (P5) of roughly 200k–308k per fiscal year include branch assembly (S001: about
  400 per day at branches in June 1914). At about 300 days per year, 202,667 ≈ 675 per day.
  This is broadly consistent with 600 (HP) + 400 (branches) mid-1914 and 238 per day (HP,
  dull Aug 1913), but year labels and fiscal boundaries are unresolved.
- **THF 123091, "1,000 chassis, one shift's output, Aug 1913", is not consistent with
  S001.** S001 gives 238 per day and 330 men in Aug 1913. 1,000 in 9 h at 12.5 h each would
  need about 1,390 assemblers. Either the photo is from a later date or staged, or the caption
  is wrong. S001 is the stronger source.

---

## 4. Candidate precise metric definitions

Each option names its boundary explicitly. The checklist currently defines labour minutes as
"total worker-minutes spent on one chassis in final assembly". That is ambiguous between L1
and L2 below.

### 4.1 Labour minutes per chassis

| Option | Definition | Pros | Cons |
|---|---|---|---|
| **L1: S001 "one man's time" (paid man-minutes ÷ output)** | (Σ paid minutes of every worker assigned to chassis final assembly in the window, idle included) ÷ (chassis completed in the window). Boundary to fix: line assemblers + frame side line (ops 1–2) + component carriers/stock men; excludes John R Street / body drop / inspection after op 45. | Same computation as every sourced figure (C2, C5–C7, C10–C11, M2–M5, E1–E2). Emerges in the sim from staffing × time ÷ output. Moves with bottlenecks. | Sensitive to the headcount boundary (±10–25%). Includes idle time, so a record day and a normal day differ by about 15–20% with the same staffing. S001 does not state the boundary for 93 min. |
| L2: work content (standard minutes touched per chassis) | Σ over operations of (operation time × men in that operation) for one chassis, idle excluded. | Physically clean. Independent of throughput. | No sourced target exists for it. The sim inputs would *be* this number, so it is target leakage by construction. Not comparable to the headline numbers. |
| L3: direct-line labour (assemblers on the moving line only) | As L1 but only ops 3–45 on the chain line(s). | Countable from S001's operation list (64 per line). | Not what S001's 93 min measures (83 vs 93 vs 103). Excludes the carriers in State A, so it is not comparable across states. |

Targets under L1:
- **State A (Sept 1913):** 12 h 28 min (748 min), measured **August 1913**, monthly average,
  330 men incl. 80 carriers. S001 p.139 relabels it as September. Alternative: **840 min**,
  "up to September 1913" (S001 p.103), with no computation shown. *Date mismatch:* August
  (dull season, 330 men) vs the September configuration (600 men, 100 locations), which has
  no output stated.
- **State B (Apr 1914):** 93 min (S001 stated), or **103 min** (S001's own 2,080 h ÷ 1,212).
  Record day of **29 or 30 April 1914**, 3 lines, 8 h. *Caveat:* best day, not a typical day.
  The June 1914 normal-day estimate from the staffing list is about 110 min (calc; not a
  sourced number).

Under L2: no sourced target. Under L3: no sourced target (only my 83 min calc).

### 4.2 Lead time per chassis

| Option | Definition | Pros | Cons |
|---|---|---|---|
| **W1: line lead time** | Time from frame entering the first operation of chassis final assembly (op 1 in 1914; first location occupancy in 1913) to the chassis being driven off the line (op 45 / exit door). | Clean sim event pair. Little's-law testable. | **No sourced value in either state.** |
| W2: to completed car | W1 + John R Street track + body placing, up to "ready for shipment". | Matches the visitor's notion of "a car". | No sourced value. Out of slice 2 scope (body drop and shipping sit in slice 5). |
| W3: derived | WIP ÷ throughput using sourced WIP (State A: 100 cars in process) and sourced throughput. | Uses only sourced facts in State A, *if* a September throughput is found. | September throughput is not sourced. Using August throughput with September WIP mixes regimes. |

Recommendation for the architect to weigh: lead time is a **diagnostic, not a scored historical
target**, unless a source is found. S001 constrains only the State B chain transit (300 ft at
6–10 ft/min ≈ 30–50 min).

### 4.3 Takt / interval

| Option | Definition | Pros | Cons |
|---|---|---|---|
| **T1: plant interval** | Mean time between successive chassis completions, all lines combined, over a shift excluding warm-up = shift minutes ÷ output. | Matches "a car every N seconds". | Not independent of throughput, so it double-counts one error if both are scored. |
| T2: per-line interval | Same, per line. | Ties directly to line speed × pitch, a physical check. | Same redundancy. Undefined for the stationary State A. |
| T3: observed exit headway | Distribution of gaps at the exit door. | S001 gives one observation: 40 s. | Undated, single observation. |

Targets (derived from throughput, not independent): State B record ≈ 23.8 s plant / 71 s per
line. June 1914 normal ≈ 48 s / 96 s. State A: Aug 1913 ≈ 2.27 min plant-wide (9-h day).
"93 min" and "13 min" must **not** be used as intervals.

### 4.4 Throughput per shift

| Option | Definition | Pros | Cons |
|---|---|---|---|
| **X1: chassis per shift, plant** | Chassis driven off the line(s) in one shift (9 h in State A, 8 h in State B), after warm-up. | Directly sourced in both regimes (with caveats). | Shift length differs between states, so compare per hour. |
| X2: per line per shift | X1 ÷ lines. | Sourced directly for June 1914 (300 per line). | Meaningless for State A (stationary floor). |
| X3: per working hour | X1 ÷ shift hours. | Removes the 9 h / 8 h confound. | One more definition to explain. |

Targets:
- **State A:** 6,182 ÷ 26 = **237.8 per 9-h day (Aug 1913, dull season, 330 men)**. No
  September figure. The THF caption "1,000 per shift Aug 1913" conflicts (see 3.4).
- **State B:** **1,212 per 8-h day (record, 29/30 Apr 1914, 3 lines)**. Typical early 1914:
  "1,000 per day" (shift basis unclear). June 1914: 600 per day on 2 lines.

### 4.5 Sub-assembly lines (slice 1 and 3)

- Magneto (slice 1, calibration): L1 values 13 min 10 s (29 men, 1,188 per 9 h; line from
  Apr/May 1913, so it **covers State A**). 7 min 21 s (18 men, 1,175 per 8 h, about 1 Mar 1914). 5 min
  (14 men, 1,335 per 8 h, after Mar 1914, **probably the State B regime**, but the date is not
  stated). Line speed 44 in/min. *Do not use the 20-min one-man baseline as a target.* It is
  internally inconsistent (13.5–15.4 min by S001's own numbers).
- Engine (slice 3): State A ≈ 594 min (Oct/Nov 1913, benches, 1,100 men, 1,000 per 9 h). State B ≈
  226 min (8 May 1914, 472 men, 1,000 per 8 h, pushed by hand) or 237.9 min (4 May 1914,
  1,003 motors, "chain-driven on rails"). The State B figures are dated about 1 week after
  April 1914.
- Transmission cover: 9.2 min (23 men, 1,200 per 8 h, "at the present time", 1914).

---

## 5. Summary of candidate targets with honest date mismatches

| KPI (L1/X1 basis) | State A (Sept 1913) best sourced | Actual date of evidence | State B (Apr 1914) best sourced | Actual date of evidence |
|---|---|---|---|---|
| Labour min per chassis | 748 min (12 h 28); alt. 840 min | Aug 1913 avg; "up to Sept 1913" | 93 min (stated); 103 min (from stated hours) | record day, 29 or 30 Apr 1914 |
| Throughput per shift | 237.8 per 9 h | Aug 1913 avg (dull season) | 1,212 per 8 h (record); 600 per 8 h on 2 lines (normal) | 29/30 Apr 1914; 11 Jun 1914 |
| Interval | derived only | — | derived only (23.8 s record) | — |
| Lead time | none (W3 needs Sept output) | — | none (≈ 30–50 min transit derivable) | — |
| WIP | 100 cars in process (input/target) | Sept 1913 | ≈ 31 per line at 6 ft/min (calc) | Jun 1914 |
| Magneto labour | 13 min 10 s | from Apr/May 1913 | 5 min (14 men) or 7 min 21 s (18 men) | after 1 Mar 1914, undated |
| Engine labour | 594 min | Oct/Nov 1913 | 226 or 237.9 min | 8 / 4 May 1914 |

A structural point for the architect: in State A, the sourced output (Aug) and the sourced
configuration (Sept: 600 men, 100 stations) belong to **different months**. If the sim is
configured with September inputs and scored against August outputs, the mismatch is almost
2:1 in headcount. Either configure State A with August staffing (250 + 80), which the scope
may allow, or accept that State A throughput has no sourced target.

---

## 6. Open questions and what would settle them

| # | Question | Would be settled by |
|---|---|---|
| Q1 | 2,080 h or 1,880 h on 29 Apr 1914 (103 vs 93 min)? | The original serial in *The Engineering Magazine* (Arnold, 1914), which the book reprints (the chassis plan on p.140 is credited "The Engineering Magazine"). An errata or a second printing of S001. Ford production records, Benson Ford Research Center (S127). |
| Q2 | Record date: 29 or 30 April 1914? | Same as Q1. Ford daily car reports (Form 842) in Acc. 922 or related. |
| Q3 | Was 12 h 28 min measured in August or September 1913? What does the 14 h / 840 min on p.103 refer to? | Engineering Magazine serial. Benson Ford monthly statistics (Acc. 922, "monthly statistics Highland Park 1909–1919", per THF research guide). |
| Q4 | What does "each operation is performed in 7 minutes and 36 seconds" mean (S001 p.142)? It equals neither the interval (96 s) nor a plausible per-station dwell on a 300-ft line with 45 stations. | A careful re-read of the Engineering Magazine version. Possibly the time a chassis takes to pass one *gang's* travel zone (7.6 min × 6 ft/min ≈ 46 ft). If so, stations overlap. Ask the chassis-table extraction agent to look at it. |
| Q5 | Line speed on the record day (6 ft/min is physically too slow for 404 per line) | Engineering Magazine serial (spring 1914 instalments may give the April speed). Photo measurement of pitch in April 1914 photos. |
| Q6 | Is S001's "per day" one shift or two? Were chassis lines on two shifts in April 1914? | S001 p.60 says car assemblers worked two shifts in March 1914. Need Ford employment / shift records (Benson Ford), or Nevins (1954) ch. on Highland Park. |
| Q7 | THF photo 123091 "1,000 chassis = one shift's output, Aug 1913" vs S001 238 per day | THF curator, original negative caption (neg. 833-…). Benson Ford monthly statistics. |
| Q8 | Normal-day labour figure for April 1914 (not record day) | Benson Ford payroll and production records. The Engineering Magazine. |
| Q9 | Date of the 14-man, 5-min magneto regime | Engineering Magazine serial (the magneto chapter predates the chassis chapter). Klann reminiscences (Benson Ford oral histories) cited by Hounshell. |
| Q10 | Annual / fiscal-year production and the HP vs branch split for 1913–14 | Nevins & Hill, *Ford: Expansion and Challenge* (1957) appendix. Acc. 922. |
| Q11 | Nevins 1954 and Sorensen 1956 wording | **Not checked.** Archive.org copies are lending-only (fordtimesmancomp0000nevi, myfortyyearswith0000sore). The DLI copy (in.ernet.dli.2015.547601) has unusable OCR. A library copy is needed. |
| Q12 | Britannica wording | **Not checked** (403 on fetch). |
| Q13 | Wikipedia citations | **Not checked** (pointer only; low value given the above). |

---

## 7. Proposed additions to sources.md

Merged into docs/sources.md on 2026-12-08; ids there are authoritative.

Old → new ids (the table rows below already carry the new ids; S105, S108, S111, S113 were duplicates and merged into existing entries):

| Old | New |
|---|---|
| S101 | S120 |
| S102 | S121 |
| S103 | S122 |
| S104 | S123 |
| S105 | S012 |
| S106 | S124 |
| S107 | S125 |
| S108 | S102 |
| S109 | S126 |
| S110 | S127 |
| S111 | S106 |
| S112 | S128 |
| S113 | S105 |
| S115 (stray cite in Q1) | S127 |


Existing ids reused: S001, S010, S011, S012, S013, S014, S015. Suggested new ids:

| Id | Source | Rights | URL / location | Use |
|---|---|---|---|---|
| S120 | Ford, H. with Crowther, S., *My Life and Work* (1922), ch. V "Getting into Production" | Public domain (US, pub. 1922) | https://www.gutenberg.org/ebooks/7213 | Ford's own restatement: 12 h 28 → 5 h 50 → 1 h 33 (labour); magneto 20 → 13:10 → 7 → 5; 6 ft/min; 45 operations; contains the engine "5 h 56" error. Confidence: high for transcription, medium as history (memoir). |
| S121 | The Henry Ford, K-12 Research Guide: Assembly Line | © The Henry Ford; cite only | https://askus.thehenryford.org/K12/faq/433848 | Repeats "every 93 minutes" (interval misreading). Low as evidence. |
| S122 | The Henry Ford, artifact 156416 / THF91628, "Ford Model T Assembly Line at the Highland Park Plant, 1915" (object 84.1.1660.P.833.987) | Photo: reference only (rights not confirmed) | https://www.thehenryford.org/collections/explore/artifact/156416?AssetId=THF91628 | "a bit more than one and a half man-hours". Also a candidate reference photo. |
| S123 | The Henry Ford, artifact 123091, "1,000 Ford Model T Chassis, One Shift's Output, outside the Highland Park Plant, 1913" (object 84.1.1660.P.O.716; sister record 152166) | Photo: reference only | https://www.thehenryford.org/collections/explore/artifact/123091 | Conflicting output claim for Aug 1913. Also a reference photo for slice 5. |
| S012 | Ford Motor Co. press release "Game Changer: Ford Celebrates 100 Years of the Moving Assembly Line", 24 Sep 2013 (feature version dated 12 Sep 2013) | © Ford; cite only | original media.ford.com URL now redirects; archived mirror: https://ophelia.sdsu.edu:8443/ford/09-29-2013/news-center/press-releases-detail/ford-celebrates-100-years-of-moving-assembly-line.html | Same item as S012. Proposes to record the working URL and date under S012 rather than a new id. |
| S124 | Ford Motor Co., heritage page "The Moving Assembly Line Debuted at the Highland Park Plant" (c. 2008) | © Ford; cite only | mirror: https://ophelia.sdsu.edu:8443/ford/10-21-2008/about-ford/heritage/places/highlandpark/663-highland-park.html | Origin of the "5 h 50 min on the 140-man line" conflation. |
| S125 | History.com, "Ford's assembly line starts rolling" (This Day in History, 1 Dec; pub. 2009, upd. 2025) | © A&E; cite only | https://www.history.com/this-day-in-history/december-1/fords-assembly-line-starts-rolling | Companion to S013 (the 7 Oct page). |
| S102 | Weber, A., "The Moving Assembly Line Turns 100", *Assembly Magazine*, 1 Oct 2013 | © BNP Media; cite only | https://www.assemblymag.com/articles/91581-the-moving-assembly-line-turns-100 | Popular synthesis of Hounshell/Nevins; record → "per shift" drift. |
| S126 | The Henry Ford, Research Guide "Ford Motor Company Production Statistics" | © THF; cite only | https://askus.thehenryford.org/researchguides/faq/375607 | Annual US production (cites Nevins & Hill); points to Acc. 922. |
| S127 | Benson Ford Research Center, Acc. 922 "Model T Production and Sales Reports Records" (incl. monthly statistics, Highland Park 1909–1919) | Archival; access on site or by request; rights per THF | via THF research guide (S126) | **Would settle Q1–Q3, Q7, Q8, Q10.** Not consulted. |
| S106 | Arnold, H. L., "Ford Methods and the Ford Shops" serial, *The Engineering Magazine* (New York), 1914 instalments | Public domain (US, pub. 1914) | HathiTrust / archive.org (*Engineering Magazine* vols. 47–48, 1914); not yet located | Original text of S001; would settle the typos (Q1, Q2, Q4, Q5, Q9). **High priority, free.** |
| S128 | Ford Motor Co., "TBT" post, 14 Aug 2025 | © Ford; cite only | https://www.at.ford.com/us/en/home/news-media/news/2025/8/tbt-08-14.html | Source of "less than two hours". Low value. |
| S105 | Yahoo Autos, "Ford's Assembly Line Turns 100: How It Really Put the World on Wheels" (2013) | © publisher; cite only | https://autos.yahoo.com/fords-assembly-line-turns-100-182000489.html (403 to automated fetch) | Only known source of "2.3 hours" (snippet). Low value. |
| (S014 locators) | Hounshell 1984 | © JHU Press; cite, do not copy | archive.org lending: fromamericansyst0000houn | Add locators: magneto p.248; transmission cover p.248; engine p.249; chassis pp.254–255; front axle p.256. I read the excerpts in an online copy of doubtful legitimacy. **Verify against a library copy before citing in the site.** |

Not added (not checked): Nevins 1954 (S015), Sorensen 1956, Britannica, Wikipedia.

---

## 8. Method log

- S001: grep of `S001_pages.txt`; page images read for leaves 126, 135, 137–139, 158–160, 162,
  163, 165, 167, 168, 170, 172–174.
- Ford & Crowther: full Gutenberg text (#7213) downloaded to the scratchpad and searched.
- Web: WebSearch/WebFetch for THF, Ford, History.com, Assembly Magazine, Willamette. One
  Firecrawl search plus one Firecrawl scrape (billed) to reach a Hounshell excerpt, after
  archive.org inside-search returned 403 and the Google Books API returned 429.
