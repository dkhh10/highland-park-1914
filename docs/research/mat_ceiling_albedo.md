# Materials: the R004 ceiling's "albedo 1.27x the path trace"

Branch `mat-ceiling-albedo` (from main 86b824e3). Lighting and materials agent. Question (D180 item 4): light pass
35d measured the runtime's effective albedo on the R004 ceiling at 0.142 (main 0.152) against 0.112 in the Cycles
path trace of our own scene, about 1.27x. Where does the factor come from, and is it a bug?

**Answer: not a material bug, and nothing in the runtime or the bake needs to change.** With the same weights on
both sides, the runtime's ceiling albedo equals the path trace's albedo: main 1.000, 35d 0.976 at R004, 35d 1.013
at R111. The 1.27 comes from the measurement, in three parts:

1. **Cycles' Diffuse Color pass carries the camera ray's haze transmittance.** 35d took it as the albedo, so the
   path-trace "albedo" is albedo x T. On the R004 ceiling the light-weighted T is 0.88.
2. **The runtime capture includes the haze; the path-trace side of the ratio does not.** The runtime frame was taken
   with haze and GTAO on (`bare_f0_nospec`), so it holds the in-scattered light and the attenuation: x1.110 on the
   R004 ceiling. The path trace keeps its in-scatter in the Volume passes, which the ratio left out.
3. **Edge pixels with blended debug codes.** The baked-light debug image is log-coded. MSAA blends the codes at
   edges. 35d accepted pixels with b > 127, i.e. pixels where 2 or 3 of the 4 samples are on a lightmapped surface,
   and those decode to a wrong L. Using only fully covered pixels moves 35d's 1.267 to 1.164 (main: 1.36 to 1.24).

Like for like (runtime surface plus haze against path-trace Diffuse plus Volume), the R004 ceiling with 35d's
lightmap is **0.97 of the path trace**. So once 35e's correct lightmap lands, no albedo excess will show there.

## 1. What the shader does (D167: shader read)

The final diffuse colour of a slot material (`world/src/lit/lit.ts`, `fromSlot`), in order:

```ts
let albedo: N = texture(t.albedo, uvT).rgb.mul(vec3(...r.tint));            // sRGB texture (srgb: kind === "albedo")
const occ = pow(float(1).sub(bakedAO).clamp(0, 1), G.aoGrime.power);
albedo = albedo.mul(float(1).sub(occ.mul(G.aoGrime.darken)));                // AO grime from the lightmap alpha
albedo = mix(albedo, albedo.mul(vec3(0.35, 0.3, 0.25)), splash);             // splash (0 at ceiling height)
albedo = albedo.mul(vec3(...SO.tint)).mul(mix(float(SO.factorVertical), float(SO.factorHorizontal), horiz)); // soiling
if (!SO?.replacesHeightSoot) albedo = mix(albedo, albedo.mul(0.25), smoothstep(G.heightGrime.sootFrom_m, G.heightGrime.sootTo_m, h).mul(G.heightGrime.sootDarken));
albedo = albedo.mul(macro.r.mul(2).sub(1).mul(MACRO.amplitude).add(1));     // macro, both octaves
const cavF = orm.r.mul(0.5).add(0.5);
albedo = albedo.mul(cavF);                                                   // cavity
m.colorNode = mix(albedo, vec3(1), this.uDebugWhite);
```

The light (instanced env assets; `BakedMaterial.setupLightMap`) and three r187's indirect diffuse:

```ts
m.bakedIrradiance = mix(probe, d.L, on).mul(Math.PI);                        // d.L = pow(t.rgb, 2.2) x range
const e = this.keyTerm ? max(this.bakedIrradiance.sub(this.keyTerm), vec3(0)) : this.bakedIrradiance;
return new THREE.IrradianceNode(e);
// three/src/nodes/functions/PhysicalLightingModel.js indirectDiffuse:
const diffuse = irradiance.mul( diffuseBRDF ).mul( singleScattering.add( multiScattering ).oneMinus() );
```

So the diffuse radiance is albedo x L x (1 - E_spec), with the key light's unshadowed share swapped for its shadowed
one. `world/blender/light_pass.py build_slot_material` builds the same chain in the same order (AO grime from the AO
node at `aoDistance_m`, the same soiling, macro and cavity). The Blender `image()` default is Non-Color for the
macro and ORM maps, sRGB for the albedo, which matches the runtime.

## 2. Candidates checked

