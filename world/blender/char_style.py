"""Worker appearance tables and the worker-id -> appearance rule.

Pure Python (no bpy). The same tables are written to assets/char/char.worker.variants.json
and implemented in world/src/workerVariant.ts; tests compare the two.

Photo basis (docs/reference/photo_index.md): R001 (1913 magneto line: eight-piece flat caps,
one knitted cap, striped shirt under a white bib apron, dark waistcoat over a light long-sleeved
shirt, dark work jackets, one man with spectacles), R003 (1914: long light aprons over dark
trousers, light shirts with rolled sleeves, caps and bare heads), R053/R054 (1915-17 shift
change: flat caps, bowlers, boaters, white shirts, waistcoats, overalls). Colours are estimates
(the photographs are black and white); they are chosen as plausible dyed cotton, wool and canvas
of the period and are marked as such in the manifest.
"""

REGIONS_N = 16

SKIN = [  # estimate: range for a largely European-born workforce; darkest tones rare
    # 2026-12-10: redder and darker (frontend measurement: under the photo1914 orthochromatic
    # weights 0.06 R + 0.42 G + 0.52 B the lightest skin printed at 0.41, as grey as the light
    # shirts; orthochromatic plates darken skin). Now 0.33 at most, shirts 0.50 to 0.54.
    # 2026-12-10 crowd pass 7: the same print greys (0.30-0.33 under the orthochromatic weights) with
    # less chroma: the renders read salmon and orange beside the photographs' weathered faces
    # 2026-12-11 light pass 9 (D038 item 3, D039 item 5): blue lowered. Skin reflects little blue and
    # much red; the old tones had blue/red 0.41 (lightest) and printed as light as a mid shirt
    # under any blue-weighted plate response. Now blue/red about 0.37 (lightest) falling to 0.2-0.28
    # for darker tones, photopic luminance kept near the old values (0.34 to 0.06 linear).
    # ESTIMATE: the shape (low blue, high red) is general knowledge of skin colour; no source in
    # docs/sources.md gives the numbers (S162 is a citation only, contents unverified).
    # Before: ("#d2a58c", 3), ("#c99a80", 4), ("#bb8c72", 4), ("#a57a60", 3), ("#86603f", 1.2), ("#5e4130", 0.6)
    # 2026-12-12 light pass 10 (D043 item 3): refitted with plate FACES as the target under the
    # sourced response (S161, 40:1:0 blue:green:red), shirts held. Linear blue x 1.5 and green
    # x 1.5^0.5 (red kept), on the shared flash geometry (tools/flash_fit.ts, surfaces in
    # world/lighting/flash_fit_surfaces.json). Faces log2 render/plate at pan side 0 (x1 -> x1.5),
    # then at the chosen side -0.6 (x1.5 -> x2): R001 near +0.06 -> +0.21 | +0.23 -> +0.29, R001
    # mid -1.73 -> -1.27 | -1.24 -> -0.94, R108 near -0.86 -> -0.51 | -0.54 -> -0.31, R108 second
    # -1.45 -> -1.16 | -1.19 -> -0.97; hands R001 -0.21 -> +0.28 | +0.40 -> +0.65, R108 -0.36 ->
    # -0.03 | -0.05 -> +0.14. At side -0.6, x1.5 has the least rms over the fitted faces and hands
    # together (0.36 against 0.41 at x2); x2 also gives blue/red 0.73 for the lightest tone, outside what is plausible
    # for light skin. ESTIMATE: the bound (blue/red about 0.5 to 0.55 for light skin) is general
    # knowledge, not a ledger number; no figure here is taken from S162 (contents not read).
    # Before (pass 9): ("#c4947c", 3), ("#bb8b70", 4), ("#ad7f64", 4), ("#9a6f55", 3), ("#7e5838", 1.2), ("#5a3e2c", 0.6)
    ("#c4a295", 3), ("#bb9887", 4), ("#ad8b79", 4), ("#9a7a67", 3), ("#7e6145", 1.2), ("#5a4537", 0.6)]
HAIR = [("#1b1512", 4), ("#2d211a", 4), ("#46321f", 3), ("#6a4e34", 1.5), ("#8b857c", 1.2)]
# Crowd r09 (QA round 09, R112: "a bald, featureless pale head that reads as a mannequin"). The hair is a
# painted region of the scalp (no cards, no texture), so it reads as hair only by its tone against the skin.
# Under the plate response (world/src/photo1914.params.json orthochromaticResponse, S161: 0 / 0.024 / 0.976
# of linear R, G, B) the grey hair #8b857c prints 0.202 and the three lightest skins 0.193 to 0.302: a ratio
# of 0.95 to 1.49, so a bare head with that pairing prints as one smooth skin-toned dome (R112); #6a4e34 on
# the darkest skin is 1.10. Rule: a bareheaded man (headwear none) takes his hair from the palette entries
# whose plate tone differs from his skin's by at least BARE_HEAD_HAIR["minRatio"] (either way); capped men are
# unchanged (the cap covers the scalp). Same hash field, so only bareheaded men with a failing pairing change.
# minRatio 2 (one photographic stop): estimate, a visual rule, no source.
BARE_HEAD_HAIR = dict(minRatio=2.0, weightsFrom="world/src/photo1914.params.json orthochromaticResponse.weights_linearRGB")


def _plate_weights():
    import json
    import os
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "photo1914.params.json")
    return json.load(open(path))["orthochromaticResponse"]["weights_linearRGB"]


PLATE_W = _plate_weights()


def plate_tone(hexc):
    """Linear tone of an sRGB colour under the plate response (PLATE_W)."""
    return sum(w * c for w, c in zip(PLATE_W, hex_to_linear(hexc)))


