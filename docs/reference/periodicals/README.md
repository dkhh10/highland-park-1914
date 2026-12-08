# Period periodicals (1913-1915): what is held locally and where to get the rest

Collected by the historian agent on 2026-12-08 for `docs/research/periodicals.md`.
Everything listed is US-published before 1931 and therefore public domain in the US.
`raw/` folders are git-ignored; every file in them can be fetched again from the URL given.
Local total about 55 MB.

## Held locally

### American Machinist (New York, McGraw-Hill), weekly. Internet Archive scans (`sim_` periodicals collection)

| Volume | Dates | Internet Archive id | Local files (`american-machinist/raw/`) |
|---|---|---|---|
| 38 | 2 Jan to 26 Jun 1913 | `sim_american-machinist_january-2-june-26-1913_38` | `_djvu.txt` (OCR, no page breaks), `_pages.txt` (OCR per leaf, made from `_djvu.xml`), `_page_numbers.json` (leaf to printed page) |
| 39 | 3 Jul to 25 Dec 1913 | `sim_american-machinist_july-3-december-25-1913_39` | same three files |
| 40 | 1 Jan to 25 Jun 1914 | `sim_american-machinist_january-1-june-25-1914_40` | same three files |
| 41 | 2 Jul to 31 Dec 1914 | `sim_american-machinist_july-2-december-31-1914_41` | same three files |

Re-fetch: `https://archive.org/download/<id>/<id><suffix>`. Single page images:
`https://archive.org/download/<id>/page/n<leaf>_w2000.jpg` (leaf = 0-based index in
`_pages.txt` and `_page_numbers.json`). The full PDFs are 390 to 480 MB each and were not
downloaded. Rights: public domain (US, 1913-1914); the Internet Archive item has no rights
statement of its own.

Page images held in `american-machinist/raw/pages/`:

| File | Vol. | Printed page | Date | Content |
|---|---|---|---|---|
| `AM38_leaf887.jpg` | 38 | 760 | 8 May 1913 | Colvin I: shifts and hours ("Dividing the working force"); Fig. 5 main craneway |
| `AM38_leaf888.jpg` | 38 | 761 | 8 May 1913 | Colvin I: "Assembling 800 cars per day" (stationary gangs) |
| `AM38_leaf889.jpg` | 38 | 762 | 8 May 1913 | Colvin I: end of assembly passage ("about every 40 sec. of the 9-hr. day") |
| `AM39_leaf316.jpg` | 39 | 311 | 21 Aug 1913 | Colvin, "Methods Employed in Making the Ford Magneto", first page |
| `AM39_leaf459.jpg` | 39 | 442 | 11 Sep 1913 | Colvin, "Special Machines for Auto Small Parts": assembly of units, Fig. 11 |
| `AM39_leaf460.jpg` | 39 | 443 | 11 Sep 1913 | continuation (order of assembly) |
| `AM40_leaf128.jpg` | 40 | 125 | 15 Jan 1914 | Editorial: three 8-hour shifts announced |

Reference image (not raw, kept in git):

| File | What it is | Rights |
|---|---|---|
| `american-machinist/AM1913-09-11_p442_fig11_stationary-chassis-assembly.png` | Crop of Fig. 11, "Where Automobiles Are Assembled at the Rate of One in 40 Seconds", American Machinist vol. 39 no. 11, p. 442, 11 Sep 1913 (photographer not named; credit line "Am. Machinist"). Stationary chassis assembly on wooden horses, Highland Park, photographed before 11 Sep 1913. | Public domain (US publication 1913, no renewal possible). May be shipped; still to be entered in `docs/sources.md` and `docs/reference/photo_index.md` by the lead. |

### Colvin's series "Building an Automobile Every 40 Seconds" and related Ford articles, located

All by Fred H. Colvin in American Machinist. Printed page / Internet Archive leaf.

| Date | Vol. | Pages (leaf) | Title |
|---|---|---|---|
| 8 May 1913 | 38 | 757-762 (884-889) | Building an Automobile Every 40 Seconds (introduction; shifts; stationary assembly) |
| 22 May 1913 | 38 | 841 ff. (980 ff.) | Machining the Ford Cylinders - I |
| 26 Jun 1913 | 38 | about 1090 ff. | Ford Crankshafts and Connecting Rods |
| 3 Jul 1913 | 39 | 9 ff. | Ford Camshaft Machining Methods |
| 10 Jul 1913 | 39 | 49 ff. | Ford Crank Cases and Transmission Covers |
| 17 Jul 1913 | 39 | 95 ff. | Methods Used on the Ford Transmissions |
| Aug 1913 | 39 | (text line 53554 of `_djvu.txt`) | Interesting Milling and Grinding Operations |
| 21 Aug 1913 | 39 | 311-316 (316-321) | Methods Employed in Making the Ford Magneto |
| 11 Sep 1913 | 39 | 439-443 (456-460) | Special Machines for Auto Small Parts (includes "Assembling the units for Ford cars") |

Not every instalment was page-verified; the series may continue under other titles.

## Located but NOT obtained (blocked to automated access): fetch by hand in a browser