| candidate | evidence | verdict |
|---|---|---|
| Texture means (ceiling slots: `mat.env.deck_paint`, `mat.env.steel_roof_light`, `mat.env.steel_dark`) | Linear Rec.709 mean of the shipped webp against the Blender png: 0.4004/0.4002, 0.3003/0.3003, 0.0500/0.0500. ORM.r (cavity) 0.9672/0.9680, 0.8842/0.8844, 0.8861/0.8871 | same |
| Colour space | albedo sRGB on both sides; macro, ORM and lightmap linear on both sides | same |
| D181 4x4 placeholders | normal and ORM maps only; every capture waited for `pendingTextures === 0` | not involved |
| Mip filtering | sRGB textures filter in linear. A gamma-space average would make the runtime darker, not brighter | not the direction |
| Specular-layer energy (Cycles Principled layering against three's `(1 - ss - ms)`) | Probe (`voltest.py`, plane with base 0.5 and roughness 0.85, normal view): Cycles Diffuse Color 0.4893 (E 0.021). three's DFG at the same roughness gives about 0.024 | same within 0.5 % |
| Key light outside its 6 m shadow box | `max(pi L, K cos)` against `pi L` on the R004 ceiling pixels: 1.006. Measured with the key switched off: D_0 nokey / D_0 = 0.976 | at most +2.5 %, not albedo |
| Runtime diffuse model as a whole | D_0 (haze and GTAO off) / (debug-7 albedo x debug-2 L) = **1.004** (main, clean pixels) | no extra light term |
| Colour-curve inversion (cmp34 `inv`) | debug 4 (albedo x L as emission through the post chain), inverted: / (A x L) = **1.022** | sound, within 2 % |
| **PT Diffuse Color = albedo x T_cam** | Probe: haze box of optical depth 0.48 (T 0.619) between camera and plane: Diffuse Color 0.4893 to 0.3017, ratio **0.617** | **method error** |
| **Haze in-scatter on the runtime side only** | D_haze+GTAO / D_0 = **1.110** on the R004 ceiling (main). PT (Diffuse + Volume) / Diffuse = 1.307 | **method error** |
| **MSAA edge pixels in the 35d mask** | b in {64, 128, 191} at edges (blended codes). With b == 255 only: 35d 1.267 to 1.164, main 1.36 to 1.24 | **method error** |

## 3. Numbers (R004 ceiling, path trace z > 3 m, clean pixels: 56,844 of 70,640 runtime samples)

Path trace: `light-pass35d:build/p35d/ptna2/pt_R004_day.npz` (640 px, 128 spp, not adaptive). Runtime, main: my
captures (`rtsplit.ts`, build/mca/rt_main, exposure held at 117.06). Runtime, 35d: that branch's captures
(`rt_d35`, `lmao_d35`). Ratios of sums. The albedo comparison weights both sides by the runtime's baked light L.

| quantity | main | 35d |
|---|---|---|
| 35d's quantity: sum D_haze / sum L (35d's own mask) | 0.152 | 0.142 |
| same, clean pixels | 0.1407 | 0.1320 |
| runtime albedo (debug 7) | 0.1262 | 0.1231 |
| PT Diffuse Color (albedo x T) | 0.1111 | 0.1115 |
| PT albedo = Diffuse Color / T (T_eff) | 0.1263 (0.880) | 0.1262 (0.884) |
| **runtime albedo / PT albedo** | **1.000** | **0.976** |
| runtime haze + GTAO factor D_haze / D_0 | 1.110 | (not captured; same shader) |
| runtime diffuse D_0 / (A x L) | 1.004 | |
| L / Lpt (clean) | 0.727 | 1.093 |
| ceiling radiance, runtime D_haze / PT (Diffuse + Volume) | 0.690 | **0.974** |
| same against PT Diffuse only (35d's "diffuse RT/PT") | 0.902 | 1.273 |

Chain on main: 1.000 (albedo) x 1.004 (diffuse model) x 1.110 (haze, GTAO) / 0.880 (T in the PT colour pass) =
1.266, against 1.266 measured. By distance, 35d's runtime-to-PT-colour ratio grows from 1.10 (under 12 m) to 1.42
(30 to 80 m), while the albedo ratio stays at 0.95 to 1.02 in every band. A haze effect grows with distance; a
material error would not.

R111 (35d captures): runtime albedo / PT albedo = 1.013 (bands 0.98 to 1.05; the band under 12 m has 0 % of the
light). R111's ceiling light is L / Lpt 0.53, an attribution question 35d already listed. It is not a material
question.

## 4. What I changed

No runtime, bake or material code. Both sides follow `world/materials/library.json` and agree on the albedo, so per
D082 nothing is tuned. No plates, so no plate pairs, because no view changes. No checks were run: no code changed,
and the scripts below are outside every tsconfig `include` and every test.

Committed for the record, under `renders/dev/mat/ceiling_albedo/scripts/`:
- `rtsplit.ts`: runtime captures at a camera with the exposure held: colour nospec with and without haze and GTAO,
  key off, white albedo, debug 4, 7, 2 and 5.
- `final.py`: the like-for-like split above (clean pixels, T-corrected PT albedo, Volume passes included).
- `voltest.py`: the Cycles probe (32 px, 64 spp, a plane and one volume box; peak 280 MB, a few seconds).

## 5. For whoever measures the ceiling next (35e and later)

- Compare runtime frames taken with haze on against path-trace **Combined minus Glossy**, i.e. Diffuse plus Volume
  (Combined / (Diffuse + Glossy + Volume) = 1.004 here), or take both without haze. Do not use Diffuse Color alone
  as albedo: with a volume in the scene it is albedo x T.
- Use only debug pixels with b == 255 (all MSAA samples on one kind of surface). The log code does not survive
  blending.
- With 35d's lightmap the R004 ceiling is already within 3 % of the path trace like for like. If 35e's lightmap
  matches the path trace (L / Lpt about 1), no ceiling excess is expected from the material side.

## 6. Uncertain or not done

- T is integrated analytically through `add_haze`'s two boxes (floor 0.003 below 8 ft, roof 0.008 from 8 to 20 ft),
  not read from Cycles. The probe proves the principle; the per-pixel T is a model of the scene's volume.
- The runtime haze profile (smoothstep 4 to 14 ft) differs from the path trace's (a step at 8 ft). That is a
  modelling difference inside the haze, not a material one, and I did not quantify it.
- For 35d I had no haze-off capture, so its 1.110 haze factor is taken from main (same shader; 35d changed only a
  diagnosis line in world.ts).
- Light-weighting changes the main albedo ratio: 1.000 weighted by the runtime's L, 0.911 weighted by Lpt. Main's
  lightmap error correlates with the surfaces (girders at 0.25 in 35d's attribution). With 35d's lightmap both
  weightings agree (0.976 and 0.986).