# Crowd r09 (QA round 09, R003 fourth round: "the near shirt reads as a bare back"). The same cause for the
# shirt: under the plate response several shirt colours print within a factor 1.1-1.5 of the man's skin
# (#7d8a9c on the lightest skin 1.09, #7a7a76 on mid skins 0.94-1.32, #8f7f62 0.91, #c4bfb2 1.48), and with
# rolled sleeves and no folds the shirt then prints as one tone with his forearms and neck. Rule: a visible
# shirt (outfit shirt light or stripe; not under a jacket) is picked from the entries whose plate tone differs
# from his skin's by at least SHIRT_SKIN["minRatio"] (either way). minRatio 1.5: estimate, a visual rule, no
# source (2 would take every white shirt off the two lightest skins, which R003 contradicts).
# Crowd r10 (QA round 09 R003, again: "the back reads bare"): the near man w7 (skin #ad8b79, chambray #7d8a9c,
# ratio 1.71) still printed as one tone with his neck and arms from behind, the light anatomy relief of the
# shirt reading as a bare back. minRatio 1.5 -> 1.8: drops the shirt entries within 1.5-1.8 of the skin
# (#7d8a9c on #ad8b79, #7a7a76 on #c4a295, #8f7f62 on #ad8b79, #3a4250 on #9a7a67, #5b4636 on #7e6145,
# #4a4a48 on #5a4537) and keeps every white on every skin (lowest 1.83, #c4bfb2 on #bb9887). The stripes on
# the lightest skin (1.74, 1.54) stay by the all-if-none fallback (the stripe pattern itself parts them from
# the skin). Estimate, a visual rule, no source.
SHIRT_SKIN = dict(minRatio=1.8)
# Crowd r11 (D061 item 6: check_worker_variant raised to 1.8): the all-if-none fallback above still gave the
# stripe ground (#a8b2c0 1.74, #9ca7b6 1.54) to the lightest skin (#c4a295), 167 of 8,553 visible shirts under
# 1.8. Now a striped shirt with no stripe ground at 1.8 takes its ground from SHIRT_STRIPE_FALLBACK (the washed
# whites of SHIRT_LIGHT: a pinstripe on a white ground), filtered by the same rule. Estimate, a visual rule.
SHIRT_STRIPE_FALLBACK = "shirtLightWhites"
# Crowd r12 (coordinator, R112 B t 1800: "the man at the right of the bench reads as naked from neck to ankle
# in 1914 mode"; QA round 10 R003 "a back that reads as a bare torso"). The man is
# bg.man.far_piston_bench_north.05 (b3, overalls): skin #9a7a67 (plate 0.137), shirt #4a4a48 (0.065, ratio
# 2.11), bib #38404c (0.072, 1.91). Both pass the 1.8 shirt rule and still print in his skin's tone: a
# garment darker than the skin sits in the plate's toe, where the print compresses tone, so 2x in linear
# reads as one grey. Rule for every body-covering piece (shirt, trousers or denim, jacket, waistcoat, apron):
# a garment lighter than the skin prints at least COVER_SKIN["lighter"] lighter, a darker one at least
# COVER_SKIN["darker"] darker (plate tone, the weights of BARE_HEAD_HAIR). If no entry of the palette
# passes (the darkest skins under dark cloth, the lightest skins under canvas), the entry farthest from the
# skin is taken. Estimates, a visual rule, no source: lighter 1.8 is the accepted shirt rule (keeps every
# white shirt on every skin); darker 2.5 is the least that drops this man's shirt and bib.
COVER_SKIN = dict(lighter=1.8, darker=2.5)


def cover_palette(pal, skin):
    """Entries of a palette that print clear of the skin (COVER_SKIN); else the single farthest entry."""
    ts = plate_tone(skin)
    out = [(c, w) for c, w in pal
           if plate_tone(c) >= ts * COVER_SKIN["lighter"] or plate_tone(c) <= ts / COVER_SKIN["darker"]]
    if out:
        return out
    far = max(pal, key=lambda e: max(ts / plate_tone(e[0]), plate_tone(e[0]) / ts))
    return [far]


def contrast_palette(pal, skin, k):
    """Entries of a palette whose plate tone differs from the skin's by at least k (all of it if none does)."""
    ts = plate_tone(skin)
    out = [(c, w) for c, w in pal if max(ts / plate_tone(c), plate_tone(c) / ts) >= k]
    return out or pal


def hair_palette(skin, head):
    """Hair palette of a man: the full HAIR, or for a bare head the entries that print apart from his skin."""
    if head != "none":
        return HAIR
    return contrast_palette(HAIR, skin, BARE_HEAD_HAIR["minRatio"])
