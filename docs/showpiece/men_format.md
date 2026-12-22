# Runtime format of the men, and whether it scales

Written before building (paper numbers); section 5 holds what the prototype measured.

## 1. Need

About 600 men in the 1913 hall, about 150 in view within 25 m. Men's budget on the high tier (M2,
1440p): 3.5 ms GPU with shadows, 25 MB download. Playback at any rate, clip blending, hands that can
be moved to a target, correct motion vectors.

## 2. Why not a plain vertex animation texture

One outfit has about 8,500 cloth vertices near the camera. Position and normal at 30 fps for three
4-second clips: 8,500 x 360 x 10 B = 31 MB for one outfit. Twelve outfits and twelve clips are about
1.5 GB. A plain VAT does not close, and it cannot be blended or bent towards a target.

## 3. Chosen format: skinned base plus a small residual basis ("SRB")

The simulated cloth position is pulled back through the inverse of ordinary bone skinning into the
rest pose. What remains (folds, swing, lag, sag) is small and strongly correlated in time, so a few
principal components carry it:

    p(v, t) = Skin( rest(v) + sum_k w_k(t) * B_k(v) ),  k = 1..K
    n(v, t) = normalize( SkinRot( n0(v) + sum_k w_k(t) * N_k(v) ) ),  same for ambient occlusion

- Per vertex: 26 B static; per component 8 B (dx dy dz ao, nx ny nz spare, 8 bit each, one scale per component).
- Per clip frame: 54 bones (rotation and translation) plus K weights: about 1.2 kB. A 4 s clip: 145 kB raw.
- Clip blending and hand targets act on bones and weights, before skinning. The fold pattern follows.
- Motion vectors: the previous frame's bones and weights go through the same basis values, so the
  second position costs arithmetic but no second fetch.
- Bone palettes and weights are resolved on the CPU for visible men only (about 200 x 54 bones, below
  1 ms) and uploaded; that also works on WebGL2 through a data texture.
- LODs are index lists over one vertex set (simplification keeps original vertices), so a LOD costs
  only its indices, and far LODs read fewer components (24 / 16 / 6 / 0).

## 4. The numbers on paper

**Triangles, 1913 worst view**

| Range | Men in view | Triangles each | Total |
|---|---|---|---|
| 0 to 4.5 m | 8 | 30,000 | 240,000 |
| 4.5 to 10 m | 30 | 9,000 | 270,000 |
| 10 to 25 m | 112 | 2,500 | 280,000 |
| over 25 m | 270 (0.6 of 450) | 600 | 160,000 |
| Sun shadow, one LOD lower, about 1.6 cascades | | | 350,000 |
| **All** | | | **1.3 M** |

At 1.0 to 1.5 M simple triangles per millisecond on an M2 this is about 1.1 ms. Basis reads: about
270,000 vertices x 192 B = 52 MB per frame, about 0.5 ms at 100 GB/s. Fragments: 150 men cover
about 12 % of a 1440p frame, about 0.45 M pixels x 1.5 overdraw, about 1.2 ms. Sum about 2.8 ms of 3.5.

**Download for the full crowd**

| Item | Count | Each | Sum |
|---|---|---|---|
| Outfit on a build (mesh, K = 24 basis, 60 % after compression) | 12 | 1.15 MB | 13.8 MB |
| Head mesh and maps (1k colour, 1k normal, WebP) | 16 | 0.35 MB | 5.6 MB |
| Outfit maps (dirt, wear, seams, fold normal) | 12 | 0.15 MB | 1.8 MB |
| Fabric tiles, hands, boots, hair, caps | | | 2.5 MB |
| Clips (bones and weights) | 14 | 0.08 MB | 1.1 MB |
| **All** | | | **24.8 MB** |

It closes, without reserve. Levers if it does not: K = 16 (-4 MB), 10 outfits (-2.3 MB).
Variety: 12 outfits x 16 heads x headwear x 6 tints x dirt seed, scale 0.95 to 1.05.
