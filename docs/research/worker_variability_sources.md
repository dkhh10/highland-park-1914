# Worker variability and allowances: outside sources for the chassis line (D010 d)

Author: historian agent, 2026-12-09.

**Purpose.** D010 (d) wants a spread and an allowance for the chassis worker parameters. Both must
come from published outside sources, chosen before the first chassis run. This file lists the
candidates and recommends one value for each. It writes nothing into `sim/params/`; the chief
architect decides.

**Rules followed.**
- No score, target, calibration result or chassis output was used. CAL-02 and CAL-03 bound values
  were seen in QA notes; they play no part in the reasoning below.
- Web requests contained only generic search terms.

## 0. How the sim uses the two parameters

Source: `sim/params/worker_performance.json` summary. This sets what a literature value has to be
converted into.

- **Spread.**
  - Each operation time is multiplied by r. r is drawn from a symmetric triangular distribution
    with minimum 1 - s, mode 1, maximum 1 + s.
  - Its standard deviation is s / sqrt(6), so the coefficient of variation is **CV = s / 2.449**,
    and conversely **s = 2.449 x CV**.
  - The largest CV this shape can express is 0.408 (s = 1).
  - The distribution is symmetric, while the literature finds work times positively skewed (see
    1.4). A symmetric triangle with the same CV understates long times somewhat. This is a model
    limitation for the sim engineer, not a source question.
- **Allowance share.**
  - After a job a worker owes job time x share / (1 - share). Over a busy day, allowance is `share`
    of paid time.
  - Work-study texts state allowances as a percentage **added to basic (normal) time**, here p.
  - So share/(1 - share) = p, that is **share = p / (1 + p)**.

## 1. Natural variability of manual operation times (coefficient of variation)

| # | Source | Value | What it measures | Applicability to Highland Park 1914 | Rights / verification |
|---|---|---|---|---|---|
| 1.1 | Mason, S. et al. (2005), "Improving the design process for factories: modeling human performance variation", *Journal of Manufacturing Systems* (Elsevier, pii S0278612505800068). Author's copy: Aston eprint 17223, `publications.aston.ac.uk/id/eprint/17223/1/Modelling_human_performance_variation.pdf`, Table 2 and text after it | **Table 2** compiles the CVs that line-design studies assumed from 1955 to 1996: Conrad and Hille 1955 0.18-0.32; Kala and Hitchings 1973 0.00-0.24; Slack and Wild 1980 0.25-0.32; Knott and Sury 1987 0.22-0.57; Chow 1987 0.22-0.47; Dar-El and Mazer 1989 0.00-0.30; Liu et al. 1996 0.20-0.60; two studies 0.00-1.00. **Own measurement:** ten operations on a modern car assembly line gave CV **0.31-0.63**, described as including "some evidence of trends in performance over time". | Table 2 is a survey of assumed and measured values. The 0.31-0.63 is measured on a modern moving automotive line, with no allowance or disruption separation stated in the abstract text read. | Copyrighted; cited and paraphrased. Read in the author's PDF (text extraction), 2026-12-09. Page numbers of the journal version not checked. |
| 1.2 | Liu et al. (1996), as quoted in 1.1 | Quoted: CV "in the order of 0.3 and over are not common occurrence in the real world". | A modelling paper's judgement, not a measurement. | Supports the low end. | Second-hand quote, not read in the original. |
| 1.3 | Knott, K. and Sury, R. J. (1987), "A study of work-time distributions on unpaced tasks", *IIE Transactions* 19(1), March, 50-55 | 0.22-0.57 (as tabulated in 1.1). Also: no lognormal, gamma or beta fit passed a chi-square test (quoted in 1.1). | Measured work-time distributions on **unpaced** tasks. | Unpaced work resembles the 1913 stationary chassis gangs (State A). Paced chain lines are known to compress variation (Dudley 1960, cited in 1.1 as ref. 31; not read). | Original not read. |
| 1.4 | Dudley, N. A. (1963), "Work-time distributions", *Int. J. Production Research* 2(2), 137-144; and the Springer chapter "Work-Time Distributions and Motion-Time Patterns" (doi 10.1007/978-1-349-00551-2_5) | Abstract and search snippet only: "In every case, the resultant frequency distribution of operation times recorded throughout the day was positively skewed." No CV value read. | Experienced and trainee operators, paced and unpaced repetitive tasks. | Shape evidence, not magnitude. | Original not read; snippet only. |
| 1.5 | Öner Közen, M. (thesis, d-nb.info/1137323507) | "The task time coefficient of variation (CVtask) is 0.2 for all products" (search snippet). | A modelling assumption. | Weak; it shows 0.2 is a conventional choice. | Snippet only. |