# Albedo: no cloth above about 0.5 linear luminance (the runtime clamps at the library whitewash,
# about 0.57; QA round 05: "white shirts blow out to pure white"); worn and washed cotton of a
# machine shop, not new linen. Grime on top comes per vertex (COLOR_0.a, char_mh_build._wear).
# 2026-12-10: brighter and slightly blue-grey, 0.50 to 0.54 under the orthochromatic weights (the
# photo1914 clamp ceiling is 0.552), so a shirt no longer prints as grey as skin
# 2026-12-10 crowd pass 7 (QA round 06: "shirts uniform and bright"; the plates show light shirts
# as light to mid greys, rarely near white, and darker work shirts among them): washed white,
# grey-white, faded chambray, dingy cream, grey work shirt, blue-grey chambray, dark grey flannel.
# The per-vertex soiling (char_mh_build._wear) darkens cuffs, collar and front on top.
# crowd pass 8 (owner: "the shipped palette is far too white"): the work-shirt palette from a count
# of the magneto plates (PLATE_COUNT below). Where a shirt is the outer layer it prints dark in about
# a third, mid in two fifths and light in a quarter of the men; near white is the exception.
# Orthochromatic plates see blue and green, not red: a light-printing shirt may be a mid blue
# chambray, a dark-printing one a brown or red-brown check as well as navy or black. The albedos are
# chosen so both readings stay plausible: dark navy, dark grey flannel and brown check; mid
# chambray, grey and khaki-tan; washed white and grey-white only in the light quarter.
# (palette key stays "shirtLight": world/src/workerVariant.ts reads it by that name)
# crowd r14 (coordinator after r13: "the brown shirt #5b4636 reads close to skin in colour mode"): in
# CIELAB its hue and chroma are the skins' (h 64 deg, C 14.6; the six skins h 47-69, C 14-22): it differs
# from every skin by 3.7 to 7.5 in chroma (a*, b*), so in colour it is a darker skin; delta E 1.3 against
# the darkest skin #5a4537. In linear luminance it passes the cover rule (2.5x darker) only on the four
# lighter skins (5.8, 5.1, 4.2, 3.2; 1.95 and 1.02 on the two darkest). Replaced by a dark red-brown
# (#4a3c3f: h 4 deg, C 6.7; chroma 11.6 to 20.0 from every skin, delta E 26 to 44 from the four
# lighter skins, luminance 4.3 to 7.9x darker than them). Still a dark brown work shirt; estimate.
# Crowd r34 (D194 ruling 3; QA round 19: the near men at R111/R112 and R003 print as the palest shapes). Checked as a
# distribution against a count of whole photographs of working floors (historian r34, docs/sources.md S001/S147
# addition "upper garments and shirt tones of working men"; no man matched to a view). Printed shirt tone of the
# shirt-sleeved men, S001 non-scored 1914 plates, 81 men: near-white 6 (7 %), light 51 (63 %), mid 6 (7 %), dark 18
# (22 %); with Ford Factory Facts 88 men: 11 / 61 / 7 / 20 %. The crowd's State B shirt-sleeved men (141 men of the
# magneto shop, 14 simulated at t 1800 s, seed 1, plus the background; classes in plate tone: near-white at or above
# the lightest apron canvas, 0.50; light at least 1.5x the man's skin; mid within 1.5x; dark at most 1/1.5) were
# near-white 27 of 78 (35 %), light 24 (31 %), mid 0, dark 27 (35 %): the pale share was right (66 % against 70 %),
# but within it the paper-white washed shirts were about four times too common, because the skin rule (SHIRT_SKIN)
# leaves only the whites and the darks to the lighter skins. Corrected as a distribution: the two washed whites
# 1.0 -> 0.25 each, the dingy cream (prints light, 0.447) 0.5 -> 1.8, the chambray 1.6 -> 2.0, the dark entries
# 1.2/1.2/1.1 -> 1.0/1.0/0.9, and a faded light chambray #8e9cb0 (plate 0.43, light for all but the two lightest
# skins) appended at 2.5. Realised State B: near-white 10 (13 %), light 45 (58 %), mid 0, dark 23 (29 %); pale share
# 71 %. Mid stays 0 by the skin rule (a visual rule, kept). State A (17 shirt-sleeved men, mostly the R001 striped
# outfits) has no count outside the scored plates; same palette. Weights chosen on the realised shares of all 141
# men per state, never on a man or a view. ESTIMATE, low-medium (one tone class depends on print and
# reproduction; a light-printing shirt may be blue cloth under the orthochromatic plate). Was: dark 1.2, 1.2, 1.1;
# mid 1.6, 1.3, 1.1; light 1.0, 1.0, 0.5.
SHIRT_LIGHT = [("#3a4250", 1.0), ("#4a4a48", 1.0), ("#4a3c3f", 0.9),              # dark
               ("#7d8a9c", 2.0), ("#7a7a76", 1.3), ("#8f7f62", 1.1),              # mid (chambray prints light)
               ("#c2c5c8", 0.25), ("#bcc1c7", 0.25), ("#c4bfb2", 1.8),            # washed whites, dingy cream
               ("#8e9cb0", 2.5)]                                                  # crowd r34: faded light chambray
