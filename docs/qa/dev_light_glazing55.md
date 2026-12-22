# Blind development critique, glazing55 (V1 to V9)

Critic: independent blind critic (Opus 5.5). Date: 22 Dec 2026.
Method: D222 as tightened by D229 r4, as relayed in the task brief. I viewed each image on its own, one per Read. I made no composites, difference images or flicker pairs. I used numeric per-cell X/Y differences (10 x 8 grid, grey channel, every 2nd pixel) only to decide where to crop. I never viewed those numbers as an image. Crops are in `/private/tmp/claude-501/s/702063390616/scratchpad/g55_crops/`.
I did not read status.md, decisions after D216, other dev_* files, key folders, renders/dev, worktrees or git history.

## Byte-level facts (md5)

- **V3_X and V3_Y are byte-identical. V3 is the control.**
- V9_X is also byte-identical to V3_X and V3_Y, so V9 shares V3's camera. V9_Y is a different file.
- Every other pair differs. In three of them the difference is below what I can see: V1, V8 and V9 have under 0.06% of pixels differing by more than 8 grey levels, and their per-cell mean difference is 1.5 levels or less.
- Pairs with measurable differences:
  - V4: 8.7% of pixels; X's mean brightness is 37.1 and Y's is 34.3, with most of the difference in the roof glazing.
  - V5: 2.3%, in the far background band.
  - V2: 0.85%, Y slightly brighter overall.
  - V6: 0.75%, roof glazing band only.
  - V7: 0.12%, small and spread out.

## Per-view scores (1 to 5; G geometry, M materials/wear, L lighting/atmosphere, P people, Pr props/clutter, Pe period)

| View | Img | G | M | L | P | Pr | Pe | Mean | Preference (confidence) |
|---|---|---|---|---|---|---|---|---|---|
| V1 | X | 3 | 2.5 | 2 | 2 | 3 | 3 | 2.58 | none (50%) |
| V1 | Y | 3 | 2.5 | 2 | 2 | 3 | 3 | 2.58 | |
| V2 | X | 3 | 3 | 2.5 | 2.5 | 3 | 3 | 2.83 | none (52%; if forced, Y) |
| V2 | Y | 3 | 3 | 2.5 | 2.5 | 3 | 3 | 2.83 | |
| V3 | X | 3 | 2.5 | 2 | 2 | 2.5 | 3 | 2.50 | none: control, identical (100% identical) |
| V3 | Y | 3 | 2.5 | 2 | 2 | 2.5 | 3 | 2.50 | |
| V4 | X | 3 | 2.5 | 2.5 | 1.5 | 3 | 3 | 2.58 | Y (60%) |
| V4 | Y | 3 | 3 | 2.5 | 1.5 | 3 | 3 | 2.67 | |
| V5 | X | 3.5 | 3 | 3 | 2.5 | 3.5 | 3.5 | 3.17 | none (52%; if forced, Y) |
| V5 | Y | 3.5 | 3 | 3 | 2.5 | 3.5 | 3.5 | 3.17 | |
| V6 | X | 3 | 2.5 | 2 | 2 | 3 | 3 | 2.58 | Y (58%) |
| V6 | Y | 3 | 3 | 2 | 2 | 3 | 3 | 2.67 | |
| V7 | X | 3.5 | 3 | 3.5 | 2.5 | 3.5 | 3 | 3.17 | none (50%) |
| V7 | Y | 3.5 | 3 | 3.5 | 2.5 | 3.5 | 3 | 3.17 | |
| V8 | X | 3 | 2.5 | 2 | 2 | 3 | 3 | 2.58 | none (50%) |
| V8 | Y | 3 | 2.5 | 2 | 2 | 3 | 3 | 2.58 | |
| V9 | X | 3 | 2.5 | 2 | 2 | 2.5 | 3 | 2.50 | none (50%) |
| V9 | Y | 3 | 2.5 | 2 | 2 | 2.5 | 3 | 2.50 | |

Mean over all 18 images: 2.72. Every image is below 3.5.

### What decided each view

