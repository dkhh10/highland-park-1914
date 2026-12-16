# Crowd pass r32: posture, caps, faces, work dress (QA round 17 people tells)

Branch `crowd-r32` from `main` fa695bc7. Renders under `renders/dev/crowd/r32/` (left `main`, right branch;
photo1914, t 1800 s, seed 1, 1600 px, high tier, frozen render as `scorer/ui/render.ts`). Nothing under `sim/`
or `scorer/` changed. All values below are measured on this branch unless marked estimate.

## a. Per-man posture (stanceVary.ts, char_stance.py)

Appended per-man terms (seeded from the id, keys 16 to 22; no earlier draw changes), all **estimates**:

| Term | Range | Reasoning |
|---|---|---|
| Lean at the lower spine | -4 to +8 deg (on top of the existing +-4 at spine1) | Men of different stature at one fixed bench height reach the same work point with trunks differing by about 10 to 20 deg. Skewed forward: stooping is commoner than leaning back from the work |
| Shoulder (clavicle elevation) | common -4 to +6 deg, plus +-3 deg per side | Hunched at fine work against dropped and relaxed; one shoulder higher. About 1 to 2 cm at the shoulder joint |
| Head nod / tilt | +-7 / +-6 deg (was +-4 / +-4) | Heads at the bench range from looking down the line to chin on chest. Plates not measurable (D163) |
| Weight shift (sway) | pelvis roll +-0.6 to 1.6 deg, period 7 to 15 s, own phase | Weight shifts from foot to foot every few seconds. Driven by simulated time, so a paused frame stays deterministic |

The hands keep the clip's transforms through the existing arm IK, and the feet keep theirs through the leg IK.
The trunk scale `k` is shared with the existing reach rule.
- `check_men_work`: near 0 of 70 failing, far 0 of 60.
- `check_men_work --varied` (now samples a different sway phase at each clip time): near 0 of 70, far 0 of 60.
  The largest hand, finger or prop joint displacement is 0.00 mm. The head moves up to 85 mm (main: 69 mm).
- Trunk scale used (new readout): full in 855 of 1170 man-samples, reduced in 98, zero in 217. Main gives
  858 / 95 / 217. The 217 zero cases already exist on main: those men get no variation at those clip times
  (wrists at full reach).
- That check covers the background men only. The magneto-row men are simulated workers. For them, hands are
  exact by construction (the unit test runs four times, including t 1800 s) and was not checked geometrically.
- The Python twin follows the same rules (parameter test in `stanceVary.test.ts`). The man-against-man crowding
  measure (`check_workers.py --crowding`, Blender) was **not run**, so the crowding figure for the new ranges is
  not known.

## b. Caps

Crowd r31 varied crown height, bulge and peak per man. At R108 and R001 the near caps still read as one broad
crown. Added in this pass: a **crown slump**, forward over the peak (0 to 22 mm, more on full crowns) and to one
side (+-12 mm). Both are estimates.
- The slump is radial and outward only. The leading side bulges and the trailing side keeps its place. A first
  version that translated the crown let the head through on 16 mesh/piece pairs, so it was replaced.
- The values travel in the piece texel's `.r`, coded as 1 + code/256. No texture load is added.
- `check_cap_shape`, which now covers the slump extremes: OK.

## c. Faces

The values travel in the body piece texel's `.b`/`.a`, from the same load as the face tile. No new texture and no
varying is added. All ranges are estimates:
- **Relief:** the shared head normal map is scaled 1.0 to 1.8 per man.
- **Weathering:** the albedo tile's own modulation is scaled 1 to 1.5 times. The brow/stubble hair mix runs
  0.85 to 1.3, and the skin roughness is offset by -0.06 to +0.10.
- **Ruddy:** the red channel only of the skin colour is scaled 0.94 to 1.06. The plate tone stays put, so the
  skin-contrast rules keep their margins. `check_worker_variant`: all OK.

The MakeHuman CC0 data was not re-read. The existing skin tiles were already baked from it. Seen in
`R001_A_faces_3x.jpg` and `R108_A_faces_3x.jpg`: deeper eye sockets, nose and cheek modelling on the near faces.
Faces are still evenly lit by the flash; this pass does not touch lighting.

## d. Work dress

The population is every man of the magneto shop per state: the simulated workers at t 1800 s (seed 1) plus the
background men of that state. That gives A 141 (29 + 112) and B 141 (14 + 127). The tool is
`world/tools/dress_shares.ts`. Plate shares are from `flash_practice_r18.md` §3.

| State | Category | main | branch | Plates |
|---|---|---|---|---|
| A | dark jacket (jacket, jacket_apron) | 74.5 % | 74.5 % | jackets/coats 8 to 14 of 17 (47 to 82 %) |
| A | shirt sleeves | 12.1 % | 12.1 % | 2 of 17 (12 %) |
| A | waistcoat | 11.3 % | 11.3 % | 1 of 17 |
| A | caps (flat + knit) | 86 % | 86 % | 14 of 16 heads |
| B | shirt sleeves (light or striped, no jacket or waistcoat) | 66.0 % | **55.3 %** | about half (15 of 31 = 48 %) |
| B | long pale apron | 18.4 % | **24.1 %** | a fifth to a quarter |
| B | dark jacket | 24.8 % | **32.6 %** | a fifth to a third |
| B | waistcoat | 6.4 % | 7.8 % | 2 of 31 |
| B | overalls | 2.8 % | 4.3 % | (R004, one man) |