# light pass 9 (D038 item 3): the light quarter raised from about 0.44 to 0.52-0.56 linear
# (washed white cotton, a little blued; cream). The 0.5 cap above was set before the 1914 mode had a
# print stage; the print stage now holds white at the reproduction's paper white, which is where the
# R001 plate prints a light sleeve (0.90). Still below the runtime clamp (crowd.ts ALBEDO_MAX, the
# whitewash, 0.57). Before: ("#aeb1b3", 1.0), ("#a3a8ae", 1.0), ("#b2ada0", 0.5). Estimate.
# pinstripe on a light ground, blue-grey: 0.36 to 0.41 under the orthochromatic weights (was
# #6f757c at 0.17, the grey of skin: a man in it read as bare-chested in the 2026-12-10 runtime
# render R003 B)
# light pass 9: light ground raised with the light shirts (0.38-0.44 linear; was #9aa4b2, #8e99a8 at
# 0.33-0.37). Estimate.
SHIRT_STRIPE = [("#a8b2c0", 2), ("#9ca7b6", 1)]
SHIRT_LIGHT_WHITES = SHIRT_LIGHT[6:9]     # crowd r34: [6:9], the r34 chambray appended after them; the light quarter (crowd r11: stripe ground fallback, SHIRT_STRIPE_FALLBACK)
TROUSERS = [("#2e2c29", 4), ("#3b3631", 3), ("#2a2e35", 2), ("#45403a", 1)]
DENIM = [("#2b3441", 3), ("#38404c", 2), ("#252a30", 1)]
# jackets and waistcoats print dark in every plate; browns print darker than they are, so mid
# browns are as likely as dark greys (pass 8: two brown entries added)
JACKET = [("#33302b", 3), ("#3e3a33", 2), ("#2a2a2c", 2), ("#4a4338", 1), ("#4f3f30", 1.5), ("#3d3229", 1)]
WAISTCOAT = [("#26241f", 3), ("#34302a", 2), ("#2b2a2e", 1), ("#3f3226", 1)]
# aprons are the near-white garment of the plates (R001, R002, R003), worn by about a quarter of
# the men (PLATE_COUNT); canvas soiled at the front (the vertex and atlas soil darken them further)
# crowd r12: + washed canvas #c9c6bc (plate 0.504, luminance 0.564, under the runtime clamp 0.57), so an apron
# can print clear of the light and mid skins under COVER_SKIN (none of the four entries before reached 1.8
# above the three lightest skins). Estimate.
APRON = [("#bab4a6", 3), ("#b0a895", 3), ("#a0987f", 2.5), ("#8a826f", 1.5), ("#c9c6bc", 2)]
CAP = [("#3a3631", 3), ("#2b2926", 3), ("#4b4338", 2), ("#5a564e", 1.5)]
KNIT = [("#2e2b28", 2), ("#45403a", 1)]
BOWLER = [("#1c1b1a", 1)]
BOOTS = "#1f1813"
EYES = "#968b7e"   # crowd r11 (QA round 10 R001/W05: "hard white eye shapes"): #a3988a -> #968b7e, between it and pass 7's #857869 (a black band at 3-5 m); estimate. Sclera in the shade of the brow (the iris is the hair colour, char_mh_build); pass 7 (2026-12-10): was #857869, the eye read as a black band at 3-5 m

OUTFITS = [
    # id, weight, pieces (each garment its own mesh, char_garments.py, 2026-12-10), region colour
    # sources, rolled sleeves (rolled == the outfit wears shirt_rolled, whose forearms are skin)
    # weights (crowd pass 8) from PLATE_COUNT: outer layer jacket 30 %, waistcoat 22 %, shirt 40 %,
    # overalls 6 %; an apron on about a quarter of the men (was 59 % of the weight)
    # crowd r13 (D072 item 6: a light shirt with no waistcoat or jacket read as a bare back at R112 and
    # R003): every shirt-sleeved man without waistcoat, jacket or overalls wears braces (the period norm
    # for trousers of 1913/14, as shirt_braces); under a bib apron they show on the back and shoulders
    dict(id="shirt_apron", weight=0.10, pieces=["shirt_rolled", "trousers", "apron_long", "braces"], shirt="light",
         rolled=True, note="R003: light collarless shirt, sleeves rolled, long canvas apron, dark trousers, braces"),
    dict(id="waistcoat_apron", weight=0.06, pieces=["shirt_long", "trousers", "waistcoat", "apron_half"],
         shirt="light", rolled=False,
         note="R001 centre: dark waistcoat over a light long-sleeved shirt, waist apron"),
    dict(id="stripe_bib_apron", weight=0.03, pieces=["shirt_long", "trousers", "apron_long", "braces"], shirt="stripe",
         rolled=False, note="R001 foreground: striped shirt, white bib apron, braces"),
    dict(id="overalls", weight=0.06, pieces=["shirt_rolled", "overalls"], shirt="light", rolled=True,
         note="R053: bib overalls over a light shirt"),
    dict(id="jacket", weight=0.26, pieces=["jacket", "trousers"], shirt="jacket", rolled=False,
         note="R001 left and far right, R108 every man: dark work jacket"),
    dict(id="jacket_apron", weight=0.04, pieces=["jacket", "trousers", "apron_half"], shirt="jacket", rolled=False,
         note="R108, R001 background: dark jacket with a waist apron over it"),
    # bib apron since 2026-12-10 (was a waist apron): the waist apron is now one mesh worn over
    # a waistcoat or a jacket, and it would stand 4 cm off a bare shirt
    dict(id="stripe_rolled", weight=0.03, pieces=["shirt_rolled", "trousers", "apron_long", "braces"], shirt="stripe",
         rolled=True, note="R001 foreground: striped shirt, sleeves turned back, bib apron, braces"),
    dict(id="waistcoat_rolled", weight=0.16, pieces=["shirt_rolled", "trousers", "waistcoat"], shirt="light",
         rolled=True, note="R001/R053: shirt and waistcoat, sleeves rolled, no apron"),
    dict(id="shirt_braces", weight=0.26, pieces=["shirt_rolled", "trousers", "braces"], shirt="light", rolled=True,
         note="shirt sleeves rolled, high-waisted trousers held by braces, no apron or waistcoat (estimate: "
              "the period norm for men in shirt sleeves; braces are not distinct in R001/R003 at their scale)"),
]

