# Ford Highland Park scans – NOTE (8 Dec 2026, Europe/Berlin)

## Headline
**HathiTrust could not be used.** The first request from this box (a plain GET of the normal imgsrv image URL, nothing special) returned a Cloudflare "Blocked from HathiTrust" page (HTTP 403), and a retry ~10 minutes later got the same page (block text names the box's IP). I did not retry further and did not try to get round it (no proxy, header tricks, login). So **no HathiTrust images are included**, and HathiTrust sequence numbers are NOT used in file names.
Everything below comes from alternate public copies. Resolution is lower than a good HathiTrust download would likely give.

## Item 1 – Engineering Magazine vol. 47 (HT mdp.39015011400986): NOT OBTAINED
- Not on Internet Archive (only vols 35, 39, 43, 50 exist there; the Serials-in-Microfilm issues for 1914 are not present either). Google Books shows nothing from Germany. No other source found.
- Stand-in: Arnold & Faurote's book (item 2) is the reprint of exactly these Engineering Magazine articles (rearranged), so the same text, photos and plans are in the book, but NOT the magazine's own page images/layout.
- Priority 1 (seq 581-583, flywheel-magneto photos): the matching book pages are printed pp. 107-112 (IA leaves 129-134) -> folder FordMethods_flywheel_magneto_pp107-112/ (the p109/p110 files are also in FordMethods_requested_pages/). Photos on p19 (Assembling the Flywheel Magneto), p109 (West End), p110 (Middle, Eastern End).
- Priorities 2-7 (May plant map and floor plans, Aug chassis chapters, July, June, April): see the full book PDF and the plans folder; exact magazine pages (seq within 225-262) could not be identified because the magazine pages are not accessible. In the book, the plant plans are the foldout at p24 (below) and the other drawings listed below.
- Still needed from a connection HathiTrust accepts: seq 581-583, the plan pages within 225-262, 754-775, 562-596, 393-404, 19-40 (skip 38 and 743-753).

## Item 2 – Ford Methods and the Ford Shops
Source: Internet Archive item fordmethodsandf00faurgoog (Google-digitised 1915 first edition, 471 leaves), not HathiTrust mdp.39015002059551 (later printing). I did not compare the two printings. File names use the IA leaf number ("IAleaf") where HT would use seq. Mapping: leaf = printed page + 20 up to p24; +22 after the p24 foldout; it drifts further (+24) after later foldouts.
Resolution: the IA PDF holds the page backgrounds/photos at about 970x1452 px (150 ppi) and the text layer as 600 ppi bitmaps. JPGs here are the PDF rendered at 300 ppi (2125x3288), so text is sharp but photos and plans are upsampled from ~150 ppi. This is the best IA offers (the IA JP2 set is smaller, 943x1458).

### Requested pages (FordMethods_requested_pages/)
| printed page | IA leaf | file | content |
|---|---|---|---|
| 19 | 39 | FordMethods_IAleaf0039_p019.jpg | photo: assembling the flywheel magneto |
| 109 | 131 | FordMethods_IAleaf0131_p109.jpg | photo: West end of flywheel-magneto line |
| 110 | 132 | FordMethods_IAleaf0132_p110.jpg | 2 photos: middle and eastern end of magneto line |
| 138 | 160 | FordMethods_IAleaf0160_p138.jpg | photo: chassis-assembly line view |
| 140 | 162 | FordMethods_IAleaf0162_p140.jpg | **PLAN**: chassis-assembling lines (printed sideways, plan of the three chassis lines, with dimensions) |
| 148 | 170 | FordMethods_IAleaf0170_p148.jpg | 2 photos: chassis leaving rails / radiator and starting |
| 151 | 173 | FordMethods_IAleaf0173_p151.jpg | photos: body chute, John R street track; text |
All verified by viewing (printed page numbers read off the images).

### Fold-out plant plans near p24 (FordMethods_foldout_p024/) – PARTIAL / CROPPED
- Google scanned the foldout as two leaves (IA 45, 46) while folded; each shows only part of the sheet, with the reverse side bleeding through. Together they show the **second-floor plan of the OLD plant (caption: "Floor plans of upper stories of the Ford Highland Park plant (old), as of April 1914, before the new shops were completed"; sheet dated Feb 20, 1914)**: Main office/garage, main tool room, machine departments, Craneways 1 and 2, body assembly, John R St, Manchester Ave, new six-story buildings. Parts of the sheet (and the ground plan / third and fourth floor plans on the same or reverse side) are NOT visible. **So the IA copy is incomplete, too.** I could not see whether the HT copy is better.
- Files: ..._IAleaf0045_native_unrotated.jpg and ..._IAleaf0046_native_unrotated.jpg (970x1452, raw), ..._rotated_stacked.jpg (both rotated 90 degrees so the lettering reads, leaf 45 on top; 1452x1940) and a 2x-upscaled copy. Not a true stitch: the two leaves do not join seamlessly.

### Other plans/drawings found in the book (FordMethods_other_plans_and_drawings/, 300 ppi renders)
Printed pages marked ~ are estimates (±1) from neighbouring page headers; check on the image. Only 140, 256 (from OCR), 363/364 and 402-403 (OCR) were identified by title; the rest are found by browsing contact sheets of all leaves and are not catalogued.
| IA leaf | printed page | what |
|---|---|---|
| 95, 96 | ~73-74 | diagram sheets (not individually identified) |
| 126 | ~104 | line drawing/diagram (not individually identified) |
| 183 | ~161 | drawing/diagram (not individually identified) |
| 202 | ~180 | large diagram sheet (not individually identified) |
| 256 | ~234 | drawing (Ford fixture on Pratt & Whitney milling machine) |
| 264 | ~242 | machine drawing (not individually identified) |
| 270 | ~248 | large diagram sheet (not individually identified) |
| 277 | ~255 | machine drawing (not individually identified) |
| 312-315 | ~290-293 | drawings (not individually identified) |
| 325, 330, 346 | ~303, 308, 324 | machine drawings (not individually identified) |
| 360, 361 | ~338, 339 | plan/section drawings (foundry chapter; not individually identified) |
| 363, 364 | foldout between p340 and p341 | **General plan of the foundry, Highland Park shops** (two foldout halves, each only partly visible, i.e. cropped; legible) |
| 402, 403 | ~378-379 | sectional diagram of the Ford fender-enamelling system |
| 408 | ~384 (plate, printed sideways) | photo plate (not a plan) |
| 435 | ~411 (plate/foldout, sideways) | drawing/plan plate (not individually identified) |
The full book is in FordMethods_full_book_IA/ (PDF, 471 leaves, 27 MB) so nothing else is missed. Blank/black leaves at the end (463-470) are Google endmatter.

## Item 3 – Ford Factory Facts (1915)
Source: Old Car Brochures gallery of a 66-page 1915 booklet (oldcarbrochures.org), not the HathiTrust copy. FactoryFacts_oldcarbrochures_spreads/: 34 JPEG files, covers plus two-page spreads at about 1685x1224 px (~220 ppi). Complete as published on that gallery EXCEPT spreads for pp. 32-33 and 48-49, which the gallery does not offer (could be foldouts or blank; unknown). I did not check that the text matches the HT copy page by page. The HCFI 66-page PDF is members only and Ford Club EU's file is an HTML page, so neither was used.

## Checks
- 40 JPG images, all >=800 px wide, none flat/blank/error pages (checked by pixel statistics); viewed contact sheets of all 471 book leaves and spot-checked the p140 plan, the p24 foldout and the foundry plan for legibility (labels are readable, small dimension figures are borderline on p140 because the source is only ~150 ppi).
- No HathiTrust error pages are in the folder.