- **V1:** I could not tell X and Y apart, either in the whole frame or in a crop of the top band where the numbers showed the largest difference.
- **V2:** Y is very slightly brighter on the worker's shirt and the left floor. This does not change any sub-score. Both images are soft over the whole frame.
- **V3:** This is the control. The files are byte-identical.
- **V4:** The roof glazing differs. X has uniform pale panes, so the glass reads as blank. Y has tone varying from pane to pane, so the glass reads as weathered. Y's interior is darker, which costs it a little legibility. On balance the glazing decided it, which is why my confidence is low.
- **V5:** The only difference is in the far background band, where Y is slightly brighter or hazier. I could not see it as a quality difference.
- **V6:** The same glazing difference as V4, confined to the roof band. Y's panes vary in tone and X's are flat.
- **V7:** I could not tell X and Y apart, including in a crop of the top-right roof.
- **V8:** I could not tell X and Y apart.
- **V9:** The difference is under the scalloped "curtain" hem at the top left, where Y is marginally darker. I could not see it at full size or in a 2x crop.

## Overall counts

- Prefer X: 0
- Prefer Y: 2 (V4 at 60%, V6 at 58%)
- No preference: 7 (V1, V2, V3, V5, V7, V8, V9). Two of these lean slightly towards Y if forced: V2 and V5, both at 52%.
- Control: V3 is a byte-identical pair. I spotted it from the hashes. By eye I would also have called it identical.
- Near-identical pairs that are not byte controls: V1, V8 and V9 are visually indistinguishable. V7 is too, by eye.

Because X and Y are randomised per view, these counts say nothing about which build is which. In V4 and V6, the image with weathered-looking glazing happens to be Y.

## Faults (in either build; named only)

1. **People look like mannequins.** Faces are doll-like with glassy, staring eyes (V4 front row, V7 front row). Hands are oversized, pale and claw-like (V4).
2. **Hair is a smooth helmet.** It is a flat blob with a hard edge at the nape and ears (V1, V6 and V8 foreground figures).
3. **Shirts are flat white** with no fold shading, and they read as glowing or plaster (V1, V6 and V8 foreground). The collar and neck seams on the V1 foreground figure are jagged.
4. **Figures interpenetrate their neighbours** (V4 front row, V7 back row arms). Poses are stiff and repeated. One hand in V7 floats in a gesture at the centre, not touching any work.
5. **Caps are puffed and oversized,** shaped like berets (V7 front row).
6. **The upper wall or window band reads as a hanging cloth curtain** with a scalloped hem (V3/V9 along the full width, V8 top left).
7. **Distant lamp shades turn into pale, cloud-like blobs** at the far end (V5).
8. **Skylight glazing:** in one build the panes are a uniform flat tone (V4 X, V6 X). In the other, the variation between panes follows a regular, repeating band within each pane, which looks procedural (V4 Y).
9. **Most views are very low-key.** Floors, benches and machinery are crushed to near black, with large dead areas (V1 right half, V2, V3/V9, V8). The interiors read as if lit at night.
10. **V2 is blurred across the whole frame,** including the main subject. It reads as defocus, not lens softness.
11. **The photo-print treatment is inconsistent across views.** V7 is much crisper and brighter than the other eight.
12. **V8 has a hard, human-shaped shadow** on the floor at bottom left. The foreground head has no features.
13. **Bin contents look like scattered confetti chips** (V7). The magneto plates in V7 are pristine, with no wear.
14. **Large pulleys hang at the top edge of V3/V9** with no visible belt or shaft connection. I am not certain of this, because the area is dark.

## Would any image pass as a period photograph on its own?

No. V7 comes closest in lighting and density, and V5 comes closest in spatial depth. In both, the faces, hands and costume shapes give the render away within seconds. The very dark views (V1, V3/V9, V8) also fail on lighting.

## What I could not judge

- In V1, V7, V8 and V9 I cannot say what the build difference is. It is below what I can see, even in crops of the regions the numbers pointed to. In V2 and V5 I can see a difference in brightness only, not in quality.
- I did not open V3_Y or V9_X as separate Reads, because their md5 matches V3_X, which I viewed. I made crops of the top band of V8 but did not view them, because its largest per-cell difference was 0.4 grey levels.
- I cannot tell which build is "new", and I cannot judge historical accuracy of the glazing without references. The brief forbids both.
- Token use for this run: roughly 70k tokens, mostly image reads.

## Lead's addendum (key, written after the critic's report)

Key per view (X/Y randomised per view): V1 R111 X=branch; V2 R002 X=branch; V3 control (R003 main twice, found identical); V4 R108 X=branch; V5 R004 Y=branch; V6 R112 Y=branch; V7 R001 Y=branch; V8 R110 Y=branch; V9 R003 Y=branch.
Decoded: branch preferred in 1 view (R112, 58 %), main in 1 (R108, 60 %), no preference in 6. Branch mean 2.76, main mean 2.76 over the 8 contrast views: difference 0.00. Within ±0.2: no rubric progress claimed.