# Crowd r07 (D037 item 1a; salvaged from the unshipped crowd pass 12, commit 733e125, outfit weights
# only). Outfit weights per plant state from a count of the men whose outfit is legible in the
# state's plates (docs/reference/photo_index.md; docs/sources.md has no clothing entries for them).
# Appearance only: nothing under sim/ reads them. Counts (by eye, crowd pass 12):
#   R001 (State A, NARA 1633486, dated April 1913; 16 men, 6 unclear): jacket 6, jacket_apron 1,
#     waistcoat_apron 1, stripe_bib_apron 1, waistcoat with sleeves and apron unseen 1 (split half
#     waistcoat_rolled, half waistcoat_apron); caps about 11 flat, 1-2 knitted, 1 felt hat, 1 bare.
#   R108 (State A, S001 p.19 halftone; 5-6 men): jacket 1, the rest unclear (one man in a light
#     collarless shirt or smock, no apron; fits no class).
#   R002 (State B, S001 p.109): shirt_apron 1, jacket_apron 1 (low), waistcoat unseen 1, 2-3 unclear.
#   R003 (State B, S001 p.110 top): shirt_apron 2, shirt_braces 1 (low), jacket 2 (low), waistcoat
#     unseen 1, 3 unclear.  R004 (State B, S001 p.110 bottom): waistcoat unseen 1 (low), about 5 unclear.
# Weights = counts normalised over the legible men (A 11, B 10), with 0.02 for each outfit not seen
# (plausible, not evidence). ESTIMATES, confidence low (about ten men per state; one man moves a
# class by about 0.09; the B plates are flash-lit halftones that print shirts and aprons light;
# R001 is an April plate, so jackets may be seasonal). Sourced to the plates R001, R108, R002-R004.
OUTFIT_WEIGHTS_BY_STATE = {
    "A": {"jacket": 0.59, "waistcoat_apron": 0.13, "jacket_apron": 0.08, "stripe_bib_apron": 0.08,
          "waistcoat_rolled": 0.04, "shirt_braces": 0.02, "shirt_apron": 0.02, "stripe_rolled": 0.02,
          "overalls": 0.02},
    # crowd r18 (D096 "State B costume"; docs/research/hist_r18.md section 2; ledger section "Added by historian
    # r18", S001 and S107 additions): the 1914 flash plates R002, R003, R110, R111, R112, 31 men. Outer upper
    # garment: shirt sleeves 48 % (to 71 %: the 23 % dark tops of unknown kind may be dark shirts), waistcoat over
    # shirt 6 %, dark jacket or coat 16 % (to 39 %), light long coat 6 %; aprons 19 to 29 %. Mid-values: shirt
    # sleeves 0.595, jacket 0.275, waistcoat 0.06, aprons 0.24. The light long coat (no such garment in the
    # repository) goes to the shirt-sleeve outfits. Shirt sleeves 0.655 = shirt_braces 0.465 + shirt_apron 0.14 +
    # the striped apron outfits 0.04 + overalls 0.02 (R004, one man, low); jackets 0.275 = jacket 0.235 +
    # jacket_apron 0.04; waistcoats 0.06 = waistcoat_rolled 0.04 + waistcoat_apron 0.02; aprons 0.04 + 0.02 + 0.14 +
    # 0.04 = 0.24. ESTIMATE, low (31 men, +-1 per class per plate; part of it is department and season). Ranges in
    # OUTFIT_RANGES_B. Was (crowd r07, R002-R004 only): shirt_apron 0.28, jacket 0.20, waistcoat_rolled 0.14,
    # waistcoat_apron 0.14, shirt_braces 0.09, jacket_apron 0.09, stripe_bib_apron 0.02, stripe_rolled 0.02,
    # overalls 0.02.
    # crowd r32 (QA round 17 people tells; docs/research/crowd_r32.md section d): the r18 weights gave, over the
    # magneto shop's 141 State B men (14 simulated at t 1800 s, seed 1, plus 127 background), shirt sleeves 66 %,
    # long pale aprons 18 %, dark jackets 25 % (overalls apart), against the plate shares of flash_practice_r18.md section 3 (W1):
    # shirt sleeves about half (15 of 31 = 48 %; 52 % with the two light long coats, a garment the repository does
    # not have, left out), dark jackets or tops a fifth to a third, long pale aprons a fifth to a quarter (6 clear +
    # 3 possible of 31), waistcoat 2 of 31. The dark tops of unknown kind are no longer read as dark shirts (r18 took
    # shirt sleeves to 71 % on that reading). New weights, chosen on the realised shares of all 141 men (never on a
    # man or a view): shirt sleeves 0.54 (shirt_braces 0.27 + shirt_apron 0.22 + stripes 0.05), long aprons 0.27,
    # jackets 0.34 (jacket 0.30 + jacket_apron 0.04), waistcoats 0.07, overalls 0.05 (a bib over a light shirt; R004,
    # R053). Realised: shirt sleeves 55.3 %, long aprons 24.1 %, dark jackets 32.6 %, waistcoat 7.8 %, overalls
    # 4.3 %. ESTIMATE, low (31 men). Was (crowd r18): shirt_braces 0.465, shirt_apron 0.14, jacket 0.235,
    # jacket_apron 0.04, waistcoat_rolled 0.04, waistcoat_apron 0.02, stripe_bib_apron 0.02, stripe_rolled 0.02,
    # overalls 0.02.
    "B": {"shirt_braces": 0.27, "shirt_apron": 0.22, "jacket": 0.30, "jacket_apron": 0.04,
          "waistcoat_rolled": 0.04, "waistcoat_apron": 0.03, "stripe_bib_apron": 0.03, "stripe_rolled": 0.02,
          "overalls": 0.05},
}
# the ranges behind the State B mid-values (D096; shares of the 31 men, of the 21 readable heads)
# (scored-plate derived, pending: docs/sources.md, crowd r34 follow-up audit; the bare_head, cap and hat entries are
# superseded by HEADWEAR_BY_STATE, D196)
OUTFIT_RANGES_B = {"shirt_sleeves": (0.48, 0.71), "waistcoat_over_shirt": (0.06, 0.06), "dark_jacket": (0.16, 0.39),
                   "light_long_coat": (0.06, 0.06), "apron": (0.19, 0.29), "bare_head": (0.62, 0.62),
                   "cap": (0.33, 0.33), "hat": (0.048, 0.048)}


def outfit_weights(state=None):
    """(id, weight) per outfit: the state's plate count when given, else the pooled weights."""
    ws = OUTFIT_WEIGHTS_BY_STATE.get(state)
    return [(o["id"], ws.get(o["id"], 0.0) if ws else o["weight"]) for o in OUTFITS]