**Not found:** a CV measured on 1910s work. Taylor's *Shop Management* (1903, public domain, read
in archive.org full text `TaylorShopManagementGood`) gives no variability figure.

## 2. Personal and fatigue allowances

| # | Source | Value | Applicability | Rights / verification |
|---|---|---|---|---|
| 2.1 | ILO, *Introduction to Work Study* (ed. G. Kanawaty), 4th (revised) ed., Geneva 1992, chapter on allowances (source **S155**) | Personal needs: the book gives a **range of 5 to 7 %** "applied by many enterprises", with **no split by sex** in this edition. Basic fatigue: a constant, "a common figure" **4 % of basic time**, adequate for seated light work in good conditions. So the constant allowance is **9 to 11 %** of basic time. Variable allowances come on top. The book's own worked example uses 5 % personal needs. Standing 2 % is not in the passages read. | Intended for any manual work under good conditions. The constant part applies to every job; the variable part needs job-specific judgement. Standing line work is slightly heavier than the seated light work the 4 % is written for. | Copyrighted (ILO); cited and paraphrased. **Verified 2026-12-09** in the archive.org search-inside text of the lending copy `introductiontowo0000unse_t8e5`, leaf 352 (printed page about 332, inferred from the index entry "relaxation allowances 331-333"; page image not seen) and leaves 396-397 (worked example). The "5 % men / 7 % women" reading in earlier notes came from secondary reproductions and may reflect an earlier edition; it is not in the 4th edition passage. |
| 2.2 | Freivalds, A. and Niebel, B., *Niebel's Methods, Standards, and Work Design* (McGraw-Hill, various editions) | Reproduces the ILO recommended allowances as a table (a homework-site snippet calls it "Table 11.9 ILO Recommended Allowances", with constant personal and basic fatigue allowances). | Same values as 2.1; textbook standard in US industrial engineering. | Copyrighted; not read; edition and table number unverified. |
| 2.3 | Barnes, R. M., *Motion and Time Study* | Commonly cited personal allowance of about 5 % for light work. | Same order as 2.1. | **Not verified in this run, do not cite** until it is read. |
| 2.4 | Taylor, F. W., *Shop Management* (1903; reissued 1911), pp.48-49 of the archive.org edition | No general percentage. Taylor writes that "the most difficult elements to time and decide upon ... are the percentage of the day required for rest, and the time to allow for accidental or unavoidable delays", and later tells the time student to sum unit times "allowing the proper per cent. of rest" (p.166). | Period-correct; shows Taylor set rest per job and gave no general rule. | Public domain. Read in the djvu text, not the page image. |
| 2.5 | Taylor, *The Principles of Scientific Management* (1911), ch. 2 | Pig-iron handlers carrying 92-lb pigs were under load about 42 % of the day and resting 58 %. For a half-pig of 46 lb, 58 % under load and 42 % rest. | Very heavy carrying; not applicable to chassis assembly (light to medium bench and line work). Listed only to exclude it. | Public domain; snippet of the marxists.org transcription. |
| 2.6 | S001 (Arnold and Faurote 1915), whole OCR searched for fatigue, rest, rest period, allowance, stop-watch, time study | No allowance figure. p.106 (leaf 129): a foreman's stop-watch study of the piston-and-rod work found "4 hours out of the 9-hour day were spent in walking" (a reason for the 1914 re-arrangement, not an allowance). Fatigue and rest otherwise appear only in a safety context near p.419. | Confirms no Ford allowance practice is printed for 1913-14. | Public domain. Quote from the OCR, consistent with the page read in this run's photo work; the sentence itself not re-read on the image. |

