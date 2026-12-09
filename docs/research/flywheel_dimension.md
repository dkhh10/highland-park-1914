# Flywheel outside diameter (conflict F1): search for a dimensioned source

Historian run, 2026-12-09. Scope: D013 (F1) and `magneto_stocks_and_tools.md` §2 and §5.
This note covers physical facts only. It says nothing about simulation outputs.

## Result

**Not found.** No source printed the outside diameter of the 1913/14 Model T flywheel (T-701,
later part 3269C), with or without the magnets. That covers drawings, parts lists, Ford
manuals, period engineering articles and restoration references that I could reach.

**No parameter changed.** `magneto.A.flywheel.diameter` stays at 16 in (S135 scaled, low) and
`magneto.B.work.pitch` stays at 18 in. The same holds for the entries derived from them. The
two weak readings stand as before:

- S135: 16 in, scaled from a partial drawing (low confidence);
- S154: "perhaps 18 in.", from Colvin, AM 28 Aug 1913 p.351 (a hedged eyewitness figure).

Nothing found in this run supports either reading or gives a third value.

## Searched (2026-12-09)

Unless marked otherwise, each search was by full text in the archive.org full-text index,
followed by a grep of the djvu text of each candidate.

| Source | Date | Outcome |
|---|---|---|
| Motor Age 24 Sep 1908 (Model T announcement, spec table) | 1908 | "magneto generator of 16 magnets and 16 coils in fly wheel"; no diameter |
| Motor Age 1 Oct 1908; The Automobile 19 Nov 1908 (Ford magneto article, Figs. 1-3) | 1908 | description only; no diameter |
| Colvin, AM v.39, 21 Aug 1913, pp.311-316 (S144, magneto making) | 1913 | no flywheel dimension (in the 45,000 characters of OCR text after the title, the only "diameter" is an unrelated 7 in disk, probably on a following page) |
| Colvin, AM v.39, 28 Aug 1913, pp.349-352 (S154) | 1913 | only "perhaps 18 in. in diameter" (already logged) |
| S001 pp.277-280 (flywheel finishing, 16 operations, roll-way), local OCR and page image leaf 300 | 1914 | weight only (35 lb finished); hole sizes, no outside diameter |
| S001 p.324 (leaf 347), drawing of the "Fly-Wheel Balancing Machine with Drilling Attachment" | 1914/15 | flywheel drawn in end view but not dimensioned (only "3/4" Drill" and "1 1/2 H.P. Motor" are lettered); not scaled in this run |
| Brookes, Automobile Hand Book 1913 (S156) | 1913 | qualitative only (see below) |
| Dyke's Automobile Encyclopedia 1912 and 1920 (Ford sections) | 1912, 1920 | no flywheel dimension; a charged magnet lifts about 1 1/2 to 2 lb (1920; the OCR reads "1% to 2 pounds") |
| Pagé, Modern Gasoline Automobile 1912-1918 (several editions) | 1912-18 | the "15 3/4 in." flywheel in the timing example is a Hudson, not a Ford |
| Pagé, Starting, Lighting and Ignition 1916; Audel's 1915; Hobbs, Gasoline Automobile 1915; Heldt 1916 | 1915-16 | no Ford flywheel dimension |
| Manly, The Ford Motor Car and Truck 1917 | 1917 | descriptive; no dimension |
| Modern Methods of Ford Repairing 1920 | 1920 | magnet thicknesses only (operation 74B); no flywheel diameter |
| Ford News v.3, 1922 (S157) | 1922 | magnet-clamp screws "on the rim"; no dimension |
| Machinery, issues Oct 1909, Dec 1910, Apr/Jul/Sep/Oct/Nov 1914, Feb/May/Jun 1915 | 1909-15 | no Ford flywheel dimension |
| Motor Age 2 Oct 1913 ("flywheel is 15 inches") and Automotive Industries 3 Dec 1914 ("Diameter of flywheel 15 inches") | 1913-14 | these are the Pullman and the Peerless, not the Ford |
| Lang's Old Car Parts print catalogue (S134 note) | modern | magnet thickness 5/8 in (1909-14); no outside diameter |
| S135 article (cimorelli.com mirror), text and Fig. 4 re-read | undated | text gives no outside diameter; it cites Boggess, Vintage Ford 1996 (S158, not consulted) |
| Web search (five queries: general, restoration forums, museum records, mtfca.com) | - | no measured outside diameter found; the MTFCA forum and the Facebook groups were not readable through search |

Earlier runs had already searched, with no result: Pagé 1915 and 1917, the 1914 Ford Manual,
the Ford parts price lists 1909-1915 (S151) and the Cyclopedia of Automobile Engineering vol.3
(`magneto_inputs_review.md` item 5).

## By-products (facts found while searching)

**Magnets lie inside the rim.** This bears on "with or without magnets".

- S156 (1913, OCR): the magnets are "bolted to the forward face of the flywheel", and the coils
  are "mounted in a circle of practically full flywheel diameter".
- S157 (1922, OCR): the magnet-clamp screws are "on the rim of the flywheel", and the magnet
  heels are bolted further in.

Both readings agree with S001 pp.278-279, where two sets of 16 holes are drilled in the face.
Taken together, the magnets and clamps very probably do not stand out past the rim, so the
outside diameter is the same with or without them. The weakness is that both sources describe
this in words; neither gives a dimension. Confidence: medium (1922 is a later build; 1913 is
OCR only).

**Flywheel weight.**

- Bare finished wheel: 35 lb; rough casting: 41 lb. This is S001 p.277 (leaf 300), already in
  the tables and re-read on the page image in this run. High confidence.
- With magnets: no weight found.

**Magnet thickness.** 5/8 in for 1909-14 sets. Source: the Lang's catalogue (S134 note), a
modern dealer source. Medium confidence.

**Magnet bolt circle.** No printed figure found.

- The only geometry is the S135 partial drawing: 16 holes 22°30' apart and a "13 1/8 DIA"
  callout. The earlier run scaled the outer hole circle to about 14 in.
- A rough check in this run: the drawing's printed "1 5/8 R." dimension gives about the same
  scale as the "13 1/8 DIA" callout. The agreement is within about 5 %, from a single reading
  by eye, with the centre estimated at the cropped edge.
- This supports the scale the earlier run used. It does not give the outside diameter. Low
  confidence.

**Spacing of units on carriers or rails.** No source gives one.

## Not settled; what would settle it

1. Boggess 1996 (S158). The Vintage Ford back issue is held by the MTFCA and is copyrighted;
   cite only.
2. The full T-701 or 3269 drawing, by request to the Benson Ford Research Center (the S135
   credit).
3. Measuring a surviving 1911-19 non-starter flywheel (3269C) with a tape. A club member or a
   museum could do this; it is the cheapest certain answer.
4. A full-text search of HathiTrust for Horseless Age 1908-1914, which this run did not reach.

## Rights

- S156 and S157 are US publications from before 1929, so public domain. No images were saved
  from them in this run.
- S134 and S158 are copyrighted. They are cited only.
- Nothing was copied at length.