# the flat cap worn level, pulled down to the brows, or pushed back; soft felt hats on a few (the piece keeps its old
# name hat_bowler but is a soft felt hat since crowd pass 8); some bareheaded.
# Crowd r34 follow-up (D196 ruling 1; QA round 19, D194): the headwear weights come from a count of the non-scored
# S001/S147 photographs (historian hist-caps, docs/research/caps_posture_count.md sections 3.1, 3.2 and 6.1; ledger
# "Added by historian (headwear and working posture count)"): 140 heads read on 52 S001 photographs, the eight scored
# plates never opened. Flat cap 54 %, bare 35 %, soft felt hat 9 %, bowler, boater and skullcap 1 each; caps level 85 %,
# pulled down 15 %, pushed back 0 of 71. Shares (D196): cap_flat 0.45, cap_flat_low 0.08, cap_flat_back 0.02 (none
# seen; kept small, plausible), cap_knit 0.01 (the close skullcap), hat_bowler 0.09 (soft felt), none 0.35. Each about
# +-0.10 (39 % of heads unreadable). State B: sourced S001 (count above), confidence low-medium. State A: the same
# shares, ESTIMATE, low: no non-scored photograph of 1913 with men exists (caps_posture_count.md section 2). The pooled
# HEADWEAR (no state known) takes the same shares.
# Replaced (scored-plate derived, retired by D196): pooled cap_flat 0.40, low 0.18, back 0.15, knit 0.04, hat 0.07,
# none 0.16 (crowd pass 8, PLATE_COUNT); A 0.416 / 0.187 / 0.156 / 0.103 / 0.069 / 0.069 (crowd r07, R001);
# B 0.17 / 0.08 / 0.06 / 0.02 / 0.05 / 0.62 (crowd r18, hist_r18 section 2: R110-R112 and R002-R004).
HEADWEAR_D196 = {"cap_flat": 0.45, "cap_flat_low": 0.08, "cap_flat_back": 0.02, "cap_knit": 0.01,
                 "hat_bowler": 0.09, "none": 0.35}
HEADWEAR = list(HEADWEAR_D196.items())
HEADWEAR_SOURCE = {"A": "estimate: State B shares (S001 non-scored count, D196); no non-scored 1913 photograph with men",
                   "B": "S001 non-scored photographs (hist-caps count, docs/research/caps_posture_count.md; D196)"}
HEADWEAR_BY_STATE = {"A": dict(HEADWEAR_D196), "B": dict(HEADWEAR_D196)}


def headwear_weights(state=None):
    ws = HEADWEAR_BY_STATE.get(state)
    return [(h, ws.get(h, 0.0) if ws else w) for h, w in HEADWEAR]


MOUSTACHE_P = 0.45  # PLATE_COUNT: about 6 of 15 legible faces (R108 2 of 3, R001 3 of 8, R003 1 of 4)

# Count of the slice-1 plates (crowd pass 8, by eye on the scans at full resolution; halftones of
# 970 px pages except R001, NARA print 3916 px). Per plate: men whose outer upper garment is legible,
# printed tone dark / mid / light, near-white garments, light aprons, headwear cap / felt hat / bare.
# Confidence low for every S001 plate (halftone, about 20 px per head), medium for R001.
PLATE_COUNT = {
    "R108 (A, S001 p.19)": dict(men=5, dark=4, mid=1, light=0, near_white=0, aprons=0, cap=4, hat=1, bare=0),
    "R001 (A, NARA 1633486)": dict(men=14, dark=10, mid=3, light=1, near_white=2, aprons=3, cap=12, hat=1, bare=1),
    "R003 (B, S001 p.110)": dict(men=8, dark=3, mid=2, light=3, near_white=2, aprons=3, cap=3, hat=0, bare=4),
    "R004 (B, S001 p.110)": dict(men=7, dark=5, mid=1, light=1, near_white=1, aprons=1, cap=6, hat=0, bare=1),
    "R002 (B, S001 p.109)": dict(men=4, dark=2, mid=0, light=2, near_white=2, aprons=2, cap=2, hat=0, bare=2),
    "R110 (B, piston benches, S001 p.105)": dict(men=7, dark=3, mid=2, light=2, near_white=0, aprons=0, cap=4, hat=1, bare=2),
    "R111+R112 (B, piston benches, S001 p.107)": dict(men=13, dark=6, mid=2, light=5, near_white=1, aprons=0, cap=10, hat=0, bare=3),
}

BODY_IDS = ["b1", "b2", "b3", "b4", "b5"]
BODY_WEIGHTS = [0.34, 0.18, 0.18, 0.12, 0.18]

# field order is part of the rule: never reorder, only append
FIELDS = ["body", "outfit", "shirt", "trousers", "apron", "headwear", "capColour", "skin", "hair",
          "moustache", "jacket", "waistcoat", "face", "sleeves"]

# Crowd r34 follow-up (D196 ruling 3): sleeves rolled on 0.20 to 0.25 of the men in shirt sleeves. Source: the
# historian's non-scored count (S001, 73 men whose sleeves read: rolled 16, 22 %; docs/research/caps_posture_count.md
# sections 3.4 and 6.4), low confidence. Before this every shirt-sleeved outfit but two was rolled (State B 91 % of the
# shirt-sleeved men). The outfit weights stay; a man of an outfit in SLEEVES_DOWN["outfits"] wears his sleeves down
# when u(sleeves) < p: his shirt_rolled piece becomes shirt_long (the same garment with cuffs at the wrist; both are in
# every body's glb) and his forearms take the shirt colour. Every resulting piece set is one an existing outfit
# already wears (shirt_long under braces, apron_long, waistcoat), except shirt_long + braces without an apron, which
# check_workers.py and check_cover_holes.py check through outfit_variants(). Overalls keep their rolled shirt (the bib was draped over
# shirt_rolled only). p = 0.83: State B shirt-sleeved men (no jacket) 0.66 of the weights, rolled after the rule
# 0.05 (overalls) + 0.55 x 0.17 = 0.144, i.e. 0.22 of them. State A uses the same p (ESTIMATE: no non-scored 1913 count).
# Appended field (FIELDS): no earlier pick changes.
SLEEVES_DOWN = dict(p=0.83, outfits=["shirt_braces", "shirt_apron", "waistcoat_rolled", "stripe_rolled"],
                    swap=["shirt_rolled", "shirt_long"])


