# Sources ledger (seed; the historian agent owns and extends this)

Each entry: id, title, author/publisher, year, rights status, where to get it,
what it is good for, confidence. Parameters in the sim reference these ids.

## Primary

- **S001 Arnold, H. L. and Faurote, F. L., "Ford Methods and the Ford Shops" (1915).**
  Public domain. The most detailed contemporary record of Highland Park: operations,
  times, staffing, diagrams and photographs. Main source for operation-level inputs.
  Check archive.org / HathiTrust for scans.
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
  in January 1914.
- **S013 History.com.** Magneto split into 29 operations; 20 to 13 to 5 minutes.
- **S014 Hounshell, D. A., "From the American System to Mass Production, 1800-1932"
  (1984).** Standard academic history with detailed Highland Park chapter. Copyrighted;
  cite, do not copy.
- **S015 Nevins, A., "Ford: The Times, the Man, the Company" (1954).** Copyright status
  to check.

## Known conflict to resolve first (D001)

"93 minutes" is described as time per car, as man-minutes, and as elapsed time; sources
also give 5 h 50 min, under 3 h, 2.3 h and "under 2 h" for different dates. 1,200 chassis
in 8 h on three lines implies roughly one finished chassis every 24 s plant-wide, so
"93 minutes" cannot be the interval between cars. Pin down which metric each number
measures, with dates, before any target goes into `scorer/targets.json`.