HathiTrust (`babel.hathitrust.org`) answers every curl request with a Cloudflare challenge
(HTTP 403). Google Books (`books.google.com`) answers with its "automated queries" page and the
Books API quota was exhausted. Firecrawl got through to HathiTrust's text-only and search
pages (10 billed calls used; see `docs/research/periodicals.md`), but not to the PDF or image
endpoints. All items below are "Full view", public domain.

### The Engineering Magazine (New York), Arnold's series "Ford Methods and the Ford Shops"

HathiTrust catalog record 000553694 (OCLC 1589963, ISSN 0096-3682),
https://catalog.hathitrust.org/Record/000553694

| Volume | Months | HathiTrust ids (holding library) | Google Books id |
|---|---|---|---|
| 47 | Apr-Sep 1914 | `mdp.39015011400986` (Michigan), `umn.31951d00131835a` (Minnesota), `njp.32101049911546` (Princeton) | `Re_NAAAAMAAJ` (Michigan), `t7tMAAAAYAAJ` (Princeton) |
| 48 | Oct 1914-Mar 1915 | `mdp.39015011400994`, `njp.32101049911553` | `WfDNAAAAMAAJ`, `OLtMAAAAYAAJ` |
| 49 | Apr-Sep 1915 | `mdp.39015012357193`, `njp.32101049911561` | `i_HNAAAAMAAJ`, `FblMAAAAYAAJ` |
| 46 | Oct 1913-Mar 1914 | `mdp.39015011401000`, `umn.31951d00119835i`, `njp.32101049911538` | `H-7NAAAAMAAJ` |
| 50 | Oct 1915-Mar 1916 | `mdp.39015071090099`, `njp.32101049911579`; also Internet Archive `the-engineering-magazine-vol-50` | |

Viewer URL pattern: `https://babel.hathitrust.org/cgi/pt?id=<htid>&seq=<seq>`; text-only:
`https://babel.hathitrust.org/cgi/ssd?id=<htid>;seq=<seq>`; single-page PDF:
`https://babel.hathitrust.org/cgi/imgsrv/download/pdf?id=<htid>&seq=<seq>`.

Pages a human should save first from v.47 (`mdp.39015011400986`; seq = HathiTrust sequence):

| seq | Printed page | Issue | What it is |
|---|---|---|---|
| 38 | 20 | Apr 1914 | "General plan of Ford Motor Company's Highland Park, Detroit, plant. Ground floor only", dated Feb. 1914. Printed on a magazine page, so it may be complete where the S001 fold-out scan is cut off. HIGHEST PRIORITY |
| about 230-258 | about 175-202 | May 1914 | "A map on a larger scale, with floor plans of the second, third, and fourth stories" promised for this issue (exact seq not located) |
| 402-403 | 340-341 | Jun 1914 | Arrangement of machine tools in cylinder department; diagram of processes |
| 581-583 | 517-519 | Jul 1914 | Flywheel-magneto line photos (west, middle, east end) |
| 748 | 672 | Aug 1914 | "Plan of chassis assembling lines" (same plate as S001 p.140; possibly sharper) |
| 743-775 | 667-691 | Aug 1914 | Whole chapter V (motor test blocks, chassis lines, John R Street track) |

Also v.47 seq 19-40 (Apr 1914, ch. I), 233-259 (May 1914, ch. II), 393-404 (Jun 1914),
562-596 (Jul 1914, ch. IV).

### Other

| Item | Identifier / URL | Note |
|---|---|---|
| S001 1919 printing, Univ. of Michigan | HathiTrust `mdp.39015002059551`; Google Books `9_ggAAAAMAAJ` | Another copy of S001; fold-outs not checked |
| "Ford Factory Facts" (Ford Motor Co., 1915) | HathiTrust record 003138476, `mdp.39015071538675`, https://catalog.hathitrust.org/Record/003138476 | Full view, public domain. Not read |
| "Ford Factory Facts" 1912 | not found (searched archive.org, HathiTrust catalog via Online Books Page, web search) | |
| "Factory Facts from Ford" 1915 and 1917 | The Henry Ford, artifacts 361363 and 363015 | Catalogue records only, no page images seen |
| Ford Times 1912-1915 | not found on archive.org (title search) | Not searched further |
| Horseless Age, Automobile Topics, The Automobile 1913-14 | not found on archive.org by title | Not searched further |

## Ford Factory Facts (1915), obtained 2026-12-08

`ford-factory-facts-1915/`: 34 JPEG files (covers and two-page spreads, about 1700 x 1240 px)
of the 66-page 1915 Ford Motor Company booklet, taken from the Old Car Brochures gallery
(oldcarbrochures.org), not from the HathiTrust copy (`mdp.39015071538675`, source S147).
Public domain (US, published 1915). Spreads for pp. 32-33 and 48-49 are missing from that
gallery. Not yet read or indexed. Collector's note: `../intern_2026-12-08/NOTE_intern.md`.

The same delivery also contained pages of S001 rendered from the Internet Archive scan we
already hold (same about 150 ppi source, so no new detail); kept only in the git-ignored
`../intern_2026-12-08/raw/`. Nothing from HathiTrust was obtained: the collector's
connection was blocked on the first request.