def outfit_pieces(o, worker_id):
    """(rolled, pieces) of a man in outfit o after the sleeves rule (SLEEVES_DOWN)."""
    if o["id"] in SLEEVES_DOWN["outfits"] and unit(worker_id, "sleeves") < SLEEVES_DOWN["p"]:
        a, b = SLEEVES_DOWN["swap"]
        return False, [b if p == a else p for p in o["pieces"]]
    return o["rolled"], list(o["pieces"])


def outfit_variants():
    """Every outfit a man can wear: OUTFITS and the sleeves-down form (id <outfit>.sleeves_down) of those in
    SLEEVES_DOWN["outfits"], as dicts with id, rolled and pieces (for the garment checks)."""
    a, b = SLEEVES_DOWN["swap"]
    out = [dict(id=o["id"], rolled=o["rolled"], pieces=list(o["pieces"])) for o in OUTFITS]
    out += [dict(id=o["id"] + ".sleeves_down", rolled=False, pieces=[b if p == a else p for p in o["pieces"]])
            for o in OUTFITS if o["id"] in SLEEVES_DOWN["outfits"]]
    return out

# crowd r15 (Part A): face variant of the near men's face texture (world/blender/gen_char_faces.py VARIANTS:
# 0 young clean-shaven, 1 mid-age with a day's stubble, 2 older and weathered, 3 young and grimy). ESTIMATE:
# equal shares, no source counts faces by these classes; the bodies add the bone structure (char_mh.FACE) and
# the moustache field (MOUSTACHE_P, plate count) the moustache. Appended field: no earlier pick changes.
FACES = [(0, 1.0), (1, 1.0), (2, 1.0), (3, 1.0)]


def fnv1a32(s):
    h = 0x811C9DC5
    for b in s.encode("utf-8"):
        h ^= b
        h = (h * 0x01000193) & 0xFFFFFFFF
    return h


def fmix32(h):
    h ^= h >> 16
    h = (h * 0x85EBCA6B) & 0xFFFFFFFF
    h ^= h >> 13
    h = (h * 0xC2B2AE35) & 0xFFFFFFFF
    h ^= h >> 16
    return h


def unit(worker_id, field):
    """Uniform number in [0, 1) for one field of one worker."""
    i = FIELDS.index(field)
    h = fmix32(fnv1a32(worker_id) ^ ((i + 1) * 0x9E3779B9 & 0xFFFFFFFF))
    return h / 4294967296.0


def pick(u, weighted):
    tot = sum(w for _, w in weighted)
    acc = 0.0
    for v, w in weighted:
        acc += w / tot
        if u < acc:
            return v
    return weighted[-1][0]


def decode(worker_id, state=None):
    """Appearance of a worker from his id (stable across runs; outfit and headwear follow the plant
    state's weights when a state is given, OUTFIT_WEIGHTS_BY_STATE, HEADWEAR_BY_STATE)."""
    body = pick(unit(worker_id, "body"), list(zip(BODY_IDS, BODY_WEIGHTS)))
    outfit = pick(unit(worker_id, "outfit"), outfit_weights(state))
    o = next(x for x in OUTFITS if x["id"] == outfit)
    rolled, opieces = outfit_pieces(o, worker_id)
    head = pick(unit(worker_id, "headwear"), headwear_weights(state))
    skin = pick(unit(worker_id, "skin"), SKIN)
    hair = pick(unit(worker_id, "hair"), hair_palette(skin, head))
    shirt_pal = SHIRT_STRIPE if o["shirt"] == "stripe" else SHIRT_LIGHT
    if o["shirt"] != "jacket":
        k = SHIRT_SKIN["minRatio"]
        if o["shirt"] == "stripe" and not any(max(plate_tone(skin) / plate_tone(c), plate_tone(c) / plate_tone(skin)) >= k for c, _ in shirt_pal):
            shirt_pal = SHIRT_LIGHT_WHITES     # crowd r11: no stripe ground passes (SHIRT_STRIPE_FALLBACK)
        shirt_pal = cover_palette(contrast_palette(shirt_pal, skin, k), skin)     # crowd r12: COVER_SKIN
    shirt = pick(unit(worker_id, "shirt"), shirt_pal)
    trousers = pick(unit(worker_id, "trousers"), cover_palette(DENIM if outfit == "overalls" else TROUSERS, skin))
    apron = pick(unit(worker_id, "apron"), cover_palette(APRON, skin))
    jacket = pick(unit(worker_id, "jacket"), cover_palette(JACKET, skin))
    waistcoat = pick(unit(worker_id, "waistcoat"), cover_palette(WAISTCOAT, skin))
    capc = pick(unit(worker_id, "capColour"), {"cap_flat": CAP, "cap_knit": KNIT, "hat_bowler": BOWLER,
                                                 "cap_flat_low": CAP, "cap_flat_back": CAP, "none": CAP}[head])
    must = unit(worker_id, "moustache") < MOUSTACHE_P
    face = pick(unit(worker_id, "face"), FACES)
    torso = jacket if o["shirt"] == "jacket" else shirt
    colours = {
        "skin_head": skin, "skin_hands": skin, "neck": skin,
        "forearm_lower": skin if rolled else torso,
        "torso_upper": torso, "sleeve_upper": torso,
        "trousers": trousers, "boots": BOOTS, "hair": hair, "moustache": hair,
        "cap": capc, "cap_band": capc if head != "hat_bowler" else "#121110",
        "apron": apron, "waistcoat": waistcoat, "overall_bib": trousers, "eyes": EYES,
    }
    pieces = ["body", "face_detail"] + opieces
    if head != "none":
        pieces.append(head)
    if must:
        pieces.append("moustache")
    return dict(id=worker_id, body=body, outfit=outfit, headwear=head, moustache=must, face=face,
                pieces=pieces, colours=colours)