State A was already inside the plate ranges and was not changed. For State B, only the per-state weights in
`char_style.py` and `char.worker.variants.json` changed:
shirt_braces 0.27, shirt_apron 0.22, jacket 0.30, jacket_apron 0.04, waistcoat_rolled 0.04, waistcoat_apron 0.03,
stripe_bib_apron 0.03, stripe_rolled 0.02, overalls 0.05. They were chosen on the realised shares of all 141 men,
never on a man or a view. `check_worker_variant` parity: OK.

**Conflict, not resolvable with the repository's garments.** Shirt sleeves stays at 55 %, above "about half".
- The plates also show 2 of 31 men in light long coats, a garment we do not have.
- The categories must sum to 100 %: half in shirt sleeves, at most a third in dark jackets and about 7 % in
  waistcoats leaves about 10 % that only a missing garment could fill.
- The plates' raw count of dark jackets plus dark tops is 12 of 31 (39 %), above the brief's "a third".
- I kept dark jackets at the top of the brief's band and left shirt sleeves high.

**Consequence in the scored views.** The pick is a cumulative hash over the outfit list, so new weights move
many men, not only the marginal ones. Near men whose outfit changes (from `who` records; the same men and clips
on both sides):

| View | Near men changed |
|---|---|
| R001 | 0 of 22 |
| R002 | 6 of 13 |
| R003 | 8 of 16 |
| R004 | 8 of 11 |
| R108 | 0 of 22 |
| R110 | 9 of 17 |
| R111 | 9 of 13 |
| R112 | 8 of 12 |

The nearest man at R111 and R112 (`bg.man.north_piston_bench.01`, shirt_apron) keeps his outfit. The full id
list is in `build/r32/outfit_changes.ts` output (not committed). Recomputed on main's and the branch's tables.

## e. W02 "rows sharing trunk and arms"

Diagnosis from `who` at W02 (`build/r32/after/who/W02_A_t1800.who.png`):
- The near row is seen from behind and obliquely at 0.4 to 0.5 m pitch (w9 to w16).
- Almost all wear State A dark jackets (74.5 % share) at tones within the +-22 % of `coatTone`.
- They work the same clip family (`fasten.brace.bolt.h27` variants), on bodies b1 and b5 alternating.

Each man's back covers his neighbour's trunk and arms, and the dark jackets merge into one mass. No geometry is
shared. Fixing it needs layout pitch (simulated spacing) or clip changes, or a wider coat-tone range picked for
this view, which would be tuning to a plate. **Not fixed.** This pass's lean and shoulder terms add some
separation.

## Budgets and checks (measured)

**Draw calls and triangles**
- Camera-pass draw calls are identical in all eight plates.
- `renderer.info` draw calls are identical except R108: 521 to 522, with triangles +1. That is a 1-triangle
  pass during exposure readbacks (28 to 40 readbacks), not crowd geometry.
- Triangles: State A plates are unchanged. In State B the camera pass gains +0.02 to +0.86 %: R003 +8,239,
  R002 +5,047, R110 -182. This comes from the outfit changes (jackets and aprons carry more triangles).
- Near-man triangles: maximum 7,106, against a lod0 budget of 13,500.

**Texture bytes:** unchanged. No texture file changed.

**First-view bytes** (the scorer's method, request list at world built, no frame timing):
- main 8,333,445 (184 requests). Branch 8,334,264 (184 requests): **+819 bytes**, all in `index.js`.
- In 2 of 3 branch runs (0 of 1 main runs), `char.worker.b1.glb` (2,328,531 bytes) arrived before world built.
  That gives 10,662,795. The content is identical, so this is a load race, not this change. The cause was not
  investigated.

**Pixel diff, main against branch** (grey, % of pixels changed / % changed by more than 10 grey levels):

| View | Changed | Changed by >10 grey |
|---|---|---|
| R001 | 30.0 % | 6.0 % |
| R002 | 9.7 % | 1.4 % |
| R003 | 72.1 % | 6.4 % |
| R004 | 51.6 % | 1.3 % |
| R108 | 12.3 % | 1.8 % |
| R110 | 77.8 % | 4.6 % |
| R111 | 18.8 % | 6.8 % |
| R112 | 20.3 % | 7.1 % |

The large low-level shares at R003, R004 and R110 are exposure re-keying on the changed men. The sim state hash
is the same in all eight.

**Checks run on the branch**
- `npm run typecheck`: 0.
- vitest: 909 passed, 4 skipped.
- `check:ui`: 13/13, 0 console errors, 0 of 3401 frames over 100 ms.
- `tour:hash`: `5e1760b2…`, `tour.json` untouched.
- `check_men_work` and `--varied`: 0 failing.
- `check_cap_shape`: OK.
- `check_worker_variant`: OK.

**Not run:** the Blender crowding measure, face registration (needs `base.obj` in the worktree), and any frame
timing (machine busy, as instructed).

## Not determined

- Whether the magneto rows now read as several cap families and postures to a blind critic. The changes are
  visible in the crops but modest.
- The crowding (man-against-man) figure with the new lean, shoulder and nod ranges.
- The load race of `char.worker.b1.glb` against world built.
- Light long coat: no garment, so State B shirt sleeves stays at 55 %.
