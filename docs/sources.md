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
  view, public domain; record https://catalog.hathitrust.org/Record/002027947); manual
  download needed. Confidence: high (primary, contemporary), with known typos (see D001).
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
  (New York), 1914-1915 (vols. 47-49; later Industrial Management).** Public domain (US, pub.
  1914). Not yet located online; try HathiTrust / archive.org. This is the original printing
  of the S001 text and plates (S001's chassis-plan figure on leaf 163 / p.140 is credited
  "The Engineering Magazine"); may hold the full-size fold-out plans. Good for: dating each
  S001 number by issue month; settling the S001 typos (D001 questions Q1, Q2, Q4, Q5, Q9).
  High priority, free. Confidence: high once located. (Merges proposals S203 architecture,
  S111 d001, S309 photo index.)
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

## Not yet consulted (would settle open questions)

- **S127 Benson Ford Research Center, Acc. 922 "Model T
  Production and Sales Reports Records"** (incl. monthly statistics, Highland Park
  1909-1919). Archival; access on site or by request; rights per THF; located via S126.
  Would settle D001 questions Q1-Q3, Q7, Q8, Q10. Not consulted. Confidence: not stated.
- **S106 The Engineering Magazine serial (1914-1915)** and the HathiTrust copy of S001
  (`mdp.39015002059551`): see above; both free, high priority.
- Not checked at all: Nevins 1954 (S015) text, Sorensen 1956, Britannica, Wikipedia.