def default_style():
    """Fixed appearance baked into COLOR_0 for stand-alone viewing (shirt, apron, flat cap)."""
    o = OUTFITS[0]
    skin = SKIN[1][0]
    colours = {
        "skin_head": skin, "skin_hands": skin, "neck": skin, "forearm_lower": skin,
        "torso_upper": SHIRT_LIGHT[0][0], "sleeve_upper": SHIRT_LIGHT[0][0], "trousers": TROUSERS[0][0],
        "boots": BOOTS, "hair": HAIR[1][0], "moustache": HAIR[1][0], "cap": CAP[0][0], "cap_band": CAP[0][0],
        "apron": APRON[0][0], "waistcoat": WAISTCOAT[0][0], "overall_bib": DENIM[0][0], "eyes": EYES,
    }
    return dict(id="default", body=None, outfit=o["id"], headwear="cap_flat", moustache=True,
                pieces=["body", "face_detail"] + o["pieces"] + ["cap_flat", "moustache"], colours=colours)


def tables():
    """Everything the frontend needs to implement decode() itself."""
    return dict(
        hash=("u(field) = fmix32(fnv1a32(utf8(workerId)) XOR (((fieldIndex + 1) * 0x9E3779B9) mod 2^32)) / 2^32; "
              "fnv1a32 offset 0x811C9DC5, prime 0x01000193; fmix32 = MurmurHash3 finaliser "
              "(h ^= h>>>16; h = imul(h, 0x85EBCA6B); h ^= h>>>13; h = imul(h, 0xC2B2AE35); h ^= h>>>16). "
              "pick(u, list) walks the cumulative normalised weights and returns the first entry with u < cumulative."),
        fields=FIELDS, bodies=[list(x) for x in zip(BODY_IDS, BODY_WEIGHTS)],
        outfits=OUTFITS, outfitWeightsByState=OUTFIT_WEIGHTS_BY_STATE, headwear=HEADWEAR,
        headwearByState=HEADWEAR_BY_STATE, sleevesDown=SLEEVES_DOWN, moustacheProbability=MOUSTACHE_P, faces=[list(x) for x in FACES],
        bareHeadHair=dict(BARE_HEAD_HAIR, plateWeights=PLATE_W), shirtSkin=dict(SHIRT_SKIN, stripeFallback=SHIRT_STRIPE_FALLBACK),
        coverSkin=dict(COVER_SKIN, pieces=["shirt", "trousers", "denim", "jacket", "waistcoat", "apron"],
                       fallback="the single entry farthest from the skin in plate tone (first on ties)"),
        palettes=dict(skin=SKIN, hair=HAIR, shirtLight=SHIRT_LIGHT, shirtStripe=SHIRT_STRIPE,
                      shirtLightWhites=SHIRT_LIGHT_WHITES, trousers=TROUSERS,
                      denim=DENIM, jacket=JACKET, waistcoat=WAISTCOAT, apron=APRON, cap=CAP, knit=KNIT,
                      bowler=BOWLER, boots=BOOTS, eyes=EYES),
        rules=["shirt palette: shirtStripe if outfit.shirt == 'stripe' else shirtLight",
               "trousers palette: denim if outfit == 'overalls' else trousers",
               "capColour palette by headwear: cap_flat, cap_flat_low, cap_flat_back->cap, cap_knit->knit, hat_bowler->bowler, none->cap (unused)",
               "torso colour = jacket if outfit.shirt == 'jacket' else shirt",
               "sleeves (crowd r34 follow-up): when outfit.id is in sleevesDown.outfits and u(sleeves) < sleevesDown.p, the man wears his sleeves down: rolled = false and the piece sleevesDown.swap[0] is replaced by sleevesDown.swap[1]; else rolled = outfit.rolled and the outfit's pieces",
               "forearm_lower = skin if rolled else torso colour",
               "cap_band = #121110 for hat_bowler, else capColour; overall_bib = trousers; moustache = hair",
               "pieces = body, face_detail, outfit.pieces (after the sleeves rule), headwear (unless none), moustache (if u < p)",
               "outfit weights: outfitWeightsByState[state] when the plant state (A or B) is known (missing id = 0), else outfit.weight",
               "headwear weights: headwearByState[state] when the plant state is known (missing kind = 0), else headwear",
               "hair palette: hair, except headwear none: only the hair entries h with max(t(skin)/t(h), t(h)/t(skin)) >= bareHeadHair.minRatio, t(c) = sum(bareHeadHair.plateWeights * linear(c)) (all of hair if none passes)",
               "shirt palette filter: when outfit.shirt != 'jacket', only the entries s of the shirt palette with max(t(skin)/t(s), t(s)/t(skin)) >= shirtSkin.minRatio (t as for hair; all of the palette if none passes)",
               "stripe fallback: when outfit.shirt == 'stripe' and no entry of shirtStripe passes the shirt filter, the palette is palettes[shirtSkin.stripeFallback] (then filtered the same way)"],
    )


def hex_to_linear(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)