**Not found:** any allowance figure from Ford or Highland Park in 1913-14. S001 was searched on
2026-12-09 (2.6). Gilbreth, Barth and Merrick were not searched in this run; Taylor (2.4, 2.5) gives
no general number. The ILO book also notes rest pauses of 10-15 minutes mid-morning and
mid-afternoon as common practice (leaf 353, paraphrased); no such pause is documented for
Highland Park in 1913-14.

## 3. Recommendations (reasons do not refer to any fit)

**Variability: CV = 0.20, so `spread` s = 0.49. Report a sensitivity at CV 0.10 and 0.30
(s = 0.24 and 0.73).**
- 0.20 lies at or near the lower edge of most ranges in Table 2 of 1.1 (0.18-0.32, 0.22-0.57,
  0.25-0.32, 0.22-0.47, 0.20-0.60). It also matches the conventional modelling choice (1.5) and
  Liu et al.'s judgement that 0.3 and above is uncommon (1.2).
- Chassis operations are long: many elements per cycle, so random element errors partly average
  out. Experienced men on a paced line also show less variation than on unpaced tasks (Dudley
  1960, cited in 1.1). Both point to the low end rather than the 0.31-0.63 measured on a modern
  line, which included performance trends.
- I chose the low end, not the median, because the sim's pace factor is fixed at 1.0 (D010 d).
  Variability should represent cycle-to-cycle scatter only, not between-worker or learning
  differences.
- Caveat: for the unpaced 1913 State A gangs, Knott and Sury's unpaced range (0.22-0.57) would
  argue for a higher value. Using one value for both states is simpler and follows the D003 (d)
  rule that worker parameters are generic.

**Allowance: ILO constant allowance at the low end, 9 % of basic time (personal 5 % plus basic
fatigue 4 %, S155), so `allowance.share` = 0.09 / 1.09 = 0.083. Sensitivity at 11 % (top of
the ILO personal range, share 0.099) and 0 %. Confidence: medium for the ILO figures as a
modern standard; low for their fit to 1914 practice (no period figure exists).**
- The ILO constant allowance is the international work-study standard and is meant to apply to
  all manual work regardless of job.
- The chassis operation times are estimates of normal (basic) time, so the standard practice is
  to add exactly this allowance.
- Variable allowances need job-by-job judgement that the project has no evidence for. Leaving
  them out keeps the value conservative and blind.
- The low end of the personal range (5 %) matches the book's own worked example; the high end
  (7 %) is the sensitivity case. (Earlier notes read 7 % as a women's figure; the 4th edition
  text does not say so.)
- Taylor (2.4) gives no general number, so there is no period-correct alternative.
- **Condition met 2026-12-09:** the percentages were read in the ILO 4th edition text (S155 in
  `docs/sources.md`). The printed page number (about 332) is inferred and should be checked on the
  page image if the lending copy can be borrowed.

## 4. Open points

- 2.1 verified on the 4th edition text (2026-12-09); printed page inferred. Whether the 1969 and
  1979 editions split personal needs by sex is not checked.
- Gilbreth, Barth and Merrick (pre-1920 allowance practice) not searched.
- Read Knott and Sury (1987) and Dudley (1963) in the original if the library route is available.
  They would supply measured CVs and skew.
- Sim engineer: a positively skewed variability distribution, such as a lognormal with the same
  CV, would match 1.3 and 1.4 better than the symmetric triangle.
