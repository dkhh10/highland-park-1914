# Sources ledger (seed; the historian agent owns and extends this)

Each entry: id, title, author/publisher, year, rights status, where to get it,
what it is good for, confidence. Parameters in the sim reference these ids.

## Primary

- **S001 Arnold, H. L. and Faurote, F. L., "Ford Methods and the Ford Shops" (1915).**
  Public domain. The most detailed contemporary record of Highland Park: operations,
  times, staffing, diagrams and photographs. Main source for operation-level inputs.
  Local copy at `docs/reference/S001/`. Internet Archive item `fordmethodsandf00faurgoog`
  (Google scan: low-resolution halftones, poor OCR, fold-out plans cut off); printed page =
  leaf - 23 for the body text (verified on leaves 40, 42, 83, 132-139, 147, 159, 163,
  300-302, 307-309; front matter uses roman numerals, e.g. leaf 15 = p.vi). Better copy
  reported at HathiTrust `mdp.39015002059551` (1919 printing, University of Michigan, full
  view, public domain; record https://catalog.hathitrust.org/Record/002027947; Google Books
  `9_ggAAAAMAAJ`); manual download needed; its fold-out plans have not been compared with the
  Google scan. The complete February 1914 ground plan is available instead from S106 (v.47 p.20). Confidence: high (primary, contemporary), with known typos (see D001).
- **S002 The Henry Ford, Benson Ford Research Center.** Photographs of Highland Park
  1913 to 1914 (magneto line, chassis line, machine shops). Reference only unless rights
  confirmed.
- **S003 Ford Motor Company plant engineering photographs collection, ca. 1912 to 1927**
  (The Henry Ford). Interior views, shops, shipping room.
- **S004 National Register of Historic Places / National Historic Landmark nomination,
  Highland Park Ford Plant (NRIS 73000961)**, and Historic American Engineering Record
  documentation (Library of Congress, HAER). Buildings, dates, architecture.
- **S005 1917 Highland Park factory plan postcard (R. E. Noble), University of Windsor
  SWODA collection, public domain.** Site layout and building footprints.

## Secondary (for targets and cross-checks; flag conflicts)

- **S010 The Henry Ford, "Ford Methods and the Ford Shops" article.** Staged rollout:
  magnetos around April 1913, then engines and transmissions, chassis from August 1913;
  three continuous lines by early 1914, "every 93 minutes" vs 12.5 hours.
- **S011 The Henry Ford, artifact THF115822.** Three parallel chassis lines by April
  1914; more than 1,200 chassis in eight hours.
- **S012 Ford Media, 100th anniversary of the moving assembly line (2013).** 7 Oct 1913
  rope-and-winch line; final assembly man-hours from over 12 to under 3; endless chain
  in January 1914. Working archived URL (original media.ford.com URL now redirects): press
  release "Game Changer: Ford Celebrates 100 Years of the Moving Assembly Line", 24 Sep 2013
  (feature version 12 Sep 2013), https://ophelia.sdsu.edu:8443/ford/09-29-2013/news-center/press-releases-detail/ford-celebrates-100-years-of-moving-assembly-line.html
  Copyright Ford; cite only.
- **S013 History.com.** Magneto split into 29 operations; 20 to 13 to 5 minutes.
- **S014 Hounshell, D. A., "From the American System to Mass Production, 1800-1932"
  (1984).** Standard academic history with detailed Highland Park chapter. Copyrighted;
  cite, do not copy. Archive.org lending copy: `fromamericansyst0000houn`. Page locators:
  magneto p.248; transmission cover p.248; engine p.249; chassis pp.254-255; front axle
  p.256. WARNING: these locators were read from excerpts in an unverified online copy of
  doubtful legitimacy; check them against a library copy before citing in the site.
- **S015 Nevins, A., "Ford: The Times, the Man, the Company" (1954).** Copyright status
  to check.

## Known conflict (D001)

See D001 in `docs/decisions.md`.

## Added in Phase 0: secondary and cross-check

- **S101 Weber, Austin, "Assembly Then & Now: The Man Behind the Moving Assembly Line,"
  ASSEMBLY Magazine, 1 Feb 2003.** Copyrighted; cite and paraphrase only.
  https://www.assemblymag.com/articles/82847-assembly-then-now-the-man-behind-the-moving-assembly-line
  Good for: secondary details (parts bins under line, pipe frame, 18-36 in pass distance,
  Sorensen). Confidence: low-medium (no footnotes).
- **S102 Weber, Austin, "The Moving Assembly Line Turns 100," ASSEMBLY Magazine, 1 Oct 2013
  (BNP Media).** Copyrighted; cite only. https://www.assemblymag.com/articles/91581-the-moving-assembly-line-turns-100
  Good for: cross-check only; popular synthesis of Hounshell/Nevins; shows the record to
  "per shift" drift. Confidence: low.
- **S103 The Henry Ford, photograph THF96001, "Magneto Assembly at the Ford Highland Park
  Plant, 1913"** (object ID 84.1.1660.P.833.167, gift of Ford Motor Company, dated April
  1913; also listed as 355174 in S307). Rights: no specific statement on the page; general
  THF copyright policy applies. Reference only, do not ship.
  https://www.thehenryford.org/collections/explore/artifact/31264?AssetId=THF96001
  Good for: 1913 line appearance, matched-camera render. Confidence: not stated.
- **S104 The Henry Ford, photograph THF32082 (magneto line, 1913),** used in "Pic of the
  Month", Sept 2013 (archived copy:
  https://ophelia.sdsu.edu:8443/henryford_org/03-23-2014/exhibits/pic/2013/13_september.asp.html).
  Rights: "Copyright 2014 The Henry Ford". Reference only. Same text as S010. Confidence: not stated.
- **S105 Yahoo Autos, "Ford's Assembly Line Turns 100: How It Really Put the World on
  Wheels" (2013).** Copyrighted (publisher); cite only.
  https://autos.yahoo.com/fords-assembly-line-turns-100-182000489.html (HTTP 403 to automated
  fetch; content known only from search-engine snippets). Good for: only known source of the
  "15 minutes" reading (magneto report) and the "2.3 hours" figure (D001 report).
  Confidence: low.
- **S106 Arnold, H. L., "Ford Methods and the Ford Shops," serial in The Engineering Magazine
  (New York), 1914-1915 (vols. 47-49; later Industrial Management; Faurote continues in
  v.48-49).** Public domain (US, pub. 1914). Located 2026-12-08 at HathiTrust. v.47 (Apr-Sep
  1914; chapters I-V, Apr-Aug 1914): `mdp.39015011400986` (University of Michigan; also
  `umn.31951d00131835a`, `njp.32101049911546`), catalog record
  https://catalog.hathitrust.org/Record/000553694 ; Google Books `Re_NAAAAMAAJ` (Michigan),
  `t7tMAAAAYAAJ` (Princeton). v.48 (Oct 1914-Mar 1915): `mdp.39015011400994`,
  `njp.32101049911553`; Google Books `WfDNAAAAMAAJ`, `OLtMAAAAYAAJ`. v.49 (Apr-Sep 1915):
  `mdp.39015012357193`, `njp.32101049911561`; Google Books `i_HNAAAAMAAJ`, `FblMAAAAYAAJ`.
  This is the original printing of the S001 text and plates (S001's chassis-plan figure on
  leaf 163 / p.140 is credited "The Engineering Magazine"); S001 is a close reprint, so the
  magazine dates each S001 passage by issue month (S001 p.103 = Jul 1914 p.512; p.111 = Jul 1914
  p.519; pp.136-142 = Aug 1914 pp.672-679) but repeats the same doubtful numbers and does not
  settle the D001 typos. It also holds material not in S001: May 1914 pp.202-203 (time records,
  "at the time of this writing, March 9, 1914") and the complete Feb. 1914 ground plan on p.20.
  Verification level: v.47 read through HathiTrust OCR only (some two-column pages merged out of
  order; quotes flagged in `docs/research/periodicals.md`); v.48 and v.49 not read. Page image
  obtained 2026-12-08: April 1914 p.20 ground-floor plan (HathiTrust seq 38) as
  `docs/reference/architecture/EM1914-04_p020_ground_plan_feb1914.jpg`; more page images of
  v.47 are being downloaded to `docs/reference/periodicals/engineering-magazine/raw/`. Good
  for: dating S001 passages, the full ground plan, time records absent from S001. Confidence:
  high (primary, contemporary). (Merges proposals S203 architecture, S111 d001, S309 photo
  index, S140 and S141 periodicals.)
- **S107 U.S. National Archives, NAID 1633486, 306-PSE-73-1534, "Photograph of Workers on the
  First Moving Assembly Line" (1913); exhibit image "Workers on the first moving assembly line
  put together magnetos and flywheels for 1913 Ford autos".** Use unrestricted per NARA
  catalog; public domain, may ship (photo index). https://catalog.archives.gov/id/1633486 ;
  exhibit page https://www.archives.gov/exhibits/twww/assets/html/4.6.html (HTTP 404 on
  2026-12-08). Possibly the same image as S103 (to be checked). Reference photo R001.
  Confidence: not stated. (Merges photo index S301.)
- **S120 Ford, H. with Crowther, S., "My Life and Work" (1922), ch. V "Getting into
  Production."** Public domain (US, pub. 1922). https://www.gutenberg.org/ebooks/7213
  Good for: Ford's own restatement: 12 h 28 to 5 h 50 to 1 h 33 (labour); magneto 20 to 13:10
  to 7 to 5; 6 ft/min; 45 operations; contains the engine "5 h 56" error. Confidence: high for
  transcription, medium as history (memoir).
- **S121 The Henry Ford, K-12 Research Guide: Assembly Line.** (c) The Henry Ford; cite only.
  https://askus.thehenryford.org/K12/faq/433848 Good for: repeats "every 93 minutes"
  (interval misreading). Confidence: low as evidence.
- **S122 The Henry Ford, artifact 156416 / THF91628, "Ford Model T Assembly Line at the
  Highland Park Plant, 1915"** (object 84.1.1660.P.833.987). Photo: reference only (rights not
  confirmed). https://www.thehenryford.org/collections/explore/artifact/156416?AssetId=THF91628
  Good for: "a bit more than one and a half man-hours"; candidate reference photo.
  Confidence: not stated.
- **S123 The Henry Ford, artifact 123091, "1,000 Ford Model T Chassis, One Shift's Output,
  outside the Highland Park Plant, 1913"** (object 84.1.1660.P.O.716; sister record 152166;
  also listed in S307). Photo: reference only. https://www.thehenryford.org/collections/explore/artifact/123091
  Good for: conflicting output claim for Aug 1913; reference photo for slice 5.
  Confidence: not stated.
- **S124 Ford Motor Co., heritage page "The Moving Assembly Line Debuted at the Highland Park
  Plant" (c. 2008).** (c) Ford; cite only. Mirror:
  https://ophelia.sdsu.edu:8443/ford/10-21-2008/about-ford/heritage/places/highlandpark/663-highland-park.html
  Good for: origin of the "5 h 50 min on the 140-man line" conflation. Confidence: not stated.
- **S125 History.com, "Ford's assembly line starts rolling" (This Day in History, 1 Dec;
  published 2009, updated 2025).** (c) A&E; cite only.
  https://www.history.com/this-day-in-history/december-1/fords-assembly-line-starts-rolling
  Good for: companion to S013 (the 7 Oct page). Confidence: not stated.
- **S126 The Henry Ford, Research Guide "Ford Motor Company Production Statistics."**
  (c) The Henry Ford; cite only. https://askus.thehenryford.org/researchguides/faq/375607
  Good for: annual US production (cites Nevins & Hill); points to Acc. 922 (S127).
  Confidence: not stated.
- **S128 Ford Motor Co., "TBT" post, 14 Aug 2025.** (c) Ford; cite only.
  https://www.at.ford.com/us/en/home/news-media/news/2025/8/tbt-08-14.html
  Good for: source of "less than two hours". Confidence: low value.

## Architecture and site

- **S201 NRHP/NHL nomination, Highland Park Ford Plant, R. J. Christian (AASLH), May 1977,
  text (20 pp.); the text portion of S004.** NPS federal record; quote with citation.
  https://npgallery.nps.gov/NRHP/GetAsset/NHLS/73000961_text Good for: building names (H, W,
  X, Y, Z, AA), sizes (H 75x760; W/X 60x840; craneways 40x800), dates, 1914 floor use of
  Factory H. Confidence: not stated.
- **S202 NHL nomination photographs, 1977 (16 pp.).** NPS record; photos by AASLH for the
  Historic Sites Survey; reference only until rights confirmed.
  https://npgallery.nps.gov/GetAsset/876d3138-2bb6-418f-9574-3c67f29f355c Good for:
  surviving fabric of Factory H, W, X, craneway WX. Confidence: not stated.
- **S204 Toledo Lucas County Public Library, "Ford Motor Company, Highland Park, Michigan
  (approximately 1915)."** Rights: "No Copyright - United States".
  https://dp.la/item/99000dba4d6012e456a0eec02bf4d9be Good for: exterior on Woodward.
  Confidence: not stated. (See also S308, same library, Gartner snapshots.)
- **S205 The Henry Ford, Fire Insurance Map of Briggs Mfg. Co. at Ford Highland Park Plant,
  surveyed 23 May 1924.** Reference only.
  https://www.thehenryford.org/collections-and-research/digital-collections/artifact/63975
  Good for: later building outlines (cross-check). Confidence: not stated.
- **S206 Sanborn Map Co., Highland Park, Mich., c. 1915-1921 (existence unconfirmed).**
  Public domain if pre-1929. LoC Sanborn collection (not located). Good for: footprints,
  construction class, storeys. Confidence: not stated.

S005 confirmed: SWODA record node 3266, R. E. Noble 1917, identifier 1559, "Rights: Public
Domain"; it is a pictorial bird's-eye view, not a measured plan. (S203 was merged into S106.)

## Photographs and image collections

- **S302 Library of Congress, Detroit Publishing Company collection:** det.4a23964 (plant
  from Woodward/Manchester), det.4a25683 and det.4a25685 (4 o'clock shift). No known
  restrictions; PD, may ship. https://www.loc.gov/pictures/collection/det/ Confidence: not stated.
- **S303 Library of Congress, Miscellaneous Items in High Demand:** LCCN 2011661021
  (cph.3a20510, chassis line run-off, Ford print 755) and LCCN 2011661047 (cph.3a21293,
  chassis run-off test, Ford print 197). No known restrictions; PD, may ship.
  https://www.loc.gov/pictures/item/2011661021/ , https://www.loc.gov/pictures/item/2011661047/
  Confidence: not stated.
- **S304 NARA online exhibit "Picturing the Century", body drop image (Ford print 917);** same
  photograph as S001 p.151. PD, may ship.
  https://www.archives.gov/exhibits/picturing_the_century/newcent/newcent_img5.html
  Confidence: not stated.
- **S306 Burton, Stocking and Miller, "The City of Detroit, Michigan, 1701-1922" (1922),
  plant photographs.** PD (published 1922). Reference photo R052. URL not stated.
  Confidence: not stated.
- **S307 The Henry Ford, specific items for rights clearance (extends S002):** 355174 /
  THF96001 (magneto line 1913; = S103), 117112 (static magneto assembly c.1913), 123091 /
  123092 (1,000 chassis, Aug 1913; 123091 = S123), 21619 / THF113392 (chassis lined up
  c.1913), 84.1.1660.P.833.99947 (engines installed on chassis line 1913), Google Arts &
  Culture panorama c.1913. Reference only. URL not stated. Confidence: not stated.
- **S308 Toledo Lucas County Public Library (via DPLA), Rudolph Gartner snapshots of the
  plant on Woodward, c.1915.** Rights unclear (publication not shown). Reference only. URL
  not stated (related to S204). Confidence: not stated.
- **S310 Detroit Public Library National Automotive History Collection prints, as published
  in MSU "Making of Modern Michigan" (mmm 3535-3543).** Rights not read (site refused
  automated access). Reference only until checked. URL not stated. Confidence: not stated.
- (S301 merged into S107; S305 merged into S001; S309 merged into S106.)

## Added in Phase 1

Magneto estimate sources (S130-S138; cited by `sim/params/magneto_A.json` and `magneto_B.json`)
and period periodicals (S142-S148). Source reports: `docs/research/magneto_estimates.md`,
`docs/research/periodicals.md`.

- **S130 Ford Motor Company, "Ford Service" (Model T service manual, 1925; copy used labelled
  "1925 Ford Model T Service Manual 2nd Edition", 296 pp.), pars.274-289 (pp.75-79) and
  316-317 (p.84).** Public domain (published 1925; PD in the US since 1 Jan 2021); the scan is a
  third-party upload of the PD original.
  https://www.dezosmanuals.com/wp-content/uploads/2021/06/1925-Ford-Model-T-Servcice-Manual-2nd-Edition.pdf
  Good for: assembly sequence, polarity, magnet tester, clamp height gauge. Confidence: high for
  service practice, low as evidence of 1913 factory practice.
- **S131 Pagé, Victor W., "The Model T Ford Car, Its Construction, Operation and Repair"
  (Norman W. Henley, 1915).** Public domain (1915). archive.org `modeltfordcarits00pagrich`,
  https://archive.org/details/modeltfordcarits00pagrich . Good for: magneto construction pp.80-81
  (Figs.20-21), p.179-180 (Fig.55, brace "T" for the magnet retaining screws), pp.256-258
  (repairing the magneto: cap screw and bronze screw per magnet, 1/32 in), pp.266-267 (triple-gear
  pins on the flywheel). Confidence: not stated (OCR read; page images not checked).
- **S132 Good, Alfred A. (formerly Director, Ford Motor Company's Service School), "Ford Car,
  Truck and Tractor Repair" (McGraw-Hill, 1922).** Public domain (1922; marked Public Domain Mark
  1.0). archive.org `FordRepair1922`, https://archive.org/details/FordRepair1922 . Good for: p.36
  (flywheel and clearances), p.52 (Q&A: magneto parts list, brass for non-magnetic ends, order of
  magnets "in the boxes"), p.149 (polarity). Confidence: not stated (OCR read; page numbers from
  running heads).
- **S133 MTM-1 (Methods-Time Measurement) data card: Maynard, H. B., Stegemerten, G. J. and
  Schwab, J. L., "Methods-Time Measurement" (McGraw-Hill, 1948), and the MTM Association data
  card.** Copyrighted; numeric values cited as facts, no text copied. Location: not stated.
  Good for: element times in `docs/research/magneto_estimates.md` sec.3.1 (not re-checked against
  a printed copy in that run). Confidence: not stated.
- **S134 Lang's Old Car Parts, online catalogue item pages 3252, 3254EU, 3254U, 3255U, 3257,
  3269DU, 3276, 3277, 3278.** Commercial, copyrighted; facts only. e.g.
  https://www.modeltford.com/item/3254EU.aspx (retrieved 2026-12-08). Good for: per-car
  quantities and year ranges of magneto parts. Confidence: medium (dealer data, reflects club
  knowledge, no primary citation). Added 2026-12-09: the print catalogue
  (https://cdn.modeltford.com/uploads/catalog/catalog.pdf, catalogue pp.79-82, text layer)
  has a "Mag rings" identification chart that gives magnet thickness 5/8 in for the 1912-14
  coil ring 3250B2. It lists "3276 Magnet set ... 16 per set, 5/8" thick, 1909-14", "3269CU
  Flywheel ... for cars without starter ... 1911-19" and "3268 Flywheel ring gear, mounts to
  flywheel using magnet clamp screws ... 1919-27". It gives no flywheel outside diameter,
  magnet bolt circle or flywheel weight.
- **S135 Ford drawing T-701-C, flywheel (partial), reproduced as Fig.4 in "The Model T Ford
  Ignition System & Spark Timing" (undated article, fordmodelt.net).**
  https://www.fordmodelt.net/downloads/Model%20T%20Ignition.pdf ; drawing credited "From the
  Research Center collection of the Henry Ford Museum & Greenfield Village". Rights: article
  copyrighted, drawing held by The Henry Ford; reference only. What it is: a cropped, undated
  reproduction of the same Ford drawing number as S311 (T-701-C, flywheel), showing the later
  ring-gear-era part. Correction 2026-12-10 (D023): the 16 in outside diameter scaled from this
  crop on 2026-12-08 (magneto_estimates.md; `magneto.A.flywheel.diameter` until D023) was a
  misreading: the printed outside diameter on the full record print (S311) is 14.625-14.635 in
  finish; the 16 in was most likely a misreading of the drawing, which carries "16 holes" (D023
  wording). Not to be used for dimensions; use S311. Confidence: low (superseded as a dimension
  source).
- **S311 Ford Motor Company, factory drawing "Flywheel", part T-701-C, record print, latest
  change 20 January 1927.** The Henry Ford, Ford Motor Company Part Drawing Collection, object
  ID 86.1.1701.T.701.C.01201927 (record https://www.thehenryford.org/collections/explore/artifact/463921;
  images thf400155, thf400156, thf400157). Read at full resolution by the chief architect on
  2026-12-10 after the owner approved the download (D023); local copy under
  `docs/reference/restricted/` (git-ignored, not in the repository). Rights: "From the
  Collections of The Henry Ford. Gift of Ford Motor Company."; public-domain status
  unconfirmed: reference only, never shipped. Good for: flywheel outside diameter, section view
  "14.640 / 14.655 dia. rough turn", "14.625 / 14.635 dia. finish" (used: 14.63 in,
  `magneto.A.flywheel.diameter`); ring-gear seat "13.435 / 13.437 dia. finish" (a post-1919
  feature); 16 holes on "7 R." at 22 deg 30 min; "weight after machining 36 lbs. approx."
  (agrees with S001 p.277, 35 lb). Limits (D023): the print is the 1927 part; suppliers list a
  separate non-starter flywheel for 1911-1919 and no source found says its outside diameter
  differed; weight and hole count agree with the 1913 sources, but identity of the 1913
  diameter is inferred, not shown. Confidence: high for the printed dimensions of the 1927
  part; medium as the 1913/14 value (range 14.5-16 in).
- **S136 McCalley, Bruce, "Model T Ford Encyclopedia," MTFCA, page "1914" (comprehensive).**
  Copyrighted; cite and paraphrase. Archived
  https://web.archive.org/web/2002/http://www.mtfca.com:80/encyclo/1914H.htm . Good for: magnets
  3/4 in thick from engine 572,437, 4 Sep 1914. Confidence: medium.
- **S137 MTFCA forum thread "Weight of fully assembled flywheel?" / "Some Transmission Parts
  Weights."** Copyrighted. https://mtfca.com/phpBB3/viewtopic.php?p=87114 . Not retrieved (HTTP
  403); content known only from a search-engine summary. Confidence: low.
- **S138 The Henry Ford, "Static Assembly of Magnetos in the Ford Motor Company Highland Park
  Plant, circa 1913," object 00.1334.74.05371, THF135160, Spooner & Wells print no. 05371.**
  Rights: "From the Collections of The Henry Ford. Gift of Ford Motor Company."; no licence;
  reference only, do not ship. https://www.thehenryford.org/collections/explore/artifact/446664
  Good for: static (pre-line) magneto assembly. Confidence: not stated. (Probably the same image
  as photo-index L02, artifact 117112, which has the same title; see S307.)
- **S142 Colvin, F. H., "Building an Automobile Every 40 Seconds," American Machinist v.38
  no.19, 8 May 1913, pp.757-762.** Public domain.
  https://archive.org/details/sim_american-machinist_january-2-june-26-1913_38 (leaves 884-889).
  Good for: shifts and hours early 1913; stationary gang method; parts kitting in 50-car lots.
  Confidence: high (eyewitness, dated).
- **S143 Colvin, F. H., "Special Machines for Auto Small Parts," American Machinist v.39 no.11,
  11 Sep 1913, pp.439-443, incl. Fig. 11 photograph of stationary chassis assembly (p.442).**
  Public domain; the photograph may be shipped.
  https://archive.org/details/sim_american-machinist_july-3-december-25-1913_39 (leaves 456-460).
  Local page image: `docs/reference/periodicals/american-machinist/AM1913-09-11_p442_fig11_stationary-chassis-assembly.png`
  (photo index). Confidence: high.
- **S144 Colvin, F. H., "Methods Employed in Making the Ford Magneto," American Machinist v.39
  no.8, 21 Aug 1913, pp.311-316.** Public domain. Same Internet Archive item as S143 (leaves
  316-321). Good for: magnet and coil making, field assembly, test rigs (slice 1 props).
  Confidence: high. Added 2026-12-09 (read on the page images n318-n319 = pp.313-314; local
  copies in `docs/reference/periodicals/american-machinist/AM1913-08-21_p313_*` and `_p314_*`):
  p.311 synopsis "16 permanent magnets which revolve with the flywheel" (OCR only); p.313, after
  charging the magnets "are then placed in trays ... in their proper position with regard to the
  polarity of the magnets, each tray holding a set of magnets for one motor. The magnets are kept
  in this position until they are assembled on the flywheel"; p.313-314, field coils assembled
  "in the assembling blocks A ... and the nuts screwed on by means of the bit-brace nut wrenches
  as shown at C" (Fig. 8, two bit braces on the bench). Photographs Figs. 8 and 11 are photo
  index R119 and R120 (PD-ship).
- **S145 Colvin, F. H., Ford machining series, American Machinist v.38-39 (May-Sep 1913):**
  cylinders (22 May), crankshafts and rods (26 Jun), camshafts (3 Jul), crank cases and
  transmission covers (10 Jul), transmissions (17 Jul), milling and grinding (Aug). Public
  domain. Same two Internet Archive items as S142 and S143. Good for: slice 3-4 machines.
  Confidence: high.
- **S146 American Machinist v.40 no.3, 15 Jan 1914, p.125, editorial "Distributing $10,000,000
  Profits to Workers."** Public domain.
  https://archive.org/details/sim_american-machinist_january-1-june-25-1914_40 (leaf 128). Good
  for: announcement of three 8-hour shifts. Confidence: high (as an announcement only).
- **S147 Ford Motor Co., "Ford Factory Facts" (1915).** Public domain (US). HathiTrust
  `mdp.39015071538675`, https://catalog.hathitrust.org/Record/003138476 . Not read. Good for: not
  assessed (expected: plant facts and figures for 1915). Confidence: not stated. (A 1912 edition
  was not found.)
- **S148 The Iron Age v.93 no.2, 8 Jan 1914, editorial "The Ford Profit Distribution," p.150.**
  Public domain. https://archive.org/details/sim_chiltons-iron-age_1914-01-08_93_2 . Good for: two
  9-hour shifts before January 1914, three 8-hour shifts announced. Confidence: medium (editorial
  summary of a company statement; OCR only). Lead: Iron Age 1 Jan 1914 article on the Ford
  October 1913 labour system (`sim_chiltons-iron-age_1914-01-01_93_1`), not read.

Added 2026-12-09 (magneto input re-examination, `docs/research/magneto_inputs_review.md`):

- **S149 Harris, C. E., "Improved Methods and Facilities for Packing Broilers," USDA Agricultural
  Marketing Service, Marketing Research Report No. 1143 (May 1986), pp.22-26: reproduction of the
  "Methods-Time Measurement MTM-1 Application Data" card (MTMA 101) with the supplementary MTM
  data (crank table, position table).** archive.org `improvedmethodsf1143harr`,
  https://archive.org/details/improvedmethodsf1143harr (PDF p.32 holds Table IX body motions,
  Table X simultaneous motions and Supplementary Table 2 crank). Rights: the report is a US
  government work (public domain); the card it reproduces carries the notice "Copyrighted by the
  MTM Association for Standards and Research. No reprint permission without written consent",
  so numeric values are cited as facts and the card is not copied. Good for: checking every MTM-1
  unit value used in `docs/research/magneto_estimates.md`, the weight-allowance rows, crank and
  side-step values, and the simultaneous-motion rules. Read on the page images (2026-12-09).
  Confidence: high (printed card, legible).
- **S150 King Saud University (faculty course material), "Table 4 (a)-(k): Normal Time Values for
  MTM-1" (undated PDF, 9 pp.).**
  https://faculty.ksu.edu.sa/sites/default/files/normal_time_values_for_mtm.pdf . Copyrighted
  course material reproducing the standard MTM-1 values; cite values only. Used as a second,
  independent check of S149 for Reach, Move (with weight allowance), Grasp, Position, Release,
  Turn, Apply Pressure, Eye and Body motions. Text layer read (2026-12-09). Confidence: medium
  (secondary reproduction; agrees with S149 on every value checked).
- **S151 Ford Motor Company, "Price List of Parts" for the Model T (dealer parts lists), editions
  "In effect August 1, 1909" (with instruction book), September 1912 ("Fifth Edition"), "Prices in
  effect January 1, 1913", "Prices in effect October 1, 1913", "Prices in effect April 1, 1914",
  February 1915.** 1909: archive.org `ford-price-list-model-t-1909` (file 1909plaug.pdf, PDF p.10).
  1912-1915: Cimorelli Model T Digital Library, https://www.cimorelli.com/mtdl/1912/1912plsep.pdf ,
  .../1913/1913pljan.pdf , .../1913/1913ploct.pdf , .../1914/1914plapr.pdf ,
  .../1915/1915plfeb.pdf (image-only scans). Rights: Ford publications before 1931, US public
  domain (PD-ship). Magneto sections read on the page images (Sept 1912 printed p.25 and April 1914
  printed p.22 checked by the historian; the others by a research agent, 2026-12-09). Good for:
  magneto parts and counts per car by date; "3258/3259 Magnet clamp screw wire" (48 1/2 in and
  30 in, 1 per car) listed in 1909 and Sept 1912 and absent from January 1913 on; "3254 Magnet
  bolt ... 3/8 x 1 1/2 ... 16"; "3277B Magnet clamp 1913-14"; "3269C Fly wheel ... Used on cars
  over 20500". No flywheel dimensions. Confidence: high for what is listed; absence of a part is
  medium evidence (the lists omit some wires, e.g. for the transmission driving-plate screws).
- **S152 Ford Motor Company, "Ford Manual for Owners and Operators of Ford Cars" (1914).**
  archive.org `ford-manual-1914` (text file 1914owners_djvu.txt), Answer No. 84, printed
  pp.55-56. Rights: US public domain (1914). Quote: "To take out the old magnets, simply remove the
  cap screw and bronze screw which holds each in place." (no wire mentioned; the same sentence is
  in Pagé 1915 and 1917, S131 pp.257-258). Read in the text layer by a research agent
  (2026-12-09), not on the page image. Confidence: medium.
- **S153 The Henry Ford, photograph THF135160, "Static Assembly of Magnetos in the Ford Motor
  Company Highland Park Plant, circa 1913"** (object ID 00.1334.74.05371, gift of Ford Motor
  Company), https://www.thehenryford.org/collections/explore/artifact/446664 . Record read
  2026-12-09 (image not downloaded). Rights: no item-specific statement; page credit "From the
  Collections of The Henry Ford"; reference only, do not ship (S002 rule). Good for: the
  catalogue text names no building, floor or department (only "Highland Park Plant"); checked
  for `docs/research/magneto_location.md`. THF96001 (S103, artifact 31264) likewise names no
  location. Confidence: high as a negative result for these two records only.

Added 2026-12-09 (historian work block: slice-1 photo set, magneto stocks, flywheel diameter,
allowances; report `docs/research/magneto_stocks_and_tools.md`):

- **S154 Colvin, F. H., "Special Machines for Making Pistons," American Machinist v.39 no.9,
  28 Aug 1913, pp.349-352 (the second half covers machining the Ford flywheel and the magnet
  supports).** Public domain (US, 1913); figures may be shipped. archive.org
  `sim_american-machinist_july-3-december-25-1913_39` (p.351 = page image n368; p.339 = n356).
  Local page image:
  `docs/reference/periodicals/american-machinist/AM1913-08-28_p351_figs7-8_flywheel-drilling-tapping.jpg`.
  Good for: p.351, read on the page image: "the flywheel of the Ford motor is practically a thin
  cast-iron disk, perhaps 18 in. in diameter, which only requires to be turned, bored, drilled
  and tapped for the magnets"; Figs. 7-8 (16-spindle drilling and tapping heads over bare
  flywheels); p.352 Fig. 9 (three triple-gear shafts pressed into the flywheel; OCR only). Confidence:
  medium for the diameter (an eyewitness engineer's round figure, hedged "perhaps"); high for
  the process description.
- **S155 International Labour Office, "Introduction to Work Study," ed. G. Kanawaty, 4th
  (revised) edition, Geneva 1992 (ISBN 92-2-107108-1), chapter on allowances.** Copyrighted
  (ILO); cite and paraphrase only. Read 2026-12-09 through the archive.org search-inside text of
  the lending copy `introductiontowo0000unse_t8e5` (OCR paragraphs with leaf numbers; page
  images not seen). Leaf 352 (printed page about 332, not checked on the image): personal needs
  allowance, "Common figures applied by many enterprises range from 5 to 7 per cent"; basic
  fatigue allowance, "always a constant ... A common figure is 4 per cent of basic time",
  adequate for seated light work in good conditions. Leaves 396-397: the book's worked example
  adds "5 per cent personal needs allowance". Good for: the constant (personal plus basic
  fatigue) allowance of the chassis worker parameters (D010 d). Confidence: medium (text
  verified, page number inferred). The ILO web page `https://www.ilo.org/media/310396/download`
  is a one-page description only.

Added 2026-12-09 (historian run: flywheel outside diameter, conflict F1; report
`docs/research/flywheel_dimension.md`). Neither source gives a flywheel diameter.

- **S156 Brookes, L. Elliott, "The Automobile Hand Book" (Chicago: F. J. Drake & Co., 1913),
  section "Details of Ford Magneto", printed pp.490-491, Figs. 224-225.** archive.org
  `automobilehandbo00broo`. Public domain (US, 1913). Read in the text layer only (archive.org
  full-text search and djvu text, 2026-12-09); the page image was not seen. OCR, short quote: the
  magnets "are bolted to the forward face of the flywheel"; the coils are "mounted in a circle of
  practically full flywheel diameter". Good for: qualitative geometry. The magnets sit on the
  face of the wheel, and the coil circle is almost as wide as the wheel. No number is given.
  Confidence: medium (OCR clean, image not checked).
- **S157 Ford Motor Company, "Ford News," vol. 3 (1922), article on the sixteen-spindle screw
  driver at the Highland Park plant.** archive.org `FordNews1922` (search hit at scan page index
  112; printed page and issue not identified; image not seen). Public domain (US, 1922;
  archive.org PD mark). Dated 1922, NOT 1913/14. OCR, short quotes: the machine "drives home
  sixteen screws into the starter ring gear in a single operation", placing "the screws on the
  rim of the flywheel directly under the screw drivers"; a separate "eight spindle bolt driver"
  tightens "the bolts which pass through the heel of the magnet into the flywheel". Good for: the
  magnet-clamp screws sit at the rim and the magnet heels sit further in (1922 build, with the
  starter ring gear, which the 1913/14 wheel did not have). No diameter or bolt circle given.
  Confidence: medium for the 1922 arrangement; low as evidence for 1913/14.

Added 2026-12-11 (historian run: State B magneto work content and photographic response; report
`docs/research/magneto_B_work_content.md`):

- **S001 additions (page images read 2026-12-11).** p.102 (leaf 125): "it is common Ford practice
  to drive the assembly in progress by means of a slow-moving chain, and if the components are
  perfectly to gauge, so that all operations can be performed in predetermined times, it is better
  to drive the assembly in progress at a fixed suitable speed by chain, at a uniform rate, than to
  move it on the ways by pushing." p.108 (leaf 131), piston-and-rod job in the magneto line's own
  assembling department (p.111), spring 1914: new-style "Operation 2. ... with screw-driver turn
  pin to position to take screw, turn screw in with brace. Time 10 seconds. Operation 3. Tighten
  screw with open wrench ... Time 10 seconds."; inspector counted in the crew. Good for: 1914 hand
  tool (brace) and separate tightening as same-department practice (analogy only, not magneto).
  p.189 (leaf 212) caption: "All the Ford chain-driven lines use the chain and sprockets of the
  Link Belt Engineering Company, Chicago." and "The speed of each assembling line must be brought
  to suit exactly the work performed on it." (front-axle chapter, 1914, month not established).
  p.112 (leaf 135): the magneto story "will not be told in full at this time": S001 gives no 1914
  magneto operation list, tool, time, fixture, parts presentation or inspection step (whole OCR
  searched for brace, wrench, screw-driver, nut-runner, "by machine").
- **S120 addition.** Ch. V passages read 2026-12-11 in the Project Gutenberg plain text (#7213,
  `https://www.gutenberg.org/cache/epub/7213/pg7213.txt`) through a web-fetch summary, not on a
  page image of the 1922 printing: the magneto job "spread into twenty-nine operations"; the line
  raised eight inches, "this was in 1914"; "Further experimenting with the speed that the work
  should move at" (the attached labour figures are outputs and are not repeated here); and, of the
  chassis line, "The man who places a part does not fasten it--the part may not be fully in place
  until after several operations later. The man who puts in a bolt does not put on the nut; the
  man who puts on the nut does not tighten it." Good for: Ford's stated practice of separating
  placing, starting and tightening (chassis context; analogy for the magneto). Confidence: high for
  the wording (clean e-text), medium as a description of 1914 practice (memoir).
- **S106 note (magneto plates).** July 1914 issue, HathiTrust `mdp.39015011400986` seq 581-583:
  still not held (automated access blocked; not attempted 2026-12-11). The article text on the
  magneto line matches S001 (HathiTrust OCR, earlier run), so only the plates can add evidence:
  under `docs/research/protocol_em_july1914_photos.md` they could settle the chain carrier, the
  flywheel pitch (with at least 4 measurable gaps), the run-down tool in hand, the sides worked and
  the men in view. They cannot give any operation time, operation list or station grouping.
- **S161 Eastman Kodak Co., "The Photography of Colored Objects," Third Edition (Rochester, N.Y.,
  1919); first edition 1909 by C. E. Kenneth Mees ("The Photography of Coloured Objects," Wratten &
  Wainwright, and Tennant & Ward; both 1909 issues listed by the Online Books Page with A. J.
  Newton as associated name, HathiTrust page images; not seen), reprinted 1913, second edition 1916.**
  Read: archive.org `photographyofcol00east`, OCR text
  (`https://archive.org/stream/photographyofcol00east/photographyofcol00east_djvu.txt`) through a
  web-fetch summary, characters 0-100,000 only; page images and figures not seen; the 1909 edition
  (HathiTrust per the Online Books Page) not consulted. Rights: US public domain (published 1909,
  1913, 1919); Mees died 1960, so the text is in copyright in the UK and EU until the end of 2030:
  cite and quote briefly. The scan carries no licence of its own. Good for (ch. II, about
  pp.20-21): ordinary plates have their "maximum of sensitiveness ... in the violet" and see objects
  "only by the blue and violet light which they reflect"; erythrosine orthochromatic plates add "a
  small maximum of sensitiveness in the yellow-green", with "very little sensitiveness indeed to
  the blue-green" and "an absence of sensitiveness to the red"; with blue taken "up to 5,000"
  (Angstrom), green 5,000-6,000 and red above, "the sensitiveness of the ordinary orthochromatic
  plate is distributed in the ratio of 40 parts in the blue, one part in the green, and none in the
  red" (assuming the eye sees the three parts at equal intensity). Fig. 11 gives sensitiveness
  curves of ordinary, orthochromatic and panchromatic plates (not seen). No numeric wavelength
  limits found in the part read. Bears on `world/src/photo1914.params.json`
  `orthochromaticResponse.weights_linearRGB` [0.06, 0.42, 0.52]: the band ratio 40 : 1 : 0
  (about [0.00, 0.02, 0.98] as R, G, B) does **not** support a green weight of 0.42 for an
  unfiltered orthochromatic plate (conflict, see the report §5.1). Confidence: medium (period
  manufacturer's handbook; read through OCR summary; 1919 text, not 1909).
- **S162 Anderson, R. R. and Parrish, J. A., "The optics of human skin," Journal of Investigative
  Dermatology 77(1):13-19 (1981), doi 10.1111/1523-1747.ep12479191, PMID 7252245.** Citation
  verified 2026-12-11 on the Europe PMC record (not open access, "Subscription required"); the
  publisher page (sciencedirect.com) refused automated access (HTTP 403) and was not pursued; the
  abstract describes a review of optical transfer into skin (epidermal chromophores, Kubelka-Munk
  model of the dermis) and gives no reflectance values. Rights: copyrighted (Society for
  Investigative Dermatology / Elsevier); cite and paraphrase only. Good for: candidate source for
  the spectral reflectance of lightly pigmented skin by wavelength; **contents not verified**, so
  not to be cited for any number until read. Confidence: not stated.

Added 2026-12-12 (historian run r09: brace size, trough refilling and "set", workforce origin;
report `docs/research/hist_r09.md`):

- **S001 additions (page images read 2026-12-12).** p.65 (leaf 88): the shortage chaser "notifies
  the 'checkers' who direct the movements of components reported at or below the 3,000 danger
  limit" (plant stores of finished components, early 1914; not a line-side figure). p.68 (leaf 91):
  the checker and counters "count the product into suitable receptacles, to enter the quantity on a
  proper tag, and to wire ... the tag ... to the component receptacle, to serve as a direction for
  delivering the components to the proper department by crane, mono rail or otherwise"; the Form 708
  "Stock Advance Tag" printed on the same page has fields "No. of Boxes" and "No. of Pieces". Good
  for: plant practice of moving components in counted, tagged boxes (early 1914). Says nothing
  about the magneto line's troughs. Negative result: in the whole S001 OCR, 74 lines use "set"/"sets"
  outside "set up"/"setting"; none refers to magneto parts (foundry pattern sets, cutter sets, roller
  sets, etc.). Confidence: high for the quoted text; the negative result rests on noisy OCR (medium).
- **S144 addition (negative).** The complete OCR of the article (pp.311-316, AM v.39 djvu text of
  the archive.org item) was read on 2026-12-12: it covers magnet making, charging, trays, coil
  winding, field assembly, insulating and test rigs, and **does not describe the flywheel assembly
  line** (no parts presentation, trough, replenishment or tool on that line). The "bit-brace nut
  wrenches" passage is about field-coil assembly only. Confidence: high (clean OCR, earlier
  page-image check of pp.313-314).
- **S107 addition (photogrammetric reading, 2026-12-12).** In R001 (NARA 1633486, full 3916 x 2826
  copy) a man in the far row, on wheels that already carry the upright supports, runs down with a
  carpenter's crank brace held upright, right hand on the head, left hand on the sweep handle.
  Measured on the image (pixels at full resolution): head to socket tip about 365 px; the grip
  section between the two crank bends about 135 px; the gripping fist about 100 px along the
  handle; the same man's ear-to-nose profile about 135 px; crank offset (shaft axis to handle) about
  64 px. Scaling by the fist (hand breadth about 3.5-4 in) and the profile (about 4.7-5 in) gives
  about 25-29 px per inch, so **overall length about 13-15 in (0.33-0.38 m)** and a crank offset of
  about 2.2-2.6 in (sweep about 4.5-5 in as seen; the crank plane may be turned from the camera, so
  the true sweep may be larger). Also visible: a geared hand driver with a T-handle and side crank
  standing on a wheel, and an L-shaped rod lying across a wheel. Rights: PD-ship (as S107).
  Confidence: low (one frame, body-part scale references, perspective not modelled); the
  flywheel could not serve as a scale because the wheels near the brace are partly hidden.
- **S107 addition (exposure reading, historian r11, 2026-12-12).** R001 as an image: continuous-tone
  photographic print (no halftone screen in the 3916 x 2826 copy). **Daylight time exposure; no
  positive evidence of flash** (confidence medium). Evidence: light falls from above (cap tops and
  the top faces of the flywheels bright, the rims facing the lens mid-grey); soft shadows, none
  thrown behind figures away from the lens; the far field is brighter than the near field and holds
  detail tens of metres deep (shafting, pulleys, haze); the brace man's hands and the far heads at
  the right end of the row are blurred (exposure of the order of a second or more). No window in
  frame, nothing blown. Proportion 1.39:1 (a 5x7 plate or a crop; cropping not known). No retouching
  identified (cannot be excluded). Also read: both R001 and R108 show the 1913 low line (S001 p.111,
  page image: "this first Ford assembling rail-line was built 8 inches lower than it should have
  been. The correct height for the magneto assembling ... is 35 inches above the floor"), men only on
  the far side, cold-season clothing; dates not separable to the month. Detail and conflicts:
  `docs/research/hist_r11.md` §1, §3.
- **S001 addition (plate exposure readings, historian r11, 2026-12-12).** Read on the intern 300-ppi
  page scans (leaves 40, 130, 132, 133; git-ignored copies under
  `docs/reference/intern_2026-12-08/raw/zip1/`) and the Google scan (leaf 128). All are halftones (a
  screen pattern or moire is visible at 300 ppi; leaf 128 too coarse to resolve it). Rights: PD-ship
  (S001). No retouching or masking identified at this resolution (not excluded). Proportions are of
  the printed frames; for strongly cropped frames the optical centre need not be the frame centre.

  | Plate | Page, leaf | Regime | Evidence in the image | Printed frame | Confidence |
  |---|---|---|---|---|---|
  | R108 | p.19, leaf 40 | flash, short | near man's face lit frontally against a near-black field; steep fall-off along the row; white cloths on the trough bright; of the daylit room only the roof glazing registered; near hand slightly blurred | 1.26:1 | medium |
  | R002 | p.109, leaf 132 | flash | white apron and shirt lit frontally, faces lit, black background, floor box lit; no daylight structure in frame | 0.82:1 portrait, strongly cropped inset | medium-high |
  | R003 | p.110 upper, leaf 133 | flash with open shutter | near and far-row men lit frontally, aprons graded with distance; dark near-side men at right blurred and partly ghosted | 1.87:1, strongly cropped | medium |
  | R004 | p.110 lower, leaf 133 | daylight time exposure, flash not evident | even illumination through depth, light-painted beam grid legible overhead, one man at centre ghosted across the line frame; a dome at top centre possibly lit | 1.90:1, strongly cropped | low-medium |
  | R110 | p.105, leaf 128 | flash | near sleeve and bench parts lit frontally, steep fall-off into a dark background | 1.51:1 | medium |
  | R111 | p.107 upper, leaf 130 | flash | white shirts near the lens lit frontally, steep fall-off; distant multi-pane window band at top right light grey with mullions visible (not blown) | 1.45:1 | medium |
  | R112 | p.107 lower, leaf 130 | flash, short | frontal light on shirts and inspector; undersides of the disc reflector and the overhead girder or duct lit from below; background reduced to small highlights | 1.50:1 | medium-high |

  Also verified on page images in this run: p.112 (leaf 135) "The first fly-wheel magneto moving
  assembling line was installed, ready for work, about May 1, 1913"; captions of R108 (p.19), R002
  (p.109), R003/R004 (p.110), R111/R112 (p.107), R110 (p.105). Detail: `docs/research/hist_r11.md` §3.
- **S163 Meyer, Stephen, "The Degradation of Work Revisited: Workers and Technology in the
  American Auto Industry, 1900-2000", section "Labor under Mass Production: Ford and the Five Dollar
  Day", in "Automobile in American Life and Society" (University of Michigan-Dearborn and Benson Ford
  Research Center), (c) 2004,** http://www.autolife.umd.umich.edu/Labor/L_Overview/L_Overview3.htm
  (read 2026-12-12). Rights: copyrighted; cite and paraphrase only. Good for: "By 1914,
  foreign-born workers, and especially southern and eastern European workers, represented the
  majority of the 14,000 workers in the Highland Park factory"; shares by origin: American-born 29 %,
  Poles 21 %, Russians 16 %, Romanians 6 %, Italians and Sicilians 5 %, Austro-Hungarians 5 %
  (no date within 1914 and no archival citation on the page); quotes the industrial journalist O. J.
  Abell: "Three quarters of the [Ford] employees are of foreign birth" (Abell's original not
  identified or seen). No figure for Black workers. Confidence: medium (leading historian of the
  subject, summary essay without footnotes).
- **S164 Meyer, Stephen, "The Five Dollar Day: Labor Management and Social Control in the Ford
  Motor Company, 1908-1921" (Albany: State University of New York Press, 1981).** Copyrighted. **Not
  read**: known here only from a search-engine excerpt (2026-12-12); a full-text PDF found online is
  not an authorised copy and was not opened. Excerpt, ch. 4: foreign-born workers "came from
  twenty-two different national groups and numbered 9,109 persons, or 71 percent of the
  workforce"; excerpt, ch. 7: "approximately 75 percent of Ford workers were foreign born in 1914,
  only 58 percent were in 1916 and 60 percent were in 1917". Page numbers not verified (another
  work cites Meyer p.83 for nativity figures). Would give the January 1914 nationality table and its
  archival source if read in a library copy. Confidence: low until read (wording from an excerpt).
- **S165 Esch, Elizabeth D., "The Color Line and the Assembly Line: Managing Race in the Ford
  Empire" (University of California Press, 2018), ch. 3 "Out of the Melting Pot and into the Fire:
  African Americans and the Uneven Ford Empire at Home", pp.83-118,** doi 10.1515/9780520960886-006
  (bibliographic data from the Crossref record, read 2026-12-12). Copyrighted. Not read: the
  publisher page refused the automated request (HTTP 405) and was not pursued. Search-engine
  excerpt: "Just fifty African Americans worked in 1916 at Ford's flagship Highland Park plant."
  Page within the chapter and the footnoted source not seen. Good for: an upper bound on Black
  workers before the Great Migration hiring; no 1913/14 figure. Confidence: low-medium (one
  sentence from an excerpt of a peer-reviewed university-press book).
- **S166 "Millers Falls Bit Braces 50 through 134", oldtoolheaven.com (collector's reference,
  undated), https://oldtoolheaven.com/millers-falls/brace/brace2.htm (read 2026-12-12 through a
  web-fetch summary).** Copyrighted web page; facts only. States that "much of this listing has
  been developed from information found in Millers Falls catalogs". Good for: sweeps offered in
  the period: ratchet braces Nos. 130-134 (1912-1935/1915) in 14, 12, 10, 8 and 6 in sweep; Barber
  Improved Ratchet Braces Nos. 120-124 in 14, 12, 10, 8 in (to 1919) and 6 in (1915-1917). Overall
  length is not given for ordinary braces (only for sill borers, e.g. No. 52, 23 in long with 12 in
  sweep, 1914-1931, a long special tool). Confidence: medium (secondary compilation of the maker's
  catalogues; catalogue pages not seen).
- **S167 eBay listing 117528134939, "Stanley No. 923 10" Sweep Bit Brace" (dealer listing, seen
  only as a search-engine excerpt, 2026-12-12).** Commercial, copyrighted. Excerpt: "A TEN-INCH
  SWEEP RATCHETING BIT BRACE, No. 923, by STANLEY ... Length = 14.00 Inches". The listing does not
  date the example. Good for: one measured overall length of a 10 in sweep brace (about 0.36 m,
  without bit). Confidence: low (single modern measurement, undated example).
- **S168 (link only) Foote, C. L., Whatley, W. C. and Wright, G., "Arbitraging a Discriminatory
  Labor Market: Black Workers at the Ford Motor Company, 1918-1947," Journal of Labor Economics
  21(3), 2003,** https://www.journals.uchicago.edu/doi/10.1086/374957 . Copyrighted; not read. Its
  data start in 1918, so it cannot settle 1913/14. Confidence: not stated.

Added 2026-12-12 (historian run r12: flash practice and skin on period plates; report
`docs/research/hist_r12.md`). Quotes under 15 words.

- **S001 addition (photographic method, page images read 2026-12-12).** p.227 (leaf 250),
  commutator chapter, after Operation 1 of case T-4439: "The pictures are flash, actual work, no
  posing." p.104 (leaf 127): the chapter writer speaks of "three weeks of study and
  photograph-taking in preparation of this chapter". Good for: at least the commutator plates of
  S001 were flash exposures of men at real work (1914); the writer took photographs himself. Does
  not say who made each plate, with what lamp, plate or dose, or whether the same holds for the
  magneto plates (R001-R004, R108-R112). Rights: PD-ship. Confidence: high for the wording.
- **S161 addition (ch. VII "Portraiture", pp.60-66, read 2026-12-12 through the archive.org OCR
  text, web-fetch summary, characters 100,000-200,000; page images not seen).** Flesh tints are
  "chiefly of a reddish or yellowish nature" (p.60); "portrait negatives taken upon ordinary
  plates always show more contrast" (p.60); reddish marks on the skin print "too dark when
  photographed by any but red sensitive plates" (p.62); "Sunburned freckles are of course yellow"
  and "appear as black spots" (p.63); remedies are panchromatic plates with K2/K3 filters, more
  exposure, retouching (pp.64-66). Good for: how faces rendered on blue-sensitive plates. 1919
  edition (third); the 1909 text not compared. Confidence: medium.
- **S320 Jones, Bernard E. (ed.), "Cassell's Cyclopaedia of Photography" (London, New York:
  Cassell and Co., 1911).** archive.org `cu31924030707867` (Cornell copy; "no known copyright
  restrictions in the United States"). Read 2026-12-12: entries "Flash Lamp" p.256 (scan n289),
  "Flashlight Photography" pp.257-258 (n292, n293) on the **page images**; "Auxiliary Exposure"
  (between pp.49 and 65) and "Blitz-Pulver" through the OCR text only. Rights: US public domain (1911);
  Jones died 1965, so in copyright in the UK and EU until the end of 2035: cite and quote briefly.
  Good for: professional flash lamps use "longer trays ... the powder being laid in a thin,
  heaped-up line", raised "by a jointed metal rod attached to a stand", with "a screen or cover of
  muslin" on a frame over the tray (p.256-257); several lamps rather than a bigger charge (p.256);
  open flash, "the lens is left open until after the flashlight" (p.257); only the burning time
  counts and other lights may stay on (p.258); light "at least 1 ft. above the level of the
  sitter's head", the higher the better (p.258); for portraits the lamp "on one side of the camera,
  but slightly nearer than the camera to the figure" (p.258); groups: two or more lamps, one much
  nearer, fired together, professionals "synchronise the ignition" electrically (p.258);
  workshops in daytime, naked light kept out of view, e.g. fired "behind a pillar" (p.258).
  Dose table "compiled by J. H. Crabtree" (p.257), conditions "a lens at f/11 and a fairly rapid
  plate" (p.258): distance of main object, room L x B x H, grains of magnesium: 9 ft, 15 x 6 x 10,
  15 gr; 15 ft, 20 x 6 x 10, 30 gr; 25 ft, 30 x 12 x 10, 120 gr; 50 ft, 60 x 20 x 12, 460 gr; 100
  ft, 130 x 60 x 20, 1850 gr (about 4 1/4 oz). British practice; not a Ford or Detroit source.
  Confidence: high (page images).
- **S321 Schriever, J. B. (ed.), "Complete Self-Instructing Library of Practical Photography"
  (Scranton: American School of Art and Photography, 1908-1909), vols. I-X.** Read 2026-12-12
  through the chestofbooks.com transcription (web-fetch summaries; page images not seen; the
  archive.org scans `completeselfinst03schr`, `completeselfinst07schriala` exist and were not
  opened). Rights: US public domain (1909). Good for (paragraph numbers are the book's):
  vol. VI ch. XXVIII ¶482, interiors: flash "one foot higher than the top of the camera" and
  "only a trifle to the side of it"; ¶484: subject about 4 ft, flash to one side, "about twenty
  grains of flash powder", f/8, ordinary plates or film; vol. VI ch. XXX ¶523-524, groups and
  interiors: lamp "on one side of the camera", quite near it, as high as possible, "not closer
  than two feet to the ceiling", diffusing umbrella or screen; ¶530-533 magnesium ribbon (12-15 in
  on one side of the camera, about 5 in on the other; rear "shadow flash" 1/4 to 1/8 of the main;
  not for figures); ¶536-538: figures in view need flash compound; "the larger the interior the
  higher you should place the lamp"; "Commercial Interiors" ¶177 (volume not established):
  factories and machine shops, "As a general rule daylight may be used as the illuminant", arc
  lights may make flash unnecessary; vol. II ¶718-720: ordinary plates see blue, indigo, violet;
  orthochromatic plates also yellow and green but are "still much more sensitive to blue,
  violet"; ¶702: a "Commercial Ortho" plate, "Speed same as 26x." American correspondence course,
  1909. Confidence: medium (transcription, read through summaries).
- **S322 Eastman Kodak Co., "How to Make Good Pictures," Twelfth Edition (Rochester, N.Y., 1922).**
  HathiTrust `uc2.ark:/13960/t20c4tc9v`, read 2026-12-12 through the plain-text copy at
  distantreader.org (web-fetch summary; page numbers inferred from running heads, about pp.79-88).
  Rights: US public domain (published 1922). Good for: flash sheet "requiring about one second to
  consume" (p.79); the light "may be placed anywhere except inside the limits of the picture" and
  need not be behind the camera (p.84); portraits: about 3 ft above the head at 6 ft (p.84);
  large rooms and groups of ten or more: "the No. 2 Cartridge will provide sufficient light with
  stop 16" (p.86-87); in a bright room "the shutter should not be opened until the instant before
  the flash" (p.88); flash sheets by distance and walls (10 ft light walls, one No. 1 sheet; 15 ft
  dark, one No. 3) and by complexion (p.83, 86). Amateur practice, 1922, eight years after the
  plates. Confidence: medium.
- **S323 Crabtree, J. I., US Patent 1,240,027 "Flash-powder", filed 11 Dec 1916, issued 11 Sep
  1917, assignor to Eastman Kodak Company.** Read 2026-12-12 on Google Patents (text). Rights:
  US patent text, no copyright restriction. Good for: "the effective duration of the flash
  averages about 1/20 of a second"; more or finer magnesium shortens it; powder used "in open
  apparatus or in flash bags or flash cabinets", in piles or trains. Measuring method not stated.
  Confidence: medium.
- **S324 "The Ilford Manual of Photography", 310,000th copy, about 1925 (Ilford Ltd.), flash
  powder section, as transcribed on photomemorabilia.co.uk
  (`https://photomemorabilia.co.uk/Ilford/FlashPowder_Manual_of_Photography.html`, read
  2026-12-12).** Rights: probably in copyright (UK; author not given on the page); transcription by
  a collector. Good for: plain magnesium flash "about one-seventh of a second"; perchlorate and
  chlorate mixtures "from one-eightieth to one-twentieth of a second"; powder laid in "a long
  narrow strip", not a heap. About 1925, later than the plates; secondary transcription.
  Confidence: low-medium.
- **S325 Walters, Francis M., jr. and Davis, Raymond, "Studies in color sensitive photographic
  plates and methods of sensitizing by bathing," Scientific Papers of the Bureau of Standards
  17 (Sci. Paper 422), pp.353-375 (1922).** NIST copy
  `https://nvlpubs.nist.gov/nistpubs/ScientificPapers/nbsscientificpaper422vol17p353_A2b.pdf`, page
  images pp.353-354 and Fig. 1 read 2026-12-12. Rights: US government work, public domain. Good
  for: ordinary plates are affected only by blue, violet and UV, "Green, yellow, orange, and red
  have little or no effect" (p.354); Fig. 1, spectrograms of commercial ordinary (Seed 26x),
  orthochromatic and panchromatic plates: the ordinary band ends at about 500 nm; the ortho plate
  adds a band at about 520-590 nm (limits read by me off a low-resolution figure: low confidence
  for the numbers). Confidence: high for the text, low-medium for the read-off limits.

## Modern assets (not historical evidence)

- **S159 MakeHuman base mesh hm08 and macro targets** (male young/old, universal
  muscle/weight, height). makehumancommunity/makehuman, branch master, `makehuman/data`;
  fetched 2026-12-09 by `world/tools/fetch_makehuman.sh`. Licence CC0 1.0 (LICENSE.md
  sec. C; LICENSE.ASSETS.md; per-file headers "released as CC0 in september 2020").
  Download approved by the owner on 2026-12-09. Use: worker body geometry and body
  variety only; MakeHuman's skeleton, weights and code are not used. Confidence: high
  (licence). Body mixes per type are estimates.

- **S160 MakeHuman system assets pack, CC0 edition** (`makehuman_system_assets_cc0.zip`),
  https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip,
  listed on the official asset-pack page
  https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html (which
  marks every asset of this pack CC0). Fetched 2026-12-10 by `world/tools/fetch_makehuman_heads.ts`
  (HTTP range reads of the listed zip members only, generic client name, nothing executed) into
  `$HP_MAKEHUMAN_DIR/system_assets_cc0/` with `FETCHED.json` (member, bytes, sha256, licence per
  file) and `LICENSE.CC0.txt` beside the files. Licence: CC0 1.0; each `.mhmat` states "This
  asset was explicitly released as CC0 in september 2020"; a texture was taken only when a CC0
  material in its own folder names it. Files (20): skins `young_caucasian_male`,
  `middleage_caucasian_male`, `old_caucasian_male` (.mhmat and `*_lightskinned_male_diffuse.png`);
  eyes `brown`, `brownlight`, `grey`, `blue` (.mhmat and `*_eye.png`); eyebrows `eyebrow001`,
  `eyebrow010` (.mhmat, .png); teeth `teeth_base` (`teeth.mhmat`, `teeth.png`); added the same
  day (D022) hair `short02` (`short02.mhmat`, `short02_diffuse.png`; same CC0 header), 22 files in
  all. The hair mesh is not used. Download approved by the owner (D020, 2026-12-10), worker heads
  only. Use: the head detail texture `assets/char/tex/tex.char.head.webp`
  (`world/blender/gen_char_heads.py`: skin pores, creases and age from the young and old skins;
  iris fibres from `brown_eye.png`; strand detail on the hair zone from `short02_diffuse.png`); the
  shipped file is derived, CC0 source. Not historical evidence. Confidence: high (licence).

### MakeHuman licence statements (historian r10, read 2026-12-12; see `docs/research/hist_r10.md`)

- **S312 MakeHuman Team, `LICENSE.md`, repository makehumancommunity/makehuman, branch master,**
  https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md (raw file read through a
  web-fetch summary, 2026-12-12; "Copyright (C) 2001-2020 MakeHuman Team"). Licence document; cited
  and paraphrased. Sections A-D. Sec. C: the assets bundled in the MakeHuman distribution (any data
  contributing to the graphical output) are released under CC0 1.0 Universal; the section applies
  only to bundled assets; for a third-party asset downloaded from the asset repositories the user
  must abide by that asset's own licence, which may differ. Sec. D (output): "no output from
  MakeHuman contains any trace of program logic"; exports, renders, screenshots and saved models
  are the user's data, and because the assets are CC0 there is no limitation on the combined
  output. Good for: question (a), the licence of an exported character (base mesh, targets, skins
  from the bundled assets): CC0 / no restriction. Confidence: high (the project's own licence
  file; S159 already used sec. C).
- **S313 MakeHuman Community, FAQ "What changed regarding the license in 2020?" (old site),**
  https://static.makehumancommunity.org/oldsite/faq/what_changed_regarding_the_license_in_2020.html
  (read 2026-12-12; undated page). Copyrighted page; cited. Lists before/after changes of
  September 2020: assets were AGPL by default, now CC0 by default; targets, proxies and the base
  mesh are now graphical assets under CC0; exports consist only of things that were CC0 to start
  with. Closing note asks users to report leftovers, "particularly where assets are listed as
  AGPL, please report these". Good for: reading AGPL lines in older asset files as remnants of the
  pre-2020 default, not as a deliberate licence choice. Confidence: high for the change; the page
  does not speak about community (user-contributed) assets.
- **S314 MakeHuman Community, "License :: MakeHuman Community",**
  https://static.makehumancommunity.org/about/license.html (read 2026-12-12; undated). Copyrighted
  page; cited. "All core assets are shared under Creative Commons, CC0." No attribution or
  notice is needed; derivatives of the assets may be used freely. Does not define "core assets"
  and says nothing about community packs or per-file licence lines. Confidence: high (official),
  narrow in scope.
- **S315 MakeHuman Community, asset-pack pages,** index
  https://static.makehumancommunity.org/assets/assetpacks/index.html and pack page
  https://static.makehumancommunity.org/assets/assetpacks/shoes01.html (read 2026-12-12).
  Copyrighted pages; cited. The index lists pants01, shirts01, suits01, shoes01 and hats01 under
  the heading "Mesh assets shared under CC0:". The shoes01 page has a per-asset "License" column
  showing CC0 for every item, including items whose files say AGPL3 (e.g. `culturalibre_male_boots`,
  `cortu_t-bar`); downloads `shoes01_cc0.zip` (files and files2 mirrors). The pages of pants01,
  shirts01, suits01 and hats01 were **not opened** in this run. The pages do not mention per-file
  licence lines. Confidence: medium-high (official listing; it contradicts some file headers
  without comment).
- **S316 MakeHuman, old-site documentation "File formats and extensions",** repository
  makehumancommunity/makehuman-static-website, `old_data/OldSite/Documentation/file_formats_and_extensions.md`
  (read through the GitHub API, 2026-12-12; undated, pre-2020 content). Documentation; cited. "The
  header in a mhclo file looks like this:" followed by the example `# Exported from MakeClothes (TM)`,
  `# author Unknown`, `# license AGPL3 (see also http://www.makehuman.org/doc/node/external_tools_license.html)`.
  Good for: the AGPL3 line with author Unknown is the header MakeClothes writes when the author
  sets nothing; the AGPL3 files in the five packs carry exactly this header (checked on
  `male_boots.obj` and `jujube_newsboy_cap.mhclo`), while the four MRT items carry `# author MRT`,
  `# license CC0`. MakeClothes source code itself not seen. Confidence: medium (example header in
  the project's own documentation; default behaviour inferred, not read in code).
- **S317 (secondary) makehumancommunity/mpfb-mcp, feature note
  `feature-requests/done/046-license-in-the-catalogues/README.md`** (repository created
  2026-10-03; read through the GitHub API, 2026-12-12; author not named). Developer note in the
  official organisation's repository; cited. Calls the AGPL3 header "MakeClothes' boilerplate about
  the tool, not the asset" and treats the pack JSON metadata, not the file line, as the licence
  source. Interpretation by a developer, not a licence statement. Confidence: low-medium.

- **S318 Provenance of the four CC0 garments by MargaretToigo (files say `# author MRT`), MakeHuman
  community packs, downloaded under D055 into `build/vendor/mh_packs/` (not in git; never
  committed).** Archives (SHA-256, recomputed 2026-12-12):
  `pants01_cc0.zip` e4e0ec60db34f279be291a83cfd7b342a7c5cf09bb7676682a5f39f4f6ac4ad9;
  `shirts01_cc0.zip` a5a723b0e84a109bb190fcfeac7f1de4138d875da3e30fe5b3340eac9f38bcd3;
  `suits01_cc0.zip` 2b1d8676f3863b188e9eea98c1d8f234543d54c440e791d92b819f8ee1861f19;
  `shoes01_cc0.zip` ded3f70428505eabbf1f6d7b5f61196a7366ef20757103d276ad0ed336c35ada;
  `hats01_cc0.zip` 97b70d7bd90e74ee87a49faeb7c4a1b2762b311902974db575851daaae05b50e.
  Pack metadata (`x/packs/<pack>.json`, read as data): all four items `"license": "CC0"`,
  `"author": "MargaretToigo"`; source pages and dates: `toigo_wool_pants` node/1194 (2017-12-07),
  `toigo_basic_tucked_t-shirt` node/1203 (2017-12-07), `toigo_male_suit_3` node/1733 (2018-11-12),
  `toigo_ankle_boots_male` node/1743 (2018-11-19), all under http://www.makehumancommunity.org/
  (node/1743 returned HTTP 404 on 2026-12-12; the others were not tried). "MRT" = MargaretToigo is
  an inference from the pack metadata and the `toigo_` prefix, not stated in the files. Per-file
  table (script `build/hist_r10/provenance.py`; paths under `build/vendor/mh_packs/`; licence and
  author lines as written; `.mhmat` files carry no licence line; PNG and `.thumb` files are binary
  and carry none, so their CC0 rests on the pack metadata and S315 only):

  | file | bytes | licence line | author line | SHA-256 |
  |---|---|---|---|---|
  | `pants01/x/clothes/toigo_wool_pants/Pants_wool.png` | 1355120 | (binary) | - | `a820b0dc4f9f881956a068f26889ca677b696dbdccfdbf2a168e7b327b390ab6` |
  | `pants01/x/clothes/toigo_wool_pants/pants_wool.mhmat` | 473 | (none) | - | `fedf31e98ea92b57c8f45e10ec167d420f5eb11b9410feb075c321c3798fdb53` |
  | `pants01/x/clothes/toigo_wool_pants/pants_wool.obj` | 108902 | `# license CC0` | `# author MRT` | `e02cd1e417ca3365e4dafc033f415c5186739df535d98810075cface0ce59c96` |
  | `pants01/x/clothes/toigo_wool_pants/toigo_wool_pants.mhclo` | 93219 | `# license CC0` | `# author MRT` | `ac1a57a817976d80ece8a88698873d54de7f252d01ba3dca5e361693621fcf22` |
  | `pants01/x/clothes/toigo_wool_pants/toigo_wool_pants.thumb` | 36834 | (binary) | - | `23dfe8875ee2fbdaef1e705871d2054868198fc415188ec177bebf96a09b944c` |
  | `shoes01/x/clothes/toigo_ankle_boots_male/BootsAnkle-norm.png` | 2155003 | (binary) | - | `d4bbc26383a8c191be31a645c5ddfdea4c3ba27d56140305271c4553dbaae8a3` |
  | `shoes01/x/clothes/toigo_ankle_boots_male/BootsAnkle-spec.png` | 291316 | (binary) | - | `30e2ce35ab197a55f43f2cdae248940445b5fe14de30eebe4f3c2aed96a80802` |
  | `shoes01/x/clothes/toigo_ankle_boots_male/BootsAnkleM.png` | 1545946 | (binary) | - | `0e476df27c5ddebca2c55ce889abd46387ba405f34833de81db466d1a4b1ca5b` |
  | `shoes01/x/clothes/toigo_ankle_boots_male/boots_ankle_male.mhmat` | 554 | (none) | - | `0731fd75bc7333f83010e64d9d5ff7441a0067bc79e3baf489f9ec7abcb47aba` |
  | `shoes01/x/clothes/toigo_ankle_boots_male/boots_ankle_male.obj` | 171260 | `# license CC0` | `# author MRT` | `b23f306d072e5ec89b5958242111e647a76db374a8ff219b006010ff2e504294` |
  | `shoes01/x/clothes/toigo_ankle_boots_male/toigo_ankle_boots_male.mhclo` | 142277 | `# license CC0` | `# author MRT` | `0143dbcfdac444a42af339bcc65352af8ad6d8d2519457aa1aff89a639dd554a` |
  | `shoes01/x/clothes/toigo_ankle_boots_male/toigo_ankle_boots_male.thumb` | 36133 | (binary) | - | `96306005c0346eeb670fc2f66cf2b831f520a53668290f3abdc380ffadee610f` |
  | `shirts01/x/clothes/toigo_basic_tucked_t-shirt/T-shirt_basic-bump.png` | 181491 | (binary) | - | `dfe923b14a9188857d12eb227ceb6365dcf1ec3cd97e42f30c6fe3ae2c474578` |
  | `shirts01/x/clothes/toigo_basic_tucked_t-shirt/T-shirt_basic.png` | 861166 | (binary) | - | `c1992ad975e14aa2cef891ff9632d28283607b2de6160d72e350f059043a063b` |
  | `shirts01/x/clothes/toigo_basic_tucked_t-shirt/t_shirt_basic_tucked.mhmat` | 509 | (none) | - | `44098003a7ed47cd4c613d04adcdccaae47fe0d2b380bf3c25f105a739814f94` |
  | `shirts01/x/clothes/toigo_basic_tucked_t-shirt/t_shirt_basic_tucked.obj` | 109974 | `# license CC0` | `# author MRT` | `22159cf14d1f6831f931b49625f8f7692910bac22499c43466c0b5a2159b4d03` |
  | `shirts01/x/clothes/toigo_basic_tucked_t-shirt/toigo_basic_tucked_t-shirt.mhclo` | 94278 | `# license CC0` | `# author MRT` | `c34bd03895c5ad9ec46965ef7d5f3e5e8c567630797ab312f8762c1d9fde8f71` |
  | `shirts01/x/clothes/toigo_basic_tucked_t-shirt/toigo_basic_tucked_t-shirt.thumb` | 62324 | (binary) | - | `2826621aa9c17847e95506e8615db52ad45675914e5e3798f65cbf92c5b3811d` |
  | `suits01/x/clothes/toigo_male_suit_3/NewSuit3-norm.png` | 2834770 | (binary) | - | `118115b7ecd7254e3f0da718ac728ca9113ae602ba6e77f59b7272490eb87f95` |
  | `suits01/x/clothes/toigo_male_suit_3/NewSuit3-spec.png` | 31606 | (binary) | - | `a08f5774194f56770cc9fecb117667554b0769fdbb74dd87ecd3ac3df9da110b` |
  | `suits01/x/clothes/toigo_male_suit_3/NewSuit3.png` | 2396683 | (binary) | - | `7a3fa6cf10d3fcc2946469efcf066e2f5898d1a9dfa10a3df4a1ff2495dc17dc` |
  | `suits01/x/clothes/toigo_male_suit_3/suit3.mhmat` | 559 | (none) | - | `be7be987fa5aede1aee34112cbbc1ff5a803240f21ee16f40655efb6161cd92e` |
  | `suits01/x/clothes/toigo_male_suit_3/suit3.obj` | 704735 | `# license CC0` | `# author MRT` | `1412a998988f19696e00637afd69e64499d727a0c6ab7527f8713129990f0e43` |
  | `suits01/x/clothes/toigo_male_suit_3/toigo_male_suit_3.mhclo` | 577386 | `# license CC0` | `# author MRT` | `e5457dffafce4a5f44e179278c712e64a040b5e5e3aa41f15ed8100be5694c01` |
  | `suits01/x/clothes/toigo_male_suit_3/toigo_male_suit_3.thumb` | 36626 | (binary) | - | `cbba6702cb0ba9b78e2e57308007a7fd519aade72c8e97542e0ee782649cdb58` |

  Rights reading (historian, not legal advice): geometry derived from these four items may ship
  in a public website. The CC0 mark appears in three independent places (named-author file
  headers, not the MakeClothes default; pack metadata; official pack page S315), and the body
  they are fitted to is CC0 (S159, S312 sec. C, S313). CC0 asks no attribution; this entry is
  the provenance D055 item 3 requires. Residual risk: CC0 is the uploader's own declaration, and
  the original upload pages could not be checked. Confidence: medium-high.

## Physical reference data (not historical evidence)

- **S319 Johnson, P. B. and Christy, R. W., "Optical constants of transition metals: Ti, V, Cr,
  Mn, Fe, Co, Ni, and Pd", Physical Review B 9(12), 5056-5070, 15 June 1974,**
  doi 10.1103/PhysRevB.9.5056. Citation checked on the APS abstract page
  https://journals.aps.org/prb/abstract/10.1103/PhysRevB.9.5056 (2026-12-12). Copyrighted paper;
  **the paper itself was not read**. Data read from the refractiveindex.info database record that
  cites it (https://refractiveindex.info/database/data/main/Fe/nk/Johnson.yml, "Room
  temperature", range 0.188-1.94 um; read 2026-12-12). Fe rows (wavelength um, n, k): 0.451 2.59
  2.77; 0.496 2.74 2.88; 0.549 2.95 2.93; 0.582 2.94 2.99; 0.617 2.88 3.05; 0.659 2.92 3.10.
  Normal-incidence reflectance R = ((n-1)^2 + k^2) / ((n+1)^2 + k^2), computed here: 0.496 at 451
  nm, 0.508 at 496 nm, 0.512 at 549 nm, 0.527 at 617 nm, 0.532 at 659 nm; **bare iron F0 about
  0.50 / 0.51 / 0.53 (blue / green / red, linear)**. Laboratory samples (preparation not read
  here): an upper bound for shop iron, whose oxide, oil and graphite lower it. Database note: room
  temperature. Confidence: high for the data as tabulated (widely used database; row values not
  checked against the paper's own table). Conflict: `world/materials/library.json`
  `mat.mach.cast_iron_machined` (light pass 11) uses linear F0 about 0.56 / 0.57 / 0.58 for clean
  iron, a value attributed to a Real-Time Rendering table (not verified here); S319 gives about
  0.05 less.

- **S326 Cooksey, C. C., Allen, D. W. and Tsai, B. K., "Reference Data Set of Human Skin
  Reflectance," Journal of Research of NIST 122:26 (2017), doi 10.6028/jres.122.026; data doi
  10.18434/M38597, file `https://opendata.nist.gov/1832_Data_JResNIST_skinrefl%20v3.txt`.**
  Paper read on its pages 2026-12-12: 100 subjects, inner right forearm, 8 deg/hemispherical
  spectral reflectance factor, 250-2500 nm at 3 nm, expanded uncertainty 0.0048 (k = 2); subjects
  not selected by skin tone and not classified. Rights: US government work (NIST licence page
  cited in the paper); public. Data values read 2026-12-12 through a web-fetch extraction of the
  per-subject "Average" columns (not a local file): full rows at 400, 451, 499 and 649 nm, 550 nm
  for 20 subjects. Checks: 100 values per row; every subject rises 400 < 451 < 499 < 649; the same
  eight subjects are darkest in every row. Rows 601 and 700 nm as returned were misaligned and
  are not used. Results: 451 nm min 0.073, median 0.268, max 0.359; 400 nm median 0.195; 649 nm
  median 0.574; 451/649 per subject 0.28-0.57 (median 0.46). Groups (by 649 nm, my rule): light
  (n 52) band 400-451 nm 0.256, medium (n 40) 0.201, dark (n 8) 0.091. Detail:
  `docs/research/hist_r12.md` §2.2. Confidence: high for the data set; medium for the transcribed
  values until checked against a local copy of the file.
- **S327 Xiao, K., Yates, J. M., Zardawi, F. and others, "Characterising the variations in ethnic
  skin colours: a new calibrated data base for human skin," Skin Research and Technology 23:21-29
  (2017), doi 10.1111/srt.12295.** Author copy (White Rose eprints 100718), read 2026-12-12 as
  text extracted from the PDF. Rights: CC BY 4.0. Good for: Caucasian, Chinese, Kurdish, Thai
  groups (187, 202, 145, 426 subjects), Minolta CM-2600d / X-Rite SP62, d/8, specular included,
  D65, 2 deg; Table 2, e.g. Caucasians forehead L* 59.2, a* 11.6, b* 15.1, inner arm L* 63.0,
  a* 5.6, b* 14.0; "the forehead showing the highest redness value and the inner arm the lowest".
  Converted here (my arithmetic): CIE Z forehead / inner arm 0.78-0.82, cheek / inner arm
  0.85-0.95 across the groups. Good for scaling forearm data (S326) to faces. Confidence: medium-high.
- **S328 Chen, G., Tong, J. K., Boriskina, S., Huang, X., Loomis, J., Xu, Y., US Patent 9,951,446
  B2 "Infrared transparent visible opaque fabrics" (Massachusetts Institute of Technology;
  priority 17 Sep 2014, granted 24 Apr 2018).** Read 2026-12-12 on Google Patents (text). Rights:
  US patent text. Good for: undyed cotton and polyester sheets (cotton sample 400 um thick, modern)
  measured in an integrating sphere 400-800 nm: "a reflectance ranging from 0.4 to 0.5" and a
  transmittance of 0.3 to 0.4. One modern fabric, no spectral detail in the blue given.
  Confidence: medium (for a thin single layer only).

## Added by historian r13 (2026-12-12): shop finish and plate method

Detail and tables: `docs/research/hist_r13.md`. Quotes under 15 words.

- **S329 Bell, Louis, "The Art of Illumination," 2nd ed. (New York: McGraw-Hill, 1912).**
  archive.org `artillumination00bellrich`. Rights: US public domain (1912). Read 2026-12-12 through
  the djvu OCR text by web-fetch summary (page images not seen; the OCR drops decimal points,
  restored from the text's own "0.82" convention). Good for: ch. III "Reflection and Diffusion",
  p.49 table "Coefficient of Diffuse Reflection": white blotting paper 0.82, white cartridge 0.80,
  light-cream paint 0.52, pale-green paint 0.45, plain deal clean 0.45, yellow-painted wall clean
  0.40, plain deal dirty 0.20, yellow-painted wall dirty 0.20, black paper 0.05, black cloth 0.012,
  black velvet 0.004 (30 rows; no whitewash row). p.50: white-painted surfaces "lose rapidly in
  effectiveness as they become soiled". p.45 regular reflection of metals (polished steel 0.60).
  The table's origin (commonly attributed to Sumpner) is not named in what was read. Confidence:
  medium for the values (OCR), the only period reflectance figures found in this run.
- **S330 Clewell, C. E., "Factory Lighting" (New York: McGraw-Hill, 1913).** archive.org
  `factorylighting00clewrich`. Rights: US public domain. Read 2026-12-12 through the djvu OCR by
  web-fetch summary (characters 0-300,000 of 342,138; the last part not read). Good for: period
  advice only, no reflectance numbers: p.127 mills where walls and roof underside are "maintained
  a light color"; p.130 foundry, "dark walls and ceilings" need more light; p.102 "very large
  machines of a dark nature" dampen illumination; pp.45-53 dirt on reflectors costs 40 to 50 per
  cent of light; Table VIII labels ceilings and walls of test installations only "Light" or
  "Dark". Confidence: medium (OCR summaries).
- **S331 Taylor, A. H., "Measurement of Diffuse Reflection Factors, and a New Absolute
  Reflectometer," Scientific Papers of the Bureau of Standards 16, pp.421-436 (Sci. Paper 391,
  1920).** https://nvlpubs.nist.gov/nistpubs/ScientificPapers/nbsscientificpaper391vol16p421_A2b.pdf
  Read 2026-12-12 on the page images, pp.421-433. Rights: US government work, public domain.
  Good for (negative result): no table for paints, whitewash or building materials; only cement
  standards 18-91 % and magnesium carbonate 99 %; first reflectometer proposed 1912 (Nutting).
  Confidence: high for what it contains.
- **S001 addition (shop finish, page images read 2026-12-12, historian r13).** p.23, leaf 44:
  "Floors in machine shop are of wood over tar rock or cinders" on 6-in concrete; most other
  factory floors concrete, Woodward building upper floors 1-in maple. p.24, leaf 45: sawtooth
  roofs over machine shop and foundry; walls "about 75 per cent of glass". p.185, leaf 208:
  front-axle assembling, 44 men a shift, "one man is a floor sweeper". p.406, leaf 431 (new
  buildings W/X, not the machine shop): "the floors are swept continuously". p.419, leaf 444,
  caption: "Note Light and Cleanliness of Shop." (main craneway); lower view of the machine shop
  shows a mid-grey wood-block aisle, dark machines. p.422, leaf 447: "scrupulously clean and
  sanitary. All parts of the shop are flooded with light". p.426, leaf 450: monorail aisles
  "kept open, well lighted, and kept clean". OCR search for paint, whitewash, white, enamel,
  japan, clean, sweep, dust, light, window: **no statement on the colour of the shop's columns,
  girders, deck or walls**, and none on how the magneto plates were made (pp.107-112). Rights:
  PD. Confidence: high (text); the cleanliness passages are promotional in tone.
- **S120 addition (ch. VII "The Terror of the Machine", read 2026-12-12 through a web fetch of the
  Gutenberg plain text #7213; page images not seen).** "Something like seven hundred men are
  detailed exclusively to keeping the shops clean", windows washed, "all of the paint fresh";
  "The dark corners which invite expectoration are painted white."; during daylight "nowhere
  the necessity for artificial light" (which buildings: context not checked). Dated 1922, Ford shops in general: **not evidence for
  1913/14**. Rights: PD. Confidence: medium (memoir).
- **S147 addition (photographs read 2026-12-12 on the intern copy of the 1915 brochure,
  `docs/reference/intern_2026-12-08/raw/zip1/FactoryFacts_oldcarbrochures_spreads/`, spread
  pp.10-11; git-ignored; HathiTrust copy still not read).** p.11 "Automatic Screw and Bolt
  Machines" (west half of the one-storey shop): columns print light with a dark lower band to
  about a third of their height on the near column; ceiling and roof members light; wood-block
  floor light grey and worn. p.10 "Crank Shaft Grinding Department": wide aisle prints near white,
  machines dark. Date of exposure not stated (published 1915). Rights: US public domain (1915
  publication); the brochure halftones may be retouched (not judged). Confidence: low-medium as
  evidence of 1914-15 finish in those departments; not the magneto bay.
- **S107 addition (R001 re-read for finish and exposure method, historian r13, 2026-12-12).** NARA
  JPEG 3916 x 2826, print values (0 black, 1 white; ranks only, tone curve unknown): white
  sleeve 0.89; near faces 0.68-0.72 (camera-side cheek of the nearest man to about 0.88); far
  camera-facing face 0.31; dark jackets and caps 0.07-0.08 at 3-8 m; floor planks 0.08-0.14;
  nearest flywheel top 0.82 and its camera-facing rim 0.85; canvas 0.75; one light vertical
  member left of centre 0.71 against hazy background 0.48; far columns 0.32-0.37; overhead band
  0.41-0.43 with a girder carrying a dark painted "X" at 0.34. Exposure: a working hand smeared
  and translucent with no sharp copy, bright hazy far field, cap-brim shadows, no hard displaced
  shadows: daylight time exposure, no flash shown (medium); camera-facing surfaces lit about as
  strongly as upward-facing ones. Detail: `docs/research/hist_r13.md` §1.2, §2.2.

## Added by historian r14 (2026-12-13): interior exposure practice and the tone chain

Detail and tables: `docs/research/hist_r14.md`. Quotes under 15 words. "OCR text" = the full
archive.org djvu OCR, streamed and searched line by line (exact wording, OCR errors possible;
page numbers from running heads, may be off by one); not a web-fetch summary.

- **S332 Mees, C. E. Kenneth, "The Fundamentals of Photography" (Rochester, N.Y.: Eastman Kodak
  Co., 1920).** archive.org `fundamentalsofph00mees`. Read 2026-12-13, OCR text. Rights: US public
  domain (1920); Mees died 1960, in copyright in the UK and EU until the end of 2030: cite and
  quote briefly. Good for: negative densities about 2 (densest), 1 or less (middle), 0.1
  (shadows) (p.43); subject contrast 1 : 4 flat to 1 : 100 extreme (p.60); expose so the subject
  falls on the straight line (pp.65-66); paper curve rises "gradually at first" and soon stops at
  maximum black; printing must use the whole curve (pp.66-67); gaslight papers carry almost all
  contact printing (p.72); velvet paper white about 25 times its deepest black (p.74); halftone
  reproduction shows fewer tones (p.75); paper "scale" defined (p.76); Special Velox 1 : 20,
  Regular 1 : 10, Contrast 1 : 5; paper too hard gives empty highlights or blocked shadows, too
  soft a grey print; paper contrast fixed by the maker (p.77). Figures not read as images.
  Confidence: high (manufacturer's research director; 1920, six years after the plates).
- **S333 "Studio Light" (Rochester, N.Y.: Eastman Kodak Co.), vol. 9 (1917): C. E. K. Mees, "Tone
  Values" parts I to V (about May, June, July, August, September 1917).** archive.org
  `studiolightmagaz1917rochuoft`, OCR text; Part IV also read through the chestofbooks.com
  transcription (`Studio-Light-1917/The-Photographic-Rendering-Of-Tone-Values-IV-Printing-Papers`).
  Read 2026-12-13. Rights: US public domain (1917); Mees as S332 for the UK and EU. Good for:
  measured subject ranges (I): 1 : 40 "normal", landscapes 1 : 5 to 1 : 250, home portraits 1 : 65,
  to 1 : 100 against dark furnishings; correct exposure places the subject on the straight line,
  a 1 : 32 subject exposed 4 times above the clear-glass threshold (II, pp.9-11); Seed 30 portrait
  plate straight line 1 : 256, commercial and process plates shorter (II); contrast grows with
  development to a limit; portrait plates low, process plates up to 4; process plate renders
  only 1 : 4 (III); paper blacks reflect 2 % glossy, 4 % velvet, 7 % matt, ranges 1 : 50, 1 : 25,
  1 : 15; scales Special Velox 1 : 20, Regular 1 : 10, Contrast 1 : 5, Artura Iris 1 : 60 (IV);
  hardest papers 1 : 5, softest 1 : 100; negative scales 1 : 100 / 1 : 20 / 1 : 5; the paper's
  scale "must be numerically equal" to the negative's range (V, pp.9-11). Issue month of Part I
  not verified. Confidence: high.
- **S334 Davis, Raymond and Walters, F. M., jr., "Sensitometry of photographic emulsions and a
  survey of the characteristics of plates and films of American manufacture," Scientific Papers
  of the Bureau of Standards 18 (Sci. Paper 439), 1922.**
  https://nvlpubs.nist.gov/nistpubs/ScientificPapers/nbsscientificpaper439vol18p1_A2b.pdf
  Read 2026-12-13 on the page images pp.1-3, 8-14, 30-41 (the fetch tool saved the PDF in its own
  result folder; not downloaded by me). Rights: US government work, public domain. Good for:
  survey of about 90 US plates and films made in spring 1920 (p.2); toe, straight line, shoulder
  (p.10); exposure on the straight line, too short gives no shadow detail (p.10); gamma defined
  (p.11); "negatives are developed not to unit contrast but to a less contrast" because papers
  have gamma above 1; the scale of a paper "commonly much less" than the subject's (p.12);
  scales of two example plates 1 : 132 and 1 : 10.5 (p.14); all test plates backed with
  lampblack in shellac (pp.30-31); development 3, 6, 12 min in pyro at 20 C; charts 1-86 per
  plate (pp.31-35 ff.; values on the charts not legible at the resolution read). Confidence: high
  for the text; chart values not read.
- **S335 Wall, E. J., "The Dictionary of Photography and Reference Book for Amateur and
  Professional Photographers," 9th ed., revised by T. Bolas and others (London and Aylesbury:
  Hazell, Watson and Viney, 1912).** archive.org `dictionaryofphot1912wall`, OCR text, read
  2026-12-13. Rights: public domain (Wall died 1928). Good for (entry "Architectural
  Photography", pp.48-49): rapid plates for interiors; under-exposure in interior work
  "absolutely hopeless"; never use a plate unbacked, almost all commercial plates "now supplied
  backed"; Bennett's interior times (church rows) for 200 H and D at f/16; dilute the developer
  three or four times for contrasty interiors. British practice. Confidence: high.
- **S336 Watkins, Alfred, "Photography: its principles and applications" (The Watkins Manual of
  Exposure and Development), 8th ed. (Hereford and London, August 1919; 7th ed. 1915).**
  archive.org `photographywatk00watkgoog` (Google scan), OCR text, read 2026-12-13. Rights:
  public domain (Watkins died 1935). Good for: latitude: shadow detail below the minimum or
  highlights above the maximum (p.28); interior method: actinometer exposed with the camera,
  held where the lighting is "a fair average", neither in the deepest shadow nor at the window,
  facing the source; stop table by plate speed for whole, quarter and sixteenth tints (pp.45-46);
  an included window "usually greatly over-exposed", ignored in timing development (pp.98, 104).
  Confidence: high (the author's own method; edition later than the plates).
- **S337 Sheppard, S. E. and Mees, C. E. K., "Investigations on the Theory of the Photographic
  Process" (London: Longmans, Green, 1907).** archive.org `cu31924031218237`, OCR text, read
  2026-12-13. Rights: US public domain; Mees as S332 for the UK and EU. Good for: latitude
  defined between the exposures where the slope falls to 2/3 (under) and 1/2 (over) of the
  development factor (pp.289-290); under-exposed part compensated by higher development factor
  (p.293). Confidence: high (formula text; OCR of equations poor).
- **S338 Verfasser, Julius, "The Half-tone Process: a practical manual of photo-engraving in
  half-tone on zinc, copper, and brass," 5th ed., fully revised (London: Iliffe and Sons, about
  1912-1919; year not printed in the OCR read).** archive.org `halftoneprocessp00verfuoft`, OCR
  text, read 2026-12-13. Rights: public domain in the US (published before 1930); author's death
  date not established, UK status not established: cite and quote briefly. Good for: screen
  rulings, commercial, book and periodical printing 125-140 lines per inch, magazine and fine
  book 140-166; "coarse screens give most contrast" (pp.31-32). No density figures. Confidence:
  high for what it says; British.
- **S320 additions (Cassell 1911, read 2026-12-13 as OCR text of two scans, `cu31924030707867`
  and `cassellscyclopae00jone`; page images not seen).** Exposure, p.229 (Scott, Burton tables;
  meters); Exposure, Incorrect, p.229: dilute developer "lessens contrasts considerably", 1.5 to
  2 times over-exposure needs no treatment; Exposure Tables, p.231 (H. W. Bennett): f/16, 200
  H and D, best light at midday in June: "Workshops 30 sec. to 1 min.", "Rooms or workshops with
  skylights 10 to 20 sec.", ordinary rooms 1-3 min, times "sufficient to secure a fully-exposed
  plate" (both scans agree), season and hour factors in Table II (not legible); Factories,
  Photographing in, p.235: short exposure when men work, dinner-hour exposures, windows in the
  picture covered "during nine-tenths of the exposure"; Interiors, Photographing, pp.307-308:
  windows facing the lens fog the plate, sky-shade; Auxiliary Exposure, p.49: magnesium "for the
  shadows" in gloomy interiors (full entry; supersedes the OCR-only reading of hist_r12);
  Backings, p.50: unbacked "Very bad", caramel and sienna "Nil"; Compensator Negatives, about
  p.136 (Gibson 1905); Contrast, about p.140: nature "one to several hundreds", matt print
  1 : 25, glazed 1 : 50; flower photography, p.261: "a full exposure for the deepest shadows",
  develop until the highest light is right; Gaslight Papers, about p.271; Halation, p.285: worst
  in a dark interior with a bright window; Latitude, about p.329: latitude only in
  over-exposure; Magnesium, p.347: "one-sixty fourth of a grain of magnesium burnt in air gives
  as much photographically active light as 300 standard candles burning for one second" (as
  through a negative's glass; both scans agree); Artificial Light, about p.40: ribbon and powder
  equal weight for weight; Sensitometry, pp.480-481: inertia, speed = 34 / inertia, plate A
  (226 H and D) straight line about 1 : 25, plate B (95 H and D) 1 : 111, gamma above 1
  increases contrast, landscape range about 1 : 30. Confidence: high for wording (OCR, two
  scans), medium for page numbers.
- **S320 additions (Cassell 1911, light print 48, read 2026-12-21 as the OCR text of `cu31924030707867`,
  which ends at about p.145 ("Copying"); page images not seen; OCR spelling garbled, quotes as
  printed with obvious OCR slips corrected).** Anastigmat, p.30: "A lens free from the defect known as
  astigmatism"; Aplanat, p.35: "now usually applied to lenses of the rapid rectilinear type";
  Architectural Photography, p.38: "Wide-angle lenses, or those that include a large expanse of view,
  become a necessity in most architectural work" and "An anastigmat possesses so many advantages that
  no other type of lens should be employed"; Astigmatism, p.44: "usually found in portrait and
  rectilinear lenses", "more noticeable towards the edges of the field, the centre being quite free
  from it", "may be minimised by the employment of a small aperture, but cannot be entirely removed";
  Central Spot, p.97: cross-reference "See 'Flare'" (the Flare entry is past the end of the OCR file,
  not read); Circle of Illumination, p.108: "A lens having a relatively large circle of illumination as
  compared with its focal length is known as a wide-angle lens"; Backings, p.51 (prevent "reflections
  which cause halation"); "Compensator" Negatives, p.136 (halation without backing, "particularly
  interiors"); Control in Printing, pp.140-141 (a bright window in an interior held back in printing;
  "The effects of slight halation may be entirely removed in this manner"). Not found in this OCR file
  (past its end): Flare, Halation, Irradiation, Interiors, Factories, Rectilinear, Wide-angle. Used for:
  photo1914.params.json vignette (lens type, wide-angle), lensFlare (lens types: 4 air-glass surfaces),
  evaluatedNotApplied.fieldSoftness. The numbers themselves are physics, not Cassell: the cos^4 law of a
  rectilinear lens's image-plane illumination and the Fresnel reflectance ((n - 1) / (n + 1))^2 of an
  uncoated glass surface (0.043 at n 1.52); both standard optics, no ledger source of their own.
  Confidence: high (wording), medium (that these lens types were the Ford photographer's: not recorded).
- **S320 use in light pass 49 (flash dose rule, D220; no reference photograph opened or measured).**
  `world/lighting/shop_se.json` flash.rule.dose_src49. Bennett's table (p.231): "Rooms or
  workshops with skylights 10 to 20 sec." at f/16, 200 H and D, best light at midday in June, for a
  fully exposed plate. Converted to the flash dose chain's terms:
  - f/11 (the Crabtree stop, p.257): x (11/16)^2 = 0.473;
  - a plate of inertia 0.2324 c.m.s. (pp.480-481, speed = 34 / inertia = 146 H and D): x 200/146
    = 1.37;
  - a winter or spring forenoon, overcast, against midday in June: x 2 to 4 (**estimate**: Table II
    is not legible; geometric middle 2.83).

  T_day = 27 s (range 13 to 52 s). With t_open = 1 s (open flash; p.235 asks for a short exposure
  where men work), the flash at the main subject is T_day / t_open = 27 x eDay. So
  k = T_day / (9 t_open) = 3.0 per m^2 (range about 0.8 to 11 for t_open 0.5 to 2 s), and
  charge = k x 4.225^2 = 53.55.

  It also corrects a factor-2 slip in the bake-16 fallback. charge_src defines s = T_day / t_open
  at a subject about 3 m away. The fallback put charge 10 at the 4.225 m median subject, which gave
  only 9 k eDay = 5.0 eDay at the subject.

  Previous values: charge 10, k 0.5602. Confidence: medium for Bennett's wording; low for the
  season factor.
- **S001 and R023 measurements for the 1914 print (light cleanse 50, 2026-12-21; D223).** Print points
  and reproduction blur measured on unmatched copies only with
  `docs/research/photo_process_scripts/07_unmatched_pages.mjs`: S001 leaves 136, 145, 214, 444 and
  308 (ten halftone plates) and R023 (NARA "Picturing the Century" print 917, Commons copy). Figures and
  caveats in `docs/research/photo_process_plates.md` addendum A2; used by `world/src/photo1914.params.json`
  printStage.media (src50) and reproductionBlur.byMedium. The eight check-4 photographs were not opened.
  Confidence: medium (halftone), low (R023, a resampled web copy).
- **S107 addition (medium of the R001 image, historian r14, 2026-12-13).** The NARA image is a
  continuous-tone print in series 306-PSE (USIA). When and from what negative this print was made
  is not recorded in anything read; the catalogue page returned no content to an automated fetch.
  A later copy print cannot be excluded. Confidence: not stated.

## Added by historian r15 (2026-12-13): daylight direction and the shop's sawtooth orientation

Detail, per-plate table and configurations: `docs/research/hist_r15.md`. Quotes under 15 words.
Plant bearings: 0 = plant north (up Woodward), 90 = plant east (along Manchester).

- **S339 Wikipedia, "Highland Park Ford Plant"** (read 2026-12-13).
  https://en.wikipedia.org/wiki/Highland_Park_Ford_Plant Rights: CC BY-SA 4.0 (used for one
  coordinate pair only, no text copied). Good for: site coordinates 42.4105 N, 83.0996 W; address
  "91 Manchester Street at Woodward". The coordinate is not on the Woodward street line. Used only
  for a rough check of Woodward's true bearing (`hist_r15.md` §2.2). Confidence: low (for bearing
  work).
- **S340 Wikipedia, "Detroit Institute of Arts"** (read 2026-12-13).
  https://en.wikipedia.org/wiki/Detroit_Institute_of_Arts Rights: CC BY-SA 4.0 (coordinates only).
  Good for: 42.3594 N, 83.0647 W, 5200 Woodward Avenue. With S339 it gives Woodward about N 27 W
  (±3 or more; neither point is on the centre line), against 13-15 deg from the plan arrows
  (conflict O1, `hist_r15.md` §4). Confidence: low.
- **S341 SAH Archipedia, "Highland Park Plant of the Ford Motor Company" (MI-01-WN126).**
  https://sah-archipedia.org/buildings/MI-01-WN126 Rights: copyrighted (Society of Architectural
  Historians / University of Virginia Press): cite only. **Not read**: HTTP 403 to an automated
  fetch; the mirror archipediavm.upress.virginia.edu refused the connection (2026-12-13). May
  describe the 1910 machine shop and its roof. Confidence: not stated.
- **S342 Wikipedia, "Saw-tooth roof"** (search-result text only, 2026-12-13).
  https://en.wikipedia.org/wiki/Saw-tooth_roof Rights: CC BY-SA 4.0; paraphrased. Good for: the
  general rule that the steep glazed faces are turned away from the equator (north in the northern
  hemisphere) to keep out direct sun. Modern, secondary; no period engineering text stating the
  rule was found in this run (one search). Confidence: medium for the rule as general practice;
  says nothing about Highland Park.
- **S001 addition (north arrow and roof strips, leaf 47, read 2026-12-13 on the intern 2x copy).**
  The second-floor plan dated "FEB. 20, 1914" (caption "As of April, 1914") carries a north arrow
  12.6 deg clockwise of plant north (tail-to-head 290 px along, 65 px across): plant north about
  13 deg west of true north on this drawing. The south-east block's sawtooth strips run plant N-S;
  the west half and the block north of Craneway No. 2 run E-W (confirms `magneto_location.md`
  §2.1). The strip symbol is symmetric: **the plan does not show which side is glazed.**
  Confidence: medium (drafting record).
- **S001 addition (captions read on the page images, 2026-12-13).** p.19 (intern file IAleaf0039):
  "The work is moving toward the back of the picture" (R108). p.110 (intern file IAleaf0132): "Eastern
  End of Flywheel-Magneto Assembling Line, Showing Part of Chain Drive"; the chain is "belt-driven
  to a worm shaft". p.109: "West End"; "the old pipe construction yet remains in place". **No
  caption or text read states the direction of flow on either the 1913 or the 1914 line**; W to E
  is an inference (drive at the east end). p.419 upper (leaf 444, Google copy): the "Main
  Craneway" looking north has a glazed ridge, clerestory sash on both sides and open, X-braced
  lower sides onto the shop; the glazing side of the adjoining teeth is not legible at this
  resolution. Confidence: high for wording; low for the craneway reading.
- **S005 addition (postcard re-read, 2026-12-13, local file
  `docs/reference/architecture/S005_1917_Noble_postcard_factory_plan.jpg`, 3498 x 2323).** View
  from above Woodward looking plant east (power house at left = plant north). The west half's
  teeth run plant E-W; the block south of Craneway No. 2 is drawn as stripes running **plant N-S**
  (light blue); the block north of it E-W. This agrees with S001 leaf 47 and corrects the reading
  "E-W over the whole shop" (`magneto_location.md` C2, `plant.json` gaps). Glazing side not
  legible (pictorial, colourised). Rights: public domain (SWODA). Confidence: low-medium for ridge
  direction, very low for anything about glass.
- **S106 addition (north arrow, v.47 p.20 ground plan, re-measured 2026-12-13).** The arrow points
  13.2 deg clockwise of plant north (680 px along, 160 px across at 4x zoom of the 1928 x 2872 image),
  against 15 ±3 in `architecture.md` §1.2: the two plan arrows of 20 Feb 1914 agree at about 13
  deg. A drafting symbol, not a survey. Confidence: medium.
- **S201 addition (NHL text, read 2026-12-13 on the local PDF text).** Factory H, "completed
  around 1911", was joined at its rear to the original factory; the void between them "was
  filled by a one-story machine shop with a saw-tooth roof", since demolished. No orientation or
  glazing side given. Rights: federal record. Confidence: high (that the roof was sawtooth).
- **S107 addition (R001 light direction, historian r15, 2026-12-13).** On the NARA print, lens-facing
  surfaces (cheeks, sleeves, the back of the man at far left, the nearest flywheel rim) are lit as
  strongly as upward ones; the men's outlines against the bright far field carry no rim light; no
  hard shadow anywhere; floor the darkest lit surface (median print value 0.13). Main daylight from
  the camera's side and from above, left or right not separable. The far top band (plant bearing
  about 70-85, elevation 5.5-7.9 deg) is a uniform grey plane (median 0.39) with girders, one
  marked "X"; a barred brighter field (median 0.53-0.61, peaks 0.92) lies at bearing 57-68,
  elevation 2-7.5 deg, nature not decidable. Print values are scan tones (ranks within the plate),
  not exposures. Confidence: medium (direction), low-medium (overhead).

## Added by historian r16 (2026-12-13): exterior and construction views of the old machine shop roof

Detail and readings: `docs/research/hist_r16.md`. Images were viewed in place in the browser;
nothing was saved from the web. Quotes under 15 words. Plant directions as `plant.json`.

DPL rights statement on every DPL item below (read 2026-12-13): "Physical rights are retained
by DPL. Copyright is retained in accordance with U.S. copyright laws." No photographer named on
the records; publication status unknown. **Reference only** until DPL confirms.

- **S343 Detroit Public Library, National Automotive History Collection (Lazarnick
  Collection), na007091, "Ford Motor Company factory roof under construction"**, negative C9203,
  print dated "10-28-11", filed "Factories--Ford Motor Co. #2"; subject "Highland Park--Design
  and construction". https://digitalcollections.detroitpubliclibrary.org/na007091 Shows the
  south-east block's bare lattice sawtooth trusses, looking plant north. Craneway No. 1 is on the
  left and Factory H's RC frame is going up on the right; Power House No. 2's stacks stand beyond
  H's north end. Truss profile: gentle rise to the east, steep end east, so **glass faces plant
  east**. Block identified by landmarks (`hist_r16.md` §2.2). Confidence: medium.
- **S344 DPL na007092**, same series and title, negative C9208, print dated "10-21-11",
  description "water tower in background".
  https://digitalcollections.detroitpubliclibrary.org/na007092 Ground view looking plant west
  across the south-east block, with Craneway No. 1 across the background and the water tank to
  the north-west. Tooth trusses on the near girder have their steep ends on the near (east) side,
  so **glass faces east**. Confidence: medium.
- **S345 DPL na007099**, same title ("View of workers constructing ... roof"), negative C9185,
  print dated "1-2-12". https://digitalcollections.detroitpubliclibrary.org/na007099 Elevated
  view looking plant north-north-east over the roofed south-east block. Factory H is nearly
  complete on the right; five stacks stand beyond its north end; the glazed roof of Craneway No. 2
  crosses the far end. The near steep sash face is seen from its east side, and the broad back
  slopes face west, so **glass faces east**. Confidence: medium-high.
- **S346 DPL na007101**, same title, negative C9184 (consecutive with S345), print dated "1-2-12".
  https://digitalcollections.detroitpubliclibrary.org/na007101 Elevated view looking plant west
  from the Factory H side. Sash grids being glazed face the camera; Craneway No. 1 and Building
  A's penthouses are behind. **Glass faces east.** Confidence: medium-high.
- **S347 DPL na007105**, same title, negative C9217, print dated "10-21-11".
  https://digitalcollections.detroitpubliclibrary.org/na007105 Inside the south-east block's
  steel (columns, girders, lattice sawtooth trusses). A tall craneway frame, probably Craneway
  No. 2, is under construction. Glazing side not read (oblique view). Good for: truss type
  (lattice), which fits R108. Confidence: low for anything beyond the truss type.
- **S348 DPL na007066**, "Ford Motor Company factory addition under construction" (bird's-eye),
  negative C9176, 1911. https://digitalcollections.detroitpubliclibrary.org/na007066 From
  Building A looking plant east.
  - Foreground: the west half's E-W teeth, with glass facing plant north as `plant.json` has it.
  - Across the view: Craneway No. 1, roof opaque on its west slope, with ventilators and an
    eaves-level window band.
  - Beyond: Factory H's lower floors.
  - Confidence: medium (west half), low (craneway roof).
- **S349 DPL na007067**, same title, negative C9175, print dated "9-23-11".
  https://digitalcollections.detroitpubliclibrary.org/na007067 As S348; south-east block not
  visible. Confidence: not stated.
- **S350 The Henry Ford, "Aerial View of Ford Motor Company Highland Park Plant, 1923"**, THF116291,
  object 84.1.1660.P.833.34974, print dated 24 July 1923 (Photographic Department).
  https://www.thehenryford.org/collections/explore/artifact/96204 THF credit line only;
  reference only. View plant east from over Woodward. **Teeth not legible** on the 1038 x 800
  preview; the original is at the Benson Ford Research Center. Confidence: not stated.
- **S351 The Henry Ford, "Aerial View ... Highland Park Plant, 1927"**, THF121049, object
  84.1.1660.P.833.48953, 25 April 1927.
  https://www.thehenryford.org/collections/explore/artifact/78411 Reference only. Same direction
  of view as S350; teeth not legible on the 1050 x 800 preview. Confidence: not stated.
- **S352 DPL bh014608, Garraway Co. real-photo postcard "Highland Park Plant, Ford Motor
  Company"**, undated (the same aerial view as S351), Burton Historical Collection.
  https://digitalcollections.detroitpubliclibrary.org/bh014608 DPL statement as above. Teeth not
  legible at 802 x 504. Confidence: not stated.
- **S353 The Henry Ford, "Manufacturing Plant of Ford Motor Company Detroit U.S.A.," c.1910,
  rendering by H. I. Joseph**, THF710378, object 84.1.1660.1232.
  https://www.thehenryford.org/collections/explore/artifact/80156 Reference only. A pictorial
  bird's-eye from the south-west. It draws the west-half teeth across Craneway No. 1 and the
  south-east block as strips parallel to it (agrees with S001 leaf 47); glazing not drawn.
  Confidence: low (design drawing).
- **S354 Johnson, Bernard L., "Henry Ford and His Power Farm," Farm Mechanics (Feb 1922),
  bird's-eye of the plant ("90 Acres Under Roof").** Wikimedia Commons
  `File:Farm_Mechanics_1922_Ford_Highland_Park_cropped.png` (1491 x 583); HathiTrust
  mdp.39015080122974. Public domain (published 1922). Pictorial; interior roofs drawn as a flat
  field; nothing on the glazing. Confidence: not stated.
- **S355 The Henry Ford, postcard "Ford's Highland Park Plant, Detroit, Mich.," aerial, c.1930
  (United News Co.)**, THF127817, object 2018.0.4.21.
  https://www.thehenryford.org/collections/explore/artifact/462402 Catalogue read only; image not
  viewed. Reference only. Confidence: not stated.
- **S356 The Henry Ford, items viewed with no shop roof in frame:** "Construction of Ford Motor
  Company Highland Park Plant, circa 1909" (Building A, ground view; Google Arts & Culture
  BAGjlx37p9G8nA) and "Ford Motor Company Highland Park Plant, 1914" (Woodward front, print
  "251-NOV-14", object P.833.251; Arts & Culture uAGFAE9SUzGl6g). Reference only. Confidence:
  not stated.
- **S001 addition (leaf 415, p. 390, read on the local PDF 2026-12-13).** The roof photographs
  "Roof of the North Buildings Showing Skylights, Air Ducts, Pent Houses, and Craneway Glass
  Roof" show the new six-storey buildings' roofs, not the old shop. The foundry "Plan and
  Section" (leaf 361, p. 338) draws no roof profile. Confidence: high (that neither shows the
  shop teeth).

## Added by historian r17 (2026-12-13): what the flash plates were exposed for; print highlights

Detail, per-plate tables and method: `docs/research/hist_r17.md`. Quotes under 15 words.

- **S001 addition (flash plates read for exposure band, historian r17).** Plates R002 (p.109,
  leaf 132), R108 (p.19, leaf 40), R110 (p.105, leaf 128), R111 and R112 (p.107, leaf 130), read
  on the repository page images (halftones, about 100 lines per inch at the scan's resolution;
  reference only). Box luma on the scans: in R110, R111 and R112 the nearest figure's light
  clothing prints at the same top tone as the white-clad men 3 to 6 m off (R111 nearest shirt
  median 109, bench-row shirt 98, photo 99.5th percentile 119; R112 inspector 118, bench-row
  shirt 120, top 132; R110 inspector's sleeve 119, middle shirts 121 and 126, top 134; paper
  white 180 to 185); the room beyond the bench row falls to the print's black (R111, R112
  median 11 to 15). Reading: the exposure serves the middle band (the bench or line row); one
  lamp near the camera; the nearest man rides at the top of the print with fold modelling
  left. A charge reckoned for the nearest man would have printed the bench row about 1.2 log
  lower; the plates exclude that for a single lamp at the camera. Confidence: medium (R110,
  R111, R112), medium-low (R002, R108). Cast shadows are not legible enough to give lamp side
  or height with more than low confidence.
- **S001 addition (R001 flow direction, historian r17).** On the NARA print (S107, 3916 x 2826)
  the flywheels grow more complete away from the camera: nearest wheel bare (hub and studs
  only), the next two with magnets laid in, the wheels beyond with supports and clamp screws
  standing up. Flow runs away from the camera, as in R108's caption ("The work is moving toward
  the back of the picture", S001 p.19). Confirms the photo_index correction of 2026-12-09.
  Confidence: medium-high.
- **S321 addition (Schriever, "Elementary Flashlight Photography", Part 3, ¶689-690, read
  2026-12-13 through the chestofbooks.com transcription, web-fetch summary; volume number not
  shown on the page).** The charge for a room depends on wall and hanging colour "as well as
  the distance of the object furthest from the camera" (¶689). Table ¶690 for Eastman No. 2
  flash cartridges, lens wide open: 10 ft 1 (light walls) or 2 (dark); 15 ft 2 or 3; 25 ft 3 or
  4. Amateur hand-camera practice, 1908-09. Rights: US public domain. Confidence: medium (one
  short phrase verbatim through a summary; table numbers through a summary).
- **S332 addition (Mees 1920, chapter on printing, read 2026-12-13 through the archive.org OCR
  text `fundamentalsofph00mees_djvu.txt`, web-fetch summary, characters 100,000-200,000; page
  numbers approximate, the OCR's running heads are broken).** About pp.66-67: a good print
  needs "highlights which are almost white paper", shadows as black as the deposit gives;
  about p.68: "in printing we are forced to use the whole curve" and tones on the straight
  line "are rendered correctly"; about p.76: paper scale measured from "the first perceptible
  difference from white paper"; about p.79: print exposure found by trial exposures (15, 20,
  30 s) with a standard negative and fixed development time. No numeric gradient of the
  paper's toe in the text (Figs. 68-69 still not read as images). Confidence: medium (verbatim
  as returned by the summary; not checked against the page image).

## Added by historian r18 (2026-12-14): stance at the magneto line, clothing, floor, clutter

Detail, per-plate tables and box coordinates: `docs/research/hist_r18.md`. Repository material
only; no new source ids. Plates are reference only (PD-ship, as recorded for each).

- **S001 addition (piston-and-rod bench, the same assembling department as the magneto line).**
  p.111, leaf 134 (page image): "It was in this same assembling department that the first
  moving assembly line, that for assembling the Ford fly-wheel magneto, was installed."; same
  page: "A stooping posture very soon tires the workman". p.106, leaf 129 (page image): old
  style (before the spring 1914 change), "each bench had 7 piston-holding special vises on each
  side"; "The flat-top sheet-metal covered benches are 14 feet long and 4 feet wide." (The
  passage also prints output figures; not used.) p.104, leaf 127 (page image): dimensioned plan
  of the new bench, vises 18 in from the end then 5 ft 0 in, 5 ft 0 in, 2 ft 6 in; three a
  side, opposite; inspector's block and inspector at the end. p.108, leaf 131 (OCR only): "3 men
  on each side of bench and inspector at one end of bench." Good for: a sourced 1913 bench pitch
  in the magneto line's room, about 24 in per man along one side (arithmetic: 14 ft / 7), both
  sides worked. Rights: PD. Confidence: high (text), medium (24 in, even spacing assumed).
- **S001 addition (floor and stock, page images read 2026-12-14).** p.272, leaf 295: before the
  1914 work-slides a piece went "into a box or can" moved "by a laborer to the next workman";
  slides from "the beginning of 1914" cleaned up the floor. p.284, leaf 307: the brake-band
  chute (installed August 1914) keeps the bands "off the floor while in transit"; former press
  practice "in barrels, by truck men" (belt installed December 1913). p.425, leaf 449: aisles
  "well defined" for visitors, with gates and tubular railings; plate shows a painted "16" on a
  column. p.438, leaf 462: "Danger signs ... are everywhere in evidence"; "A flowing tie, an open
  jacket, or torn sleeve" named as dangerous clothing. p.439, leaf 463 (OCR caption only):
  sawdust and sand boxes in the heat-treat department. OCR search for aisle, sawdust, sweep,
  bucket, pail, oil, plank, block: no painted aisle lines, no sweeping compound, no fire
  buckets found. Rights: PD. Confidence: high (text).
- **S107 addition (R001 floor and stance, NARA print 3916 x 2826, historian r18).** Floor: narrow
  boards laid parallel to the line (board width roughly 3 to 4 in against an unsourced flange
  size, low). Box means (0-255): floor beside the line 18, aisle 1 to 2 m off 21 to 26, nearest
  floor 41; dark jackets 27 to 30; white sleeve 230; flywheel top 228. The floor beside the line
  prints darker than the dark wool jackets, the aisle about equal. Small washers or nuts and a
  rod lie on the boards. Stance: bent men close to the rail seen in profile (turned about 25 deg
  downstream from square, camera at about 25 deg to the line); upright men standing back seen
  three-quarter to frontal (square to about 65 deg upstream); bent and upright alternate.
  Clothing (13 men): caps 11, knitted cap among them, coats or jackets 5 clear, aprons 3.
  Confidence: tones high as measured, floor reading medium, stance low-medium.
- **S001 addition (flash plates read for stance and clothing, historian r18).** R108 (p.19,
  leaf 40): aisle floor box mean 66 to 69 against the white cloth 126, dark jacket 53, mid
  jacket 75; first man torso near frontal (turned upstream), second in profile (downstream).
  R002 (p.109, leaf 132): floor 31 to 33 against white coat 97; one man each side of the stand,
  square, facing each other. R003 (p.110 upper, leaf 133): far-side and near-side men square,
  facing each other, clustered; four apron men in file facing along the line. Clothing counts
  over R002, R003, R110, R111, R112 (spring 1914, 31 men): shirt sleeves 15, waistcoat over
  shirt 2, dark jacket 5, light long coat 2, dark top of unknown kind 7; aprons 6 clear and 3
  possible; heads bare 13, cap 7, hat 1, unknown 10. Confidence: low-medium (halftones about 100
  lines per inch).

## Added by historian (slice 2 build dossier, 2026-12-14)

Detail: `docs/research/slice2_build_dossier.md`. Repository material only; no new source ids, no
web requests. Quotes short. No chassis-line outcome figure recorded (holdout rule).

- **S001 addition (Model T dimensions, p.20, leaf 41, page image read 2026-12-14).** "The 1914
  "Model T" Ford car is 56-inch gauge, 100-inch wheel base, has wood-spoke wheels". Good for: the
  chassis model and stand spacing. Tyre or wheel diameter not found in S001 (OCR search for
  "30 x", tire, frame length: none). Rights: PD. Confidence: high.
- **S001 addition (chassis chapter, page images read 2026-12-14).** p.139, leaf 162: first high
  line "rails 26¾ inches above the shop floor" (confirms 26¾, not 26½); "Two other high lines were
  soon installed, 24½ inches high". p.137, leaf 160 caption: "endless-chain idler at south end of
  chain"; tank platform "filled two-high, with tanks standing on end". p.144, leaf 167 caption
  "Looking to southwest; shows overhead chain-hoist rails". p.148, leaf 171 captions: chain-driving
  belt in "sheet-steel casings"; driver "sitting on the gasoline tank"; lever man on "a lever
  hooked over the rear axle". Plates of leaves 160-174 and 179 read for layout, men and postures.
  Rights: PD (may ship). Confidence: high (wording), low-medium (plate readings).
- **S142 addition (pp.761-762, page images AM38 leaves 888-889, read 2026-12-14).** Early-1913
  stationary assembly: "There are no elaborate assembly stands"; gangs each do "allotted work, and
  no more, and then moving to the next frame or stand"; "Everything is delivered in proper
  sequence to the assembly floor by gangs of truckers"; mufflers "placed on the floor in handy
  positions"; "A special truck, Fig. 8, is run under the rear wheels, and off they go to the
  testing room" (Fig. 8 "Truck for Rear Wheels"). Dated before State A (visit early 1913). The same
  pages print output figures: not recorded. Rights: PD. Confidence: high (eyewitness).
- **S143 addition (pp.442-443, page images AM39 leaves 459-460, read 2026-12-14).** Stationary
  horses: high stands under the rear axle, "the short horse" under the differential casing, frame
  "on the tall horses"; dash assemblies "brought down on the big truck at the right, one being
  left beside each assembly stand"; gasoline tanks "beside the cars, and also on the truck"; "The
  front wheels are placed in position first"; bodies "in the second pile". Fig. 11 (R057) is cited
  by number only, as its printed title states a rate. Rights: PD (photo may ship). Confidence: high.
- **S147 addition (pp.22-25, local spread images, read 2026-12-14; c.1915-16, post-B).** Final
  assembly: chain conveyor "constant speed of 8 feet per minute" (conflicts with S001's 72 in/min,
  c. June 1914); tanks "down from the fourth floor on a conveyor outside", through a chute onto a
  bridge with "a gasoline pump"; motor "elevated by a hoist, and lowered into place while the
  chassis is moving"; dash "deposited by a chute from the second floor"; wheels through "vertical
  chutes, extending through the ceiling" from the third floor; radiators on a bridge "delivered
  by a belt conveyor"; starter wheels "sunk into the concrete floor, and driven by an overhead
  motor". Photos R085-R087. Good for: equipment form; not for April 1914 dating. Rights: PD.
  Confidence: medium (later state).

## Added by historian (slice 2 inputs, 2026-12-14)

Detail: `docs/research/slice2_inputs.md`. Repository material only; no new source ids, no web
requests. No chassis-line outcome figure recorded (holdout rule).

- **S106 addition (v.47 Aug 1914, local page images `EM_v47_seq0748`, `seq0750`, `seq0751`, read
  2026-12-14).** p.674 and p.675 carry the halftones of S001 leaves 160 and 161 (R007, R008) at
  300 dpi, about twice the linear resolution of the S001 scan; p.674 text: "The chassis slid on
  its axles as pulled by the chain". p.672 plan: a column line 4 ft (+-2) south of the south end
  of the rails, then every 20 ft; scale 5.29 px/ft on this copy by the 327-ft dimension. Good for:
  chassis spacing (no chassis on these two plates), rail stands, column phase. Rights: PD.
  Confidence: high (text), medium (scaled phase).
- **S303 addition (R017, LoC print 755).** Measured: axle gap between successive chassis on the
  roller frames 49-59 in, pitch 12.4-13.3 ft against the 100-in wheelbase (method in the detail
  file). Camera looks in the direction of travel (noses away from the camera), not back south.
  Confidence: medium (measurement), medium (direction).
- **S001 addition (p.146 upper plate R012, leaf 169; p.143 R011, leaf 166).** R012: axle gap about
  43 in (33-55) on the chain with wheels on, scaled by an estimated 30-in wheel; R011: tanks of
  successive chassis equally spaced. Confidence: low (970-px scan).
- **S143 note (p.442, verified).** The sentence on parts "delivered to the assemblers in lots
  sufficient for 50 cars each" stands under "Assembling the Units for Ford Cars" and refers back
  to S142's stock practice ("put up in lots sufficient for 50 automobiles", S142 p.759, OCR only);
  it is not stated for chassis assembly in particular.
- **S147 addition (p.22, spread image).** "the point where the chain conveyor engages the frame and
  axles" (c.1915-16, post-B). No text on dogs, hooks or spacing found in S001, S106 pp.666-676 or
  S147 pp.22-25.

## Added by historian (slice 2 matched cameras, 2026-12-14)

Detail in `docs/research/matched_cameras_slice2.md`. No new source; additions to existing ids.

- **S106 addition (v.47 p.672 plan, east wall, read at 3x on the 300-dpi copy `EM_v47_seq0748`).**
  Besides door D (gap in the east-wall line at about Y 608-625 on my scaling, 5.3 px/ft from
  the rails' south end), the wall line has a second gap drawn with the same jamb symbols at about
  Y 411-428 (s about 184-201), unlabelled, just north of the body-chute box. Tank conveyor
  crosses the wall at about Y 281-287. Confidence: medium that the gap is drawn, low that it is
  a door. Rights: PD.
- **S001 addition (captions, page images leaves 164-171).** Direction captions verified on the
  page images: p.141 "View looking southeast, toward the gasoline-tank platform"; p.143 "Looking to
  Northwest"; p.144 "Looking to southwest; shows overhead chain-hoist rails"; p.145 "Looking
  southward from radiator platform"; p.146 "Looking southward, showing radiator platform" and
  "Looking northward from radiator platform". p.148 lower plate: a column carries a painted "15"
  near its top. p.136 (leaf 159, OCR only): in September 1913 stationary assembly used two lines
  of floor space 600 ft long (other figures on that page are holdout material and not recorded).
  Confidence: high (captions), medium (OCR number).
- **S143 note (p.442 text, OCR).** Fig. 11 is described only as "taken in the assembling
  department"; no building or floor is named. Dash assemblies are brought on a truck and left
  beside each stand; bodies stand in piles nearby. Confidence: high (text says no more).
- **S303 addition (R017 direction re-derived, 2026-12-14).** Camera looks downstream, about
  45 deg west of north, lens about 4.6 ft, X about 809, Y about 549 (analytic, wheel size
  estimated). Confidence: medium (direction), low (position).

## Correction by historian (C7, R008, 2026-12-15)

Detail: `docs/reference/photo_index.md` R008 and `docs/research/matched_cameras_slice2.md` 4.2.
No new source.

- **S001 / S106 correction (R008: S001 p.138, leaf 161; same halftone S106 v.47 p.675).**
  - **Superseded reading** (photo index, 2026-12-08; dossier section 6 row 3, 2026-12-14): camera
    "at the line's left side", looking north; dossier "X ≈ 797 (west side of L2)". Carried into
    `world/cameras/slice2/R008.json` (X 797, Y 287), which is not edited here.
  - **Corrected reading** (D114 ruling 3): the near line is probably **Line No.1**, under
    construction, with Line No.2 further left. The camera stands east of Line No.1, about 1 ft
    inside the east wall (X about 817, Y about 282 or 302), looking NNW about 24 deg west of
    north, lens about 6 ft, HFOV about 50 deg.
  - Basis: a 20-ft column row solve on the 300-dpi S106 copy. The Line No.2 reading needs 8-in
    columns.
  - Date consequence (not settled): Line No.1 would be one of the "two other high lines" installed
    after the first, "24½ inches high" (S001 p.139, leaf 162).
  - Parameters that cite this plate: `chassis.B.stock.mufflers.capacity`, `.initial`, `.lot` and
    `.reorder_point` (`sim/params/chassis_estimates.json`, "pile of mufflers beside the lines;
    one pile per line"). They name no line, so they are unaffected.
  - Not parameters, but they cite the plate: `world/lighting/johnr_fa.json` (diffuse light, floor
    oil) and the `photoRefs` of `env.johnR.column` and `env.bldg.johnR_fa.shell`. Unaffected.
  - Affected: the R008 camera file (line 2 assumed). Also the slice2_inputs.md rail-stand reading
    of "the near line" (stand spacing not established, no parameter); under H1 those are
    Line No.1's stands (24½-in rails, not 26¾).
  - Rights: PD (may ship). Confidence: low (H1 is not a stable solve).

## Added by machinery pass 27 (2026-12-15): R004 plate readings for new objects

No new source. All readings are from **S001 p.110 lower (leaf 133), photo R004**, on the
blind-key crop (`docs/qa/round-14.blindkey.json`, crop [142, 840, 678, 358]). Frame fractions
are x right, y down. Sizes and heights are converted through `world/cameras/R004.json` and are
**estimates**: per D138 ruling 4 that camera may be slightly off. Work order:
`docs/research/check4_target_plate.md` (W2, W3, W8, W9).

- **`prop.bg.rack_flywheel_fill`** (state B; placed on `bg.flywheel_racks.01` and `.02`)
  - Plate: at x 0.66-0.88, y 0.38-0.62, at least four tall stacks of pale round parts, packed
    edge to edge into an almost solid wall, uneven in height and lean.
  - Built: 7-9 wheels per stack on each of the three shelves (seeded), 2.5 in per wheel,
    flywheel 14.63 in (S311, D023).
  - Estimate: the count per stack is read off the plate (six to seven visible per tier, gaps
    above).
- **`mach.bg.pipe_lattice`** (three segments on the valley lines X 562.4, 582.2, 602.1)
  - Plate: the top 40 % of the frame is thin horizontal members at many levels, lit along their
    edges, with small pale fittings.
  - Built: six E-W runs of 1-1/4, 2 and 3 in pipe at Y 143.0-146.5 and 155.0-157.5, 10.6-11.2 ft.
  - Estimate: diameters from the width on the plate at their depth (1-3 px of 678). Heights are
    set to clear the existing overhead (duct, jacks, pulleys) below the roof-frame chords at
    12.725 ft. The service (steam, air, water) is not determinable.
- **`mach.bg.pipe_drop`** (two: (570.0, 145.0) and (588.9, 157.5))
  - Plate: vertical drop pipes at x 0.36 and x 0.85.
  - Built: 1-1/4 in drops from 10.6 ft down to 6.4 ft, each with a globe valve.
  - Estimate: the lower end is read where the plate's verticals fade behind the men and the
    stacks.
  - The plate also shows verticals at x 0.47 and 0.52. They are not built: existing drop cords,
    lamps and the drive belt stand at those positions in the model.
- **`mach.bg.pipe_column`** (on column (582.231, 141.5), the plate's left column)
  - Plate: a thinner pipe at x 0.19-0.205, beside the column at x 0.155-0.19. Fittings at
    y 0.31-0.37, a clamp at y 0.30, a collar on the column at about y 0.40.
  - Built: 3-in pipe (about 0.35 ft wide on the plate at about 26 ft). Clamp at 7.4 ft, tee and
    valve at 6.6 ft, union at 6.05 ft, collar 5.85-6.07 ft.
  - Estimate: heights are read on the column plane.
- **`prop.rack.magneto_finished`** (end frames and top lip added)
  - Plate: the low structure at right foreground has a panelled front with a lip along the top.
  - Built: 2.5 in end-frame border and a 1.25 x 0.75 in lip.
  - Estimate: proportions from the plate.
  - The plate's structure looks transverse and longer than the model's rack. The rack's place and
    size (simulation layout) are not changed.
- **State B drive belt span** (`world/src/lineLayout.ts` `BELT_SPAN`)
  - Plate and caption (S001 p.110): the chain is driven by a belt to a worm shaft. The plate
    shows a belt rising from the drive to the overhead.
  - Built: `magneto.B.prop.belt01` now runs from its foot at 2.0 ft up to the hung shaft over
    the line bay (Y 149.556, 10.25 ft; dressing `jackShaft.height`), with a 14-in pulley on that
    shaft.
  - Estimate: which overhead shaft drove the worm is not stated. The hung shaft directly above
    is taken.

Confidence for all: low.

## Added by machinery pass 28 (2026-12-15): R112's overhead member and R004's upper-left pulley

No new source. Work order: D144 ruling 3 and D145 rulings 2 and 3 in `docs/decisions.md`, from
`docs/research/r112_camera_resolve.md` (sections 4-6) and `docs/research/r004_camera_resolve.md`
(section 5). Plates: **R112** (S001 p.107 lower, leaf 130) and **R004** (S001 p.110 lower,
leaf 133), both PD. Positions are through the committed `world/cameras/R112.json` and
`R004.json`; they must be re-derived if either camera file changes (D145 ruling 4).

- **`bg.r112_duct.01` (`mach.bg.duct_ns`) removed.** R112's own plate contradicts it in direction
  (about 5 deg tilt against the band), extent (77 px past the band's end) and size (26-38 px
  against 16-22): `r112_camera_resolve.md` section 4, D145 ruling 2. The asset file and its
  manifest entry stay: the background bake's hash record (`assets/light/shop_se.lightmap.json`
  `background.assets`) names it, and that check is all or nothing.
- **`bg.r112_member.01` (`mach.bg.pipe_6in_r112`)**:
  - Line: the plane of R112's band (centre line v = 40.70 - 0.0272 u) intersected with the plane
    of R004's member A (u 145-329, v 25.6-51.4), both file poses (the document's triangulation,
    repeated in `renders/dev/mach/pass28/scripts/line.mjs`): bearing 125.2 deg, 0.7 deg slope
    (built level).
  - Run: from the point over R112's post where the band ends (u 466) at (583.283, 150.781) to
    where R004 last shows member A (u 20, v 8.5) at (589.960, 141.309): 11.59 ft. Not extended
    beyond what either plate shows.
  - Underside 9.3 ft (D145 ruling 3; the triangulated line lies at 9.4-9.5 ft at its centre).
  - **Diameter 6 in: `estimate`, confidence low.** R112's band/post ratio gives 7.5-10.4 in for
    an 8 in post; R004's member A gives about 2-4 in. 6 in is the low end of R112's range and the
    nearest it comes to R004's reading; a pale object in a flash exposure blooms wider (D145's
    reason, not a measurement).
  - Material: `mat.mach.sheet_steel` (black sheet iron, albedo 0.30, with grime), the same slot
    as the pass-8 duct body (`mach.bg.duct_run`). The documents' "pale" is read under R112's
    flash, which prints any near overhead object pale; it is not a paint reading, and nothing is
    set to a plate brightness (D082). `estimate`: what such a run was in a 1914 shop.
    Section round (D145); pipe or round duct not determinable.
  - Hanger: none is resolved in either plate. One flat strap to the bottom flange of the girder
    on row Y 141.5, where the run passes 0.2 ft under it, is an `estimate`.
- **Shaft pulley d24 at (590.169, 141.5) not drawn** (`world/src/instances.ts`
  `ENV_DRAW_EXCLUSIONS`). It came from the procedural slot hash (row Y 141.5, segment X 582.23,
  slot 8 ft), not a source; R004's plate shows straight members and no disc where it projects
  (`r004_camera_resolve.md` section 5, corner pulleys; D144 ruling 3). The hash, the seed and
  the laid-out instance set are unchanged; only its drawing is skipped.
- **Hung-shaft pulley d24 `far.far_line_bay_shafting.05` at (583.731, 149.556) not drawn** (same
  list, layer "dressing"). An undriven 24 in filler pulley from the seeded slot order of
  `make_background.ts` section 10, no source, no belt or machine on it. The sourced member above
  passes through its rim; R112's plate shows the band ending cleanly on top of the post with no
  disc (`r112_camera_resolve.md` section 4; D145 ruling 3). The dressing file and its seeds are
  unchanged.

Confidence for all: low.

## Added by machinery pass 29 (2026-12-15): the two ends of R112's overhead member

No new source. Work order: QA round 15 notes N5, N6 (d) and N12 (both ends of
`bg.r112_member.01` stop square in mid-air). Plates: **R112** (S001 p.107 lower, leaf 130) and
**R004** (S001 p.110 lower, leaf 133), both PD. Readings: `docs/research/r112_camera_resolve.md`
table 2 rows P8 and P9 and section 4; `docs/research/r004_camera_resolve.md` row R5. Sizes are
plate widths converted through the committed `world/cameras/R112.json` at the member's
north-west end point (583.284, 150.781): 24.4 ft from the lens, 2.19 px per inch
(`renders/dev/mach/pass29/scripts/proj.mjs`). Both pieces are new assets placed with the
member's own transform; the member's asset and placement are unchanged.

- **`bg.r112_member_ends.01` (`mach.bg.pipe_r112_drop`): `estimate`, confidence low.**
  **Removed in machinery pass 30** (D152's exit condition: QA round 16 read it as a tell at
  R004 and as a mid-air fault at W04 and W08); placement, asset and builder are gone. The
  readings below are kept as the record of what R112's plate shows at the member's
  north-west end; the cap (`.02`) keeps its id.
  - Diameter **8.2 in (7.8-8.7)**: the post's silhouette, 17-19 px (P9; 19 px raw, about 17
    after 2 px of halftone blur).
  - Lower end **6.0 ft (5.9-6.1)**: the post's lit field ends sharply at plate v 121 (P9); below
    it only a thin line drifts off the vertical (u 456 to 450 over v 130-160), which is not the
    post's continuation. This is the lowest point the plate shows of it.
  - A girth joint at **7.05-7.27 ft**: the dark mark at v 87-93 on the lit field (P9); what it
    is, is not determinable.
  - A flanged joint **12.5 in (+-1.8) across at 9.11-9.29 ft**: the block over the post, u
    444-472 at v 30-35 (P8; read there as "a flange, elbow or bearing block, n.d."); set 0.04 ft
    below the plate reading so that it clears the member's underside (9.3 ft). Above it a
    reducing tee of the drop's size takes the 6 in run.
  - **Pipe drop, not structural post, as far as the plate and the plan can tell.** The plate
    alone does not decide (P9: "a column with a light painted field, or a vertical drop from
    the band. n.d."). At this point a post to the floor would stand in the magneto line: 0.7 ft
    from the line axis (Y 151.5; State B chain X 530-590), with the line's props 0.6 to 0.8 ft
    away in State A and 1.1 to 2.3 ft in State B (`world/layout/magneto_A.json`,
    `magneto_B.json`, `magneto_B_early.json`), where no column of the grid stands. So
    the piece is drawn as what the plate shows, a drop of the member's material ending open
    at 6.0 ft. S142's "overhead hot-air ducts" (cited, not re-read) supports a duct drop in
    kind only.
  - Material: `mat.mach.sheet_steel`, the member's slot.
- **`bg.r112_member_ends.02` (`mach.bg.pipe_r112_cap`): `estimate`, confidence low.** The
  south-east end stays where machinery pass 28 put it, 0.2 ft under the bottom flange of the
  girder on row Y 141.5 that its strap hangs from. Reasons for not carrying it further: (1)
  along its bearing the member would run in R004's frame from u 20 to the left edge, and the
  plate there shows no lit member on the line of member A (grey levels about 2-3 of 10 against
  4-5 on the band at u 20-60; brightness used only to find the band's end); (2) a turn up at
  the end would run into the girder's 7 in flange above it. Closed with a sheet-metal slip cap,
  6.5 in across, with a rolled bead; added length 0.03 ft. Material as the member.
- **`bg.r112_member_ends.03` (`mach.bg.pipe_r112_nw_end`), machinery pass 31 (D161):
  `estimate`, confidence low.** The north-west end, open in mid-air since the drop came out
  (machinery pass 30), is closed with the same slip cap (shape of `mach.bg.pipe_r112_cap`
  mirrored onto the end at (583.284, 150.781)) and hung by one flat strap of the south-east
  strap's section (0.1 x 0.04 ft) from a saddle on the member's top 0.2 ft in from the end,
  (583.399, 150.617, 9.8), up to the north flange edge of the roof-frame bottom chord on frame
  line Y 149.556, (583.399, 149.681, 12.725), with a clip tab up the flange face and a lip over
  it; 3.05 ft long, 17.5 deg off vertical. Reasoning (D161): a strap to the nearest steel is
  ordinary practice for a hung run, and leaning to the chord keeps it 0.93 ft north of the hung
  shaft on the same frame line, where a vertical rod would hit the shaft (D152); R112 (S001
  p.107 lower) shows a pale upright rising from the band's end to the plate's top edge (u
  472-484, v 0-15 of the R112 crop, about 12 px wide) within about 2 px of the strap's
  projection, wider than a 1.2 in strap would print
  (`renders/dev/mach/pass30/R112_plate_levels_above_band_end.txt`); R004 (S001 p.110 lower) is
  dark along the strap's line and neither supports nor contradicts it; the chord is itself an
  estimate (D155). Not reproduced: R112's lit post under the band end. A separate asset in the
  member's frame, because an origin at the north-west end would stand inside the magneto line
  envelope. Material as the member. Clearances measured in
  `renders/dev/mach/pass31/clearances.txt`.
- **`bg.bench_stand.*`, `bg.bench_stand_nb.*` (`prop.bg.wip.pr_stand`), machinery pass 32
  (QA round 16 N3): S001 and `estimate`, confidence low.** Runs of seven piston-and-rod
  assemblies (one seeded gap: six drawn) standing on their crowns in two staggered rows, rods up and
  leaning 3-15 deg, big-end eyes open at the top. What: S001 p.105 (leaf 128, R110, "South
  bench, looking east"): the assemblies stand on their crowns with the rods up, skirts almost
  touching, in runs along the bench on both sides of the slide over the whole visible top
  (identification high for R110's near half, medium for its far half); S001 p.107 lower (leaf
  130, R112): a packed mass of open big-end eyes at the near end (medium); S001 p.107 upper
  (R111): dark parts crowding the top, not separable at the plate's size (low). Sizes: piston
  3.75 in (S001 p.18), three ring grooves near the crown (S001 p.197; one drawn), rod as the P
  table of `world/blender/build_background.py` (estimates). Materials: the piston is machined
  grey iron (S001 p.197, "machined all over") in `mat.cast_iron_machined_small`; the rod a drop
  forging as forged (S001 p.197) in `mat.mach.iron_cast`. Counts: 28 runs (168 assemblies) on
  the seven piston-and-rod benches, in place of the 13 baked standing clusters of machinery
  pass 11 (each up to 15 standing and 2 lying, with seeded gaps) and in the free top between the other
  loads; placed by `world/tools/make_background.ts` section 19, seeded, no overlap with any other
  bench-top piece or the work-slide, within 1.6 ft of the bench centre line (vise jaws reach 1.88
  ft), and 0.45 ft clear all round of each man's work piece (his hands and forearm). Number and places are estimates: the plates show more
  assemblies than this (R110's near bench alone about 60 to 100 in view, a count by eye) and the
  other loads of section 8 keep their places. Why a new asset: the baked pieces' eight-sided
  pistons render as flat-faced blocks (hard edges at 45 deg against the 40 deg smoothing angle)
  and their files cannot change without invalidating the background bake.
- **`mat.cast_iron_machined_small` tint 0.7 -> 0.195 (machinery pass 32): `estimate`,
  restoring the alias's own recorded target.** The alias (light pass 7b) records "linear about
  0.10" for oiled, handled turned grey iron against the slot colour of that time (sRGB 0.5).
  Materials pass 2 (D058 item 3, S319) raised the slot colour to the clean-iron reflectance
  (linear 0.512 green) without changing the alias, so it drew small pistons at about linear 0.36
  (paler than the alias's reasoning allows). 0.10 / 0.512 = 0.195. Not fitted to any plate
  (D082). Used only by the piston-and-rod bench pieces of the background layer.
- **`bg.bench_dress.*`, `bg.bench_dress_nb.*` (`prop.bg.wip.litter`, `prop.bg.can_parts`),
  machinery pass 33 (QA round 17: benches sparse; R111's near strip bare): S001, S107 and
  `estimate`, confidence low.** Kinds only from the sources (per-view table in
  `docs/research/mach_pass33.md`): loose small parts lying on bench tops and on the floor
  (S001 p.197: piston pins, rod-cap bolts and nuts, drop-forged rods; S001 p.106: "the rods
  come to the bench by themselves"; S001 p.107 lower, R112: assemblies among loose parts; floor:
  S107, R001, "small washers or nuts and a rod lie on the boards", and hist_r18 section 4 item
  8) and open sheet-iron cans of small parts (S001 p.272: pieces moved "in a box or can";
  hist_r18 section 4 item 3: R110 "pistons in cans"; photo_index R111: "parts boxes on the
  bench"). Sizes (patch 1.2 x 0.5 ft; can 6.5 in across, 6 in high), contents, counts (72
  placements: 45 litter patches and 13 cans on the bench tops, 14 litter patches on the floor),
  places and turns are estimates, seeded by `world/tools/make_background.ts` section 20, not
  read off any plate (D082, D087). Not added because no source shows them at these benches:
  stools (S001 p.111: the men stand; "a stooping posture very soon tires the workman"), rags
  (only on other lines: R108, S001 p.120). Materials of the existing bench pieces (forging,
  small machined parts) and the black-sheet slot for the can.
- **`prop.bg.work_slide_sheet` (both slides, `bg.north_piston_bench.03`,
  `bg.south_piston_bench.01`), machinery pass 33 (QA round 17: pale chute pieces at R110):
  S001.** S001 p.110 (OCR): work-slides are "usually inclined sheet-iron troughs": the trough
  now uses the black-sheet slot (`mat.mach.sheet_steel`, the library's "trough linings"). The
  machined-steel "worn bright" trough of machinery pass 13 had no source; measured on `main` at
  R110 (albedo debug output) it was the palest surface on the bench, albedo grey 128-142 against
  the bench top's 65. Its lod1 pieces (six-sided drums, flat end caps square to the camera) are
  replaced by the lod0 lying assemblies with twelve-sided smooth pistons. Form and sizes as
  `prop.bg.work_slide` (estimates there).

Confidence for all: low.

## Added by historian (photographic process of the scored plates, 2026-12-15)

See `docs/research/photo_process_plates.md` and `docs/research/photo_process_scripts/`.

- **S357 Library of Congress catalogue record for S001, LCCN 15026954 (MARCXML,
  `https://lccn.loc.gov/15026954/marcxml`, read 2026-12-15).** Rights: catalogue data, factual.
  Good for: MARC 300 "x, 440 p.", "illus., (incl. ports., forms) fold pl., 2 fold. plans.",
  "26 cm." (binding height, rounded up). Used to check the scan resolution of the S001 page
  images. Confidence: high for what it states.
- **S358 Internet Archive item metadata and scandata for S001's Google scan
  (`fordmethodsandf00faurgoog`, read 2026-12-15).** Rights: metadata, factual; the scan is of a
  public-domain book. Good for: page images at 133 ppi (`<dpi>133</dpi>`, metadata "ppi 133");
  the PDF's page images are the same pages rescaled by 1.126 (measured, about 149.8 ppi).
  Confidence: high for the stated value; the leaf measures 24.5 cm at 133 ppi against S357's
  26 cm (implied 125.5-133 ppi).
- **S001 additions (page images read 2026-12-15, leaves outside 150-175).** p.104, leaf 127:
  the chapter's writer worked through "three weeks of study and photograph-taking"; p.108,
  leaf 131: "one diagram and three photographs are shown" (the piston-and-rod job, i.e. R110,
  R111, R112); p.227, leaf 250: "The pictures are flash, actual work, no posing." (commutator
  chapter); p.299, leaf 322: "shown idle in this posed picture" (bushings). Confidence: high
  (read on the page image).

## Added by historian (girders vs plates, 2026-12-15)

Report: `docs/research/girders_vs_plates.md`. No new source; two pages newly cited.

- **S001 addition (p.283, leaf 306, OCR only, not checked on the page image).** Motor-assembling
  floor: brake bands come down chutes from the fourth floor to "an endless belt placed on the roof
  beams", OCR "11)2 feet long" (probably 192), which carries them to a switch overhead between the
  two motor-assembly lines. Described for mid/late 1914; a different department from the magneto
  line. Good for: an overhead conveyor carried on roof beams exists in the shop. Rights: public
  domain. Confidence: medium (OCR).
- **S142 addition (p.760, cited from `docs/research/periodicals.md` §(vi), read there on the page
  image; not re-read here).** Heating "by overhead hot-air ducts in the old part, but in the new
  portion it comes up around the steel columns" (American Machinist, 8 May 1913). Which part of
  the machine shop is "old" and which "new" is not stated; the south-east sawtooth block was built
  in 1911-12 (S343-S347). Rights: public domain (1913). Confidence: high for the wording, low for
  which bay it covers.

## Added by historian (air clarity and lamps by day, 2026-12-16)

Report: `docs/research/air_and_lamps.md` (D162 ruling 3). Scripts:
`docs/research/air_and_lamps_scripts/`. Proposed entries; the chief architect decides adoption.

- **S001 addition (p.401, leaf 426, page image read 2026-12-16).** "ARTIFICIAL LIGHTING. The
  floors are lighted by about two thousand ceiling-placed reflectors and clusters, each cluster
  made up of four 60-watt tungsten lamps, having individual switches concealed in the pillars.
  Clusters supplied by the Western Electric Company." Craneways: fourteen 5,000-candle-power
  Cooper Hewitt quartz lamps, 60 ft apart, in the roof peak 76 ft up. Scope: the new six-storey
  buildings, in use from about 20 August 1914 (p.410, leaf 435, OCR). Not the machine shop, not
  State A or B. Corrects the citation "p.407, leaf 432" in `world/lighting/shop_se.json`.
  Rights: public domain. Confidence: high (wording), high that it is the new buildings.
- **S001 addition (p.404, leaf 429, page image read 2026-12-16; p.406, leaf 431, OCR).** New
  buildings: "the night lighting is made as good as can be by placing of a great number of
  electric lamp clusters, each cluster provided with an individual switch so that lighting any
  one location need not waste current by turning on lamps where illumination is not needed."
  The lamps are presented as night lighting switched locally; the floors as "the best
  day-lighted of any shop floors within my observations" (p.406). Arnold blames poor machine-shop
  lighting on overhead countershafts and belts. Rights: public domain. Confidence: high for the
  wording; medium as evidence for practice in the older shop.
- **S107 addition (lamps, historian 2026-12-16, `lamp_greys.py`).** R001 (daylight time
  exposure, 1913): the lamps under the three visible pendant domes are not lit. Bulbs or sockets
  under the nearest dome median 0.26 and 0.30 (max 0.46), darker than the air behind them (0.38);
  dome undersides 0.30-0.35, dome tops 0.47; white sleeve 0.88; no glow, halo or secondary
  shadow. The nearest dome carries two lamps or sockets. Rights: public domain (NARA).
  Confidence: medium-high for unlit at the moment of exposure.
- **S107 addition (air, historian 2026-12-16, `r001_dark_lift.py`, camera `world/cameras/R001.json`).**
  Darkest values of black objects against distance: pipe legs 0.012 at 3.9-5.2 m, 0.024-0.031 at
  6.7 m; caps and coats 0.039-0.059 at 7.3-10.0 m; paper black 0.012-0.016. Top sixth of the
  frame: darks lifted to 0.13-0.29 including members 3-6 m away, so not all haze. Read as haze
  with a bracketed print curve (L proportional to v^k, k 1.2-2.2), scattering coefficient below
  about 0.002 per m at bench height and below about 0.006 per m overhead (upper bounds).
  Confidence: low (order of magnitude).
- **S303 addition (lamps, historian 2026-12-16).** R017 (LoC 3a20510): pale ceiling bar max 0.74,
  under the plate's clip (1.00) and the nearest white tyre (0.80); R018 (LoC 3a21293): two
  pendant dome bowls max 0.81 and 0.89, below the window glazing (0.93) and the clip, no hot spot.
  Neither shows a lit lamp. John R building, 1913-14, not the machine shop. Confidence: low-medium.
- **S120 addition (ch. VII, Gutenberg #7213, read 2026-12-16).** "When we put up the older
  buildings, we did not understand so much about ventilation as we do to-day. In all the later
  buildings, the supporting columns are made hollow and through them the bad air is pumped out
  and the good air introduced. A nearly even temperature is kept everywhere the year round and,
  during daylight, there is nowhere the necessity for artificial light." Whether the daylight
  clause covers the older buildings is ambiguous. 1922. Rights: public domain in the US.
  Confidence: medium (late, scope unclear).
- **S142 addition (p.760, page image read 2026-12-16, local `AM38_leaf887.jpg`).** After the
  heating sentence: "Great attention has been paid to this feature, which also includes an air
  washing and humidifying plant to add to the comfort of the men. This is said to reduce the
  temperature ten degrees or more in summer". Floors "cleaned with hot soda ash every Sunday".
  Fig. 5, "Temporary Storage in Main Craneway": long daylight view whose far end stays legible
  (weak bound on haze; possibly retouched). Rights: public domain. Confidence: high (wording).
- **S330 addition (Clewell 1913, pp.7-15, djvu OCR read 2026-12-16).** Daytime artificial light
  "when necessary at certain portions of the day due to clouds or smoke"; lamps switched in rows
  parallel to the windows since "the lamps most distant from the windows will usually be
  required at times when the natural light near the windows is entirely adequate" (§14). General
  practice, not Ford. Confidence: medium (OCR).
- **S359 Chapman, W. H., "Plumbing in an Automobile Factory," Domestic Engineering v.63 no.6,
  10 May 1913, pp.404-405.** archive.org `sim_plumbing-heating-piping_1913-05-10_63_6` (djvu
  OCR read 2026-12-16; page images not read). Rights: US public domain (1913). Good for: Fig. 3
  toilet room in the "older machine shop" with a "fresh air pipe from the heating and
  ventilating system"; Fig. 5 "General View of New Machine Shop": "Note the natural lighting of
  this shop, which is much superior to that shown in Fig. 3 in the older shop. The heating and
  ventilating ducts for this shop are all under the floor and the outlets are all at the
  columns." "The distance from the floor line to the bottom of the trusses in the machine shop is
  approximately 14 ft." Toilet exhaust fans for "a six minute air change in each toilet room"
  (25 fans, 29,235 cfm, toilets only). All work since June 1911 by the W. E. Wood Co.
  Confidence: medium (OCR; figures not seen).
- **S360 O'Brien, T. H., "Novel Features of the System Installed at the Ford Motor Company's New
  Plant, at Detroit," Heating and Ventilating Magazine v.11 no.9, Sept 1914; and "The Pent
  Houses for the Ford Motor Company's Machine Shop," v.11 no.10, Oct 1914.** archive.org
  `sim_energy-engineering_1914-09_11_9`, `sim_energy-engineering_1914-10_11_10` (djvu OCR read
  2026-12-16). Rights: US public domain (1914). Good for: the new six-storey buildings only:
  Sirocco fans of 56,000 cfm, air washers and purifiers, winter recirculation through a purifier
  removing "particles of dust, soot, oil and other vapors taken up by the air in its passage over
  the machines and workmen". Confidence: medium (OCR); not the south-east shop.
- **S361 Patterson, F. A., "Factory Illumination," The American Architect v.107 no.2044,
  24 Feb 1915, pp.135-136.** archive.org `sim_american-architect-and-architecture_1915-02-24_107_2044`
  (djvu OCR read 2026-12-16). Rights: US public domain (1915). Good for: general practice:
  saw-toothed roofs to use daylight; "no manufacturer has yet been able at all times of year to
  so operate his factory that no artificial light will be needed." Confidence: medium (OCR).
- **S362 "Making the Ford Motor Car," The Iron Age v.89 no.23, 6 June 1912, pp.1383 ff.**
  archive.org `sim_chiltons-iron-age_1912-06-06_89_23` (djvu OCR read 2026-12-16). Rights: US
  public domain (1912). Good for: sawtooth roofs at one storey over the machine shop floors; Fig.
  5, foundry pouring floor, caption cut in the OCR ("... cial Lighting"); Fig. 18 enclosed
  toilet with suction fan exhausting "through the roof transoms above". Page images not read
  (would need a yes). Confidence: medium (OCR).
- **S363 NIOSH, "Criteria for a Recommended Standard: Occupational Exposure to Metalworking
  Fluids," DHHS (NIOSH) Publication 98-102 (1998).** https://www.cdc.gov/niosh/docs/98-102/
  Seen through a web-search summary only (2026-12-16); the document was not opened. Rights: US
  federal work, public domain. Good for: recommended exposure limit 0.4 mg/m3 thoracic,
  0.5 mg/m3 total particulate; modern shop concentrations mostly near or below that. Used only
  to anchor the physical bracket of extinction in `air_and_lamps.md` §3.3. Confidence: low
  (summary, not read).
- **S364 Sinclair, James A. (ed.), "The Sinclair Handbook of Photography," 2nd ed. (London:
  James A. Sinclair and Co., 1913); chapter IX "Flashlight Photography" by F. J. Mortimer.**
  chestofbooks.com transcription (index page and "Flashlight-Photography-Part-2/-3.html"), read
  2026-12-16 through web-fetch summaries quoting the text; page images and page numbers not seen.
  Rights: US public domain (1913); Mortimer's death year (1944) is from memory, not verified this run,
  so UK and EU status not established: cite and quote briefly. Good for (portrait and group practice, British): portrait
  diagram, flash "8 feet above the floor, if possible", not "too near the ceiling"; groups: light
  "as high as possible" so one person's shadow does not fall on the next; "the nearer the light
  is to the sitter the harsher the shadows"; "a small screen" against direct light into the lens;
  main light "8 or 10 feet high ... screened from the lens"; "a piece of cheese cloth" on a frame
  in front of the light to diffuse it; "a single light of small area ... will give harsh
  shadows"; one main flash and a smaller one "at a distance of a yard or two"; charges for a rapid
  plate ("say, 200 Watkins") at f/8 by distance from the sitter's head: 5 ft 12 gr, 10 ft 30, 15 ft
  70, 20 ft 100; double the powder if dark colours prevail; back the plate against halation from
  "white collars or drapery". Not a factory or Ford source. Confidence: medium (transcription).
- **S338 addition (Verfasser, ch. XIV, XVI, XXI, read 2026-12-16 through the archive.org OCR
  `halftoneprocessp00verfuoft_djvu.txt`, web-fetch quotes; page numbers from broken running heads,
  may be off by one).** Fine etching "is to lighten"; "impossible to darken, except by burnishing"
  (p.312); cut-out work, "backgrounds and high lights are cut away" (pp.316-317); for machinery
  subjects the background "may be stopped out" before etching (p.332); highlight tints lightened
  with a knife graver, "rubbing down high-light dots darkens them" (p.333); originals retouched
  "so as to increase contrast and bring out detail" and to soften harsh shadows, the Aerograph
  "an indispensable adjunct" (p.372); Process White for "high lights where pure white is desired"
  (p.374); "The most frequent requirement is the painting-out of backgrounds" (p.376). General
  British trade practice; says nothing of S001's blocks. Year still not printed in the OCR.
  Confidence: medium (OCR).
- **S332 addition (Mees 1920, pp.64-66, read 2026-12-16 through the archive.org OCR, web-fetch
  quotes, characters 50,000-150,000).** Past the straight line "a gradually decreasing rise in the
  steps with increase of exposure", the period of over-exposure in which opacities "fail to
  respond" (p.65); an ordinary subject can lie "entirely in the period of correct exposure"
  (p.65); a technically perfect negative has "no blocked up masses of silver" (pp.65-66, across a
  page break). No length of the over-exposure period and no latitude ratio given. Confidence:
  medium-high (OCR, form only).

## Added by machinery pass mach-stacks (2026-12-18): variety of the flywheel stacks on the section 4 racks

No new source. QA round 18 (N10, machinery item 2) named the stacks on `bg.flywheel_racks.01` and `.02`
as a tell at R004, W06 and W08: every stack the same height, alignment and tone. They are stacks of
finished flywheels (the critic's "crate stacks"). Plate reading as in machinery pass 27: **S001 p.110
lower (leaf 133), photo R004**, at x 0.66-0.88, y 0.38-0.62, stacks of pale round parts, six to seven
high, packed into an almost solid wall, uneven in height and lean (`docs/research/check4_target_plate.md`
W3). Wheel diameter 14.63 in (S311, D023). Code: `world/src/stackVary.ts` (`STACK_VARY`); note
`docs/research/mach_stacks.md`. Every figure below is an **estimate**, confidence low.

- **`prop.bg.flywheel_stock`** (replaces `prop.bg.rack_flywheel_fill`): one loose wheel per placement,
  0 to 3 on each of the 24 stacks of six that the rack's own mesh carries (six to nine per stack and
  shelf). Weights of 0/1/2/3: 0.2/0.3/0.3/0.2 on the two lower shelves, 0.3/0.3/0.25/0.15 on the top
  shelf. Estimate: the plate's "six to seven high" with the wall "uneven in height"; the six baked wheels
  cannot be removed without a re-bake, so six is the floor of the range.
- **Lean and offsets:** each stack drifts sideways by up to 0.02 ft (1/4 in) per loose wheel; a wheel set
  squarely is off centre by up to 0.3 in; 12 % of the loose wheels are 0.8-1.8 in out of line. Each loose
  wheel is turned at random about the vertical. Estimate: hand-stacked castings of about 35 lb (S001
  p.277) are not set to a jig; the plate's stacks lean.
- **Tilt:** 30 % of the loose wheels rest 0.3-1.2 deg out of level on the wheel below. Estimate.
- **Tone (albedo multiplier, every wheel, baked or loose):** 0.70-1.00 for 85 % (clean-turned to oiled
  rims), 0.45-0.65 for 15 % (oil-blackened or sooty), a warm shift of up to 4 % (oxide bloom); mean
  about 0.81 of the slot colour (`mat.mach.cast_iron_machined`, S319). Estimate by reasoning, following the
  slot's own note (oil film, handling soot, brown oxide bloom on turned grey iron); not fitted to a plate
  or a render (D082).

Confidence for all: low.

## Added by machinery pass mach-wheels (2026-12-19): round wheel outlines on the section 4 racks

No new source and no new dimension. D190 queued two faults of the flywheel stacks on `bg.flywheel_racks.01`
and `.02` (R004, W06, W08): the wheels read as octagons, and the baked shadows keep the old regular layout.
The wheel diameter stays 14.63 in (S311, D023); the stack sizes stay the estimates of `rack_flywheel`.
The values below are **modelling choices** (tessellation and shading), not facts about the plant; they are
marked `estimate` with their reasoning so that the rule "every value has an id" holds.

- **Sides per wheel (`build_background.py FW_SEG`): 24 at lod0, 16 at lod1, 8 at lod2** (were 18, 9 and
  6 on the rack, 18, 9 and 4 on `prop.bg.flywheel_stock`); hub boss 12 / 8 (were 10 / 6). Estimate: the
  background layer is drawn from lod1 up (`world/src/world.ts` `updateCulling`), so lod1 (to 45 m on the
  high tier) is the level these views see. At the nearest view (W08, about 5.5 m, 60 deg over 3840 px) a
  wheel is about 225 px across; 16 sides leave the outline at most r(1 - cos 11.25 deg), about 2 px, off
  the circle, against about 7 px with 9 sides. lod0 is the bake's and the offline renders' source.
- **Smooth shading under 50 deg (`SMOOTH_DEG_OF`)** for `prop.bg.rack_flywheel` and
  `prop.bg.flywheel_stock`: the sides of a 16- or 8-sided wheel (22.5 or 45 deg apart) shade as one
  surface, the 90 deg rims and box edges stay hard. Estimate (shading rule, as `SMOOTH_DEG` 40 for the
  turned bench parts, machinery pass 5b).

Confidence for both: high as geometry, not a historical claim.

## Added by machinery pass mach-detail (2026-12-19): flywheel stock detail, cylindrical UVs, round pulleys

No new source. QA round 19 (machinery items 2 and 3, D194) read the stacked flywheels as "plain cylinders, with no
pockets, hub or rim" and the overhead belt pulleys as polygons. Values below are either taken from existing entries
or are modelling choices marked `estimate`.

- **Stage of the stacked wheels: finished flywheel magnetos.** Existing record, not new: `prop.bg.rack_flywheel`
  stands at the east end of the State B line (R004, S001 p.110 lower, caption "Eastern End of Flywheel-Magneto
  Assembling Line"; the line's output end), and its META and `docs/research/check4_target_plate.md` W3 call the
  stacks finished flywheels. So the wheel is the line's last build-up stage (magnets and clamps on), not a raw or
  machined casting. Confidence medium (caption and position, no plate resolves a single wheel).
- **Dimensions** (`build_background.py FWI`, inches): OD 14.63 and rim 1.06 thick (S311, D023), 16 magnets (S132),
  magnet bar 0.75 x 0.625 (S136 for the thickness), clamp-screw circle 7 in radius (S311). The face steps (raised rim
  0.46 in wide, face 0.55 in below the rim top, seat ring 4.25 in radius and 0.55 in above the face, bore 0.96 in
  radius, V magnets from 3.25 to 6.63 in radius, clamps 1.6 x 0.99 x 0.14 in) are the line's R001 readings rescaled to
  the S311 OD (`build_magneto.py` K_PHOTO; `estimate`, confidence low-medium as recorded there). Copied by formula,
  not re-read.
- **Band width 0.6 in** (`FWI["BAND_W"]`): `estimate`. Seen from the side, the 32 magnet legs' outer ends (0.75 in
  wide on a 6.6 in radius, about 60 % of the circle) are drawn as one recessed band whose top slopes in to the face
  over the legs' outer 0.6 in. Modelling choice; confidence low as geometry.
- **Unit height and stack pitch:** the finished unit's highest point is the three triple-gear pins, 2.20 in above the
  back face (pin 0.6755 in, S001 p.277; height from the line's R001 reading, `build_magneto.py` PIN_H, estimate). A
  wheel laid on another rests on those pins, so the stack pitch is now 0.185 ft (2.22 in), derived from the part, not
  from any photograph (D082). Was 0.21 ft (2.52 in, `estimate` "2.5 in per wheel", mach-stacks), which left each
  detailed wheel floating 0.7 in above the clamps of the one below. Stacks are 0.15 ft lower at six wheels; rack
  positions are unchanged. Conflict and reasoning in `docs/research/mach_detail.md`.
- **Turn of the top wheel per stack** (`7.3 deg x (4 x shelf + stack) mod 22.5 deg`): `estimate`, so that the clamps of
  neighbouring stacks do not line up. No historical claim.
- **Sides:** wheel 24 / 16 / 8 (lod0 / 1 / 2, unchanged from mach-wheels; lod0 is the plain envelope cylinder, the bake occluder and UV2 source), seat ring 12 and bore 8 at lod1.
  Line-shaft pulleys d24 and d36: rim 32 / 20 / 8 (were 20 / 12 / 8). Spoked pulleys (d14, countershaft pair):
  max(24, n0) / max(12, n0 / 2) / 6 (were n0 / max(8, n0 / 2) / 6, n0 = 14). All shaded smooth under 50 deg; rims
  with a cylindrical UV0. Modelling choices (`estimate`): at 18 m on the 3840 px tour frame a 36 in pulley is about
  85 px in radius, so 20 sides leave the outline about 1 px off the circle, against 3 px with 12.

Confidence: high as geometry; no historical claim beyond the stage and the sourced dimensions above.

## Floor mask and floor grime estimates (light pass 40, 2026-12-18; D189)

No held source covers the values below; each is an `estimate` by reasoning, recorded in
`world/materials/library.json` `grimeModel.floorMask`. None was fitted to a plate or to QA notes (D082).
I know of no period source for drip-pan practice, bearing leak rates or floor grit tone, and cite none.

- `cause.shaftDrip.perHanger` (seed 1940, panShare 0.3, low 0.35): **estimate**, confidence low.
  Line-shaft hanger bearings were oil-lubricated (oil cups, ring oilers) and dripped, but not equally:
  some leaked, some were kept tight, and drip pans under hangers were common. Each bearing's drip
  strength is a seeded hash of its plan position (`light_pass.py hanger_drip`): about one bearing in
  three shows none, the rest scale from 0.35 to 1 of `bearingOil` 0.65. That stays below the
  machine-tool oil value 0.9 (`standing.machine.oil`). Placement comes only from the hanger bearings of
  the line-shaft instances (5 and 15 ft of each 20-ft section, `build_env.line_shaft`). Oil only: no
  chips, no litter.
- `litter.gritDry` [0.13, 0.12, 0.106] and `litter.gritWetOil` [0.2, 0.55]: **estimate**, confidence low.
  Grit takes its oil-wetted value (`litter.grit`, materials pass 23: wetted granular material reflects
  about half its dry value) only on oiled boards. At the general film's oil level (0.2) it takes the dry
  value, which is 2 x the wetted one. It is fully wetted at the soak threshold (0.55).
- `cause.shaftDrip.lineOil` (0.18) and `lineWidth_ft` (0.6), materials pass 3: **removed** (light pass 40,
  D189). They drew a continuous faint oil line along every shaft section ("oil thrown off the collars and
  couplings"). No source for it is held. A continuous line under the shaft is a phantom footprint of
  the kind D169 removed. Oil reaches the floor at the bearings (`perHanger` above).

## Foot-traffic floor wear (light pass 43, 2026-12-19; D194 ruling 4, D195 (a))

Values in `world/materials/library.json` `grimeModel.floorMask.footTraffic`; generator
`world/blender/floor_foot.py`, called by `light_pass.py floor_mask`. **Every value is an `estimate`**, confidence
low. No held source gives a rate, a size or a tone for foot wear. None was read from or fitted to a plate or to a QA
note (D082). Inputs are positions only: `world/layout/background_se.json` `men` (the crowd's placements; both-state
men only until light pass 45, men of every state since), and the magneto stations of both layouts (`magneto_A/B.json` stations, the station rule of
`cause_grime`). No KPI value is read.

Context held (qualitative, used for the direction of each term, not for a number):
- S001 p.23, leaf 44: "Floors in machine shop are of wood over tar rock or cinders" (a plank floor, so wear shows as
  worn grain and dirt packed into it, not as a polished stone).
- S001 p.185, leaf 208: in front-axle assembling "one man is a floor sweeper"; p.406 (new buildings): "the floors are
  swept continuously". Loose grit is swept up, so grit stays low and sits where it is ground in.
- S142 p.760: floors "cleaned with hot soda ash every Sunday". A weekly wash lifts surface films; oil and dirt in the
  grain stay. So standing places stay darker than open floor but below the soaks (machine tools, troughs).
- hist_r18 sec. 3.2 (R001, reading of a plate): the aisle 1 to 2 m off the line prints "lighter, greyer, less
  contrasty" than the strip beside the line, and about equal to the men's dark wool jackets. Used only for the
  order of tones (aisle darker than clean boards, lighter than the soaked strip), not for a value.

Values:
- `standing` (oil 0.45, wear 0.5, no grit; oval 1.1 x 0.8 ft half axes, soft 0.5 ft; centre 0.3 ft towards the
  work from the placement point; jitter 0.15 ft; strength 0.7 to 1 per man): one man shifting his feet over about
  2.2 x 1.6 ft. Oil sits between the bench under-soak (0.35) and the existing magneto standing oval (0.5), below the
  machine and trough soaks (0.85 to 0.9). Worn grain below the bench strip (0.6) and the line aisle (0.9). The
  runtime draws worn grain along the boards (`floorMask.strands`).
- `wearDryUntil` 0.55: worn grain (G) is scaled by 1 - oil / 0.55, so it shows on dry boards only. On boards already
  oiled towards the soak threshold (0.55, `mat.env.wood_plank` floorTerms.soak.from) abraded fibres stay wetted and
  dark. Found in this pass: unscaled, the runtime's wear lightening (a screen blend) on a soaked board raised its
  albedo by up to 70 % (check:photo point R004 floor_near, a 1914 station's oval inside the line's oil band), the
  opposite of what foot wear does to an oiled floor.
- No loose grit in the new terms: the floors were swept (S001 p.185, p.406), and dry grit reads paler than oiled
  boards (`litter.gritDry`), so it would print as pale crumbs on the walked places. A first version with grit (0.3 at
  the feet, 0.15 in the aisles) was dropped for that reason.
- `rowLane` (oil 0.2, wear 0.35; 1.8 ft behind a row of men, half width 0.9 ft, soft 0.8 ft; neighbours of one
  group, facing and row within 9 ft): the walk behind men at a bench, to the next place, the bins or out of the row.
- `aisleWalk` (oil 0.22, soft 1 ft): dirt trodden into the worn aisles along the magneto lines (light pass 20's
  aisle band, both states), walked by the line's men and by the men who fill its troughs (S001 p.272: work moved
  "by a laborer to the next workman" before the slides). The aisle's worn grain (0.9) is unchanged.
- State: one mask serves both states. As the mask already does, the magneto stations of both layouts are drawn (the
  line was rebuilt in place, S001 p.109). Light pass 43 skipped background men of one state only, as `standing()`
  skips one-state background placements. **Light pass 45 (D200 queue): `states: "union"`**, the background men of
  State A, State B and both are drawn (84 AB, 31 A, 20 B on main cc72f3ca). Reason: since D199/D200 every piston-bench
  crew is one state (old style 14 a bench in A, new style in B), so the both-states rule had removed the wear round
  the two benches, which stood in both states (D199 ruling 1). One floor atlas and one mask serve both states (the
  floor material is at the 16-texture limit, and a per-state mask would also need a per-state floor bake to stay a
  consistent bake input). Wear is a long-term mark: the old-style crews' wear of 1910-13 is still in the boards
  under the April 1914 crews, so for State B the union is the physical answer. The cost falls on State A: the
  B-only standing places (the six men of the `r003_bench` row by magneto line B, the two inspectors, the R006
  elevator man) also carry wear in September 1913, as line B's oil and aisles already do in the shared mask.
  `estimate`, confidence medium (the rule), the term values stay low confidence.
- Not modelled: a gloss change. `floorMask.wearRoughness` and `oilRoughness` stay 0 (light pass 22: swept, not mopped;
  grit scuffs rather than burnishes).
- Not modelled: the John R chassis floor (`johnr_fa`). Its layout (`chassis_B.json`) carries no worker or station
  positions; the men walk with the moving chassis, which its existing aisle-lane term covers.

## Floor reflection occlusion under the line (light pass 41, 2026-12-19)

No new number. The runtime's floor reflection inside the floor-line rect is scaled by the floor-line atlas's baked
ambient occlusion (`lightmap.json` atlases `floorLine_A/B`, alpha; occlusion distance 0.6 m, an existing bake value,
`shop_se.json` bakeSettings). Method reference, not a historical source: S. Lagarde and C. de Rousiers, "Moving
Frostbite to Physically Based Rendering 3.0", SIGGRAPH 2014 course notes, specular occlusion section (from
ambient occlusion, `computeSpecOcclusion`: saturate((N.V + ao)^(2^(-16 alpha - 1)) - 1 + ao)). At the floor's
roughness (library.json `mat.env.wood_block` 0.55 to 0.85, GGX alpha >= 0.30) the form equals ao within 1.2 %, so
the runtime uses ao. Judged against the Cycles path trace of our own scene (D165), not against a plate (D082).
`docs/research/light_pass41.md` section 2.

## Board contrast under a dirt film (light pass 44, 2026-12-19; D197)

`world/materials/library.json` slot `mat.env.wood_plank` `floorTerms.grimeFlatten` (id `est-grime-flatten-44`);
runtime `world/src/lit/lit.ts` (floor fragments, before the soak), mirrored in `world/blender/light_pass.py`
(`build_slot_material`) and `world/tools/floor_albedo.ts`. **`estimate`, confidence low.** Physical reasoning only; no
value was read from or fitted to a plate, a QA note or the critic's look (D082). No held source measures the cover of
a dirt film on a period plank floor.

- Mechanism: a film of oil-bound dust lying on the boards reflects with its own tone where it covers. Where it covers a
  share c of the surface, a board's own tone difference to its neighbours contributes only (1 - c). So the
  board-to-board contrast falls with the film's cover; the mean tone is kept (the texture's value is replaced by its mean,
  `soak.flatten`, as the soak already does at saturation, but without the soak's wet darkening).
- Cover against load: random deposition, c = 1 - exp(-k x load) (particles landing independently cover a share that
  grows with the load and saturates). The load is the value the soak already reads: mask R (oil and dirt) combined with
  the general film and the stains.
- No constant of its own: k = -ln(1 - soak.cover) / soak.to (2.23 with the slot's 0.85 / 0.85), so the film reaches the
  soak's own cover where the soak is complete. Below the soak (load 0.55) c is 0.71; at the general film's mean load
  (0.2) 0.36. Both soak values are earlier estimates (materials pass 24).
- Bound: the correction (mean / texture) is limited per channel to the square root of the ratio of the palette's
  lightest to darkest board colour (`params.colors`, sRGB to linear; 1.58 to 1.61), the correction that brings the
  darkest or lightest board to the palette's geometric middle. Seams and gaps packed with dirt (texture colour 0.02 in
  the generator) and drips are darker than any board and stay dark: the film fills them, it does not lift them. The
  first version had no bound and turned the seams into pale lines in the W03 crop (`docs/research/light_pass44.md`
  section 2); a bound at the full palette ratio (2.5) still lifted the seam edges.

## Floor reflection visibility under the line (light pass 44, 2026-12-19; D195 (c), D197)

`world/lighting/floor_vis.json` `floorLineVis` (offline only; the runtime does not read it); ray pass `world/blender/light_pass.py`
(`bake_floor_vis`, part `floorvis`). Method references, not historical sources: E. Heitz, "Sampling the GGX
Distribution of Visible Normals", JCGT 7(4), 2018 (lobe sampling); J. Jimenez, X. Wu, A. Pesce, A. Jarabo, "Practical
Real-Time Strategies for Accurate Indirect Occlusion", Activision tech. report ATVI-TR-16-01, 2016 (multi-bounce fit,
used in the prototype only). Judged against the Cycles path trace of our own scene (D165), never a plate (D082).
**Every value is an `estimate`** with its reasoning in the `_why` fields of that block: reach 3.05 m (half the coarse
probe step), roughness 0.65 (middle of the plank slot's range), the two N.V bands of the design, 8 azimuths x 2 N.V x
8 lobe samples. Results: `docs/research/light_pass44.md` section 1.

### Flash exposure practice and the negative's shoulder (historian, hist-flash, 2026-12-19)

All read 2026-12-19 as archive.org OCR text streamed and searched (no file saved, no page image
seen); evidence and fits in `docs/research/flash_exposure_practice.md`. None is a Ford, Detroit or
factory source.

- **S365 Hurter, F. and Driffield, V. C., "Photo-Chemical Investigations and a New Method of
  Determination of the Sensitiveness of Photographic Plates," J. Soc. Chem. Ind. 9 (31 May 1890);
  reprinted in Ferguson, W. B. (ed.), "The Photographic Researches of Ferdinand Hurter & Vero C.
  Driffield" (memorial volume; London: Royal Photographic Society, 1920), pp.76-122.**
  archive.org `memorialvolumeco00hurtiala` (OCR; "NOT_IN_COPYRIGHT"). Rights: public domain (Hurter
  died 1898, Driffield 1915; US publication before 1931). Good for: Experiment 21 (p.102), a
  "Manchester Slow" plate, ferrous oxalate, densities at 0.625 to 5,120 candle-metre-seconds in
  doublings: straight from 40 to 1,280 c.m.s., mean 0.266 per doubling; "after an exposure of
  1,280 C.M.S. further doubling produces less and less increase in density" (p.103), steps 0.203,
  0.174, 0.090. Experiment 22 (pp.103-104), the same plates, 1 to 524,288 c.m.s.: 2,048 3.115;
  4,096 3.280; 8,192 3.405; 16,384 3.508; 32,768 3.474 (reversal beyond); "almost in a straight
  line to exposure 2,048, when the growth of densities becomes slow. The densities reach their
  maximum at exposure 16,384" (pp.104-105). Period of over-exposure: "There will be no contrasts"
  (p.106). Calculated (theory) against observed densities, plates' opacity 332 (pp.110-111):
  theory 3.138, 3.328, 3.405 at 2,048-8,192. Values checked against the printed difference column
  (all but one reproduce; the exception, 131,072 c.m.s., lies in the reversal region). An 1890
  British plate and developer, not a 1913/14 one. Confidence: high (values), medium as a stand-in
  for a 1913/14 plate.
- **S334 addition (Davis and Walters 1922, read 2026-12-19 as archive.org OCR
  `sensitometryofph18112davi`, tables checked against the OCR word coordinates).** Tables 2-3,
  pp.9-10: an example record "One would, for example, obtain": straight line 0.25 density per
  doubling (log E 9.0 to 0.8, bar notation); toe log E 7.8-9.0 densities 0.00, .03, .08, .20,
  .40; shoulder log E 0.8-2.0 densities 1.90, 2.13, 2.30, 2.45, 2.55; "The overexposure region
  (above log E = 1.1) is sometimes referred to as the 'shoulder'" (p.10); too long an exposure
  gives "not sufficient difference in density to give detail" in the brightest parts (p.10).
  Illustrative, not a named plate. The 86 plate charts are not in the OCR. Confidence: medium.
- **S366 Eastman Kodak Co., "The Modern Way in Picture Making" (Rochester, N.Y., 1905).**
  archive.org `modernwayinpictu00east_0` (also 1907 printing `modernwayinpictu00unse`). Rights: US
  public domain (1905; corporate author). Good for ("Interiors by Flashlight", pp.65-67): flash
  "concealed ... by some article of furniture or by a screen" to light the dark corner of a room
  lit from one side (p.65); lamp "two feet behind and two to three feet to one side of the
  camera", "at the same height or a little higher than the camera" (p.66); "The number of flash
  sheets required to light a room varies with the distance of the object farthest from the
  camera, and the color of the walls and hangings" (p.66), table 10/15/25 ft, 1-4 No. 1 sheets
  (p.67); groups: chairs so "each chair will be exactly the same distance from the camera"
  (p.67). Amateur booklet. Confidence: high (wording).
- **S367 Tennant, John A. (ed.), "Flashlight Photography," The Photo-Miniature vol. XII no. 135
  (New York: Tennant and Ward, December 1914), about pp.113-148.** archive.org
  `photominiaturemo1213unse` (nos. 133-144; date read from the issue sequence: no. 134 September
  1914, no. 135 "December, 19.." in the OCR). Rights: US public domain (1914). Good for: magnesium
  charge depends on "the distance between the subject and the flashlamp; or, in the case of an
  interior or large group indoors, on the size of the room" (p.125); Crabtree's table "Distance of
  main object", reprinted from Photographic Monthly, March 1906 (pp.126-127; the S320 table);
  pan "well above the camera and at one side"; screen "of muslin, cheesecloth or tracing-cloth"
  between subject and flash; room lights left burning (p.132); heads "rarely ... lower than seven
  feet from the floor", full figures "eight or nine feet", "The commonest fault in all amateur
  flashlight work is placing the light too low"; powder for H and D 200 at f/8: 10-15 grains at
  5 ft, 30 at 10 ft (pp.143-144, page break not resolved); banquet groups: four to ten flashbags in
  an L (pp.146-147); commercial uses need "sufficient flash material ... to give a fully exposed
  plate"; develop in "a well diluted, slow but sure density-giving developer such as rodinal or
  glycin" (pp.146-147). Acknowledges J. Wesley Allison. Confidence: high (wording, OCR).
- **S368 Tennant, John A. (ed.), "Exposures Indoors," The Photo-Miniature vol. XIV no. 157 (New
  York: Tennant and Ward, January 1917), pp.40-43 read.** archive.org `photominiature14newyuoft`.
  Rights: US public domain (1917). Good for: opaque screens "rather close to the light-source" to
  shade "too brightly illuminated spots that otherwise would give too great density" (p.40);
  "by flashlight, we keep the exposure constant and use enough of the flash material to fit that";
  supplementary flashes "behind protecting partitions, posts or pieces of furniture for lighting
  the farther spaces"; diffusing screens "less often for general interiors"; "thin cloth
  intercepts about one third of the rays" (pp.41-42); flash-powder table by "Distance of
  Principle [sic] Object" and furnishings, 6-25 ft; pure magnesium by "Farther wall" distance,
  10/15/20/25 ft, 1-4 teaspoonfuls (p.42); Mortimer's portrait amounts 5 ft 12 grains to 20 ft 100
  (p.43). Confidence: high (wording, OCR).
- **S369 Tennant, John A. (ed.), "Commercial Photography," The Photo-Miniature vol. X no. 110 (New
  York: Tennant and Ward, July 1910), pp.61-67 read.** archive.org `photominiature10110newy`.
  Rights: US public domain (1910). Good for: industrial work quoting S. Ashton Hand's paper to an
  engineering society: medium-speed double-coated plates "allow of very great latitude";
  "Exposures should always be ample ... a moderately over-exposed plate can easily be treated in
  development" (p.66); Harry S. Hood: magnesium in a small blow-lamp, half an ounce "sufficient to
  illuminate a machine thirty feet in depth", lens at f/32, lamp kept moving (pp.66-67).
  Machinery, not figures. Confidence: high (wording).
- **S370 Steadman, Frank Morris, "Unit Photography" (New York: D. Van Nostrand, 1914).**
  archive.org `unitphotography00steauoft` ("NOT_IN_COPYRIGHT"). Rights: US public domain (1914);
  author's death year not established. Good for: "endurance", the exposure an emulsion "will
  endure and still render in the most exposed area ... the texture of a surface"; the average
  emulsion "a practical latitude of more than four hundred per cent" (pp.11-13); latitude 32 "that
  of the usual modern fast plate", hard emulsions "quickly ... clog the film" (pp.84-85); at 8
  times the endurance a cloud and the sky beside it are "no longer distinguishable" (p.93). No
  curve numbers. Confidence: medium.
- **S371 Abney, W. de W., "A Treatise on Photography" (London, New York: Longmans, Green, 1907
  printing; edition not established).** archive.org `treatiseonphotog00abne_0`. Rights: public
  domain (Abney died 1920). Good for: thickly coated plates, a half-second exposure "may be
  prolonged to three seconds ... without any detriment", "latitude of exposure" (p.110); H and D
  curve periods described, Abney's objection to calling the toe under-exposure (pp.358-359). His
  own emulsions. Confidence: medium.
- **S321 addition (Schriever vol. IX, 1908, ch. XIX "Use of Smokeless Devices in Flashlight Work"
  by the Prosch Manufacturing Co., ¶417-436, pp.229-240; archive.org `completeselfinst09schr`,
  OCR).** Blow-lamp for commercial interiors, moved about behind the camera for flat lighting
  (¶419); flashbags of white fire-proofed muslin diffuse the flash (¶421-423); two- or three-bag
  work: "the heaviest charge is placed at the side, with a weak light in front of the group,
  behind the camera" (¶427); W. H. Rau's banquet: six bags, four at the side, two in front,
  camera in the corner between, Cramer Crown 18 x 22 plate, f/16 (¶434). Confidence: high (OCR).
- **S335 addition (Wall 1912, entry "Flashlight", pp.348-349, OCR).** Factors: "the amount of
  light employed, its nearness to the subject, the form it takes, and the general tone of the
  surroundings"; main light "as high up as possible", about 45 degrees; a large room or hall: two
  lamps, the lesser opposite "for the purpose of lightening shadows". No dose rule. Confidence: high.

## Added by crowd r34 (2026-12-19): shirt tones of working men; boot and hem shape

- **S001 / S147 / S107 addition (upper garments and shirt tones of working men, whole photographs, historian r34,
  for D194 ruling 3).** Method: by eye on the repository JPGs and S001 page renders (115 dpi), every man with a
  legible torso on working floors; offices, women's departments and exteriors left out; no man matched to any view.
  - S001, non-scored plates of the State B era (64 photographs, 213 men, 144 with a legible garment): shirt sleeves
    81, waistcoat over shirt 12, jacket or coat 40, overalls 9, light long coat 2. Printed shirt tone of the 81
    shirt-sleeved men: near-white 6 (7 %), light 51 (63 %), mid 6 (7 %), dark 18 (22 %). Upper garment printing
    near-white or light: 72 of 144 (60 with waistcoats counted dark). Aprons: 37 of the 107 men whose apron status
    is readable (light long 15, mid long 8, dark long 11, waist 3).
  - S147 (Ford Factory Facts, 1915-16, after State B; 4 photographs, 9 legible): 7 shirts, 4 near-white. It prints
    lighter than S001: the same negatives (R011 = R086, R016 = R087) read one tone class apart.
  - The eight scored plates (R001, R002-R004, R108, R110-R112; 35 legible): shirt sleeves 20, waistcoat 3, jacket 12;
    shirt tone 3 / 13 / 2 / 2. Reported apart; the crowd's palette is checked against the non-scored count.
  - State A outside the scored plates: none; at the A/B boundary (S001 leaves 26 and 104, LoC print 197) 5 of 6
    legible men wear jackets.
  - A light-printing shirt may be blue cloth (orthochromatic plate). Confidence: garment class medium, tone class
    low-medium (one class depends on print and reproduction), State A low. 22 of 43 contact sheets of S001 were
    sampled, not all read. Used by `world/blender/char_style.py` SHIRT_LIGHT (crowd r34): weights `estimate`, chosen
    on the realised shares of all 141 men per state (docs/research/crowd_r34.md).
- **Boot and trouser hem (crowd r34, `estimate`).** No ledger source prints boot or trouser dimensions. Shape values
  in `world/blender/char_boots.py` (sole and welt line 11 mm, heel and sole 30 mm, welt ledge 5 mm, shank lift 16 mm,
  lacing gap 14 mm wide, shaft 55 mm over the ankle joint) and the trouser hem at ankle + 0.012 H
  (0.012 H, `char_garments.HEM_OVER_ANKLE_H`) are estimates of a laced, welted ankle work boot with a heel of about 1 in, worn
  under trousers that break on it; looked at, reference only: R001, R003, R053, R054.

## Added by historian (headwear and working posture count, 2026-12-19; QA round 19, D194)

- **S001 / S147 addition (headwear, cap set, working posture and sleeves of working men, whole
  photographs, historian hist-caps).** Method as the r34 shirt-tone count: by eye on the S001 page
  images (970 x 1452 px, cropped, contrast-stretched, enlarged 1.3-1.6x), working floors only, no
  man matched to any view; the eight scored plates (S001 leaves 40, 128, 130, 132, 133; NARA
  1633486) not opened. 52 S001 photographs on 43 leaves (pp.6-275), 228 men; S147 p.17, 7 men,
  apart. Per-photograph table: `docs/research/caps_posture_count.md`.
  - Headwear, 140 heads read: flat cap 76 (54 %), bare 49 (35 %), soft felt hat 12 (9 %), bowler
    1, straw boater 1, close skullcap 1. Spring-1914 core (43 photographs, 111 heads): 59 / 31 /
    10 / 1 %. Cap panels (eight against six) not resolvable on any plate.
  - Cap set, 71 caps read: level 60 (85 %), pulled down 11 (15 %), pushed back 0, peak turned 0.
  - Posture, 213 men read: upright 126 (59 %), shallow forward lean 71 (33 %), deep lean 13
    (6 %), elbow on bench 0, crouch 1, seated 1, in pit 1. Benches and sub-assembly lines 52 /
    42 / 7 %; machine shop 70 / 28 / 2 %; chassis line 58 / 27 / 10 %.
  - Sleeves, 73 read: down 57 (78 %), rolled 16 (22 %).
  - Dates: leaf 27 caption "February, 1914" (page image); pp.273-275 text "at the date of this
    writing, October 6, 1914" (page image; post-B); leaf 214 front-axle chain line after "June 1,
    1914" (OCR only). No non-scored photograph with men of 1913 found locally (American Machinist
    S143 p.442 and S144 p.314 page images show no men).
  - Confidence: order of headwear classes medium, each share low-medium (about plus or minus 10
    points; 39 % of heads unreadable); cap set low-medium; posture order medium, each share low
    (flash exposures stop the work, so upright is an upper bound); sleeves low; State A none.
  - Conflict: the current State B headwear weights in `world/blender/char_style.py`
    (`none` 0.62) were set from the scored plates (hist_r18 section 2); this count gives bare
    31-35 %. Logged for the chief architect in the research note, section 7.
  - Rights: S001 and S147 US public domain (recorded above); no image added to the repository.

## Added by crowd r34 follow-up (2026-12-19; D196): headwear, posture, sleeves; audit of scored-plate crowd weights

- **Headwear weights** (`world/blender/char_style.py` `HEADWEAR`, `HEADWEAR_BY_STATE`; D196 ruling 1): `cap_flat`
  0.45, `cap_flat_low` 0.08, `cap_flat_back` 0.02, `cap_knit` 0.01, `hat_bowler` (soft felt hat) 0.09, `none` 0.35,
  each about +-0.10. Source: S001 non-scored photographs, historian hist-caps count (section "Added by historian
  (headwear and working posture count)" above; `docs/research/caps_posture_count.md` sections 3.1, 3.2, 6.1).
  State B: sourced, confidence low-medium. **State A: `estimate`**, low: the State B shares, because no non-scored
  photograph of 1913 with men exists. The pooled weights (no state known) take the same shares.
- **Working posture by department** (`world/src/crowdPosture.ts` `POSTURE_BY_DEPARTMENT`; D196 ruling 2): upright /
  shallow lean / deep lean, benches and sub-assembly 0.50 / 0.41 / 0.08, machine shop 0.68 / 0.30 / 0.02, chassis line
  0.57 / 0.27 / 0.10. Source: the same count (`caps_posture_count.md` 3.3, 6.3), confidence low per value. Elbow on
  bench, crouch, seated and in-pit have no clip and are folded in by renormalising. Applied as a rank over the
  existing clip variants ordered by measured trunk lean (`world/tools/posture_lean.ts`,
  `assets/char/char.worker.posture.json`, measured, no source needed). Department of each background group:
  **estimate** (machine shop: machines, far_machines, far_hung_shafting, far_block_test; every other group and the
  magneto line: benches and sub-assembly), by what the group's men do in `world/layout/background_se.json`.
- **Sleeves** (`char_style.SLEEVES_DOWN`, p = 0.83; D196 ruling 3): rolled on 0.20 to 0.25 of the men in shirt
  sleeves. Source: the same count (`caps_posture_count.md` 3.4, 6.4: 16 rolled of 73 read), confidence low. p is
  derived: State B shirt-sleeved weight 0.66, overalls 0.05 stay rolled, 0.05 + 0.55 x (1 - p) = 0.22 x 0.66.
  State A: the same p, **estimate**. Conflict noted: section 2 of the count reads "down (cuff at the wrist, or a
  jacket)", so 22 % may be of all men whose arms read, not of men in shirt sleeves; D196 and section 6.4 say "of men
  in shirt sleeves", which is what is applied.
- **State A magneto rail height, checked (no change):** `sim/params/magneto_A.json` `magneto.A.line.height` = 27 in,
  kind `derived`, S001 p.111 (leaf 134): 35 in correct height - 8 in shortfall ("built 8 inches lower than it should
  have been"), confidence medium; the rig's `lineHeights.h27.rail_m` = 0.6858 m (27.0 in) reads that parameter, and
  State B's `magneto.B.line.height` = 35 in (sourced, same page) gives h35 (0.889 m). Over every body, at-line clip and
  variant v0 to v2 (`char.worker.posture.json`, 180 each), the h27 clips lean median 31.8 deg at the trunk (10th to
  90th percentile 22 to 40; 105 of 180 over 30), the h35 clips median 16.8 deg (12.5 to 26.9; 3 under 10, 10 over
  30): the stoop of S001 p.111 follows from the sourced height, as D196 ruling 4 asks.
- **Audit (D196 ruling 5): crowd weights whose source is a scored plate (hist_r18 and earlier).** Re-sourced:
  headwear (above), shirt tones (crowd r34 section above), and the State B posture variant mix of the line men
  (the D015 pattern `world/layout/crowd_stagger.json` `lines`, read off R001 and R108, is no longer used in State B;
  the department rule replaces it). The rest is marked here **"scored-plate derived, pending"**:
  - `char_style.OUTFIT_WEIGHTS_BY_STATE["A"]` (crowd r07: R001, R108). No non-scored 1913 count exists.
  - `char_style.OUTFIT_WEIGHTS_BY_STATE["B"]` (crowd r18, r32: R002, R003, R110, R111, R112; hist_r18 section 2,
    flash_practice_r18 section 3). The non-scored r34 count above covers it in part (shirt sleeves 81 of 144 legible,
    aprons 37 of 107); not applied in this step, which may change posture variant and headwear only.
  - `char_style.OUTFITS[*].weight` (pooled, crowd pass 8, `PLATE_COUNT`) and `OUTFIT_RANGES_B` (hist_r18; its
    bare_head, cap and hat entries are superseded by the headwear weights above).
  - `char_style.PLATE_COUNT` (R001, R002, R003, R004, R108, R110, R111, R112) and `MOUSTACHE_P` 0.45 (R108, R001, R003
    faces). No non-scored count of moustaches exists.
  - `char_style.SKIN` tones (light pass 10 fitted the plate faces of R001 and R108; owned by lighting and materials).
  - `workerVariant.ts` `COAT_TONE_MAX` (crowd r29: neighbouring coat greys on R001 and R108).
  - `crowd_stagger.json` `postureRule.h27` (turn and set-back of the State A men, baked in the h27 clips; R001, R108
    by eye) and the D015 `lines` patterns (still the documented State A-era rule, unused at runtime since this pass).
  - Not plate-measured, listed for completeness: `workerVariant.ts` `CAP_SHAPE` slump and `SKIN_VARY`, `stanceVary.ts`
    `STANCE_VARY` (crowd r31, r32: estimates prompted by the QA critique of R001 and R108; their ranges are not read
    from the plates). The background men's placements cite photographs including scored plates (layout, not weights).

## Added by crowd r34 follow-up 2 (2026-12-19): the cloth atlas normal under the flash

- **`VIEW_KEEP` = 0.75** (`world/src/garmentDetail.ts` `viewClamp`, on the near men's cloth atlas normal): the atlas
  may lower the facing ratio n.v to no less than 0.75 of the geometric normal's; below that the normal is lifted towards
  the view vector. `estimate`, a shading rule with no historical source. Reason: a fold texel of the atlas tilted the
  normal of a camera-facing shirt so far from the lens that the matched-view flash lit it with n.v near 0, a black speck
  on the R111 near man's back (darkest pixel 24 against 124 for the plain shirt; 119 with the geometric normal). Values
  tried: 0.5 left 69, a fixed floor n.v >= 0.3 left 32, 0.75 gives 113. Chosen as the smallest tried value that removes
  the speck; it is not fitted to a plate grey or ratio (D082), and changes at most 0.2 % of the pixels of any of the ten
  views (`docs/research/crowd_r34.md` section 8).

## Added by historian (piston-and-rod bench count, 2026-12-19; D198)

Report: `docs/research/piston_bench_count.md`. No new source id. These are additions to S001, S120 and S106.
Scored plates R001-R004, R108 and R110-R112 were not used as evidence.

- **S001 addition (pp.104-110, leaves 127-133, page images read 2026-12-19).**
  - Bench count. p.106: old style "14 men to each bench, 2 benches, 28 men in all". p.105: "now 14 men
    assemble 4,000 pistons and connecting-rods in one 8-hour day, instead of the 28 men employed to do exactly
    the same work less than two months ago". p.108: "the 28 men on the piston-and-rod-assembling job".
  - Crew. p.108: new style "3 men on each side of bench and inspector at one end of bench".
  - Bench and vises. p.104 drawing (not a scored plate): bench 14 x 4 ft; 3 vises on each long side, opposite,
    at 18 in, 6 ft 6 in and 11 ft 6 in from the bench end under the slide's high end; a 7th vise and the inspector's block at the
    other end; the slide overhangs the high end by 18 in and stands 18 in high there.
  - Dating. p.106: the foreman's stop-watch study found "4 hours out of the 9-hour day" spent walking.
  - Correction. p.109: the best record reads **2,600** on the page image ("3,600" in the OCR and in
    `mach_detail.md`).
  - Good for: 2 benches for the whole job in both states; 14 men per bench in the old style and 7 in the new
    (6 assemblers and 1 inspector); man places at the bench (new style).
  - Rights: PD. Confidence: high (text); medium for applying the old style to Sept 1913.
- **S001 addition (p.117, leaf 140, OCR only).** The motor passage of the same chapter is dated "now, May 8,
  1914". Good for: dating "within the last two months" on p.105 (conflict P1). Rights: PD. Confidence: medium
  (OCR).
- **S001 addition (p.120 upper, leaf 143, photograph R114, non-scored; 300-dpi crop of the page image).** A
  shelf rack beside the motor-assembling line at operations 44-47 holds piston-and-rod assemblies standing on
  their crowns, rods up. Good for: finished assemblies stocked at the motor line (spring 1914); it gives no
  bench position. Rights: PD-ship (photo index). Confidence: medium (identification).
- **S120 addition (ch. V, Project Gutenberg #7213 plain text, read 2026-12-19).** "There were two benches and
  twenty-eight men in all"; "They cut down the squad from twenty-eight to fourteen men"; "Now seven men turn
  out twenty-six hundred assemblies in eight hours." Good for: corroboration of the bench count, the crew and
  the 2,600 reading. The wording follows S001, so it is not independent. Rights: PD (US, 1922). Confidence:
  high for the wording, low as independent evidence.
- **S106 note (July 1914 headnote p.507, HathiTrust OCR, from `docs/research/periodicals.md`).** "In the
  piston and rod assembly 14 men are doing more and better work than 28 men did a few months ago." Good for:
  the 14 men being the whole job; dating (conflict P1). Rights: PD. Confidence: medium (OCR, not re-read).

## Added by environment pass env-pistonbench (2026-12-19; D199)

Report: `docs/research/env_pistonbench.md`. No new source id. Additions to S001 and estimates for the two
piston-and-rod benches as built in `world/tools/make_background.ts` (sections 1b, 7a2, 12, 12b).

- **S001 addition (p.104 drawing, leaf 127, page image, non-scored).** Plan of one bench in the new style:
  bench 14 ft 0 in x 4 ft 0 in; the work-slide on the centre line, overhanging the high end by 18 in and 18 in
  high there, falling to the inspector's block G at the low end; the inspector I beyond the low end. One row of
  vises at 18 in, then 5 ft 0 in, 5 ft 0 in, then 2 ft 6 in to the inspector's end; the opposite row matches,
  with a fourth vise near G. Good for: vise places 2.5, 7.5 and 12.5 ft from the inspector's end; slide and
  block layout. Confidence: high (drawing), medium for distances read off the drawing.
- **S001 addition (p.106, leaf 129).** "The flat-top sheet-metal covered benches are 14 feet long and 4 feet
  wide"; old style: "each bench had 7 piston-holding special vises on each side, with no inspector, and no
  inclined work-slide over the bench—14 men to each bench, 2 benches, 28 men in all"; "Operations, tools, and
  benches were the same as now used". Good for: State A crew of 14 per bench, 7 a side; no inspector, slide
  or shelves in State A. Confidence: high (text); applying it to September 1913 is D199 ruling 3 (assumption).
- **S001 addition (p.108).** New style: 3 men on each side and an inspector at the end of each bench; the
  inspector "places piston in pin-holding jig". Good for: State B crew of 7 per bench, the jig vise at the
  inspector's end. Confidence: high.
- **S001 addition (p.115, leaf 138, page image).** Transmission-cover assembling split into 23 operations
  "not on rails but on flat-top metal tables" (June 1913). Good for: none of the removed benches (no count,
  crew or place); checked as a possible re-sourcing and rejected. Confidence: high (text), not applied.
- **S001 addition (p.116, leaf 139, page image).** Motor assembling "on separate benches" in October 1913.
  Good for: none of the removed benches (no per-bench crew or place); checked and rejected. Output figures on
  that page are not used. Confidence: high (text), not applied.
- **estimate: old-style vise pitch.** 7 vises on a 14-ft side centred at 2-ft (24 in) pitch: X -6 .. +6 ft
  from the bench centre. Reasoning: S001 gives the count and the bench length, not the spacing; equal spacing
  with 1 ft at each end. Confidence: low.
- **estimate: stand-off.** Men stand 1.25 ft out from the bench edge (the h35 clips' stand-off), 0.95 ft
  beside their vise; opposite men face each other across the bench. The "60 in" of D199 is the 5 ft 0 in
  between neighbouring vises on the p.104 drawing (2.5, 7.5, 12.5 ft), which the build follows. Confidence: low.
- **estimate: prop.bg.vise_piston size.** 0.6 ft wide, 0.42 ft high (the vise of prop.bg.bench_flat).
  Confidence: low.
- **estimate: prop.bg.inspect_block size.** About 6 x 6 in in plan from the p.104 drawing scale; 5 in high
  and hardwood are guesses. Confidence: low.
- **estimate: inspector place.** 1.25 ft beyond the west end on the slide line (Y -0.5 ft from the bench
  centre), facing east; shelves 1.6 ft beyond the end, 1.3 ft north of the centre (as at the North Bench).
  Confidence: low.

## Added by machinery pass mach-slide (2026-12-19; D199, D200 gap G1)

Report: `docs/research/mach_slide.md`. No new source id. The State B work-slide of the two piston-and-rod
benches (`prop.bg.work_slide_sheet`, `bg.south_piston_bench.04`, `bg.north_piston_bench.03`), built in
`world/blender/build_background.py` (SLIDE14) and placed by `world/tools/make_background.ts` (PB.slideX, slideY).
It replaces the slide of machinery passes 12, 13 and 33 (8 ft, 2-in fall, 0.5 ft south of the centre line), which
was sized from the R112 and R110 plates. Scored plates were not used.

- **S001 addition (p.104 drawing, leaf 127, page image rendered at 400 dpi; non-scored).** "Plan and Elevation of
  Piston-and-Rod-Assembling Bench and Slide, Showing Dimensions". Dimensions printed on the drawing: the slide
  "14'-0"" long; its high end "18"" beyond the bench end; "18"" from the bench top to the slide's underside at that
  end (elevation). Plan: the slide on the bench centre line (measured: slide centre 270 px, bench centre 270.5 px;
  0.05 in apart). The inspector's block G beyond the slide's low end. Good for: length 14 ft, overhang 18 in,
  height 18 in at the high end, place on the centre line. Confidence: high (printed dimensions).
- **estimate: slide fall and run-out.** Elevation read at 8.77 px/in: the underside falls 0.113-0.115 ft per ft
  (6.5 deg) and meets the bench top about 13.2 ft from the high end; the last part (measured 8.8 in) lies on the
  bench top and is closed by a vertical end. Modelled: straight from 18 in at the high end to the top 0.75 ft from
  the low end (1.5 / 13.25 = 0.113), then flat, with an end plate. The low end stands 1.5 ft inside the
  inspector's end of the bench (measured 17.5 in). Confidence: medium (measured off a small drawing).
- **estimate: slide section.** Plan: 8.05 in between the line centres of the slide's two edges (7.0 in inside,
  9.1 in outside); elevation: 5.0 in deep. Modelled 8 in wide with 5-in sides of sheet 0.36 in thick (thickness
  for drawing, not to scale). A second line 0.9 in under the top edge in the elevation is read as a turned edge and
  not modelled. Confidence: low to medium.
- **estimate: support.** The elevation draws one upright, 2.5 in wide, under the slide at the bench's high end,
  its outer face at the bench end; nothing else holds the slide, and the low end rests on the bench top. Modelled
  as a 2-in pipe (2.375 in outside) on a foot flange, 0.1 ft inside the bench end. Pipe and flange are guesses
  (the drawing gives an outline only). Confidence: low.
- **estimate: assemblies in the slide.** Five completed assemblies, three queued against the end plate and two on
  the way down; count and places seeded. S001 p.109 (djvu OCR): "The slide is used for the completed assembly only,
  and delivers the completed assemblies close in front of the inspector". Confidence: low.
- **Material, unchanged from machinery pass 33.** Sheet iron. The phrase "usually inclined sheet-iron troughs"
  that pass 33 quotes as S001 p.110 (OCR) was not found in the djvu OCR in this pass; S001 p.160 (djvu OCR) has
  "such metal troughs, or 'work slides' as they are here named". Material stays an inference; confidence medium.
- **Not changed: the inspector's block G.** The drawing has G on the centre line about 4.5 in from the bench end
  (bench-local X -6.6 ft; 6.6 x 9.4 in in plan). The model keeps it 0.5 ft south of the centre line at X -5.8 ft
  (D200 layout); on the centre line it would stand in the North Bench's tote of finished assemblies. Logged as a
  conflict in the report.

## Added by historian (crowd weights re-sourced from non-scored evidence, 2026-12-20; D196 ruling 5, D198)

Report: `docs/research/crowd_weights_resource.md`. The scored plates R001-R004, R108 and R110-R112 were not opened and
are not used as evidence. Nothing was downloaded; no image was added to the repository. Values are recommendations;
no code was changed. Every weight below that was marked "scored-plate derived, pending" in the crowd r34 follow-up
audit is either re-sourced here or marked `estimate: no non-scored evidence` (report, section 1).

- **S001 addition (workforce origins, page images read 2026-12-20).**
  - p.22 to p.23 (leaves 43 to 44): Highland Park village "at the date of this writing (Feb. 14, 1914)" has "a
    cosmopolitan population of about 20,000". The list of origins includes Poles, Russians, Jews, Italians, Greeks,
    Armenians and "Negroes".
  - p.56 (leaf 79): the change-of-address notice goes to every employee in eight languages: "English, Italian,
    German, Polish, Greek, Turkish, Russian and Roumanian".
  - Good for: the origin mix behind the skin-tone weights. The p.22 list is the village, not the plant.
  - Rights: PD-ship. Confidence: high for the wording.
- **S001 addition (faces: moustaches and beards, non-scored photographs).**
  - Method: by eye on the 150-ppi page images, near faces only, 1.6x to 3.8x enlargement; p.111 from the intern
    300-ppi scan.
  - 11 photographs (pp.25, 89, 111, 113 upper and lower, 119, 121, 126, 148 lower, 200, 273), 24 readable faces:
    moustache 9 (38 %, Wilson 90 % 23-54 %), full beard 0.
  - Dates: spring 1914 to October 1914 (p.273, post-B).
  - Good for: `MOUSTACHE_P`. Confidence: low (halftone, small n, near men often older or posed).
- **S302 addition (faces, LoC det.4a25685 and det.4a25683, "4 o'clock shift", R053 and R054).** Method as above, at full
  resolution (4,800 px). 55 readable faces: moustache 5 (9 %, Wilson 90 % 5-18 %), full beard 0. Date: summer 1915 to 1917
  (`photo_index.md`), post-B, street, mostly young men facing the camera. Good for: `MOUSTACHE_P` (conflicts with the S001
  count; report section 4.3, recommended 0.30). Rights: no known restrictions (recorded). Confidence: low-medium.
- **S001 addition (print greys of neighbouring dark garments, non-scored).**
  - Method: patch means, 19 x 19 px, on the 150-ppi page images, lighting not separated.
  - Ratios: p.113 upper 1.47; p.200 1.43; p.39 1.27; p.273 1.32. One more pair (1.96) was left out: one man stood much
    nearer the flash.
  - Good for: `COAT_TONE_MAX` (keep 1.22, re-sourced from R001 and R108 to this). Confidence: low.
- **S001 addition (garments, reuse).** The r34 non-scored count (section "Added by crowd r34" above) is the basis for
  the recommended outfit shares. State B: shirt sleeves 0.58, jackets 0.28, waistcoat 0.08, overalls 0.06, long aprons
  0.32, waist aprons 0.03. State A: the same, `estimate: no non-scored evidence` (no 1913 photograph with legible men).
  Not recounted in this run.
- **S372 The Henry Ford, object record "William Perry and Others in the Ford Rouge Plant Powerhouse, 1940" (THF124648,
  artifact 333009),** https://www.thehenryford.org/collections/explore/artifact/333009 (read 2026-12-20 through a
  web-fetch summary).
  - Quotes: "In 1914, Henry Ford hired Ford Motor Company's first African American employee, a former bricklayer named
    William Perry"; "In February 1914, William Perry went to the Ford Motor Company automobile plant in Highland Park".
  - Paraphrase: he was assigned to the Highland Park powerhouse.
  - Rights: copyrighted museum text; cite and paraphrase only.
  - Good for: no African American employee at Ford before February 1914 (State A share 0); State B at most a few, and
    this one outside the shops we model.
  - Confidence: medium (museum narrative; archival basis not given in the record).
- **S373 Kalinski, Peter, "African American Workers at Ford Motor Company," The Henry Ford (web article, 26 Feb 2013),**
  https://www.thehenryford.org/collections/explore/articles/african-american-workers-at-ford-motor-company (read
  2026-12-20 through a web-fetch summary).
  - Quote: "By the end of World War I over 8,000 black workers were employed in the city's auto industry, with 1,675
    working at Ford."
  - No pre-1916 figure.
  - Rights: copyrighted; cite only.
  - Good for: the scale of Black employment at Ford after the Great Migration began. Not 1913/14.
  - Confidence: medium.
- **S374 "Demographic history of Detroit," Wikipedia (table of census figures), read 2026-12-20 through a search-engine
  summary.**
  - Figures: 1910 Detroit population 465,766; Black 5,741 (1.23 %).
  - The 1910 census volume itself was not seen.
  - Rights: CC BY-SA; facts only.
  - Good for: the labour pool around Highland Park in 1913/14 was about 1 % Black.
  - Confidence: medium (secondary table; the total matches census.gov's list of 1910 urban places).
- **S375 (lead, not read) The Henry Ford, "Language and Citizenship of Ford Motor Company Employees, According to
  Nationality, as of January 12th, 1917" (object 64.167.572.3.21, THF720885),**
  https://www.thehenryford.org/collections/explore/artifact/361327 .
  - A Sociological (Educational) Department table by nationality. The page text gives no figures; they are only in a
    page image, which was not viewed.
  - Date: 1917, post-B.
  - Would give: nationality counts of the Highland Park workforce three years after State B.
  - Rights: The Henry Ford; reference only.
  - Confidence: not stated.
- Not found in this run (searched WebSearch for the Meyer January 1914 nationality table, Peterson 1979, the 1916
  "fifty" figure in Esch 2018, and the 1926 "The Negro in Detroit" PDF, which returned HTTP 404): a 1913 or early-1914
  Ford count of Black employees, and the January 1914 nationality table itself (S164 not read).
## Added by machinery pass mach-blockg (2026-12-19; D202 rulings 1 and 2)

Report: `docs/research/mach_slide.md`, section "mach-blockg". No new source id. Layout of the State B piston-and-rod
bench tops in `world/tools/make_background.ts` (PB.blockX/blockY, sections 8, 12, 19, 20, 21) and four new
background assets in `world/blender/build_background.py` (SUPPLY). Scored plates were not used.

- **S001 addition (p.104 drawing, leaf 127; non-scored): block G.** Plan: the inspector's block G on the bench centre
  line, its centre about 4.5 in (0.37 ft) inside the inspector's (west) end, beyond the slide's low end; drawn about
  6.6 x 9.4 in. Placed at bench-local (-6.63, 0) on both benches (before: (-5.8, -0.5)). The asset stays 5.8 in square
  (env-pistonbench); its drawn size is not taken over. Confidence: medium (measured off a small drawing).
- **estimate: tote of finished assemblies, North Bench.** It stood on the bench top across the west end (local -6.28,
  +1.05), placed from the scored plate R112 (D082 leak, D202 ruling 1). Now on the bench's low shelf at the west end,
  pushed in from the south side (local -4.75, -1.18, 0.68 ft up). No source places it; the floor north of the
  sorting shelves was refused by the line's obstacle envelope. Confidence: low.
- **S001 pp.106-109 (djvu OCR): State B part supply at the vises.** p.106: "The pistons and pins come to the
  piston-and-rod-assembling bench with the pins in the pistons. The rods come to the bench by themselves."; "Operations,
  tools, and benches were the same as now used". p.108 (new style): "3 men on each side of bench and inspector at one
  end"; operation 1 "Drive out pin, oil pin, enter pin-end in piston"; operation 2 "Place rod in piston, pass pin through
  rod and piston, with screw-driver turn pin to position to take screw, turn screw in with brace"; operation 3 "Tighten
  screw with open wrench, place cotter-pin, by hand, spread cotter-pin ends with special tool"; old style operation 2
  "Oil pin, by dipping end in box of oil". p.109: "The vises are 60 inches apart, so that there is only 30 inches reach
  required for the pistons and pins, which are placed on the bench after operation 1, ready to hand to the man who
  performs operation 2, who in turn places the pistons where they are readily reached for operation 3. The slide is
  used for the completed assembly only". Good for: what lies at each vise and between vises. The p.104 drawing marks
  only V, G and I and gives no part positions. Confidence: medium (text) for the kinds of piece.
- **estimate: which vise does which operation.** Not printed. Operation 3 at the east vise (12.5 ft from the
  inspector's end), where the slide's underside is 1.2 ft over the top (0.03 ft at the west vise), operation 1 at the
  west vise. Confidence: low.
- **estimate: counts and places.** Six pistons with pins at operation 1 and a box of oil (6 x 4 x 1.25 in); two
  pistons with pins entered (1.2 in out) halfway between vises 1 and 2; four rods and a can of pinch screws at
  operation 2; two assemblies halfway between vises 2 and 3; a can of cotter pins at operation 3. All inboard of the
  vises, between the slide and the men's work pieces. Hand tools not drawn. Confidence: low.
- **State B bench tops no longer seeded from the plates.** The seeded loads (section 8), standing runs (section 19)
  and top dressing (section 20) of R110-R112 are State A only or (top dressing) not drawn in State B. State A is
  unchanged (same placements, same places).

## Added by crowd r35 (2026-12-19): the piston-bench inspector clip and the upright bench variant

No new source id. Text only for the inspector (D199 ruling 5: the R111/R112 captions may be used as text; no scored
plate was used to choose a pose, D082). Clips in `world/blender/char_clips.py` (`inspect_piston_clip`), variant in
`world/blender/char_rig.py` (`VARIANTS["v5"]`, `PROFILES["up35"]`, `PROFILES["inspect35"]`).

- **S001 addition (p.108).** The inspection is the bench's last operation; the assembler "places piston in
  pin-holding jig". Good for: the inspector's motions (take, try on the block, place). Confidence: high (text).
- **S001 addition (p.109).** "Average time, 2,400 assemblies in 8 hours, with 7 men". Good for: the inspector's
  cycle, 8 h / 2,400 = 12 s per assembly (one inspector a bench). Confidence: medium (the rate is the bench's,
  the inspector is assumed to keep pace with it).
- **S001 addition (p.110).** The slide "delivers the completed assemblies close in front of the inspector".
  With the p.104 drawing (slide falling to block G): good for taking each assembly off the slide's low end.
  Confidence: high (text), medium (drawing).
- **S001 addition (p.106).** The inspector places assemblies on one of four shelves. Good for: the place on the
  shelf. Confidence: high.
- **Caption text of R111/R112 (text only).** "trying the stiffness of the rod movement". Good for: rocking the
  rod on its pin with the piston stood on the block. Confidence: medium.
- **estimate: inspector cycle split.** Take 0-1.6 s, to the block by 2.5 s, three rocks of the rod +/-7 deg
  2.6-6.8 s, turned up to read the centre marks 7.0-8.4 s, onto the third shelf (3.5 ft) by 9.6 s, back to
  the ready pose by 12 s. Reasoning: 12 s cycle; the order follows p.108-110; shares are guesses. Confidence: low.
- **estimate: inspector's block.** Top 0.128 m above the bench top, centre 0.50 m ahead of the inspector (the
  block moved to this work point; the rod piece it stood on moved to the block's old place). Confidence: low.
- **estimate: inspector's step and reach** (crowd r35b, after D202). He takes the first queued assembly at the
  slide's low end, 0.12 ft inside the end plate, at bench-top height: 0.92 m ahead (South) or 0.90 m ahead and
  0.14 m right (North). He steps in up to 0.28 m and reaches with straight arms before he leans (profile inspect35:
  lean 6/14/40 deg), head carried. He holds the assembly up to read the marks 0.36 m ahead at 1.08 m, below his
  eyes, then steps to the shelf at his left (further for the South man, whose shelf is 0.87 m to his left). Chosen
  so the hands meet the assembly within 0.02 m and no hand is before the face (diag_face_cover.py) on every body;
  not from a source. Confidence: low.
- **estimate: upright bench variant v5.** For background bench and machine men of the upright class (D196
  count, upright about 59 %): trunk lean of the clip's posture search held to 2/5/8 deg (natural/cap/hard,
  profile up35, half the body's habit lean), feet 0.08 m nearer the work (for place.small_part 0.02 m
  back instead, and 0.08 m less in for body b2 (0.02 m on place.small_part), where the body front would pass the bench or machine
  edge: world/tools/check_upright_clear.ts), head tilt 6 deg. Chosen with `world/blender/diag_upright.py` so the
  mean chest lean is under 10 deg while the hands keep their contacts. "Elbows at the bench top" is not met:
  elbows sit 0.12-0.30 m above a 35 in top with the hands at the work; an upright man would have to bend
  his knees about 0.2 m to meet it. Confidence: low (pose), medium (class share from the count).

## Added by crowd r36 (2026-12-20; D203 rulings 1-6 and 9, D204 ruling 4): crowd weights applied, skin palette, deep lean

No new source id. Values in `world/blender/char_style.py` (outfits, aprons, moustache, skin), `world/blender/char_rig.py`
(`VARIANTS["v6"]`, `PROFILES["deep35"]`), `world/src/crowdPosture.ts`, `world/src/clipPairing.ts`. Derivations and
realised shares: `docs/research/crowd_r36.md`. No scored plate (R001-R004, R108, R110-R112) was opened or used.

- **Outfit weights, State B** (`OUTFIT_WEIGHTS_BY_STATE["B"]`, `OUTFITS[*].weight`): S001 non-scored count (crowd r34
  garment count; historian `docs/research/crowd_weights_resource.md` 2.2), D203 ruling 1. shirt_braces 0.26,
  shirt_apron 0.28, stripe_bib_apron 0.02, stripe_rolled 0.02 (the stripes `estimate`: no non-scored evidence), jacket
  0.26, jacket_apron 0.02, waistcoat_rolled 0.07, waistcoat_apron 0.01, overalls 0.06. Confidence low-medium.
- **Outfit weights, State A**: the State B shares, `estimate: no non-scored evidence` (D203 ruling 2). Confidence low.
- **Retired** (D203 ruling 3): `PLATE_COUNT` and `OUTFIT_RANGES_B` deleted from `char_style.py` (no code or test read
  them); the crowd r07 scored-plate counts removed from its comments.
- **`MOUSTACHE_P` 0.30** both states: S001 (9 of 24 non-scored faces) and S302 (5 of 55), conflict C1, D203 ruling 4.
  `estimate`, confidence low.
- **Skin weights** (`SKIN_WEIGHTS_BY_STATE`, D203 ruling 5): State A 0.2036 / 0.2714 / 0.2714 / 0.2036 / 0.05 / 0;
  State B 0.2025 / 0.27 / 0.27 / 0.2025 / 0.05 / 0.005. Darkest tone from S372 (A: none before Feb 1914) and S165
  (B: fifty by 1916); tone 5 0.05 `estimate` (weathered olive faces; S163, S001 pp.22-23 origins, nationality gives no
  tone); tones 1-4 3:4:4:3 of the rest. Confidence low.
- **Skin colours** (`SKIN_TONES`, D203 ruling 6): S326 (forearm reflectance: 90th percentile, light group mean,
  median, medium group mean, 10th percentile, dark group mean at 400/451/499/649 nm) and S327 (Caucasian forehead /
  inner arm per channel, 1.00 / 0.81 / 0.82, as the face factor), converted by `world/tools/skin_palette.py` (CIE 1931
  fit, 6504 K, linear sRGB with white = 1, specular part 0.028 taken off). Tones #c09581, #bd907d, #b88b77, #b2836f,
  #a7755d, #8e5744. `estimate` parts: the 499-649 nm spectral shape (haemoglobin band), the surface reflection 0.028,
  the Caucasian face factor applied to every tone. Conflict logged in the note: S326's light group is about 1.3 times
  S327's Caucasian inner arm in every channel (different subjects and instruments); S326 sets the level, S327 only the
  face / arm ratio. Confidence low-medium.
- **Dark long apron** (`APRON` `#3e3630`, D203 ruling 9): S001 non-scored count, 11 of 34 long aprons print dark.
  Colour `estimate` (leather or dark duck; the count gives only the printed tone). Tone weights light 1.65/1.65/1.1, mid
  1.5/0.9 (the count's 15 light / 8 mid); dark 1.2, set on the realised share of 20,000 State B ids because the skin
  rule (COVER_SKIN) takes the mid canvases off nearly every skin: realised long aprons light 0.67, mid 0.01, dark 0.32
  (count 0.44 / 0.24 / 0.32). Confidence low-medium.
- **estimate: deep-lean bench variant v6.** For background bench and machine men of the deep class (D196 count: deep
  lean 8 % at benches, 2 % in the machine shop): feet and pelvis 0.10 m further from the work than the clip's stance,
  knees straighter, trunk lean floor 26 deg on the posture search (profile deep35: floor/nat/cap/hard 26/26/32/40 deg,
  half the body's habit lean), head raised 10 deg against the trunk. Chosen with `world/blender/diag_upright.py --var v6`
  (renders/dev/crowd/r36/deep_measure_try1-3.json) so the mean chest lean is 35-45 deg while the hands keep their
  contacts; no photograph used. Confidence low (pose), medium (class share from the count).
- **Audit list of crowd r34 follow-up** ("scored-plate derived, pending"): outfit weights A, B and pooled, `PLATE_COUNT`,
  `OUTFIT_RANGES_B`, `MOUSTACHE_P` and the skin tones are resolved by this section. `COAT_TONE_MAX` and
  `postureRule.h27` keep their values (D203 rulings 7 and 8; their comments are not changed in this pass).

## Added by materials pass mat-scanned (2026-12-20; D209): CC0 scanned surfaces

Downloads approved by Dennis in D209 (ambientCG and Poly Haven only). Raw files stay outside the repository in
`.claude/downloads/textures/polyhaven/<asset>/` (git-ignored); only processed maps ship (`assets/tex/*.webp`,
generated by `world/materials/gen_textures.py` with `world/materials/scan_layer.py`). Each scan is used as the
SURFACE of a slot (grain, pores, dents, scratches, relief, roughness pattern), never as its colour or its dirt:
the slot's colour, meanY and every grime, oil and wear term keep their own sources. The scans are not
photographs of Highland Park and carry no historical claim beyond "this is what such a material's surface is
like". Downloaded 2026-12-20, 2K (2048 x 2048) JPG, maps: diffuse, OpenGL normal, roughness, displacement.

- **S376 Poly Haven, "Old Wooden Floor 03"** (scan Charlotte Baglioni, processing Jenelle van Heerden).
  https://polyhaven.com/a/old_wooden_floor_03 ; files
  `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/old_wooden_floor_03/old_wooden_floor_03_{diff,nor_gl,rough,disp}_2k.jpg`
  (3,593,740 / 2,035,598 / 2,324,087 / 657,914 bytes; SHA-256 of diff ac22acdd...1151). Licence CC0.
  Real size 1.199 m square; 13 boards across (seam pitch 157.5 px = 3.6 in, measured on the displacement map).
  Worn, scratched, dented hardwood strip floor. Good for: surface of `mat.env.wood_plank` (S001 p.23: machine-shop
  floors "of wood over tar rock or cinders"; plant.json plank width 3.5 in, strip flooring). Confidence: medium
  for the kind of surface (hardwood strip, worn), species not recorded for Highland Park.
- **S377 Poly Haven, "Green Metal Rust"** (Rob Tuytel). https://polyhaven.com/a/green_metal_rust ; files
  `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/green_metal_rust/green_metal_rust_{diff,nor_gl,rough,disp}_2k.jpg`
  (787,402 / 357,436 / 690,649 / 1,013,126 bytes; SHA-256 of diff 72751555...7ab2). Licence CC0. Real size 1.0 m.
  Painted steel plate with dents, scratches and rust pits. Good for: surface of painted steel and japanned iron
  (`mat.env.steel_dark`, `mat.env.steel_roof_light`, `mat.mach.painted_pipe`, `mat.mach.sheet_steel`); its green
  hue is not used (chroma 0 to 0.25 of its own hue variation). Confidence: low to medium (generic painted steel).
- **S378 Poly Haven, "Rust Coarse 01"** (Dimitrios Savva, Rico Cilliers). https://polyhaven.com/a/rust_coarse_01 ;
  files `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/rust_coarse_01/rust_coarse_01_{diff,nor_gl,rough,disp}_2k.jpg`
  (3,519,719 / 3,685,688 / 2,845,362 / 1,477,214 bytes; SHA-256 of diff 5b880167...e392). Licence CC0. Real size
  2.2 m. Coarse, pitted, scaled iron surface. Good for: surface of unpainted grey-iron castings (`mat.mach.cast_iron`;
  S154 p.351, the flywheel "practically a thin cast-iron disk"). More oxidised than shop castings, so its detail
  is applied at exponent 0.7 and 0.15 of its hue. No CC0 scan of a fresh sand-cast skin was found on Poly Haven.
  Confidence: low.
- Previews: Poly Haven thumbnails of about 40 candidates (cdn.polyhaven.com) and the 2K diffuse maps of
  "Wood Floor Worn" (knotty pine, 6-in boards: rejected for the 3.5-in strip floor) and "Metal Plate 02"
  (plate seams every 0.33 m: rejected, seams would show through the cell blend) were fetched to choose and
  then deleted; nothing of them ships.

## Added by historian (slice 3 inputs, 2026-12-20; D209)

Report: `docs/research/slice3_inputs.md`; targets: `docs/research/slice3_targets_proposal.md`. Tables:
`sim/params/motor_A.json`, `motor_B.json`, `transmission_A.json`, `transmission_B.json`. No new source id.
Rights: all items below are US publications of 1913-1916, public domain; short quotes only; no image added.

- **S001 addition (pp.113-127, leaves 136-150, page images read 2026-12-20).** The motor-assembling
  operation list, 84 numbered operations plus 19 1/2, each with "Number of Men" and "Time, Sec.", headed
  "FIRST ASSEMBLING LINE" (ops 1-28) and "SECOND ASSEMBLING LINE" (ops 29-84), practice of about May 1914;
  photograph captions for ops 10, 14, 15, 17, 19 1/2, 27/28 (slide), 35, 44-47, 48-57, 58, 59, 72, 78, 84.
  p.116: full-length ways first tried November 1913; motors "moved by hand, now, May 8, 1914"; 472 men,
  8 hours; October 1913 "separate benches", 1,100 men, 9 hours; p.116 reads "226 minutes" on the image
  (output; OCR gave "^30"). Good for: State B operations, crews and times; State A method. Confidence:
  high for the transcription; medium for the interpretation of the columns (C-M3).
- **S001 addition (pp.102-103, leaves 125-126).** Iron-table pushing where rails do not suit (p.102);
  "chain-driven on rails" for 4 May 1914 (p.103), conflicting with p.116 (C-M1). Good for: transport
  mode. Confidence: high (text).
- **S001 addition (pp.108-109, leaves 131-132).** Piston-and-rod bench: old style one man, six operations;
  new style 3 men a side plus inspector, operations 1-3 at 10 s each, inspection about 8 s plus 2 s
  shelving, rejects back to the assemblers, vises 60 in apart. Good for: piston bench feeding motor op 49.
  Confidence: high.
- **S001 addition (pp.115, 111, leaves 138, 134).** Transmission-cover assembling split into 23 operations
  in June 1913 on flat-top metal tables; "At the present time 23 men, each working one of the 23
  operations for 8 hours"; photograph of two gray-iron flat-top benches of different heights. Good for:
  transmission-cover crew and method. Confidence: high (text); no operation names or times exist.
- **S001 addition (pp.131-133, leaves 154-156).** Motor-test blocks: 19 on 1 June 1914; Westinghouse
  20-hp DC motor, 750 rpm; run until 20 A, "say, from 3 to 5 minutes", elastic; head tester, assistant,
  one tester per block, helpers; faults on cards, 4-man repair department, retest; Form No. 386;
  motors to the chassis line in truck loads of 5. Good for: block test and the chassis link. Confidence:
  high (text), medium for the 3-5 min ("say").
- **S001 addition (pp.282-286, leaves 305-309).** Conveyors: overhead belt and gravity slides to "the two
  widely separated lines of motor assemblers"; brake-band belt and chutes "Installed, August, 1914"
  (before that, hand truck delivery); the transmission and magneto line, chain elevator, two gravity
  chutes, bell signals, 300-lb spring brake, racks at the motor lines; 98 lb per assembly. Dated by
  S106 v.48 (Oct 1914-Mar 1915): after State B. Confidence: high (text), low for April 1914.
- **S001 addition (p.323, leaf 346).** Transmission test machine with three lever brakes (reverse, slow
  speed, brake), "located in the transmission-assembly line". Undated (published 1915). Confidence: high (text).
- **S145 addition (American Machinist v.38 no.24, 12 Jun 1913, pp.973-976, "Machining the Ford
  Cylinders-II", Internet Archive `sim_american-machinist_january-2-june-26-1913_38` leaves 1131-1133;
  local text layer).** Steam box, water test, motor-assembling benches with parts bins in the centre and
  assemblers on either side (p.975, Fig. 23), belt-driven crankshaft running-in stands "each stand
  accommodating two motors" (Fig. 24), final running-in of the power-plant unit by an electric motor
  "for a specified length of time ... at varying speeds" until the inspector's O.K. (p.976, Fig. 25); no
  gas or spark before the car is assembled. Good for: State A method and test. Confidence: medium (text
  layer read, page images not seen).
- **S145 addition (American Machinist v.39 no.3, 17 Jul 1913, pp.95-98, "Methods Used on the Ford
  Transmissions", leaves 100-103; local text layer).** "Testing the transmission" (p.98, Fig. 9): bench for
  the tester, overhead track with gripping tongs, band levers for low speed, reverse and brake; "every
  transmission is thoroughly tested before it is assembled". Good for: transmission test, State A.
  Confidence: medium (text layer).
- **S143 addition (p.442).** "the various parts are delivered to the assemblers in lots sufficient for 50
  cars each". Used only as a low-confidence option for State A motor delivery. Confidence: low for motors.
- **S106 addition (HathiTrust full-text search snippets, read 2026-12-20, 3 Firecrawl calls).** v.47 May
  1914 p.203 (seq 259): "In March, 1914, 500 men were assembling" motors (staffing input; the rest of the
  sentence is an output, in the targets proposal); the same page also prints chassis time figures,
  skipped. v.48 (Oct 1914-Mar 1915) p.349 (seq 371) and p.351 (seq 373): the conveyor chapter reprinted
  in S001 pp.282-286, which dates it after State B; p.346 (seq 368) transmission-cover slide-way
  (machining, slice 4). Confidence: medium (OCR snippets, page images not seen).
- **S147 addition (pp.19, 21, local spreads).** Motor Block Test photograph (p.19); "than where one or two
  men assemble the entire motor"; "The final operation in the motor assembly line is the block test";
  motors "placed upon a special truck and wheeled to the Final Assembling line"; transmission assembled
  "on a conveyor track, ending in an automatic elevator" (p.21). Printed 1916: corroboration only.
  Confidence: low for 1913/14.

## Added by machinery pass mach-clutter (2026-12-21; D215 ruling 2 item 2, re-sourced under D217 ruling 6): bench, shelf, floor and post clutter

No new source id. The ceiling test (`docs/qa/ceiling_test.md`, critic tell 2) found the benches tidy and sparse and
the stacks, lamps, pulleys and posts on a perfect grid. **Under D217 ruling 6 no kind or density rests on the eight
matched check-4 photographs** (R001, R002, R003, R004, R108, R110, R111, R112; S001 leaves 40, 128, 130, 132, 133 and
NARA 1633486): they are the test set. A first version did read density and kinds from R108 and R110-R112; it was
re-sourced the same day. Plate readings below are from **unmatched** S001 plates (reference only, nothing traced or
shipped):

- **S001 p.21 (leaf 42), photo R005:** the magneto-field benches loaded the whole length with shallow trays and loose
  field parts. Basis for bench-top density and for loose magnets on the magneto benches.
- **S001 p.111 (leaf 134), photo R028:** transmission covers piled along the far bench, work lying loose on the near
  bench; two boxes and scrap on the floor; a tall can or drum at the right-hand bench.
- **S001 p.118 (leaf 141), photo R113:** blocks and parts across the motor bench; crankshafts racked under the bench
  front; a labelled box on a side table.
- **S001 p.120 upper and lower (leaf 143), photos R114, R115:** one wiping cloth hanging over the front edge of a
  working bench in each plate, among the lighter things in the frame; an open shelf rack holding piston-and-rod
  assemblies stood on their crowns, rods up (see the R114 note above); scrap on the floor (R115).
- **S001 p.122 lower (leaf 145), photo R031:** wooden boxes stacked (up to about three) on the floor beside the motor
  line; a box of parts on the pipe-frame bench's low shelf.
- **S001 p.124 (leaf 147), photo R116:** drums at the motor line's end.
- **S001 p.284 (leaf 307), photo R109:** "barrels and boxes of parts" on the motor-assembling floor (photo index).
- **S001 p.419 upper (leaf 444), photo R041, caption:** "the careful manner in which stock is piled ... light and
  cleanliness of shop": reason to keep post-side floor stock sparse (0-2 per column).
- **Text:** S001 p.104 (leaf 127) drawing and text: bench 14 x 4 ft, rods brought to the bench; S001 p.105 text: the
  inspector sorts assemblies "according to center marks on the piston head"; rod nuts drawn up and cottered at the
  bench (wrench, pliers).

Rules: `world/layout/clutter_se.json` (every kind and zone has its own `src` with the reasoning); generator
`world/src/clutter.ts`; report `npx tsx world/tools/clutter_report.ts`.

- **Kinds** (all existing assets, no new mesh): piston-and-rod assemblies stood on their crowns (R114; on the bench
  top is an estimate, lean 0-9 deg), rods with caps lying at any angle (the bench's work, S001 p.104), rod heaps on
  the low shelves (R031, R113), loose small parts (R005, R028, R115), cans on the floor only (R028, R116), hand tools
  (open-end wrench, pliers: S001 p.105 text; copper hammer laid flat: estimate), V magnets on the magneto benches
  (R005), wiping cloths over bench edges (R114, R115), totes in stacks of 1-3 (R031, R028, R113), crates of 1-2 and
  nail kegs (the parts barrel at 0.6 scale: 14.4 in across, 20 in high) (R109, R031). Period: every one is a
  1913/14 hand-shop object already used in the scene; no powered tool. **Removed** in the re-sourcing: work coats on
  column hook straps (rested only on R108); cans on bench tops (only R111/R112); rod heaps on the open floor (only
  R110/R112); totes four high.
- **Density:** 50-70 slots on a 14 x 4 ft piston bench top in State B and 40-60 in State A (no piece count is read
  from any plate; the unmatched plates show tops loaded over most of their length), 16-26 on the north row's
  benches, 12-18 on the narrow magneto benches, 1-3 cloths per piston bench, 0-2 floor props per column (287 props
  in all at seed 1914). Kinds that would add an instanced set for one or two props are left out (draw calls). All
  **estimate**, confidence low: the plates show the kind of load, not places or counts for these benches.
- **Tone** (albedo multiplier per prop): clean to oily metal 0.6-0.95 with 20-30 % oil-blackened at 0.35-0.55;
  cloths 0.5-0.85 (R114, R115: light in the frame; the D215 item 1 wish for dark cloth is withdrawn by D217).
  Estimate by reasoning, not fitted to a plate or a render (D082).
- **Keep-outs** (estimate, reasons in the file): 4 ft from every matched camera and tour waypoint; a background
  man's body radius plus 0.1 ft; the magneto line corridor of both states (X 515-612, Y 143.5-159.6); tops under
  6 ft (the flash lamp is never below 8 ft and keeps 0.3 m clearance, `world/lighting/flash_lamp.json`).

- **Fixes after the blind comparison (D219; `docs/qa/dev_mach_clutter.md`), no new source:**
  1. *R110 near sort shelves* (the "two rods on octagonal granite pedestals"): these are the inspector's sort
     shelves (`prop.bg.sort_shelves`). Decision (option b): the runtime draws main's lod1 again (`BG_LOD0_ASSETS`
     empty). A detailed lod0 failed the asset's UV2 check (18,128 triangles, 3,623 islands at 64 px), and the asset is
     lightmapped in the bg bake (`assets/light/shop_se.lightmap.json`, `bg.south_piston_bench.02`). A lighter lod0
     (16-sided pistons, rods with cap bosses and no bolts, LM_PX 128, UV2 must pass) is queued for the night
     re-bake as `world/lighting/rebake_queue/mach-clutter_sort_shelves.patch` (option a, not built).
  2. *Interpenetration:* a prop's lean is now part of its footprint, so a leaning rod cannot reach a neighbour.
     The standing assemblies' lean is cut from 9 to 5 deg (estimate). Thin props no longer share a place with
     a prop lying on the same surface (height-band tolerance 0.005 ft, was 0.02).
  3. *Departments:* each zone names the department of its bench, and each kind names the departments it
     belongs to (`depts`). Connecting rods and piston-and-rod assemblies go only on the piston-and-rod benches
     (S001 pp.104-109); magnets only on the magneto benches (S001 p.110; R005). The north bench row's work is
     named by no unmatched source, so it carries only loose fasteners and hand tools (8-14 per bench, estimate).
     Tools, cloths, cans, totes, crates and kegs are general shop stock (`any`).

- **Performance (accepted by the coordinator, 2026-12-21):** the clutter adds 13-33 camera-pass draw calls per
  matched view. R002, R004, R108, R110, R111 and R112 then exceed the 350 high-tier budget (R004 and R110 were
  already over on main). The overruns are accepted because the D171 frame-time gate holds: +0.14 ms in both orders
  against main 94d34801, with the control valid (`renders/dev/mach/clutter2/d171/`).

Confidence for all: low. Seed 1914 (arbitrary, for reproducibility).

## Added by historian (worker costume census, 2026-12-21; D215 ruling 2 item 1)

- **S379 Historian costume census of Ford Highland Park floor workers, 1914 (count, this project, 2026-12-21).**
  A by-eye count, one row per man, of 218 men in 54 non-scored photographs: S001 page images (52 photographs,
  150 ppi halftones; leaves listed in `docs/research/costume_census.md` 3.1), S303 Ford print 197 (R018, A/B
  boundary) and S304 Ford print 917 (R023, spring 1914). Classes: headwear, outermost upper garment and its
  printed tone, shirt tone, sleeves, apron kind and tone, braces or belt, trouser tone, overalls, shoes, face,
  spectacles, age by eye, neckwear, gloves, soiling. Departments: benches and sub-lines (88 men), machine shop
  (71), chassis and body lines (59). Results (all): heads 195 read, flat cap 50 %, bare 39 %, soft felt hat 9 %,
  knitted cap 1 %, bowler 1 %, boater 1 %; torsos 208 read, shirt 44 %, jacket or coat 35 %, waistcoat 12 %,
  overalls 4 %, sweater 2 %, light coat 3 %; printed torso tone light 34 %, mid 8 %, dark 58 %; aprons 105 read,
  long light 17 %, long dark 10 %, long mid 1 %, waist 1 % (9 of 31 long aprons over a jacket); braces 15,
  belt 8, overall straps 9 (32 read); trousers dark 83 % (63 read); moustache 21 % of 89 faces, no beard;
  spectacles 8 men. It re-reads the photograph pool of the 2026-12-19 headwear count and the crowd r34
  garment count (not independent of them); the recommended targets in `world/crowd/costume_mix.json` average
  the readers. The eight matched check-4 plates (R001-R004, R108, R110-R112) were not opened. Per-man table:
  `docs/research/costume_census_men.tsv`. State A: no non-scored photograph; State B shares are used as an
  `estimate`. Rights: the underlying images are public domain (S001, S303, S304, recorded); viewed only.
  Confidence: low-medium for the pooled classes (reader error about one man in ten on garment class), low for
  every department split, tone, age and support (small n, 150 ppi halftones).
- **S001 addition (badge, p.44, leaf 67, page image read 2026-12-21).** "The Ford badge, here shown full size, is a
  piece of sheet German-silver stamping, with a spring safety pin and catch fixed on its back" and "All Ford
  employees paid from the time-keeper's office must wear this badge". Where it is worn is not stated; one is seen
  on the chest of an overall suit in S001 p.126 (leaf 149). Date: 1914 practice. Confidence: high for the rule,
  low for the position.
- **S001 addition (clothing text search, 2026-12-21).** OCR of all leaves searched for work-dress words (section 9
  of the census note). No statement of men's work dress, colour, fabric or a dress rule found. Goggles and
  leather leggings "supplied by the company" in the foundry (leaf 353, OCR; out of scope).

## Not yet consulted (would settle open questions)

- **S158 Boggess, Trent, "Henry Ford and the Flywheel Magneto," Vintage Ford v.31 no.2
  (March-April 1996).** Model T Ford Club of America; copyrighted (cite only). Cited by S135 as
  the source on how the flywheel evolved; S135 also refers to the "Record of Changes for the
  flywheel drawings". It may reproduce or quote the T-701 / 3269 flywheel drawings with their
  dimensions. Not found online in this run (searched 2026-12-09). Would settle conflict F1 if
  it prints the outside diameter. Confidence: not stated.

- **S127 Benson Ford Research Center, Acc. 922 "Model T
  Production and Sales Reports Records"** (incl. monthly statistics, Highland Park
  1909-1919). Archival; access on site or by request; rights per THF; located via S126.
  Would settle D001 questions Q1-Q3, Q7, Q8, Q10. Not consulted. Confidence: not stated.
- **S106 The Engineering Magazine serial**: located (see above); v.48 and v.49 not read, and
  more v.47 page images pending. The HathiTrust copy of S001 (`mdp.39015002059551`, see S001):
  fold-outs not yet compared; free, high priority.
- Not checked at all: Nevins 1954 (S015) text, Sorensen 1956, Britannica, Wikipedia.
- **S380 Ford Motor Company, "Helpful Hints and Advice to Ford Employes" (1915).** Pamphlet of the Sociological
  Department on conduct and home life under the profit-sharing plan; The Henry Ford, digital collections
  artifacts 367411 and 255638 (https://www.thehenryford.org/collections/explore/artifact/367411). Publication
  1915, likely public domain in the US; THF images reference only. Might state expectations on cleanliness or
  dress; text not read (one web search, 2026-12-21). Confidence: not stated.
- **S381 Querry, M. R., "Optical Constants," Contractor Report CRDC-CR-85034 (US Army Chemical Research and
  Development Center, 1985), DTIC ADA158623.** Data read 2026-12-21 from the refractiveindex.info record that cites it
  (https://refractiveindex.info/database/data/other/alloys/Cu-Zn/nk/Querry-Cu70Zn30.yml, "70% Cu, 30% Zn"); the report
  itself was not opened. US government report; data used as physical reference only. Rows (wavelength um, n, k):
  0.450 1.094 1.829; 0.550 0.527 2.765; 0.620 0.449 3.434; 0.660 0.445 3.778. Normal-incidence reflectance
  R = ((n-1)^2 + k^2) / ((n+1)^2 + k^2), computed here: 0.434 at 450 nm, 0.789 at 550 nm, 0.871 at 620 nm, 0.891 at
  660 nm; **clean 70/30 brass F0 about 0.89 / 0.79 / 0.43 (red / green / blue, linear)**, the same method and
  wavelengths as S319 for iron. A laboratory surface: an upper bound for oily, tarnished shop brass. Used for
  `world/materials/library.json` `mat.mach.brass` params.color (light cleanse 52, queued as
  `world/lighting/rebake_queue/light-cleanse52_materials.patch`). Brass composition of the magneto's brass parts not
  sourced (S132 p.52 names brass for non-magnetic ends, 1922, no alloy). Confidence: high for the data as tabulated, medium
  for its use (alloy assumed).

- **S382 Sears, Roebuck and Co., "Catalog No. 124" (Chicago, 1912 season; archive.org metadata "1912",
  Winterthur Museum Library scan), "Men's Suspenders", printed p.336 (archive.org leaf index n343; the page before,
  p.335, is neckwear at n342), https://archive.org/details/catalogno12400sear.** Read 2026-12-21 (page image and the
  item's OCR text; copies kept outside the repo). Rights: 1912 US commercial publication, public domain; nothing copied
  into the repo. Facts (this page): 1. the suspenders on the page (about 20 men's, boys' and police-style
  lines) are sold with "leather ends" (cowhide, calfskin, kid, pigskin; the engravings show leather tabs with a slotted buttonhole,
  forked into two on the front ends); two lines have woven ends instead (No. 33H8720 "Special woven ends"; "Guyot"
  style, cord or woven ends); no clip-on style is shown or described on the page;
  one 25-cent line says "Button cast off", a metal release end, so a button fastening even there. 2. Web widths in the captions:
  No. 33H8720 "Chester" "Fine lisle web, 1 1/8 inches wide" (read from the image); No. 33H8604 "Heavy Cross Back
  Suspenders made of strong elastic 2-inch web ... Heavy cowhide leather ends"; No. 33H8622 "Our Heaviest Cross Back
  Suspenders. Made of 2-inch elastic web ... Heavy cowhide ends". 3. Length 36, 37, 38 or 40 inches (typically 38). 4. Work and
  uniform lines (No. 33H8625 "Police Suspenders ... heavy cushion back elastic web ... extra heavy leather ends";
  No. 33H8629 "made police style ... double stitched pigskin ends ... suitable for either dress or heavy wear"; 25 to 45 cents).
  5. Same catalogue: boys' trousers "suspender buttons"; loose "Brass Suspender Buttons, best quality" are sold per gross
  (earlier Catalogue No. 112, "190-", same archive, no.18T4674). Not stated anywhere in the page: the number of buttons
  on the trousers, tab dimensions (read off the engraving scale by us, see `docs/research/braces_fastening.md`).
  Used for: `docs/research/braces_fastening.md` (fastening, tab form, web width). Confidence: high for button-on leather
  ends and the web widths; medium for ends-per-brace and button count (read from engravings); low for tab size
  (`estimate`).

## Light cleanse 52 (second-pass cleanse, D224 ruling 3, 2026-12-21)

Plate-free bases for the items D224 ruling 3 left open. Nothing measured on the 8 matched photographs and nothing set by
rendering. Old values kept as `*withdrawn52` fields beside the new ones.
- Haze anisotropy g 0.35 -> 0.68 and colour [0.96, 0.95, 0.92] -> neutral (`world/lighting/shop_se.json`, runtime only):
  Mie computation, `docs/research/cleanse52_scripts/mie_g.py` (Bohren-Huffman series, pure Python; inputs: oil-mist
  droplets 0.5-3 um from `air_and_lamps.md` sec. 3.3, soot and dust size ranges and refractive indices as estimates,
  equal extinction shares as in `singleScatterAlbedo_src50`). g of the mixture 0.706 / 0.675 / 0.650 at 450 / 550 /
  660 nm; scattering colour within 3 % of neutral (slightly blue). `estimate`, low.
- printTone.rgb [1.0, 0.985, 0.95] -> [1, 1, 1] (`world/src/photo1914.params.json`): neutral default; a scan's hue
  carries the scanner's white balance, so no copy gives the print tone.
- Queued for the night re-bake (`world/lighting/rebake_queue/light-cleanse52_materials.patch`, after the depth49 and
  cleanse50 patches): floor band oil 0.55 -> 0.6 and aisle from/to 1.0-2.0 -> 0.6-1.5 m, wear 0.9 -> 0.5 (layout facts:
  stand-off, standing oval, 3-ft truck; ordering; D223 middle); stain near/strength 0.85/0.8 -> 0.5/0.5 and strands
  0.45/1.1 -> 0.5/1.0 (D223 middle, mean-preserving); oilRoughness 0 kept as the neutral default; brass colour from
  S381, dark at half, roughness centred on 0.5, tarnish colour the recipe default; painted-pipe bareChips 0.01 -> 0
  (recipe default), oilRuns 0.5 re-based as the D223 middle; shop pipe columns to light paint (mat.env.steel_roof_light)
  from the unmatched views S147 p.11 and S001 p.419 lower (re-rules D076 K1; dark lower band not modelled).

## Added by crowd r39 (2026-12-21; D234 r3, D235 rulings 1-4): cap fit, cloth normals, hair cut, skin

One new source id (S383, a graphics reference, not a period source). Every other value below is `estimate` with its reason.
Ids used in code comments: `crowd-r39.<name>`. No scored plate (R001-R004, R108, R110-R112) gave any value here: the
critics' notes on them named the faults only (D217 r2, D235 ruling 2).

- **S383 Green, S., "Real-Time Approximations to Subsurface Scattering," in R. Fernando (ed.), GPU Gems (Addison-Wesley,
  2004; NVIDIA Corporation), ch. 16.** Read 2026-12-21 on NVIDIA's free online edition
  (https://developer.nvidia.com/gpugems/gpugems/part-iii-materials/chapter-16-real-time-approximations-subsurface-scattering).
  Section 16.2 "Simple Scattering Approximations": `float wrap_diffuse = max(0, (dot(L, N) + wrap) / (1 + wrap));`,
  wrap "a floating-point number between 0 and 1 that controls how far the lighting will wrap around the object"; "This
  is a cheap way to simulate scattering for skin shaders." Example 16-1 ("Excerpt from the Skin Shader Effect
  Incorporating Wrap Lighting") sets `float wrap = 0.2;`. Confidence: high for the form; medium for 0.2 as a skin value
  (one example shader, not a measurement).
- **crowd-r39.skinWrap = 0.2** (`world/src/skinLight.ts` `SKIN_WRAP`, near crowd material, skin only): S383 section
  16.2 form and the value of its skin example (Example 16-1). Scalar, so no hue shift (D227). Not from any matched
  plate. Diagnosis basis: the near skin material had no subsurface term (crowd r39 item 6). (An unmerged draft of this
  round cited Penner and Borshukov 2011, GPU Pro 2, for 0.25 without reading it; removed before merge, it has no
  source id in this ledger.)
- **crowd-r39.skinRelief max 1.3** (`world/src/workerVariant.ts` `SKIN_VARY.relief`, was [1.1, 2.1], now [1.1, 1.3]):
  `estimate`. Measured on `assets/char/tex/tex.char.skin.packed.webp`: the strongest 1 % of skin normals tilt 45 deg
  at relief 1.0 and reach the 0.95 xy clamp (72 deg) at 1.6 and above, an unphysical slope for skin relief.
- **crowd-r39.capCrownClear 2 cm, capOverMax 3 cm, capPeakMax 6.5 cm** (`world/src/capFrame.ts` `CROWN_CLEAR_M`,
  `CAP_OVER_MAX_M`, `PEAK_MAX_M`; near flat caps): `estimate`, confidence low. Reasoning: a soft flat cap of the
  period lies on the crown of the head, its fullness falling forward to the peak, not standing up or out; built
  crowns measured 5-8 cm over the head and 24-29 cm across on 14-15 cm heads (`world/tools/cap_dims.ts`). The one
  dimension found, a 10.5 in (26.7 cm) flat-lying crown of a reproduction cut from a 1910s cap, came from a web search
  snippet only (the pages refused automated reads; unverified): used as an upper bound for the crown across, `estimate`,
  confidence low. Peak about 2 in (5 cm) from the char_rig.py builder's note, allowed to 6.5 cm for the per-man spread.
  `crowd-r39.capWidthRamp` [0.25, 0.45] of the crown height: the band keeps its size, the bulge limit fades in above it
  (`estimate`, set where check_cap_shape.ts found no head poke on the near meshes).
- **crowd-r39.braceTuckLead 2 cm** (`world/blender/char_garment_lod.py` and `char_resolve.py` `BRACE_TUCK_LEAD`, r39b):
  the strap lies close on the shirt (BRACE_TUCK_OFF / BRACE_TUCK_CLEAR) from this far above the trousers' top, so it
  goes in behind the waistband's rim rather than over it. `estimate`, confidence low: the r39 blend started 5 mm above
  the top and left 16-18 trousers vertices per body 2 mm or more under the braces at rest
  (world/tools/trousers_under_braces.ts; main 0); 2 cm is about half the band height of S382's button-on braces
  (tabs inside a band of about 3.5 cm). Not yet built (needs the GPU lock).
- **crowd-r39.capHeadClear 2 mm** (`world/src/capFrame.ts` `WS_HEAD_CLEAR_M`, capFit `wsLo`, near and far flat caps):
  the narrowed crown keeps at least this much room outside a head (hair shell, scalp) that reaches past the band
  ellipse. `estimate`, confidence low: check_cap_shape.ts counts a vertex through the crown at 1 mm; 2 mm leaves about
  a cloth's thickness. Added after the r39 hair (HAIR_CLIP_RAISE) filled the sides under the cap and the narrowest
  crowns let it through by up to 4 mm on the near meshes. No photo gave it.
- **crowd-r39.clothRelax** (`world/src/clothNormals.ts` `CLOTH_RELAX`: 6 iterations, lambda 0.6, keep 0.85; shirts and
  jacket, torso and sleeve regions): `estimate`. Reasoning: the shirt meshes are an offset of the body, so their normals
  carried the body's muscle relief; cloth over a torso does not follow it. Values chosen to halve the mean normal
  deviation to neighbours (measured lod0 17-18 deg to 9-12 deg; `world/tools/cloth_relax_report.ts`) while keeping the
  fold relief of the cloth atlas, which is a separate normal map.
- **crowd-r39.edgeSmooth** (`clothNormals.ts` `EDGE_SMOOTH`, corner 50 deg over 3 vertices, move 6 mm): measurement tool
  only, not used at runtime. `estimate`.
- **crowd-r39.hairClipRaise 16 mm, azimuth 1.05-1.45 rad, none above 75 mm over the eye line; hairDeepCut 8 mm**
  (`world/blender/char_mh_build.py` `HAIR_CLIP_RAISE`, `HAIR_CLIP_TOP`, `HAIR_DEEP_CUT`): the short back and sides
  clipped from the ear and nape to about the widest part of the skull, the top kept long: S001 leaf 136 (bareheaded men,
  not a scored plate), shape only. The sizes are `estimate`: 16 mm moves the cut on the side to about the top of the ear
  on the stand-in head (`world/blender/diag_hair_r39.py`: band 25-34 mm on the side, 17-20 mm at the back); 8 mm keeps
  hair-coloured scalp out of the clipped band (0 stand-in points, from 373-455 under the r38 rule). The band's paint is
  the existing stubble level `v["stubble"]` (no new tone). Confidence low.
- **crowd-r39.handCurl** (idle and wait clips, middle finger joint no more than about 10 deg past the knuckle):
  `estimate`, relaxed-hand anatomy (at rest the finger joints flex a little and about evenly from knuckle to tip; a
  middle joint bent much more than the knuckle is the hooked "claw" shape). Applied at load to the near rig's clips
  (`world/src/handPose.ts`, `HAND_CURL_EXCESS_DEG` 10): idle.stand (excess 21.6 deg to 10) and every wait.* clip and
  posture variant (16 to 10) on b1-b5 (`world/tools/hand_relax_report.ts`); work clips keep their grip.
- **crowd-r39.braceTuck 15 mm x s, braceTuckClear 1.5 mm, braceWaistFade 3 cm** (`world/blender/char_garment_lod.py`
  `BRACE_TUCK`, `BRACE_TUCK_OFF`; `world/blender/char_resolve.py` `BRACE_TUCK_CLEAR`, `BRACE_WAIST_FADE`; next
  character build): the brace ends run behind the trousers' waistband and take the trousers' weights there. Fastening
  from S382 (button-on braces, leather tabs on buttons inside the waistband; tabs and buttons not seen). The sizes are
  `estimate`: 15 mm is about half the 3.5 cm band (a tab reaching a button inside it); 1.5 mm because the
  shirt-to-trousers gap 15 mm under the edge measures 5.0-13.5 mm on the shipped lod0 bodies at rest
  (`world/tools/brace_tuck_check.ts`): at the usual 4 mm layer clearance 11 of 20 ends would cross the trousers' cloth,
  at 1.5 mm all 20 stay behind its outer surface (18 of 20 also behind the band's facing). Width `BRACE_W` 34 mm x s
  (32.4-36.0 mm over b1-b5) is inside S382's 32-51 mm range: unchanged.
- **crowd-r39.facingMatch** (`char_garment_lod.py` `FACING_MATCH`, waistcoat, lod0): the lip and facing of each opening
  take every border vertex of the surface edge instead of 14-22 resampled points. Measured on the shipped lod0
  (`world/tools/cloth_edges_report.ts`): surface edge to lip 2.7-3.4 mm median, 10-18 mm p95, 19-25 mm at most (the
  teeth); 0 by construction after the build. Cost about +500 triangles per waistcoat lod0 (lip strips on about 250
  edge points instead of about 130). Not a sourced value: a mesh construction rule.
- **crowd-r39.knitTop 0.058 H** (`world/blender/char_rig.py` `KNIT_TOP_H`, was 0.074 H; next character build): the
  knit dome above the band scaled down; `estimate` (a knitted cap lies close on the crown; built crown 3.4-3.6 cm over
  the head, `world/tools/cap_dims.ts`). Confidence low.

## Flagged by machinery pass mach-farfield (2026-12-21; D217 ruling 6, D223): plate-derived values to be re-sourced

No new source ids. These values rest on a matched check-4 photograph for an amount, which D217 ruling 6 does not
allow. They are flagged here and in their own `src`. They are **not changed yet**, because changing them would stale
the bake: the dressing instances and background placements are in the layout digest (`world/src/lit/layoutDigest.ts`).

- **`world/layout/dressing_se.json` rules.densePulleys.perSegment [2, 4]** (with `slots`), source S107 (R001, NARA
  1633486). The flag is recorded here only: the dressing file is a bake input byte for byte (the line
  probes hash it raw: `world/test/lineProbes.test.ts`), so even a text-only `src` change would stale it. From R001: the presence and kind (small spoked pulleys with belt drops on the shaft rows north of the
  magneto line) are G and stay. The count per 20-ft segment was read off the R001 background, so it is A.
  Re-source the count from an unmatched plate before the next dressing re-bake:
  - S001 pp.405-406 and 422-423, plates R039 and R040 (the machine shops' overhead belts);
  - or S107's text.
  Otherwise mark the value as an estimate with a non-photographic reason (one belt per machine drive in the
  department).
- **`mach.bg.pipe_lattice`** (background group r004_pipes): the number of runs and levels in the asset was counted
  on R004 (audit B4 of `docs/qa/audit_matched_photo_citations.md`; `docs/research/bg_single_photo_audit.md`). Fix it
  at the next environment touch.

## Added by historian hist-daylight (2026-12-21; D234 ruling 2): daylight at depth, reflectances, interior exposure practice

Detail, tables and the model check: `docs/research/daylight_at_depth.md`. All text sources below were read as archive.org
djvu OCR text, streamed and searched (nothing saved in the repository); "page image" marks the pages seen as images.
Page numbers come from the running heads in the OCR and may be off by one where marked "about". No matched check-4
photograph was opened. No Firecrawl call.

- **S001 addition (p.24, leaf 45, page image read 2026-12-21).** "The exterior walls of all factory buildings show
  about 75 per cent of glass, double strength, in steel sash. The roofs of two of the four crane-ways and of the auto
  shed are nearly 100 per cent ribbed wire glass." The glazing type of the machine-shop sawtooth is **not stated**
  (same page: machine shop and foundry roofs "saw-toothed"). "Double strength" is clear sheet window glass, so the
  ledger's "ribbed wire glass" applies to two craneways and the auto shed only. Dated 1914-15. Confidence: high.
- **S362 addition (Iron Age 6 June 1912, p.1385, page image read 2026-12-21 at 3084 px).** Fig. 3, "[Cross-section of
  the] Works, from the West to the East": the machine shop between "Craneway" and "Main Building" is drawn as a
  sawtooth, each tooth a long low slope and a short steep face; the steep faces point toward the Main Building side
  of the drawing. Text p.1384-1385: "steel supporting columns on the machine-shop floors, carrying saw-tooth roofs at
  one story hight"; the foundry also sawtooth. Fig. 4 plan: two machine shops either side of Craneway No. 1, the
  four-storey buildings outside them. The drawing's viewing direction is not stated, so which compass side the
  steep faces look to is **not resolved**; the section is of the 1912 west machine shop, not the south-east block.
  Fig. 5 caption (p.1384 in the OCR, not on the leaf read): "A General View of the Foundry Pouring Floor, Showing the
  [artifi]cial Lighting": still not read. Rights: US public domain (1912). Confidence: high for the drawing's shape,
  low for orientation.
- **S384 Kimball, Herbert H. and Hand, Irving F., "Daylight illumination on horizontal, vertical, and sloping
  surfaces," Monthly Weather Review 50 no. 12 (December 1922), pp.615-628.** archive.org
  `sim_monthly-weather-review_1922-12_50_12`; pp.617-618 read on the **page images**, the rest as OCR. Rights: US
  government work, public domain. Good for: Table 4 (p.618), illumination from skylight, Washington, "skies with so
  dense a cloud layer that the position of the sun could not be seen", no seasonal variation: on a horizontal
  surface 726 foot-candles at solar altitude 20.2 deg, 1,505 at 41.0 deg, 2,150 at 61.4 deg; on a vertical surface
  (mean of azimuths) 279, 613, 932. Table 3 (p.617), Chicago, cloudy sky, winter, sun 20 deg: sky brightness near the
  horizon (2 deg altitude) 0.25-0.42 of the zenith (zenith 614 and 500 millilamberts). Fig. 4 (p.618): Washington, dense clouds, sun
  40 deg, about 2,000 millilamberts at the zenith and about 800 near the horizon. Synopsis (p.615, OCR): "With a
  cloudy sky the illumination on a horizontal surface is considerably more than twice that on a vertical surface";
  Chicago's smoky Loop gives about 2/3 of Washington's clear-sky light on surfaces facing away from the sun.
  pp.626-628 (OCR): saw-tooth roof application, Table 13 "Shading effect in saw-tooth-roof construction" (per cent of
  skylight cut off by the adjacent tooth, by glazing tilt and lune width; OCR'd cells about 4 to 53). Charts are computed "for latitude 42 deg north". Measured 1921-22, Washington and Chicago, not
  Detroit. Confidence: high (tables read on the page image).
- **S385 "The Lighting of Factories and Workshops," The Illuminating Engineer (London) vol. 8 no. 9 (September
  1915), pp.372-373 and 387-389: a summary, with tables reproduced, of the First Report of the (British)
  Departmental Committee on Lighting in Factories and Workshops (1915).** archive.org
  `sim_light-and-lighting-and-environmental-design_1915-09_8_9`. The Report itself was not found on archive.org and
  was not read; its command-paper number was not checked. Rights: US public domain (1915); UK: editor L. Gaster died
  1928, the Report is Crown copyright long expired; cite and quote briefly. Good for: roof lighting "very uniform and
  may attain from 2 to 10 per cent. of the outside unobstructed illumination" (p.372); "whitewashing the glass to keep
  out the direct rays of the sun is largely practised in summer" (p.373); in roof-lighted buildings "the daylight
  factor is of the order of two per cent", at the centre of some side-lit rooms "as low as 0.01 per cent" (p.387);
  "an average day in December the illumination varies from 500 foot-candles at 10 a.m. to 700 foot-candles at
  mid-day", June mid-day "of the order of 4,000" (pp.387-388; British outdoor figures); mid-point daylight factors:
  roof lighting, foundries 1.4 %, all factories excluding foundries 2.3 %, including 1.9 %; combined roof and side
  0.6 / 1.8 / 1.0 %; side only 0.25 % (p.388); table p.389, engineering, "(a) Machine Shops": daylight factor at the
  point of work, range 0.23-5.2 %, mid-point 1.5 % (floor mid-point blank in the OCR); forges and heavy work: floor
  1.2 %, point of work 0.3-3.4 %, mid-point 1.0 %; artificial light at the point of work in machine shops range
  0.57-10, mid-point 1.6 foot-candles. British factories, survey
  1913-15. Confidence: medium-high (OCR of a table; the machine-shop row is read with its column alignment partly
  garbled).
- **S386 Ogley, D. H., "Works Lighting" (London, 1918).** archive.org `b32746283` (Wellcome copy). Rights: US
  public domain (1918); author's death year not established, so UK status open: cite briefly. Good for: quotes the
  Departmental Committee (S385) at length, pp.121-132: span roofs "may vary from 2% to 10% of the outside unobstructed
  illumination" (p.124); a foundry with dirty glass "mean daylight factor ... only .38% compared with 5.8% in the
  case of an inferior installation with clean glass" (p.125); daylight factor definition (p.130); a "sill ratio" of
  1 : 100 as a minimum, with which "artificial light would only be required towards the end of a winter's day"
  (p.130); dirty walls and ceilings: "this effect is specially marked in factories lighted from a saw-tooth roof,
  where much of the light entering the windows is reflected from the sloping ceiling down on to the work" (about
  p.20 and p.132, both quoting the Committee); "the long slope should be kept clean and whitewashed" (p.123); window
  to floor area "1 to 4 and 1 to 5 being American figures for factories" (p.129); preface: a factory with average
  daylight 32 foot-candles, minimum 8.6 (figures quoted from a Mr. Thorp). British. Confidence: medium (OCR).
- **S387 Brown, W. S. (F. P. Sheldon & Son), "Daylight vs. Sunlight in Sawtooth-Roof Construction," Transactions of
  the American Society of Mechanical Engineers 40 (1918), pp.603-625, with discussion.** archive.org
  `sim_american-society-of-mechanical-engineers-transactions_1918_40`. Rights: US public domain (1918). Good for: a
  design method, not measurements: in the worked example the sawtooth ceiling "painted white" is assigned
  "coefficient of reflection R = 0.60" and a white slag roof 0.5 (pp.619-620); the direct sky light "has been found to
  constitute the major portion of the total" (p.621); "whitewashing the glass results in some protection against
  direct solar rays ... but also in glare and considerable loss of light"; "deeply ribbed glass produces glare";
  "Whatever glass is used, cleanliness is essential"; black ceiling and roof would cut the example's daylight by 30
  per cent (p.621). No foot-candle figures ("could doubtless be approximated", p.611). Textile-mill practice, New
  England. Confidence: high (wording, OCR).
- **S388 Clinton, W. C., reply to the discussion of his paper on predetermining illumination, The Illuminating
  Engineer (London) vol. 7 (May 1914), pp.235 and 242.** archive.org
  `sim_light-and-lighting-and-environmental-design_january-december-1914`. Rights: US public domain (1914); UK status
  of the author not established: cite briefly. Good for: reflection coefficients "given by Dr. L. Bloch, as 66.5 per
  cent. for limewash", "the surfaces being new and clean. Under working conditions no doubt these would be
  considerably diminished" (p.242); T. E. Ritchie (p.235) thought 66 per cent "somewhat high for the generality" of
  whitewashed ceilings and noted the long slope of sawtooth roofs "was usually boarded, and was generally far from
  white"; Clinton: "safer to neglect the reflecting power of the boarded portion of an ordinary factory saw-tooth
  roof" (p.242). Also in the same volume (Feb 1914, p.89): a factory with north skylights "where the top light was
  whitewashed over in the summer". Confidence: medium (OCR; Bloch's own measurement not read).
- **S389 Marks, L. B., "Principles and Design of Interior Illumination," in: Lectures on Illuminating Engineering
  delivered at the Johns Hopkins University, October and November 1910, vol. 2 (Baltimore, 1911), pp.649-680
  (about).** archive.org `lecturesonillumi02unse`. Rights: US public domain (1911). Good for: white paper on a table
  in "an average room" against outdoors, "a difference of say 1000 to 1"; an outside view "might require say
  one-fifth of a second, while the necessary exposure for an interior might well be, say 5 minutes with the same
  stop" (p.650); sky classes of the American Luxfer Prism Co., Chicago 1897: an overcast sky gives "about double the
  illumination on a perfectly clear day" (p.652); Ruzicka: interior minimum on a dark day not below 1 per cent of sky
  brightness, "about 2 foot-candles" (p.652); Norton's glass tests: "factory ribbed glass almost perfect diffusion"
  (p.653); a weaving room where daylight sufficed down to 3.2 foot-candles, below which artificial light was added
  (p.675, after Marks, Illuminating Engineer, Feb-Mar 1910). Side-lit rooms, mostly offices and mills. Confidence:
  medium-high (OCR).
- **S390 Clewell, C. E., "Industrial Lighting," Journal of the Franklin Institute 188 no. 1 (July 1919), pp.69-70
  (about).** archive.org `sim_journal-of-the-franklin-institute_1919-07_188_1`. Rights: US public domain (1919).
  Good for: "plain window glass is assumed to absorb about 10 per cent. of the light normally incident upon its
  surface" (p.69, with a transmission-against-angle figure); Norton's tests (MIT, summarised from the Insurance
  Engineering Experiment Station): rough or hammered glass "very little action as a diffusing medium"; "ribbed wire
  glass is about 20 per cent. less effective than the ordinary factory ribbed glass" (a room-depth effect, not a
  transmission); Aberthaw Construction Co. (1918): dirt on the rough surfaces "can be obviated" (p.70). Confidence:
  medium-high (OCR).
- **S391 Schereschewsky, J. W. and Tuck, D. H., "Studies in Vocational Diseases," Public Health Bulletin No. 71 (US
  Public Health Service, 1915).** archive.org `cu31924002289209`. Rights: US government work, public domain. Good
  for: measured albedo, New York women's-garment workshops (side-lit lofts, survey 1913-14): average albedo of walls
  65 per cent, of ceilings 73 per cent; 33.4 per cent of walls and 44.8 per cent of ceilings reflected 80 per cent or
  more; ceilings "mat alabastine on plaster" mostly; "alabastine ... highest albedo, with whitewash and white paint
  next" (p.119); dark-coloured walls and stairs "about 5 to 10 per cent" (about p.140). Not a machine shop; dates
  the measuring practice and the order of finishes. Confidence: medium-high (OCR; Appendix C Table 1 not read).
- **S392 Powell, A. L. and Prideaux, D. W., "Effect of Maintenance and Color of Surroundings on Resultant
  Illumination," Lighting Data Bulletin LD 101C (Harrison, N. J.: Edison Lamp Works of General Electric, about
  1928).** archive.org `EffectOfMaintenanceAndColorOfSurroundingsOnResultantIllumination`. Date: inferred from the
  bibliography (latest entry 1927); not printed in what was read. Rights: US, about 1928; renewal not checked; cite
  briefly. Good for: reflection factors "White - new 82 to 89%", "White - old 75 to 85%", "Natural wood brown stain
  17 to 29%"; 26 white paints, initial mean 81.1 per cent; average over 20 months for samples "close to the ceiling in
  a factory building" with metallic and graphitic dust: 52.9 to 69.9 per cent (Table 4); a surface "dark brown or
  smoke covered possibly only 10 per cent"; "Any porous paint, such as calcimine or whitewash, is particularly
  susceptible". About 14 years after State B. Confidence: medium (OCR of a table).
- **S367 addition (Photo-Miniature No. 135, "Flashlight Photography", Dec 1914, OCR re-read 2026-12-21).** p.114: the
  flashlight "has brought financial success to many specialists in the photography of engineering and machine-shop
  work"; p.122: "In making difficult interiors by daylight, a few inches of ribbon burnt here and there during the
  exposure will serve to illuminate deep shadows ... This device has proved immensely useful in photographing heavy
  machinery where cast shadows are liable to obliterate desirable details"; p.132 (open flash for an interior):
  "open or uncover the lens, and ignite the powder ... Close the lens immediately after the flash. Let the ordinary
  lights of the room burn as usual". Same volume, home-portraiture issue (about p.419-421): prints "made with the
  flashlight combined with daylight, to obtain instantaneous exposure". Confidence: high (wording).
- **S368 addition (Photo-Miniature No. 157, "Exposure Indoors", Jan 1917, OCR re-read 2026-12-21).** p.35: "Not so
  simple is the factory, where the large number of employees is almost certain to assure us some movement in even a
  brief space of time ... In those factories which have skylights and window-space of any commensurate dimensions,
  it will be found possible often to keep the exposure to a second or two, unless the size of the room is so great
  that the lens must be stopped down to secure definition throughout. In other cases it is better to introduce one
  or more flashes than risk movement, for the pictures of such places ordinarily are taken for record ... definition
  is the chief desideratum." p.49: Bennett's table "reduced ... to apply the very rapid plate (200 H. & D.) and a lens
  working at f/8": "Workshops 7 seconds to 1 minute"; "Same with skylights. 3 to 6 seconds"; Burton's table "Fairly
  lighted interior 20 seconds". Confidence: high (wording).
- **S393 Spooner & Wells Highland Park Plant photographs collection, 1913 (Benson Ford Research Center, The Henry
  Ford), as described in the SNAC record (snaccooperative.org, Spooner & Wells, ark 11780255).** Seen only as a web
  search summary (the SNAC pages did not answer); **not read**. Reported content: photographs "taken for Fred H.
  Colvin, editor of the American Machinist" by the Detroit firm Spooner & Wells, "primarily of the interior of Ford
  Motor Company's Highland Park Plant in 1913"; many appeared in American Machinist 8 May to 18 Sept 1913 (the S142,
  S143 series). Rights: catalogue metadata; cite only. Confidence: low until the finding aid is read.
- **S394 The Henry Ford, "From Frames to Film at Ford Motor Company" (blog article, thehenryford.org), seen only as a
  web search summary; not read.** Reported content: Henry Ford bought a movie camera in 1913 and in 1914 ordered a
  motion-picture department at Highland Park, handling film and still photography, two men in 1914. Rights: cite
  only. Confidence: low.
- **S395 Biggs, Lindy, "The Rational Factory: Architecture, Technology, and Work in America's Age of Mass
  Production" (Baltimore: Johns Hopkins University Press, 1996), ch. 5 "The Crystal Palace: The Ford Motor Company's
  Highland Park Plant, 1910-1914".** Seen only as a web search summary (the chapter title, and that the plant was
  called the "Crystal Palace" for its glass; the same nickname is reported for Babson, "Working Detroit", 1984); not
  read. Rights: in copyright; cite and paraphrase only. Secondary. Confidence: low.

## Added by historian hist-exposure (2026-12-21; D235 ruling 3): exposure regime per matched plate

- **S001 addition (dating and the R004 caption, page images of leaves 133 and 137, read 2026-12-21).** p.114,
  leaf 137 (page image): "A new high line with chain-drive was installed for magneto assembling about March 1,
  1914, when the Ford work day had been shortened to 8 hours" (the date is already used in `magneto.md`; this
  run checks it on the page image for dating plates). p.110 lower caption, leaf 133 (page image): "The chain is
  belt-driven to a worm shaft with worm gear on the outside (rear) end of sprocket shaft." Good for: State B
  magneto plates R002-R004 are after about 1 March 1914, and before the July 1914 Engineering Magazine issue
  (S106); the line's chain was driven by belt. The page resolution (133 ppi) does not resolve the drive pulley,
  so the caption gives no exposure clock. p.104, leaf 127: the piston-and-rod chapter's writer did "photograph-
  taking" himself. Rights: PD. Confidence: high (page images). Use: `docs/research/exposure_regime_per_plate.md`.
- **S107 addition (NARA catalogue record re-read, 2026-12-21, through a catalogue data service).** NAID 1633486,
  item level, series "Master File Photographs of U.S. and Foreign Personalities, World Events, and American
  Economic, Social, and Cultural Life" (RG 306, Records of the U.S. Information Agency), held at College Park,
  Still Pictures; access and use "Unrestricted"; no digital object attached in the catalogue; scope note:
  workers "putting together magnetos and flywheels for 1913 Ford automobiles". The record names no
  photographer and gives no date finer than 1913. Good for: R001's date stays as S103 (THF, April 1913)
  against S001 p.112 (line ready about 1 May 1913), and the maker stays unknown. Rights: PD (unchanged).
  Confidence: high (catalogue metadata).

## Added by historian hist-c3c4 (2026-12-21; D237 ruling 3): roof deck, reflectances, glazing (C3, C4, C5)

Use: `docs/research/reflectance_and_glazing.md`. Archive.org items were read in the session scratchpad; nothing
was saved in the repository.

- **S001 addition (roof construction, page images of leaves 44-45 re-read 2026-12-21).** p.23 foot to p.24: "Roofs
  are generally of reinforced concrete covered with built-up roofing, flat except on the machine shop and foundry,
  which are saw-toothed." The sentence does not exempt the sawtooth roofs from "reinforced concrete". p.23: the
  one-storey buildings are "structural steel with concrete foundations and brick or concrete side walls". Good for:
  the deck material (with S396-S398). Rights: PD. Confidence: high (wording); medium that the sawtooth deck is
  meant.
- **S396 Trussed Concrete Steel Co., "Kahn System Standards: a handbook on reinforced concrete" (Detroit and
  Youngstown, 1913).** archive.org `cu31924015414695` (Cornell copy). Read 2026-12-21 on page images: p.78 (leaf
  86), p.72 (leaf 79), index p.126 (leaf 132). p.78: photograph captioned "Saw Tooth Roofs, Ford Motor Co.,
  Detroit. Hy-Rib Concrete Roofs and Sidings."; the index lists "Saw-tooth Roofs. Ford Motor Co ... 78" and
  "Hy-Rib Roofs and Sidings ... 76-78". p.72: "Construction of 865-Foot Building at Ford Motor Co., Detroit" (a
  multi-storey Kahn System frame). Good for: Highland Park sawtooth roofs of thin concrete on Hy-Rib, by 1913.
  Which block is in the view is not captioned. My reading: probably the north-east block, with Factory H behind;
  teeth glazed toward plant north (low-medium). Rights: US public domain (1913). Confidence: high (caption).
- **S397 Trussed Concrete Steel Co., "Hy-Rib Handbook: roofs, floors, walls, sidings, partitions, ceilings,
  furring ..." (Youngstown, 1915).** archive.org `hyribhandbookroo00trus` (Columbia copy). p.23 (leaf 25, OCR):
  "Hy-Rib sheets are placed over purlins, concrete applied and under surface plastered." p.35 (leaf 37, OCR
  caption): "Under side of Hy-Rib Roof, partly plastered ... Only one coat of Cement Plaster necessary." p.41
  (leaf 43, page image), roof specification: the top "floated smooth to receive a standard roofing"; "plaster the
  under side to a thickness of 3/8 to 1/2 inch" with Portland cement 5 parts, sand 12, lime paste 1. p.52 (OCR
  caption): "Hy-Rib Sidings, Gas Producer Bldg., Ford Motor Co., Detroit, Mich." Good for: the underside of a
  Hy-Rib roof is a thin grey cement-lime plaster (general practice, not a Ford statement). Rights: US public domain
  (1915). Confidence: high (practice); medium (that Ford's underside was plastered).
- **S398 Truscon Steel Co., "Hy-Rib and Metal Lath for concrete, stucco and plaster in roofs, floors, walls,
  sidings ..." (Youngstown, 1919).** archive.org `hyribmetallathfo00trus` (Library of Congress copy). p.23 (leaf
  25, page image): the same view as S396 p.78, captioned "Hy-Rib Concrete Roofs and Sidings, Ford Motor Co.,
  Detroit. Albert Kahn, Architect." The Kahn credit places it at Highland Park (Piquette was not Kahn's). Rights:
  US public domain (1919). Confidence: high (caption); medium (that the view is Highland Park).
- **S399 Detroit Steel Products Co., "Fenestra Solid Steel Windows" (Detroit, 1916).** archive.org
  `fenestrasolidste00detr`. p.1-55 (leaf 61, page image), "Important Points to Know", item 29: "1/4 inch ribbed or
  1/4 inch wire ribbed glass is recommended for use in T. and L. Monitor sash" (their sash for sawtooth and monitor
  roofs). Item 30: "Single strength sheet glass should never be used in sash where glass lights exceed 10 inches x
  16 inches". p.12-11 (leaf 95, page image): "Office Building and Shops of the Ford Motor Co., Detroit", Albert
  Kahn, Architect (the Highland Park Woodward front). Good for: the sash maker's glass recommendation for sawtooth
  sash; Fenestra sash on at least part of the plant by 1916. Whether the 1911 machine-shop sash was Fenestra or
  United Steel Sash is not known. Rights: US public domain (1916). Confidence: high (wording).
- **S400 Ketchum, Milo S., "The Design of Steel Mill Buildings and the Calculation of Stresses in Framed
  Structures" (New York: Engineering News, 1912 edition).** archive.org `designsteelmill00ketcrich`. OCR read
  2026-12-21. pp.187-188: sawtooth examples, "The short leg of the saw tooth is glazed with ribbed wire glass"
  (L. & N. R.R. shops); "Ribbed glass is used in the glazed tooth" (Ingersoll-Sargent, concrete roof). pp.298-302,
  ch. XXIII: kinds of glass. "Factory ribbed" glass (21 ribs per inch) is "distinctly the most effective"; "Ribbed
  wire glass is about 20 per cent less effective than the factory ribbed glass" (from the Insurance Engineering
  Experiment Station, Report No. III; diffusion at depth, not transmission); skylight glass "should preferably be
  wire glass"; ribs on the inside "for ease in keeping it clean". Rights: US public domain (1912). Confidence:
  medium (OCR; Fig. 147's percentages not legible in OCR).
- **S401 Mississippi Glass Co. / Mississippi Wire Glass Co., catalogue (New York, about 1920).** archive.org
  `mississippiglass00miss`. pp.18-19 (leaves 20-21, page images): "Brief of [Report] ... Distribution of
  Illumination Through Figured Sheet Glass Windows in a Model Room" (report no. 28482, order no. 16649-S; the
  laboratory's name is cut off at the gutter). Model room 50 x 100 x 14 ft, ceiling and walls "White gloss finish
  (commercial factory paint)". "Transmission of light through glass samples", per cent of clear: 1/8 hammered rough
  104; 3/16 Syenite 87; 1/4 Maze wire 82; 1/4 Factrolite wire 88; 1/4 Pentecor wire 90 (horizontal) and 94
  (vertical); 1/4 ribbed glass 96 (vertical) and 99 (horizontal). No ribbed wire glass row. Good for: wire figured
  glass transmits about 0.82-0.94 of clear glass; ribbed glass without wire about 0.96-0.99. Maker's own brochure;
  test geometry not described; test date not printed. Rights: US public domain (1920). Confidence: medium.
- **S402 "Code of Lighting: Factories, Mills and Other Work Places" (Illuminating Engineering Society code),
  reprinted in Public Health Reports 34 no.4 (24 January 1919), about pp.107-111.** archive.org
  `sim_public-health-reports_1919-01-24_34_4`. OCR read 2026-12-21. "Ceilings and upper portions of walls should be
  maintained a light color" (p.108); "Wire glass, also known as ribbed glass, should be used and is advocated for
  practically all factory and mill windows"; "Wires of rather open mesh cause so little reduction in light as to
  warrant no mention"; rough outer surfaces collect dirt, "more to blame for the reduction of transmitted light in
  some cases than the translucent nature of the glass itself"; "Wire glass for skylights is, of course, a practical
  necessity"; in sawtooth construction "the windows ... face the north to exclude the sunshine" (pp.109-111). Good
  for: period US norms; no numbers for glass or dirt. The code's first issue date was not checked. Rights: US
  government work, public domain. Confidence: medium-high (wording).
- **S403 Davis, T. P., Miller, N. D., Ely, T. S., Basso, J. A. and Pearse, H. E., "The Scattering of Thermal
  Radiation into Open Underground Shelters" (US AEC, issued 30 Oct 1959; DTIC ADA438062).** archive.org
  `DTIC_ADA438062`. OCR read 2026-12-21. p.12: "The reflection factor for a chip of concrete from the shelter wall
  was 36.8 per cent for visible light"; pp.20-21: smooth concrete, integrating sphere, spectral reflectance "nearly
  constant at about 30 per cent", 32 / 31 per cent for the two receivers; unpainted shelter walls in use, partly
  "resembling whitewash", 0.247-0.636. Good for: clean grey concrete about 0.31-0.37 (modern measurement; nearest
  available analogue for cement plaster). Rights: US government work, public domain. Confidence: medium-high
  (measurement), low as a 1913 analogue for cement-lime plaster.
- **S404 BRE Global, Guidance Note GN50 "Natural light calculation methodology", version 1.0 (July 2026), pp.2-3.**
  https://files.bregroup.com/breeam/guidancenotes/GN50-Natural-light-calculation-methodology.pdf (read through
  pdftotext in the scratchpad). Table 1: maximum reflectance, white painted surfaces 0.8 indoors; light wood floors
  0.4. Table 2: defaults, ceilings 0.7, walls 0.5, floors 0.2. Diffuse transmittance about the normal-incidence value
  x 0.91. Table 4 (from BS EN 17037:2018 Table NA.2): "Polluted atmosphere" 12 to 24 per cent loss against clean
  glazing. Table 5 (NA.3): exposure multipliers x1 vertical, x2 inclined, x3 horizontal. Table 6 (NA.4): weathered or
  corroded glazing x3. Good for: a modern dirt factor for sloped glazing in a polluted atmosphere, about 0.52-0.76.
  Modern guidance, not a period fact. Rights: copyright BRE Global; cite only. Confidence: high (wording).
- **S405 Journal of the Royal Institute of British Architects 53 no.7 (May 1946), article on daylight standards
  (author and page not identified in the OCR).** archive.org `sim_riba-journal_1946-05_53_7`. OCR read in context:
  official UK tables make "a deduction of 20 per cent ... to allow for moderately dirty glass". UK, vertical
  windows. Rights: in copyright (UK); cite only. Confidence: low-medium.
- **S406 Light and Lighting 45 no.8 (August 1952), review of a code of practice on daylighting (page not
  identified).** archive.org `sim_light-and-lighting-and-environmental-design_1952-08_45_8`. OCR read in context:
  "dirty glass which may absorb 20 to 30 per cent. unless frequently cleaned". UK, offices. Rights: in copyright
  (UK); cite only. Confidence: low-medium.

## Added by crowd-cull39 (per-man culling, split from crowd r39; D239 ruling 3)

Ids used in code comments: `crowd-r39.<name>`. No scored plate gave any value here.

- **crowd-r39.cullRadius 1.7 m, centre 0.9 m** (`world/src/crowdCull.ts`; far in-view test only, the near test keeps its 1.2 m sphere): measured body
  reach 1.307 m (`world/tools/crowd_cull_bound.ts`, every lod2 vertex skinned by every bone-texture row, b2
  `place.small_part.magnet.h27`) plus `crowd-r39.cullTool` 0.35 m, `estimate` (a 12 in wrench and about 3 cm of stance
  turn). Draw decision only, no sim value.

## Added by historian hist-backlog56 (2026-12-21; D236 r5, D238 addendum, D242 r3): shaft speeds, wall finish, Bennett's base light, glass dirt, plate makers, cap sizes

Study: `docs/research/backlog56.md`. No matched plate opened; no tone read; nothing downloaded into the repo.

- **S407 Kent, William, "The Mechanical Engineer's Pocket-Book," 8th ed., rewritten (New York: Wiley, 1910).**
  archive.org `mechenginpocket00kentrich` (UC Davis copy). Read 2026-12-21. p.1109 (scan leaf n1156, page image):
  "SPEED OF SHAFTING. — Machine shops 120 to 240; Wood-working 250 to 300; Cotton and woollen mills 300 to 400"
  (unit: revolutions per minute, from the preceding sentence). p.1121 (leaf n1168, page image), in Kent's abridgement
  of F. W. Taylor's nine-year belting experiment: "The belt speed for maximum economy should be from 4000 to 4500
  ft. per minute"; "The best distance from center to center of shafts is from 20 to 25 ft." Good for: period
  machine-shop line-shaft rpm range; Taylor's economic belt speed (a recommendation, not typical practice). Not a
  Ford source. Rights: US public domain (1910). Confidence: high (wording).
- **S408 Colvin, Fred H. and Stanley, Frank A., "American Machinists' Handbook and Dictionary of Shop Terms," 2nd
  ed. (New York: McGraw-Hill, copyright 1914; this copy the "fourteenth impression", printing date not stated).**
  archive.org `americanmachinis00colv`. p.441 (scan leaf n470, page image), "Group Driving of Machines": "Friction
  load of 2 1/2 to 3-inch shafting, with bearings 8 to 10 feet and running at 150 to 200 revolutions per minute, is
  about 1 horse-power for every 30 feet of shafting. This includes the friction of countershafts of the machines
  driven by it." Colvin is the American Machinist editor of S142-S145. Good for: group-drive line-shaft rpm, period
  practice. Rights: US public domain (1914). Confidence: high (wording); medium as a Highland Park analogue.
- **S409 Price, George M., "The Modern Factory: Safety, Sanitation and Welfare," 1st ed. (New York: Wiley, 1914).**
  archive.org `in.ernet.dli.2015.23474`. p.246 (leaf n270, page image): outside walls of loft buildings "should be
  light in color, painted or lime washed". p.249 (leaf n273, page image): "The glass should also be kept clean, as
  about 30 per cent of light is lost through glass which is covered with dust and 72 per cent through glass which is
  very dirty", footnote "Nussbaum: Leitfaden der Hygiene" (not read). p.508 (leaf n532, page image): English law
  whitewashing every 14 months; "Most American states have only the most indefinite legal provisions for general
  cleanliness ... Indiana and New York require factories to be limewashed when conducive to health or
  cleanliness" (Michigan not named). OCR only, page not verified: "In all labor codes and factory laws there are
  rules and regulations requiring the owner to clean the walls and ceilings and to limewash them at certain
  intervals". Good for: a period dirt factor (dusty 0.70, very dirty 0.28 transmission kept; method unknown,
  secondhand German figure); 1914 US legal norm on limewashing. Rights: US public domain (1914). Confidence: medium.
- **S410 Discussion of a paper on daylight illumination (P. J. Waldram and co-author), The Illuminating Engineer
  (London) vol. 16 nos. 4-5 (April-May 1923), p.119.** archive.org
  `sim_light-and-lighting-and-environmental-design_april-may-1923_16_4-5`, leaf n38 (page image). Mr. A. Blok: in
  a central block of offices in the City of London, windows cleaned once in two months, "an accumulation of dirt
  during two months in this locality actually diminished the illumination in the room by about 25 per cent". Another
  speaker asks, for "many large factories, having very extensive areas of glass", for a limit of absorption "by the
  dirty glass" at which cleaning becomes essential (no such figure existed). Good for: a dated period dirt loss on
  vertical glass (x0.75 after two months); absence of a factory figure in 1923. Rights: published 1923, US public
  domain; UK author rights not checked, cite briefly. Confidence: medium.
- **S411 "Dirty Skylights Cut Efficiency," Hospital Management vol. 16 no. 3 (September 1923).** archive.org
  `sim_hospital-management_1923-09_16_3` (OCR; page not identified; the same text in Hospital, Medical and Nursing
  World, Feb 1924). "If they are dirty, 50 per cent of their efficiency is lost; that means they must be gone over
  about once each week". Good for: a period assertion (not a measurement) for skylight dirt, x0.50. Rights: US
  public domain (1923). Confidence: low.
- **S412 The Henry Ford, "Ford Motor Company Photographic and Film Department" (research topic page,
  thehenryford.org/collections/explore/popular-research-topics/ford-motor-company-photographic-and-film-department),
  read 2026-12-21 through a web fetch.** In 1914 Henry Ford told Ambrose B. Jewett of the Advertising Department "to
  acquire a camera and someone to operate it"; the Photographic Department made films and stills, "Initially located
  in the administration building of the Highland Park Plant"; before it "the company employed various photographers
  and photographic firms"; named Ford photographers (undated): George Ebling, Joseph Farkas, Michael Malley, E.S.
  Purrington, William Stettler, C.E. Wagner. Archival citations: Acc. 96, Box 3, letter from Fred H. Colvin to R.H.
  Berry, Detroit Trust Co., 26 Nov 1926, "regarding photographs taken by Spooner & Wells of Ford Motor Company
  manufacturing for publication"; Acc. 75, Box 10, Folder 6, "Information Regarding Materials Used by the
  Photographic Department, 9-30-1919" (not read); Acc. 96, Box 11, A.B. Jewett interview (not read); Acc. 1481,
  C.E. Wagner collection (not read). No statement on flash, plates or cameras for 1913-14. Rights: copyright The
  Henry Ford; cite only. Confidence: medium (archive's own summary).
- **S413 Spooner & Wells, Inc., period credits and advertisement.** Scientific American 96 no.7 (16 Feb 1907),
  classified advertisements, archive.org `sim_scientific-american_1907-02-16_96_7` and
  `scientific-american-1907-02-16` (OCR of two scans): "ALL THAT'S GOOD IN PHOTOGRAPHS.—For publication or private
  orders. Developing, printing private orders. Spooner & Wells, Inc., ... Broadway, cor. 65th St., New York" (street
  number garbled: "1461" / "1931"). Photo credits "Spooner & Wells" in Leslie's Weekly 1906-1916 (motor shows, races,
  Jamestown Exposition) and "Photograph by Spooner & Wells, N. Y." (The Outing Magazine, Jan 1910), seen as
  archive.org full-text search highlights only. Good for: the firm was a New York publication photographer
  specialising in motoring subjects; conflicts with SNAC's "Detroit firm" (S393, summary). No flash or camera
  practice stated. Rights: US public domain. Confidence: medium (OCR).
- **S001 addition (OCR only; local raw PDFs absent in this worktree).** About p.175, leaf 198, front-axle chapter:
  "The Celfor drills ... are driven at 430 revolutions per" minute (spindle speed; printed page not verified). Search
  of all OCR leaves for revolution, r.p.m., per minute, line shaft, countershaft, belt, whitewash, paint, white: no
  line-shaft or countershaft speed and no wall finish stated.
- **S142 addition (Am. Mach. 38, p.761, leaf 888, OCR, read 2026-12-21).** "Power distribution is by line shaft and
  belting, divided into groups, of course, and driven by electric motors with current from direct-connected
  generators on the gas-engine shaft. The line shafting runs either lengthwise or crosswise of the shop, according
  to the layout of tools desired." No shaft speed. S145 (22 May 1913, leaf 984, OCR): "many of the machines are
  driven by belts, and the various groups of line shafting are run in such direction as best suits the particular
  group of machines". No shaft speed anywhere in Am. Mach. 38-39 pages naming Ford (OCR).
- **S320 addition (Cassell 1911, pp.231-232, scan `cassellscyclopae00jone` leaves n258-n259, page images read
  2026-12-21; supersedes "Table II not legible").** p.231: "These exposures, being correct for the best possible
  light in June, must be multiplied by the figures obtained from the graph (called 'Table II.')". Table III "Value of
  daylight throughout the year" (read on a full-resolution crop), multipliers by hour and date, columns 31 May-10
  Jul, 20 May & 20 Jul, 5 May & 5 Aug, 20 Apr & 20 Aug, 5 Apr & 5 Sep, 20 Mar & 20 Sep, 5 Mar & 5 Oct, 20 Feb & 20
  Oct, "Feb. 5 & Nov. 20" (as printed), 20 Jan & 20 Nov, 5 Jan to 5 Dec: noon 1, 1, 1, 1 1/4, 1 1/4, 1 1/2, 2, 2 1/2,
  2 1/2, 3, 4; 11/1 o'clock 1, 1, 1 1/4, 1 1/4, 1 1/2, 2, 2 1/2, 3, 3 1/2, 4, 4 1/2; 10/2 o'clock 1, 1 1/4, 1 1/4,
  1 1/2, 2, 2, 3, 4, 4, 5, 6; 9/3 o'clock 1 1/4, 1 1/2, 1 1/2, 2, 2 1/2, 3, 4, 5, 8, 10, 12; 8/4 o'clock 1 1/2,
  1 1/2, 2, 2 1/2, 3, 4 1/2, 6, 12. "This daylight table disregards the effect of the weather. When the light shows
  any appreciable departure from the best for the time of year, the exposure should be multiplied by 2; if the
  weather is dull, multiply by 3; and if very dull or gloomy, by 4 or 5." p.232: "Subject x Time value x Weather x
  Lens aperture"; example 1 "September 14, 2 p.m., a fine, clear day", weather 1, time value 2; example 2 "April 17,
  10.30 a.m., slightly dull [2]", time value 1 1/2. Good for: Bennett's base is fine, clear weather at midday in
  June (England), with a separate weather factor; per-date time values. Confidence: high (page images).
- **S382 addition (Sears Catalog 124, 1912, page images read 2026-12-21).** Measurement blank, scan leaf n3
  (unnumbered), "Men's sizes, 6 3/4 to 7 3/4", hat size against "Measures Around Head, Inches": 6 3/8 19 3/4,
  6 1/2 20 1/4, 6 5/8 20 5/8, 6 3/4 21, 6 7/8 21 3/8, 7 21 3/4, 7 1/8 22 1/8, 7 1/4 22 1/2, 7 3/8 22 7/8, 7 1/2
  23 1/4, 7 5/8 23 3/4, 7 3/4 24 1/4. p.343 (leaf n350), "Men's Summer Caps": "Full English golf style", "Extra
  full shape English golf style", "Extra large shape English golf style", "Engineers' All Leather Cap. Large
  visor", leather yacht cap; all sizes 6 3/4 to 7 3/4; no crown diameter or visor depth printed. p.342 (leaf n349),
  "Men's Hats": derbies crown 5 to 5 1/2 in high, brim 2 to 2 1/8 in; soft felts crown 4 1/2 to 6 1/4 in, brim
  2 5/8 to 4 in (e.g. "Fedora or Tourist Style" crown 5 5/8, bound edge brim 2 3/4; Army crown 5 3/4, brim 3).
  Good for: per-man headband circumference 21-24 1/4 in; felt hat crown and brim ranges; crown fullness grades.
  Confidence: high (page images).
- **S393 note.** Still not read: snaccooperative.org timed out twice (also through Firecrawl, 1 call). Partly
  corroborated by S412's catalogue citation (Acc. 96, Box 3). Its "Detroit firm" conflicts with S413 (New York).

## Added by machinery mach-shaftrpm (2026-12-21; D243 conflict 2): line-shaft speed

- **Parameter `shop.lineshaft.rpm` = 175 rpm, range 120-240 (code: `world/src/shaftSpeed.ts`).** Source class: `estimate`.
  Reasoning: no Highland Park figure exists. S407 Kent 1910 p.1109 gives machine-shop line shafts 120-240 rpm; S408
  Colvin and Stanley 1914 p.441 gives group-drive 2 1/2-3 in shafting 150-200 rpm, the type the plates show. 175 is the
  middle of the S408 range and inside the S407 range. Confidence: medium for the range, low for the point. Replaces the
  unsourced "about 70 rpm" of build_magneto.py. Animation and description only; not an input of `sim/`, so no KPI
  depends on it. Derived by arithmetic (no source): countershaft rpm = line rpm x D_driver / D_driven; belt speed
  ft/min = pi x D(in) / 12 x rpm. Pulley diameters are the model's own estimates (assets/manifest.json).

## Added by historian hist-audit57 (2026-12-22; D230 r4, D238 r7 and addendum, D242 r4, D243 addendum 2)

Report: `docs/research/audit57.md`. No matched check-4 plate was opened; no tone was read from any photograph;
counts of panes and pane states on unmatched photographs only (G, D223 r1, D230 r4).

- **S414 "Modern One-Story Shop," American Machinist vol. 39 no. 7 (14 Aug 1913), p.292, leaf 297.** archive.org
  `sim_american-machinist_july-3-december-25-1913_39` (local OCR, `_pages.txt`; page image not read). One-storey
  shops of the Wells Brothers Co. and the Wiley & Russell Mfg. Co., Greenfield, Mass.: "The southern slant of the
  skylight is painted with a thin coat of white, while the northern slant is left clear. This keeps out the direct
  sun rays and also aids greatly in the diffusion of light and the avoidance of injurious glare." Good for: period
  practice of painting sun-facing roof glass, whole slope, thin white (not Ford). Rights: US public domain (1913).
  Confidence: high (wording, OCR); not a Ford fact.
- **S415 "Cleaning Skylights," American Machinist vol. 38 (30 Jan 1913), p.198, leaf 221.** Same series, vol. 38
  (local OCR). Mill dust in the Pittsburgh district "adheres so closely to the glass as to thwart any efforts to
  remove it by the ordinary method of cleaning"; one part oxalic acid to nine of water, scrubbed, then hosed. Good
  for: qualitative period evidence that industrial dirt on skylights resisted ordinary washing. No figure. Rights: US
  public domain (1913). Confidence: medium (OCR); not Ford.
- **S416 American Machinist "Shop Equipment News," countershaft pulleys of 1913-14 machine tools (local OCR).**
  (a) American Milling Machine Co. (Batavia, Ohio) plain miller, vol. 39 p.881, leaf 898, 20 Nov 1913: "dimensions
  of countershaft pulleys, 4x12 in.; speed of countershaft, 100 to 175" (order of the figures not stated).
  (b) Michigan Press Co. (Ypsilanti) multiple drill, vol. 40 p.874, leaf 879, 1914 (page number from scan metadata):
  "diameter and face of tight and loose pulleys on countershaft, 8x4 in.; speed of countershaft, 750 r.p.m."
  (c) Hayden five-spindle automatic, Cincinnati Automatic Machine Co., vol. 41 p.224, leaf 223, 6 Aug 1914:
  "countershaft, 600 r.p.m.; 10-in. tight and loose pulleys with 4-in. double belt to main shaft". Good for: period
  order of size of countershaft tight-and-loose pulleys (8-12 in) and countershaft speeds (100-750 rpm). None of
  these makers is documented at Highland Park in what was read. Rights: US public domain. Confidence: medium (OCR);
  period practice, not a Ford fact.
- **S001 addition (page images from the local JP2 archive, read 2026-12-22).** p.393, leaf 418, new buildings
  (1914-15): "The craneway is roofed with wired glass so that in case of accident no glass can be dropped to
  craneway floor." Leaves 307 (p.284, "Brake-Band Chute", caption "Installed, August, 1914"), 308 (p.285, R006) and
  445 (p.420, R040): the sawtooth glazing is not resolved pane by pane except in leaf 308 upper, where about 40-50
  near panes (about 15-25 px each through the halftone) show no distinctly dark (painted-out) pane. Leaf 166 (p.143,
  R011): at the far left a light wall over a dark dado with a small multi-pane window (about 6 panes visible), not a
  full-bay sash. OCR search of all leaves for pulley, countershaft, line shaft, shafting, belt, r.p.m., revolutions:
  no line-shaft or countershaft pulley diameter stated; the test blocks (p.132, leaf 155, OCR) are driven by a
  20 hp motor with the transmission shaft "in line with the motor-armature shaft" (no pulley).
- **S004 addition (local `architecture/S004_NHL_nomination_73000961_text.pdf` and `restricted/` photographs, read
  2026-12-22).** Item 7, continuation page one (PDF p.5): Factory H "is constructed of reinforced concrete faced with
  red brick", "continuous piers and courses of concrete slab construction which set off the steel sash windows, each
  of which contain 75 panes of glass"; "connected at the south end of its rear (west) facade with the original
  Highland Park factory, and the void between the two structures was filled by a one-story machine shop with a
  saw-tooth roof". Item 7, page two (PDF p.6): "The two bays at the extreme south end of the west facade situated at
  the point where the building was connected to the original Highland Park factory had to be bricked up when that
  edifice was demolished." Photographs (Feb 1977, R. J. Christian, AASLH; reference only, rights not checked):
  Photo 2 shows those two bays as four storeys of brick panels in the concrete frame, no sash; Photo 1 shows the west
  facade from a distance with piers, floor bands and sash in every storey visible above parked cars (ground storey
  hidden). Bibliography lists Hildebrand, Designing for Industry: The Architecture of Albert Kahn (MIT Press, cited
  as 1971), not read. Good for: the shop's east wall (H's west face) was most likely a sash-and-pier face of red
  brick and concrete; the ground storey is not settled. Confidence: high (wording); low-medium (inference to 1914).
- **S304 addition (R023, NARA print 917, 1824 x 1456, read 2026-12-22).** John R building east facade, spring 1914,
  two near bays, ground and second storey: about 230 panes (my count, +-30) with 0 painted out and 0 missing; about
  40 panes in 7 open pivot ventilators; the lowest row of the ground-storey sash (both bays, about 27 panes) is
  obscured stippled glass without reflection, the second storey has no such row. Facade: light concrete piers and
  floor bands, brick spandrels, steel sash. Confidence: medium (count), high (obscured row present).
- **S302 addition (R045, LoC det 4a23964, 4720 x 3774, read 2026-12-22).** Building A, Woodward front, 1911-13: four
  upper sash read at 2.8x (about 14 x 7 panes each, about 390 panes): 0 painted out, 0 identifiable as missing; every
  dark opening holds a tilted ventilator. Ground-storey panes are dark (missing panes not decidable). Confidence:
  medium.
- **S303 addition (R018, LoC cph 3a21293, read 2026-12-22).** Window wall seen from inside, late 1913 to early
  1914: about 50-60 panes against daylight, none dark; one dark field with a small 4-pane bright window not
  decidable (wall or painted sash). Confidence: medium (count), low (the dark field).

## Added by historian (showpiece: workforce, dress, badge, chronocyclegraph; 2026-12-22)

Used in `docs/showpiece/facts_workforce.md`. No chassis output figure was noted from any of these.

- **S417 U.S. Commission on Industrial Relations, "Final Report and Testimony," vol. 8, Senate Doc. 415, 64th Cong.
  (Washington: GPO, 1916), testimony of Henry Ford, pp.7626-7629 (January 1915).**
  https://archive.org/details/industrialrelati08unitrich (OCR read 2026-12-22). p.7629: "A large proportion of our
  employees were foreign born, many of them recent arrivals, not used to American habits and surroundings." p.7628:
  "Ford employees, recognized by their badges, were almost daily seen in the prisoners' dock up to a year ago". Rights:
  US government publication, public domain. Good for: foreign-born majority in words; badges in use in 1913.
  Confidence: high for the text, no counts in it.
- **S418 Lee, John R., "The So-Called Profit Sharing System in the Ford Plant," Annals of the American Academy of
  Political and Social Science 65 (May 1916), pp.297-310.** https://archive.org/details/personnelemploym00amer (OCR
  read 2026-12-22). p.305: "a large part of our working force is made up of non-English-speaking men". Rights: public
  domain (US, 1916). Good for: languages on the floor. Confidence: high (Ford's personnel head), no counts.
- **S419 Vallin, C. R. (photographer), panoramic group photograph of Ford Motor Company employees at Highland Park, 1913,
  The Henry Ford, artifacts 83182-83184 (THF96484, THF96880, THF96887).** A larger copy viewed at
  https://mavcor.yale.edu/node/3808 (2026-12-22). Rights: reference only, never shipped, not copied into the repo. Posed
  outdoors, hats off, all departments, month not stated. Own count of the front rows: tie 25 of 59 readable necks;
  moustache 5 or 6 of about 60 faces; no beards. Good for: only picture of the workforce in the year of State A.
  Confidence: low-medium (one reader; not the assembly floor).
- **S420 The Henry Ford, object record for a Ford Motor Company employee identification badge, artifact 32762.**
  https://www.thehenryford.org/collections/explore/artifact/32762 (read 2026-12-22). Paraphrase: identification badges
  appeared about 1912 and the design changed several times. Rights: copyrighted museum text; cite and paraphrase only.
  Good for: date range of the badge. Confidence: medium.
- **S421 Colvin, F. H., "The Latest Development in Motion Study," American Machinist vol. 38 no. 23, 5 June 1913,
  pp.937-939** (local OCR of vol. 38, leaves 1088-1090; read 2026-12-22), **and "Operation Analysis by Stereoscopic
  Photographs," vol. 39, 31 July 1913** (local OCR leaf 208), which credits "Frank B. Gilbreth, the widely recognized and
  quoted motion-study expert". Rights: public domain. Good for: first publication found of the light-path method, lamps
  on the fingers, interrupter, stereoscopic camera; no mention of Ford. Confidence: high (OCR).
- **S422 Gilbreth, Frank B., US Patent 1,199,980, "Method and apparatus for the study and correction of motions," filed
  23 May 1913, granted 3 October 1916.** https://patents.google.com/patent/US1199980A (read 2026-12-22). Rights: public
  domain. Good for: date and principle. Confidence: high.
- **S423 Gilbreth, F. B. and L. M., "Fatigue Study" (New York, 1916), p.120, and "Applied Motion Study" (New York, 1917),
  pp.67-69 and 83-85** (archive.org fatiguestudyelim1916gilb and in.ernet.dli.2015.506586, a 1919 printing; OCR read
  2026-12-22); **also a paper in the Annals of the American Academy vol. 59 (1915), JSTOR 1012897,** which uses "the
  chronocyclegraph method". Rights: public domain (US). Good for: definitions of cyclegraph and chronocyclegraph.
  Confidence: high.
- **S424 Smithsonian Institution, National Museum of American History, Archives Center, finding aid to the Frank and
  Lillian Gilbreth collection, NMAH.AC.0803** (text searched 2026-12-22). Cyclegraphs from the New England Butt Company
  and others; "Ford" does not occur in the text. Rights: cite and paraphrase only. Good for: absence of evidence of use at
  Ford. Confidence: medium (a finding aid does not describe every picture).
- **S425 "Henry Ford's Melting Pot," in an ethnicity reader of Cleveland State University (Pressbooks),**
  https://pressbooks.ulib.csuohio.edu/ethnicity/chapter/henry-fords-melting-pot/ (read 2026-12-22). Reprints the counts
  of S375 but dates them 1916. Rights: cite only. Good for: cross-check of S375. Confidence: medium.
- **S426 Smith, Nathaniel, "Alert Judgment: Ford's Entrepreneurial Five Dollar Day," Quarterly Journal of Austrian
  Economics 24, no. 4 (2021), pp.542-565, DOI 10.35297/qjae.010116.** Table 1, p.559, read on the page image 2026-12-22;
  the article was searched for nationality passages, not read in full. "FMC worker nationalities, November 1914":
  American 3,771 (29.3 %), Polish 2,677 (20.7), Russian 2,016 (15.6), Romanian 750 (5.8), Italian 690 (5.3),
  Austro-Hungarian 657 (5.1), German 606 (4.7); its source is Meyer 1981 p.77 (S164). Text: 71 percent foreign,
  twenty-two nations. Rights: CC BY 4.0. Good for: closest count to State B. Confidence: medium (second hand; company
  sheet not seen).
- **S427 MotorCities National Heritage Area, "1914 William Perry" (PDF on motorcities.org).** Read 2026-12-22. Perry
  hired February 1914, Highland Park powerhouse. Rights: copyrighted; cite and paraphrase only. Good for: agrees with
  S372. Confidence: medium.
- **S428 Sears, Roebuck and Co., Catalogue No. 124 (Chicago, 1912), pp.316-317 and 330.**
  https://archive.org/details/catalogno12400sear (page images of pp.317 and 330 and OCR of p.316 read 2026-12-22; the year
  is taken from the archive's catalogue, not from a title page). "Overall Suit for Railroad Men and Mechanics", heavy blue
  denim, jacket average length 31 inches; other suits in indigo star pattern, light brown and black stripe, tan khaki and
  steel grey; work shirts with soft turn-down collars. Rights: public domain (US). Good for: cut, pockets and colours of
  work clothes on sale. Confidence: high for the garments, none for Ford workers in particular.
- **S001 addition (badge, foremen, women, dress; read 2026-12-22).** p.44, leaf 67 (page image): "The Ford badge, here
  shown full size, is a piece of sheet German-silver stamping, with a spring safety pin and catch fixed on its back. The
  high numerals, four-places, are 9,999 and prefaced letters separate the badges into series". Engraving: Model T front
  outline, "Ford", "A", "2356"; cut about 28 x 35 mm. p.46, leaf 69: 11 department foremen, 62 job foremen, 84 assistant
  foremen, 98 sub-foremen, 255 men, 9 March 1914. p.58, leaf 81: "About 250 names of women are on the factory pay roll".
  p.56, leaf 79: address notice in eight languages. p.126, leaf 149: badge high on the left breast. Leaves 164, 165,
  167-171: overalls certain on 6 of 29 near men, possible on 7 more. Confidence: high (text), low-medium (count).
- **S304 addition (dress, read 2026-12-22).** 11 near men: overalls certain on 2; two men with white collar and tie; soft
  open turn-down collar on the man on the chute. Confidence: medium.
- **S107 addition (badge, read 2026-12-22).** Existence only: bright metal badge, round or oval, about 33 mm wide
  (`estimate`), high on the left breast of a work jacket; jackets with turn-down collars. Confidence: medium.
- **S375 addition (table now read on THF720885, 2026-12-22).** Total 40,903, 12 January 1917. American 16,457, Polish
  7,525, Italian 1,954, Canadian 1,819, Roumanian 1,750, Jewish 1,437, German 1,360, Russian 1,160, English 1,159, Hungarian
  690, Austrian 573, Syrian 555, Lithuanian 541, Scotch 480, Serbian 456, Armenian 437, Irish 399, Ruthenian 368, Greek 281,
  Bohemian 240, Croatian 159, Negro 106, others smaller. Non-English-speaking 4,772. Image reference only.
  Confidence: high for 1917; not evidence for 1913/14.
- **S380 addition (text now read, archive.org fordmotorcoprofitsharing, 2026-12-22).** "Do not wear loose-fitting or ragged
  clothing, as you are liable to be caught and pulled into a machine and seriously injured"; "Always be neat and clean in
  all things"; "no less than 53 distinct types of nationalities among its employes". No uniform. Confidence: high.
- **S142 addition (p.759, leaf 886, page image read 2026-12-26, archive.org).** Main craneway "for temporary storage of parts ... a few frames and rear axles being shown at the left, with storage bins for parts at the right". Good for: one store of frames and rear axles, early 1913. Rights: PD. Confidence: high (wording); the way from there to the chassis floor is not stated.
- **S001 addition (p.39, leaf 62, page image read 2026-12-26).** "the never-pausing hand-truck traffic on the floor level" (machine shop, about 1914). Good for: hand trucks as the usual floor transport. Rights: PD. Confidence: high (wording), low for the chassis floor.
- **S120 addition (Gutenberg #7213, text read 2026-12-26).** "we simply started to put a car together at a spot on the floor and workmen brought to it the parts as they were needed". "First assembling", undated, before Highland Park's 1913 routine. Rights: PD. Confidence: medium (memoir).

- **S429 Ford Motor Company, advertisement, Motor Age, vol. 24 no. 9, 28 Aug 1913, p. 100.** https://archive.org/details/sim_motor-age_1913-08-28_24_9/page/n101 Public domain (US, before 1931). Page image read 2026-12-29 by the historian agent: "Touring Car $550 ... f. o. b. Detroit, with all equipment". In force from 1 Aug 1913. Second source: Keowee Courier, 19 Nov 1913, p. 8, "the touring car is five fifty". Conflict: Motor Age, 7 Aug 1913, p. 31 prints "$600 to $500", taken for a misprint; higher figures elsewhere are local delivered prices or an older advertisement. Confidence: high. Used only for the closing words of the story.
- **S430 Ford Motor Company, advertisement, Anderson Daily Intelligencer (Anderson, S.C.), 1 Aug 1914, p. 5.** https://historicnewspapers.sc.edu/lccn/sn93067669/1914-08-01/ed-1/seq-5/ Public domain (US, before 1931). Page image read 2026-12-29: "Effective from August 1, 1914 to August 1, 1915 ... Touring Car $490", f.o.b. Detroit. Second source: Motor Age, 6 Aug 1914, p. 24 (that page also prints output totals: builders do not open it). Confidence: high. Used only for the closing words of the story. The price had fallen before 1913 too; the story states the two prices and does not say that the line caused the fall.

- **S431 The Automobile, vol. 19 no. 13, 24 Sep 1908, p. 435, "Ford Light Touring Car for 1909".** https://archive.org/details/sim_automotive-industries_1908-09-24_19_13/page/n14 Rights: public domain (US, before 1931). Page image read 2026-12-29: "The wheelbase is 100 inches, weight 1,200 pounds, and the price $850. Deliveries begin October 1." Good for: price of the first Model T. Second source: S120 ch. IV (touring car $850). Confidence: high.
- **S432 Ford Motor Company, letter to dealers of 5 May 1913, and telegram of 9 May 1913, printed as an advertisement by D. C. Shaw, The Watchman and Southron (Sumter, S.C.), 14 May 1913, p. 5.** https://historicnewspapers.sc.edu/lccn/sn93067846/1913-05-14/ed-1/seq-5/ Rights: public domain (US, before 1931). Page image read 2026-12-29. Signed N. A. Hawkins, Manager of Sales: "Under no circumstances will we accept any more orders for Touring Cars or Runabouts, as present acknowledged orders will in the aggregate take our entire output up to August 1st, 1913." Telegram: "BOOKS CLOSED, CANNOT CHANGE ORDERS." Same page: "the Ford Famine". Good for: demand above supply, spring 1913. Confidence: high (a dealer's reprint of the company letter).
- **S433 Average annual earnings of teachers, United States, NBER series A08059USA052NNBR, through FRED.** https://fred.stlouisfed.org/data/A08059USA052NNBR (data file read 2026-12-29): 1908 $455, 1913 $547. Second source: Snyder (ed.), "120 Years of American Education", NCES 93-442 (1993), Table 14: $485 for 1909-10, https://nces.ed.gov/pubs93/93442.pdf Rights: data; the NCES report is a US government work. Good for: what $850 meant. Confidence: medium (later compilation, national mean).
- **S434 Motor Age, vol. 25 no. 3, 15 Jan 1914, p. 34, "Ford Jobs in Great Demand in Detroit" (Detroit, 13 Jan).** https://archive.org/details/sim_motor-age_1914-01-15_25_3/page/n35 Rights: public domain. Page image read 2026-12-29: "in order to hold the mob in check the police were forced to turn the fire hose upon them" (Monday 12 January); rumour that several hundred Hungarians, Greeks and Russians lost their jobs over the Greek Christmas "was denied by the Ford company". Nearly the same text: The Automobile, 22 Jan 1914, p. 282 (not independent). Confidence: high for the hose (S436 agrees), low for the dismissals.
- **S435 The Automobile, vol. 30 no. 2, 8 Jan 1914, p. 156, "Ford to Distribute $10,000,000".** https://archive.org/details/sim_automotive-industries_1914-01-08_30_2/page/n55 Rights: public domain. OCR read, page number seen on the image, 2026-12-29. Minimum "now $2.34, will be raised to $5.00 a day"; two 9-hour shifts become three 8-hour shifts; from 12 January 1914; women not in the profit-sharing, men under 22 only with dependants. Prints "Monday, January 6"; Monday was the 5th (S001 p.59: "bonus declaration of January 5, 1914"). Confidence: high.
- **S436 Garrett, Garet, "Henry Ford's Experiment in Good-Will", Everybody's Magazine, vol. 30 no. 4, April 1914, pp. 462 ff.** https://archive.org/details/sim_everybodys-magazine_1914-04_30_4/page/n59 Rights: public domain. Pp. 463, 464, 467, 468 read on the page image, other pages in part by OCR, 2026-12-29. P. 464: "ten thousand anxious waiting men"; hose "turned full into the faces of the unemployed. ... The weather was very cold"; stones broke windows. P. 468: the effect of making one trifling thing for years, "It drives him crazy," said Ford, "But we take care of that"; minimum wage $2.34, "the other $2.66 was profit". Misdates the announcement to 12 January. Confidence: high (contemporary, a visitor; crowd scene probably by report).
- **S437 Letter to Henry Ford from the wife of a final assembler, 23 January 1914, The Henry Ford, object 64.167.1.94 (THF94994), Fair Lane Papers.** https://www.thehenryford.org/collections/explore/artifact/75234 Handwritten first page read on the image 2026-12-29: "I am the wife of one of the final assemblers in your institution"; "The chain system you have is a slave driver! My god! Mr. Ford - My husband has come home & thrown himself down & won't eat his supper - so done out! Can't it be remedied?"; "That $5 a day is a blessing - a bigger one than you know but oh they earn it". The museum's transcription leaves out the supper sentence and prints "curing" for "cursing"; the handwriting has both right. Name unknown. Rights: unpublished manuscript, public-domain status not confirmed; image reference only, short quotation with credit. Good for: the men's side of the chain, nine days after S001's date for it. Confidence: high. Second, independent reading of both sides (THF94994, THF94995), 2026-12-29: same wording; the supper stands after the chain in the letter. An older exhibit of the museum prints the supper sentence too (mirror at ophelia.sdsu.edu). The film shortens it (without "so done out") and tells it in another order. No rights statement for the item; the museum allows personal, non-commercial use of what it owns: no scan in the site.
- **S438 Street, Julian, "Abroad at Home" (New York: Century, November 1914), ch. VII, pp. 95 ff.** https://archive.org/details/abroadathome00strerich and https://www.gutenberg.org/ebooks/35965 Rights: public domain (US). P. 95 read on the image, chapter in the Gutenberg text, 2026-12-29. Visit after the January 1914 announcement, day not stated. "Beside this train of chassis stood a row of men, and as each succeeding chassis came abreast of him, each man did something to it, bringing it just a little further toward completion." The chassis were joined "by means of a short wooden coupling". His words on foreign workers are offensive; do not quote. Confidence: high as a visitor's impression.
- **S439 Fisher, Boyd, "Methods of Reducing the Labor Turnover", Annals of the American Academy of Political and Social Science 65 (May 1916), pp. 144 ff.** https://archive.org/details/personnelemploym00amer (same volume as S418). Rights: public domain. OCR read 2026-12-29: "From October, 1912, to October, 1913, the Ford Motor Company hired 54,000 men to keep an average working force of 13,000." Near agreement: S120 ch. VIII, about 53,000 for 14,000; Meyer (S163) 52,000. Good for: labour turnover before the moving chassis line. Confidence: high for the size, medium for the exact number.
- **S440 Heizer, Jay H., "Determining responsibility for development of the moving assembly line", Journal of Management History 4, no. 2 (1998), pp. 94-103, doi 10.1108/13552529810219584.** Only the abstract read (through a web-fetch summary, 2026-12-29). Paraphrase: Ford, Sorensen, Avery and Klann have each been credited, and each contributed. Rights: copyrighted; paraphrase only. Confidence: medium.
- **S441 Raff, D. M. G. and Summers, L. H., "Did Henry Ford Pay Efficiency Wages?", NBER Working Paper 2101 (1986); Journal of Labor Economics 5, no. 4 (1987), S57-S86.** https://ideas.repec.org/p/nbr/nberwo/2101.html Only the abstract read, 2026-12-29 (the paper itself refused the request). Paraphrase: the wage rise is best explained by labour problems; long queues for Ford jobs. Rights: copyrighted; paraphrase only. Confidence: medium.
- **S442 Weber, Austin, "Whirlpool Centennial", Assembly Magazine, 27 Oct 2011.** https://www.assemblymag.com/articles/89548-whirlpool-centennial-from-humble-roots-to-global-production-power Read through a web-fetch summary, 2026-12-29: in the 1920s a washing-machine maker "borrowed an idea from the auto industry when it installed moving assembly lines". Rights: copyrighted; cite and paraphrase. Confidence: medium.
- **S443 Ford advertisement by J. W. McKee, Jr., The Abbeville Press and Banner (Abbeville, S.C.), 23 Oct 1912, part I, p. 5.** https://historicnewspapers.sc.edu/lccn/sn84026853/1912-10-23/ed-1/seq-5/ Rights: public domain. Page image read 2026-12-29: from 1 Oct 1912 touring car $600, runabout $525; "will bring the Ford within reach of thousands upon thousands who couldn't - or who thought they couldn't - afford the car at the old prices". Good for: the price fell before the moving line. Confidence: high.
- **S417 addition (p. 7628, page image read 2026-12-29).** Men leaving, March 1913: discharged 1,276, quitting 870, five-day men 5,156; March 1914: 166, 115, 166. "Five-day men are the floaters, so-called, who leave without explanation or notice." Daily absentees 10 per cent of the force before the plan. Confidence: high (company statement).
- **S001 addition (pp. 46, 135, 136, page images; p. 61 also; pp. 56, 59 OCR; read 2026-12-29).** P. 46: dismissal by any foreman was "absolute and final" until within the last twelve months; at one time about 500 new men hired a day. Pp. 135-136: components brought by hand to each standing chassis; rope and windlass trial in the dull season; cars pushed by hand on 30 Dec 1913; one line chain-driven 14 Jan 1914. P. 61 (28 March 1914): 57 1/2 per cent of the workers "acceptable" (page image). P. 136 also prints assembly times and output; not copied. Confidence: high.
- **S120 addition (ch. X, table of price and production by company year; ch. VIII; as read by the judge session, 2026-12-29, not read again by the lead).** Cars a year 168,220 (1912-13) and 248,307 (1913-14); about 14,000 men (ch. VIII). Released by Dennis on 2026-12-31 **for the film and its note on sources only** (D564): not an input, not a target. Other sources give other totals (S126, Motor Age of Aug 1914), all about half as many again. The year before, output had more than doubled without the chain. Confidence: medium.
- **S444 United Press dispatch, "10,000 storm Ford factory seeking work", 6 Jan 1914 (UPI Archives).** https://www.upi.com/Archives/1914/01/06/10000-storm-Ford-factory-seeking-work/8620854632111/ Rights: a text of 1914; the web page is UPI's, reference only. Read 2026-12-29 through a page reader, not as an image: the line began to form at 3 in the morning, the gates were to open at 7, by 6 it was a shoving mob; it reached from the employment window "for many blocks"; "bitter cold"; about 50 police; "Ten thousand anxious, determined men, some ragged and unkempt, others seemingly prosperous". The number is a press estimate; S436 has the same number and nearly the same words, so perhaps not independent. Confidence: medium to high.
- **S445 Daily weather, Detroit area (station thread DTWthr), Applied Climate Information System of the US regional climate centers.** https://data.rcc-acis.org/ Rights: US public data. Read 2026-12-29: 6 Jan 1914 highest 30 F, lowest 22 F, trace of precipitation and of snow. Snowfall 2 Jan 0.5, 3 Jan 5.8, 4 Jan 1.9, 5 Jan 1.0 in (9.2 in together). Depth on the ground is missing. Conflict: extremeweatherwatch.com gives 3.3 in for 4 Jan. 12 January, the day of the fire hose: 27 and 5 F. Confidence: high for the temperatures, medium for the snow.
- **S446 The Henry Ford, "Crowd of Applicants outside Highland Park Plant after Five Dollar Day Announcement, January 1914", artifact 35765 (THF94858).** https://www.thehenryford.org/collections-and-research/digital-collections/artifact/35765 Rights: not confirmed; reference only, never shipped. Manchester Street outside Building M, from a raised place along the wall; the street is full of men in caps, soft hats and derbies. Doubt about the date: there is no snow, hardly an overcoat, windows stand open. That does not fit S445. Used only for how close the men stand, for the hats and the viewpoint. Confidence: high for the place as catalogued, low for the date.
- **S447 The clock of Detroit in January 1914: Central time.** https://en.wikipedia.org/wiki/Time_in_Michigan and a history by the Mackinac Center; they differ on the year of its beginning, but both have it in force in January 1914 (to May 1915). Read 2026-12-29. By it the sun rose on 6 January at about 7:01 (`estimate`, own arithmetic). Confidence: medium.

## The kitchen of the letter (S450 to S453, read 2026-12-29 for world/stage/table)

- **S450 Photograph "Unimproved Kitchen of Employee's Home, Ford Sociological Department, circa 1914", The Henry Ford, object 84.1.1660.P.O.8680.** https://www.thehenryford.org/collections/explore/artifact/245907 Image seen. A Ford worker's kitchen: door of narrow tongued boards, bare plank floor, papered and patched walls, coal range, a coat on a nail, a chair with a slatted back, no table in the picture. Good for: boards, floor, chair, coat within reach. Limit: photographed as an *undesirable* home, so not typical. Rights: not confirmed, reference only, nothing taken from it. Confidence: high for what is seen.
- **S451 Byington, Margaret F., "Homestead: The Households of a Mill Town" (New York, 1910), pp. 63-64, 138.** https://archive.org/details/homesteadhouseho00byinuoft Public domain; OCR text read. Steel workers near Pittsburgh, not Detroit. P. 138: "an oilcloth-covered table", "white cups", "tin knives and forks", and the "buckets" in which mill men carry their meals. Pp. 63-64, suppers of a family with about $3.00 a day: "Meat, beans, potatoes, fruit, red beets, pickles"; "Lamb stew with dumplings, cucumber, eggplant, beans, corn, coffee, bread and butter, fruit". Good for: oilcloth, stew, bread, coffee, pail. Confidence: high for Homestead, medium as a pattern for Detroit.
- **S452 Sears, Roebuck and Co., Catalogue No. 124 (Chicago, 1912).** https://archive.org/details/catalogno12400sear Public domain; OCR text only, pictures not looked at. Index: "Kerosene Lamps 418-421", "Sewing Lamps 419-420"; table oilcloth by the yard, white with blue veins or in "fancy" patterns (nos. 36H24..); thick soup and dinner plates. Good for: a kerosene lamp, patterned oilcloth and thick plates could be bought by post in 1912. It does not show our pattern or our lamp. Confidence: medium.
- **S453 Poly Haven, CC0 1.0:** models painted_wooden_chair_02, hamburger_buns; textures painted_plaster_wall, wood_floor_worn, kitchen_wood, poly_wool_herringbone. Used only in the rendering of the picture. Authors in docs/showpiece/credits.md.
- **S455 Holst, Gustav, First Suite in E flat for Military Band, op. 28 no. 1 (1909), first movement, Chaconne; United States Marine Band, conductor Frederick Fennell, 24 April 1997, Joseph Meyerhoff Symphony Hall, Baltimore.** https://commons.wikimedia.org/wiki/File:Holst_First_Suite_Chaconne.ogg (page read 2026-12-29; file SHA-1 920389a50bfcc5b7ff6e62ff56e50d2966e17cce, as stated there). Rights, recording: "a work of a United States Marine or employee, taken or made as part of that person's official duties. As a work of the U.S. federal government, it is in the public domain." Rights, composition: public domain in countries with life plus 70 years or fewer (Holst died 1934), and in the US (published 1921, before 1931). Left open: Fennell was a guest, not a Marine; which edition was played is not stated; the Marine Band's own page refused the request (403). Good for: music sample 2. Confidence: medium to high.
- **S456 Bach, J. S., Prelude in D major BWV 850, from The Open Well-Tempered Clavier, Book 1; Kimiko Ishizaka, piano, published 19 March 2015.** https://archive.org/details/bach-well-tempered-clavier-book-1 (page read 2026-12-29): "Released under CC0 1.0 Universal", with the Public Domain Mark. Composition: public domain. Good for: music sample 3. Confidence: high.
- **S457 VSCO 2 Community Edition, orchestral samples, recorded by Sam Gossner and Simon Dalzell (Versilian Studios, Ivy Audio), project closed 2019.** https://github.com/sgossner/VSCO-2-CE (LICENSE read 2026-12-29): CC0 1.0 Universal; the readme asks for credit where possible, which is no condition. 174 files downloaded, not all of them used. Good for: the strings, brass, timpani, drums and anvil of music sample 1, the blows in sample 3. Confidence: high.
- **S460 Own work, made in code for this project (2026-12-30):** hiss of the lamp, air of the empty hall and wind (`world/stage/audio/rooms.ts`, noise with a fixed seed), the low knock under the tick of the chain (`beat.ts`), and the arrangement of the music in layers (`tools/music/stems.py`). No recording goes in. Rights: ours. That it sounds like a lamp or a wind is an estimate. The music shipped in `assets/stage/music`: music_1 our own piece from the samples of S457 (CC0); music_2 from S455, music_3 from S456, both cut into layers, moved to an even beat and with drums from S457 and blows of the walk's own sound added. The open point at S455 (guest conductor, edition) stands and must be settled before piece 2 is published.

### His face from near (D630, 2027-01-01)

- **S461 ICT-FaceKit (light), USC Institute for Creative Technologies**, https://github.com/ICT-VGL/ICT-FaceKit, MIT licence, copyright (c) 2020 USC ICT. Head mesh, eyes, identity modes and expressions; already used for the crowd's heads (`docs/showpiece/credits.md`). The face is a random mix of the identity modes (crowd head 5), no portrait of a real person.
- Skin detail of the same head: MakeHuman system skins, CC0 (S160). Pores, lines, beard, brows, lashes, hair, undershirt and their sizes: own work, `estimate`, after the look of the period photos in `docs/reference/photo_index.md`; that a knitted undershirt shows in the open collar is an estimate too. Nothing of it says anything about work or times.
