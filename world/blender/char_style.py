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

# Optional geometry pieces in their shipped order (TEXCOORD_1.y = index; the runtime's piece mask and look texel per
# piece). char_rig.PIECES is this list. Append only, except crowd r38's one rename: slot 10 was built as a soft felt hat
# since crowd pass 8 under the name hat_bowler and is now named so (hat_felt); the true bowler is a new piece (slot 16),
# with the belt, the long apron over the jacket and the spectacles (D217 ruling 4). The runtime reads the names from
# the variants table (world/tools/write_worker_variants.py writes this list).
PIECES = ["body", "shirt_rolled", "shirt_long", "apron_long", "apron_half", "waistcoat",
          "overalls", "jacket", "cap_flat", "cap_knit", "hat_felt", "moustache",
          "cap_flat_low", "cap_flat_back", "braces", "trousers",
          "hat_bowler", "belt", "apron_long_coat", "spectacles"]

# Crowd r36 (D203 rulings 5 and 6). Colours: the light-pass-10 fit to the R001/R108 face greys is dropped (a D082 leak:
# the scored plates as input). Each tone is now the face albedo derived from measured skin reflectance:
# world/tools/skin_palette.py (S326 NIST forearm spectra, 100 subjects: percentiles and the 649-nm groups; the S327
# forehead / inner-arm ratio per channel as the face factor; the specular part of both instruments taken off, 0.028;
# CIE 1931 fit under 6504 K to linear sRGB, white = 1). Tones in order: S326 90th percentile, light group mean, median,
# medium group mean, 10th percentile, dark group mean. The 499-649 nm shape between measured points (haemoglobin band)
# is an estimate; the derivation, its checks and the S326/S327 level conflict are in docs/research/crowd_r36.md.
# Confidence low-medium (forearm data on modern subjects; face factor from one S327 group).
# Was (light pass 10, fitted to R001/R108 face greys): #c4a295, #bb9887, #ad8b79, #9a7a67, #7e6145, #5a4537.
# Weights per plant state (D203 ruling 5; docs/research/crowd_weights_resource.md section 5; S163, S165, S372, S374),
# low confidence, a workforce-record estimate, not a count of faces:
#   State A (Sept 1913): the darkest tone 0 (Ford's first African-American employee is recorded as hired in
#     February 1914, S372); State B (Apr 1914): the darkest tone 0.005 (fifty by 1916, S165);
#   tone 5 0.05 in both states (the darkest olive and weathered faces; ESTIMATE, nationality gives no skin tone);
#   tones 1-4 share the rest 3 : 4 : 4 : 3 (about 20 / 27 / 27 / 20 %).
# A tone of weight 0 is left out of the pick (skin_weights). The pooled weights (no state) are State B's.
SKIN_TONES = ["#c09581", "#bd907d", "#b88b77", "#b2836f", "#a7755d", "#8e5744"]


def _skin_shares(t5, t6):
    rest = 1.0 - t5 - t6
    return [round(rest * k / 14.0, 4) for k in (3, 4, 4, 3)] + [t5, t6]


SKIN_WEIGHTS_BY_STATE = {"A": _skin_shares(0.05, 0.0), "B": _skin_shares(0.05, 0.005)}
SKIN_SOURCE = {"A": "estimate: workforce record (S163, S372: no African-American employee before Feb 1914), D203 ruling 5",
               "B": "estimate: workforce record (S163, S165: fifty African-American workers by 1916), D203 ruling 5"}
SKIN = list(zip(SKIN_TONES, SKIN_WEIGHTS_BY_STATE["B"]))


def skin_weights(state=None):
    """(tone, weight) of the state's skin weights (pooled = State B), zero weights left out of the pick."""
    ws = SKIN_WEIGHTS_BY_STATE.get(state, SKIN_WEIGHTS_BY_STATE["B"])
    return [(c, w) for c, w in zip(SKIN_TONES, ws) if w > 0]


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


# Crowd r38 (D217 rulings 1, 4, 5): the costume mix comes from the census table world/crowd/costume_mix.json (S379,
# docs/research/costume_census.md; 218 men on 54 non-scored photographs; the 8 matched check-4 plates never opened). The
# shares below (headwear, upper garment, apron, apron tone, shirt tone, overall tone, trouser tone, braces/belt,
# spectacles, moustache) are read from it, never typed here, so the mix is data-driven and its sources travel with it
# (check 7). Department splits where the table gives them (headwear, upper garment, apron); State A takes the State B
# shares, estimate (D217 ruling 5), with the table's season estimate (knitted caps 0; the straw boater has no piece and
# is left out, its share spread over the others by renormalising).
def _costume_mix():
    import json
    import os
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "crowd", "costume_mix.json")
    return json.load(open(path))


COSTUME = _costume_mix()
COSTUME_SRC = "world/crowd/costume_mix.json (S379, docs/research/costume_census.md; D217)"
# the departments of world/src/crowdPosture.ts departmentOf (background group or the line's transport) against the
# census's classes (costume_census.md section 2: bench_sub, machine, chassis)
DEPTS = {"benches": "bench_sub", "machineShop": "machine", "chassisLine": "chassis"}
MACHINE_GROUPS = ["machines", "far_machines", "far_hung_shafting", "far_block_test"]


def department_of(worker_id, transport=None):
    """Department of a man (world/src/crowdPosture.ts departmentOf, the same rule): a background man by his group
    (bg.man.<group>.<nn>), a line man by his transport id (chassis), else the benches (the magneto line)."""
    import re as _re
    m = _re.match(r"^bg\.man\.(.+)\.\d+$", worker_id)
    if m:
        return "machineShop" if m.group(1) in MACHINE_GROUPS else "benches"
    if transport and "chassis" in transport:
        return "chassisLine"
    return "benches"


def _shares(d):
    """The numeric shares of a census row (the src and note keys left out)."""
    return {k: float(v) for k, v in d.items() if isinstance(v, (int, float)) and not isinstance(v, bool)}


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
# of the magneto plates (PLATE_COUNT, retired by D203; re-checked on the non-scored count by crowd r34 below). Where a shirt is the outer layer it prints dark in about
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
               ("#9da2aa", 0.25), ("#a0a3a7", 0.25), ("#a2a295", 1.8),            # washed whites, dingy cream (crowd r38, D223)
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
# Crowd r38 (D223 ruling 6: D038 item 3 withdrawn, it was read off the matched R001 plate; audit item B11). The washed
# whites and the cream are re-sourced plate-free: S329 (Bell 1912, p.49 "Coefficient of Diffuse Reflection") gives white
# blotting paper 0.82 and white cartridge 0.80, the nearest rows to white cotton (no cloth row but black cloth 0.012);
# a conservative clean white cloth 0.70-0.82, times the table's own soiling factor (dirty / clean: plain deal 0.20 /
# 0.45 = 0.444, yellow wall 0.20 / 0.40 = 0.50; p.50 "lose rapidly in effectiveness as they become soiled") gives
# 0.31-0.41 linear for a worn work shirt. Taken: the middle, about 0.36 linear luminance (#9da2aa 0.359, #a0a3a7 0.365,
# cream #a2a295 0.357), a little blued as laundered whites were (estimate). ESTIMATE: the middle of a sourced range.
# _withdrawn50 = [("#c2c5c8", 0.25), ("#bcc1c7", 0.25), ("#c4bfb2", 1.8)]   # light pass 9 (D038 item 3), 0.52-0.56 linear
SHIRT_STRIPE = [("#a8b2c0", 2), ("#9ca7b6", 1)]
SHIRT_LIGHT_WHITES = SHIRT_LIGHT[6:9]     # crowd r34: [6:9], the r34 chambray appended after them; the light quarter (crowd r11: stripe ground fallback, SHIRT_STRIPE_FALLBACK)
TROUSERS = [("#2e2c29", 4), ("#3b3631", 3), ("#2a2e35", 2), ("#45403a", 1)]
DENIM = [("#2b3441", 3), ("#38404c", 2), ("#252a30", 1)]
# jackets and waistcoats print dark in every plate; browns print darker than they are, so mid
# browns are as likely as dark greys (pass 8: two brown entries added)
JACKET = [("#33302b", 3), ("#3e3a33", 2), ("#2a2a2c", 2), ("#4a4338", 1), ("#4f3f30", 1.5), ("#3d3229", 1)]
WAISTCOAT = [("#26241f", 3), ("#34302a", 2), ("#2b2a2e", 1), ("#3f3226", 1)]
# canvas aprons, soiled at the front (the vertex and atlas soil darken them further)
# crowd r12: + washed canvas #c9c6bc (plate 0.504, luminance 0.564, under the runtime clamp 0.57), so an apron
# can print clear of the light and mid skins under COVER_SKIN (none of the four entries before reached 1.8
# above the three lightest skins). Estimate.
# Crowd r36 (D203 ruling 9; docs/research/crowd_weights_resource.md section 2.1, S001 non-scored count, 107 men whose apron
# status reads: long light 15, long mid 8, long dark 11, waist 3): a dark long apron (leather or dark duck; ESTIMATE of the
# colour: brown prints dark on an orthochromatic plate, the count gives only the printed tone) appended, and the tone groups
# weighted to the count's long aprons: light 15/34, mid 8/34, dark 11/34 (within each group the earlier relative weights
# kept). The skin rule (COVER_SKIN) takes the two mid canvases off nearly every skin (they print within 1.0-1.9x of the
# skins of SKIN_TONES), so the realised mid share is about 0.01 and the count's mid class goes to light; the dark weight is
# then set on the realised share of 20,000 State B ids (never a man or a view): 3.2 gave dark 0.54 of long aprons, 1.2
# gives 0.32 (light 0.67, mid 0.01). The waist aprons (0.03 of men) draw from the same palette. Was: light 3, 3, 2; mid
# 2.5, 1.5 (crowd pass 8, "about a quarter of the men", PLATE_COUNT: a scored-plate count, retired by D203). Low-medium
# confidence (n = 34).
APRON = [("#bab4a6", 1.65), ("#b0a895", 1.65), ("#a0987f", 1.5), ("#8a826f", 0.9), ("#c9c6bc", 1.1),     # light, mid
         ("#3e3630", 1.2)]                                                                               # crowd r36: dark
CAP = [("#3a3631", 3), ("#2b2926", 3), ("#4b4338", 2), ("#5a564e", 1.5)]
KNIT = [("#2e2b28", 2), ("#45403a", 1)]
BOWLER = [("#1c1b1a", 1)]
BOOTS = "#1f1813"
EYES = "#968b7e"   # crowd r11 (QA round 10 R001/W05: "hard white eye shapes"): #a3988a -> #968b7e, between it and pass 7's #857869 (a black band at 3-5 m); estimate. Sclera in the shade of the brow (the iris is the hair colour, char_mh_build); pass 7 (2026-12-10): was #857869, the eye read as a black band at 3-5 m

# ---------------------------------------------------------------------------------------------------------------------
# Crowd r38 (D217 ruling 4 item 2): printed tone classes. The census (costume_mix.json printTone) gives each garment's
# PRINTED tone, light / mid / dark, read by eye on the period plates; the plate saw blue (orthochromatic: blue and
# blue-grey print light, red, brown, tan and khaki print dark). Here a colour's class is its plate tone t (PLATE_W,
# linear): light t >= 0.25 (the census section 5 rule), mid 0.10 <= t < 0.25, dark t < 0.10 (TONE_CLASS; the two
# bounds are estimates: 0.25 from the census, 0.10 the gap between the darkest shirt the crowd called mid, #8f7f62 at
# 0.124, and the lightest it called dark, #3a4250 at 0.080). A man's garment is picked in two steps: first its class by
# the census shares (hash field "tone", "apronTone", "overallTone", "trouserTone"), then an entry of that class that
# prints clear of his skin. Before r38 one weighted palette was filtered by the skin rules, which took every mid entry
# off nearly every skin (mid torsos 0.00 against 0.08).
TONE_CLASS = dict(light=0.25, dark=0.10)


def tone_class(hexc):
    t = plate_tone(hexc)
    return "light" if t >= TONE_CLASS["light"] else ("dark" if t < TONE_CLASS["dark"] else "mid")


# The skin rule for a mid entry. A mid tone prints inside the skins' own range (plate 0.06 to 0.22), so the cover rule
# (COVER_SKIN: 1.8x lighter or 2.5x darker) can never pass it, and the census's mid shirts, overalls and aprons could
# not exist. A mid entry is taken when it prints at least MID_SKIN["minRatio"] apart from his skin (either way); never
# on a rolled sleeve (the bare forearm beside the cloth is the case the cover rule was made for, R003 and R112 in QA
# rounds 09-10); the cloth atlas (seams, folds), the collar and the soiling separate cloth from skin at that ratio.
# minRatio 1.3: estimate, a visual rule, no source; every skin keeps at least one mid entry of each class (a low mid
# near 0.12 and a high mid near 0.22). Conflict with crowd r12's COVER_SKIN recorded for the chief architect (r38).
MID_SKIN = dict(minRatio=1.3)

# Shirt by printed class. light (incl. near-white) / mid (incl. the small check) / dark; the census's near-white 0.07 of
# shirts is the washed whites' share inside light (0.35 + 0.35 of 7.0 = 0.10 of light = 0.07 of shirts). Mid: khaki-tan
# and grey flannel (low, about 0.12), faded blue-grey chambray (high, about 0.21), the grey work shirt (0.18). All
# colours estimates (the plates are black and white); the classes are what the census fixes.
SHIRT_CLASSES = {
    "light": [("#7d8a9c", 2.0), ("#9da2aa", 0.35), ("#a0a3a7", 0.35), ("#a2a295", 1.8), ("#8e9cb0", 2.5)],     # D223 whites
    "mid": [("#8f7f62", 1.0), ("#575a60", 1.0), ("#6e7380", 1.0), ("#5f6c80", 0.8), ("#7a7a76", 0.6)],
    "dark": [("#3a4250", 1.0), ("#4a4a48", 1.0), ("#4a3c3f", 0.9), ("#2b2829", 0.6)],
}
# (#2b2829, black-brown flannel at plate 0.022: the dark class's entry for the two darkest skins, which no other dark
# shirt clears by COVER_SKIN's 2.5x; crowd r38)
# Overalls by class (census lowerBody.overallsTone: dark, mid, pale, hickory stripe; n = 9, estimate). dark = the denim
# of before; mid = faded denim; pale = bleached drill (prints light); hickory = the mean tone of an indigo-and-white
# hickory stripe, a darker (0.12) and a lighter (0.25) weave so every skin keeps one at MID_SKIN (no stripe pattern is drawn yet: at the matched-camera distances a 3 mm stripe is under a pixel and
# prints as its mean, a mid grey; a near-view stripe is follow-up work). Colours estimates.
OVERALL_CLASSES = {
    "dark": [("#2b3441", 3), ("#38404c", 2), ("#252a30", 1)],
    "mid": [("#4c5260", 1), ("#5f6c80", 1)],
    "pale": [("#b4b6b2", 1), ("#a8a69c", 1)],
    "hickory": [("#4e5562", 1), ("#7c8088", 1)],
}
OVERALL_PRINT = {"dark": "dark", "mid": "mid", "pale": "light", "hickory": "mid"}
# Trousers of the men not in overalls (census lowerBody.trousers: dark 0.82, mid 0.08 of all legs; light and stripe
# are overall legs, so the rest is dark 0.82 / mid 0.08 renormalised): dark = the trousers of before; mid = grey wool.
TROUSER_CLASSES = {"dark": [("#2e2c29", 4), ("#3b3631", 3), ("#2a2e35", 2), ("#45403a", 1)],
                   "mid": [("#575a60", 1), ("#606670", 1)]}
# Long and waist aprons by class (census apron: long_light, long_mid, long_dark, per department). light = the washed
# canvases; mid = unbleached duck and a faded denim apron (+ #7f7766, a low mid, crowd r38); dark = leather or dark duck
# (+ a dark denim apron, crowd r38). Colours estimates.
APRON_CLASSES = {"light": [("#bab4a6", 1.65), ("#b0a895", 1.65), ("#c9c6bc", 1.1)],
                 "mid": [("#a0987f", 1.5), ("#8a826f", 0.9), ("#7f7766", 1.2)],
                 "dark": [("#3e3630", 1.2), ("#2f3640", 0.8), ("#2a2420", 0.5)]}     # #2a2420: black leather (darkest skins)
# Pale chore coat or duster (census upperGarment new_light_coat): the jacket piece in pale drill or blue-grey linen.
COAT_LIGHT = [("#b4b6b2", 1), ("#a9b0b8", 1)]
# Soft felt hat (census headwear new_hat_soft_felt): worn felt in dark and mid greys and browns (brown prints dark), the
# ribbon band near-black. Estimate.
FELT = [("#3a3834", 3), ("#4a3c30", 2), ("#252321", 2), ("#6b6d70", 1)]

OUTFITS = [
    # id, weight, pieces (each garment its own mesh, char_garments.py, 2026-12-10), region colour
    # sources, rolled sleeves (rolled == the outfit wears shirt_rolled, whose forearms are skin)
    # crowd r36 (D203 rulings 1 and 3): the pooled weights (no state known) are the State B shares of
    # OUTFIT_WEIGHTS_BY_STATE (S001 non-scored count). Was crowd pass 8 (PLATE_COUNT, scored plates, retired).
    # crowd r13 (D072 item 6: a light shirt with no waistcoat or jacket read as a bare back at R112 and
    # R003): every shirt-sleeved man without waistcoat, jacket or overalls wears braces (the period norm
    # for trousers of 1913/14, as shirt_braces); under a bib apron they show on the back and shoulders
    dict(id="shirt_apron", weight=0.28, pieces=["shirt_rolled", "trousers", "apron_long", "braces"], shirt="light",
         rolled=True, note="R003: light collarless shirt, sleeves rolled, long canvas apron, dark trousers, braces"),
    dict(id="waistcoat_apron", weight=0.01, pieces=["shirt_long", "trousers", "waistcoat", "apron_half"],
         shirt="light", rolled=False,
         note="R001 centre: dark waistcoat over a light long-sleeved shirt, waist apron"),
    dict(id="stripe_bib_apron", weight=0.02, pieces=["shirt_long", "trousers", "apron_long", "braces"], shirt="stripe",
         rolled=False, note="R001 foreground: striped shirt, white bib apron, braces"),
    dict(id="overalls", weight=0.06, pieces=["shirt_rolled", "overalls"], shirt="light", rolled=True,
         note="R053: bib overalls over a light shirt"),
    dict(id="jacket", weight=0.26, pieces=["jacket", "trousers"], shirt="jacket", rolled=False,
         note="R001 left and far right, R108 every man: dark work jacket"),
    dict(id="jacket_apron", weight=0.02, pieces=["jacket", "trousers", "apron_half"], shirt="jacket", rolled=False,
         note="R108, R001 background: dark jacket with a waist apron over it"),
    # bib apron since 2026-12-10 (was a waist apron): the waist apron is now one mesh worn over
    # a waistcoat or a jacket, and it would stand 4 cm off a bare shirt
    dict(id="stripe_rolled", weight=0.02, pieces=["shirt_rolled", "trousers", "apron_long", "braces"], shirt="stripe",
         rolled=True, note="R001 foreground: striped shirt, sleeves turned back, bib apron, braces"),
    dict(id="waistcoat_rolled", weight=0.07, pieces=["shirt_rolled", "trousers", "waistcoat"], shirt="light",
         rolled=True, note="R001/R053: shirt and waistcoat, sleeves rolled, no apron"),
    dict(id="shirt_braces", weight=0.26, pieces=["shirt_rolled", "trousers", "braces"], shirt="light", rolled=True,
         note="shirt sleeves rolled, high-waisted trousers held by braces, no apron or waistcoat (estimate: "
              "the period norm for men in shirt sleeves; braces are not distinct in R001/R003 at their scale)"),
    # crowd r38 (D217 ruling 4 item 3): a long bib apron worn over the jacket (9 of 31 long aprons in S379: leaves 26,
    # 101b, 102, 108, 141, 145a, 148a, 176b, 281b); apron_long_coat is apron_long laid clear of the jacket
    # (char_mh_build.py _apron_over_jacket)
    dict(id="jacket_apron_long", weight=0.0, pieces=["jacket", "trousers", "apron_long_coat"], shirt="jacket",
         rolled=False, note="S379: long bib apron over a dark work jacket or coat (cylinder machining, brazing)"),
    # crowd r38: the census's pale chore coat or duster (new_light_coat): the jacket piece in a pale palette
    dict(id="coat_light", weight=0.0, pieces=["jacket", "trousers"], shirt="coat", rolled=False,
         note="S379: pale chore coat or duster (leaves 28c, 145b, 149, 211b, 215a, 281a)"),
]

# Retired (D203, D082): the crowd r07 per-state weights counted on the scored plates R001, R108, R002-R004 (their
# by-eye counts are no longer kept here, so no later pass cites them; git history holds them).
# Crowd r36 (D203 rulings 1-3; docs/research/crowd_weights_resource.md section 2.2; docs/sources.md "Added by crowd r34",
# S001 non-scored 1914 plates, 64 photographs, 144 legible upper garments, 107 apron readings; the eight scored plates
# never used). Targets for the realised shares of a state's crowd, not for any man: shirt sleeves 0.58 (56 % plus the
# light long coats, a garment with no piece), jackets 0.28, waistcoat 0.08, overalls 0.06; long aprons 0.32 (34 of 107),
# waist aprons 0.03 (3 of 107). Split over the outfits as in the note: shirt_braces 0.26, shirt_apron 0.28, the striped
# apron outfits 0.02 + 0.02 (ESTIMATE: no striped shirt in the non-scored count; kept small as plausible), jacket 0.26,
# jacket_apron 0.02, waistcoat_rolled 0.07, waistcoat_apron 0.01, overalls 0.06. Confidence low-medium (State B).
# State A (Sept 1913): the same shares, ESTIMATE: no non-scored evidence (no legible 1913 photograph with men exists,
# caps_posture_count.md section 2); the jacket-heavy State A mix (jacket 0.59, ...) came from R001/R108 and is dropped.
# Retired as sources (D203 ruling 3, D082): the crowd r07 A weights (R001, R108), the crowd r18/r32 B weights (hist_r18,
# the flash plates R002, R003, R110-R112), OUTFIT_RANGES_B (hist_r18 ranges) and PLATE_COUNT (crowd pass 8, the eight
# scored plates). No code or test read the two tables; they are deleted, not renamed.
# Was A: jacket 0.59, waistcoat_apron 0.13, jacket_apron 0.08, stripe_bib_apron 0.08, waistcoat_rolled 0.04, shirt_braces
# 0.02, shirt_apron 0.02, stripe_rolled 0.02, overalls 0.02; B: shirt_braces 0.27, shirt_apron 0.22, jacket 0.30,
# jacket_apron 0.04, waistcoat_rolled 0.04, waistcoat_apron 0.03, stripe_bib_apron 0.03, stripe_rolled 0.02, overalls 0.05.
OUTFIT_D203 = {"shirt_braces": 0.26, "shirt_apron": 0.28, "stripe_bib_apron": 0.02, "stripe_rolled": 0.02,
               "jacket": 0.26, "jacket_apron": 0.02, "waistcoat_rolled": 0.07, "waistcoat_apron": 0.01, "overalls": 0.06}
# Crowd r38 (D217): the outfit shares are derived from the census (COSTUME upperGarment x apron), per department:
#   jacket wearers   = jacket + sweater (no sweater piece: a knitted jersey prints dark, as a jacket)
#   long aprons      = long_light + long_mid + long_dark; of them longOverJacketShareOfLong (0.29) over a jacket
#                      (jacket_apron_long), the rest over a shirt (shirt_apron)
#   waist aprons     = half over a jacket (jacket_apron), half over a waistcoat (waistcoat_apron) (estimate: S379 saw 1)
#   striped shirts   = 0 (none in 97 + 81 non-scored shirts; the two outfits stay in the table at weight 0)
#   light coat       = coat_light
# The upper-garment and apron rows are both shares of all men (each of the men readable in it); they are combined as
# independent except where a combination is named (the apron over the jacket). Was OUTFIT_D203 (crowd r34 count).


def _outfit_shares(upper, apron, over_jacket):
    up, ap = _shares(upper), _shares(apron)
    jacket = up.get("jacket", 0) + up.get("new_sweater", 0)
    long_ = ap.get("long_light", 0) + ap.get("long_mid", 0) + ap.get("long_dark", 0)
    waist = ap.get("waist", 0)
    long_j = min(jacket, long_ * over_jacket)
    long_s = min(up.get("shirt", 0), long_ - long_j)
    w = {"shirt_apron": long_s, "shirt_braces": up.get("shirt", 0) - long_s, "stripe_bib_apron": 0.0,
         "stripe_rolled": 0.0, "jacket_apron_long": long_j, "jacket_apron": waist / 2,
         "jacket": jacket - long_j - waist / 2, "waistcoat_apron": waist / 2,
         "waistcoat_rolled": up.get("waistcoat", 0) - waist / 2, "overalls": up.get("overalls", 0),
         "coat_light": up.get("new_light_coat", 0)}
    tot = sum(w.values())
    return {k: round(max(0.0, v) / tot, 4) for k, v in w.items()}


_OVER_J = COSTUME["apron"]["all"]["longOverJacketShareOfLong"]
OUTFIT_BY_DEPT = {d: _outfit_shares(COSTUME["upperGarment"][c], COSTUME["apron"][c], _OVER_J) for d, c in DEPTS.items()}
OUTFIT_ALL = _outfit_shares(COSTUME["upperGarment"]["all"], COSTUME["apron"]["all"], _OVER_J)
OUTFIT_WEIGHTS_BY_STATE = {"A": dict(OUTFIT_ALL), "B": dict(OUTFIT_ALL)}
OUTFIT_WEIGHTS_BY_STATE_DEPT = {"A": {d: dict(w) for d, w in OUTFIT_BY_DEPT.items()},
                                "B": {d: dict(w) for d, w in OUTFIT_BY_DEPT.items()}}
for _o in OUTFITS:
    _o["weight"] = OUTFIT_ALL.get(_o["id"], 0.0)
OUTFIT_SOURCE = {"A": "estimate: State B shares (D217 ruling 5; no non-scored 1913 photograph with men); " + COSTUME_SRC,
                 "B": COSTUME_SRC + " upperGarment x apron, per department"}


def outfit_weights(state=None, dept=None):
    """(id, weight) per outfit: the state's (and department's) weights when given, else the pooled weights."""
    ws = OUTFIT_WEIGHTS_BY_STATE_DEPT.get(state, {}).get(dept) if dept else None
    ws = ws or OUTFIT_WEIGHTS_BY_STATE.get(state)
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
# Crowd r38 (D217 ruling 4 item 1; census S379 headwear, mean of two readers, per department): a soft felt hat
# (hat_felt: the piece char_rig.Body.hat_felt, a worn felt with a creased, pinched crown and a soft brim; it was built
# under the name hat_bowler in crowd pass 8 and drawn in a bowler's black) at about 0.09, and a true bowler
# (hat_bowler: char_rig.Body.hat_bowler, a hard round crown and a curled brim; new piece) at about 0.01. The census
# ids map new_hat_soft_felt -> hat_felt; the rest keep their names. State A: State B with the season estimate
# (stateA.seasonEstimate: cap_knit 0; new_hat_boater 0.01 has no piece and is left out), renormalised.
HEADWEAR_KINDS = ["cap_flat", "cap_flat_low", "cap_flat_back", "cap_knit", "hat_bowler", "none", "hat_felt"]
_HW_ID = {"new_hat_soft_felt": "hat_felt"}


def _headwear_row(row, season=None):
    sh = {_HW_ID.get(k, k): v for k, v in _shares(row).items()}
    for k, v in (season or {}).items():
        k = _HW_ID.get(k, k)
        if k in HEADWEAR_KINDS:
            sh[k] = v
    w = {k: sh.get(k, 0.0) for k in HEADWEAR_KINDS}
    tot = sum(w.values())
    return {k: round(v / tot, 4) for k, v in w.items()}


_SEASON_A = _shares(COSTUME["stateA"]["seasonEstimate"])
HEADWEAR_BY_STATE = {"B": _headwear_row(COSTUME["headwear"]["all"]),
                     "A": _headwear_row(COSTUME["headwear"]["all"], _SEASON_A)}
HEADWEAR_BY_STATE_DEPT = {"B": {d: _headwear_row(COSTUME["headwear"][c]) for d, c in DEPTS.items()},
                          "A": {d: _headwear_row(COSTUME["headwear"][c], _SEASON_A) for d, c in DEPTS.items()}}
HEADWEAR = list(HEADWEAR_BY_STATE["B"].items())
HEADWEAR_SOURCE = {"A": "estimate: State B shares with the season estimate (D217 ruling 5); " + COSTUME_SRC,
                   "B": COSTUME_SRC + " headwear, per department"}


def headwear_weights(state=None, dept=None):
    ws = HEADWEAR_BY_STATE_DEPT.get(state, {}).get(dept) if dept else None
    ws = ws or HEADWEAR_BY_STATE.get(state)
    return [(h, ws.get(h, 0.0) if ws else w) for h, w in HEADWEAR]


# Crowd r38 (D217 ruling 3, K5): moustache 0.25 (range 0.15-0.35) from the census table; was 0.30 (D203 ruling 4).
MOUSTACHE_P = float(COSTUME["grooming"]["moustache"])
MOUSTACHE_SOURCE = COSTUME_SRC + " grooming.moustache (K5: 0.25, range 0.15-0.35; estimate for the point value)"
# Crowd r38 (D217 ruling 4 item 7): steel-rimmed spectacles on 0.09 of men (S379: 8 of 89 readable faces, a lower bound).
SPECTACLES_P = float(COSTUME["grooming"]["spectacles"])
# Crowd r38 (D217 ruling 4 item 4): a leather belt instead of braces on 0.35 of the men not in overalls (S379: 8 belts,
# 15 braces among 23 men whose waist reads; low). Applied to the outfits that wear braces (shirt-sleeved men without
# waistcoat or jacket: the men whose waist reads); the jacket and waistcoat men show neither.
BELT_P = float(COSTUME["trouserSupport"]["all"]["new_belt"]) / sum(_shares(COSTUME["trouserSupport"]["all"]).values())

BODY_IDS = ["b1", "b2", "b3", "b4", "b5"]
BODY_WEIGHTS = [0.34, 0.18, 0.18, 0.12, 0.18]

# field order is part of the rule: never reorder, only append
FIELDS = ["body", "outfit", "shirt", "trousers", "apron", "headwear", "capColour", "skin", "hair",
          "moustache", "jacket", "waistcoat", "face", "sleeves",
          # crowd r38: tone classes, belt, spectacles
          "tone", "apronTone", "overallTone", "trouserTone", "support", "spectacles"]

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
_SD_OUTFITS = ["shirt_braces", "shirt_apron", "waistcoat_rolled", "stripe_rolled"]


def _sleeves_p():
    """Crowd r38: p of the sleeves rule from the census (sleeves.all.rolled) on the pooled State B outfit weights: the
    rolled share among the men without a jacket or coat = overalls (always rolled) + (1 - p) x the SLEEVES_DOWN outfits."""
    w = OUTFIT_ALL
    rolled = float(COSTUME["sleeves"]["all"]["rolled"])
    n = sum(v for k, v in w.items() if not k.startswith("jacket") and k != "coat_light")
    sd = sum(w[k] for k in _SD_OUTFITS)
    return round(min(1.0, max(0.0, 1.0 - (rolled * n - w["overalls"]) / sd)), 4)


# Crowd r38: p from the census (sleeves.all rolled 0.19; S379 113 arms and the earlier count's 73) on the r38 outfit
# weights; was 0.83 (crowd r34 follow-up, the earlier count alone).
SLEEVES_DOWN = dict(p=_sleeves_p(), outfits=_SD_OUTFITS, swap=["shirt_rolled", "shirt_long"])
# Crowd r38: the belt rule (BELT_P) as a piece swap of the outfits that wear braces.
SUPPORT = dict(p=BELT_P, swap=["braces", "belt"])


def outfit_pieces(o, worker_id):
    """(rolled, pieces) of a man in outfit o after the sleeves rule (SLEEVES_DOWN) and the belt rule (SUPPORT)."""
    rolled, pieces = o["rolled"], list(o["pieces"])
    if o["id"] in SLEEVES_DOWN["outfits"] and unit(worker_id, "sleeves") < SLEEVES_DOWN["p"]:
        a, b = SLEEVES_DOWN["swap"]
        rolled, pieces = False, [b if p == a else p for p in pieces]
    a, b = SUPPORT["swap"]
    if a in pieces and unit(worker_id, "support") < SUPPORT["p"]:
        pieces = [b if p == a else p for p in pieces]
    return rolled, pieces


def outfit_variants():
    """Every outfit a man can wear: OUTFITS, the sleeves-down form (id <outfit>.sleeves_down) of those in
    SLEEVES_DOWN["outfits"], and the belt form (<id>.belt) of every form that wears braces, as dicts with id, rolled and
    pieces (for the garment checks)."""
    a, b = SLEEVES_DOWN["swap"]
    out = [dict(id=o["id"], rolled=o["rolled"], pieces=list(o["pieces"])) for o in OUTFITS]
    out += [dict(id=o["id"] + ".sleeves_down", rolled=False, pieces=[b if p == a else p for p in o["pieces"]])
            for o in OUTFITS if o["id"] in SLEEVES_DOWN["outfits"]]
    sa, sb = SUPPORT["swap"]
    out += [dict(id=v["id"] + ".belt", rolled=v["rolled"], pieces=[sb if p == sa else p for p in v["pieces"]])
            for v in list(out) if sa in v["pieces"]]
    return out


# crowd r15 (Part A): face variant of the near men's face texture (world/blender/gen_char_faces.py VARIANTS:
# 0 young clean-shaven, 1 mid-age with a day's stubble, 2 older and weathered, 3 young and grimy). ESTIMATE:
# equal shares, no source counts faces by these classes; the bodies add the bone structure (char_mh.FACE) and
# the moustache field (MOUSTACHE_P, non-scored face count) the moustache. Appended field: no earlier pick changes.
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


# Crowd r38: class shares of the two-step picks (TONE_CLASS), from the census table.
def _norm(d):
    tot = sum(d.values())
    return {k: round(v / tot, 4) for k, v in d.items()}


def _shirt_tone():
    """Shirt class shares by sleeves (census shirtTone.all: light + nearWhite, mid + new_check, dark). A rolled sleeve
    takes no mid (MID_SKIN), so the sleeves-down shirts carry the census's mid share / p (SLEEVES_DOWN): over the
    shirt-sleeved men the classes then come out at the census shares."""
    t = _shares(COSTUME["shirtTone"]["all"])
    lt, md, dk = t["light"] + t.get("nearWhite", 0), t["mid"] + t.get("new_check", 0), t["dark"]
    tot = lt + md + dk
    lt, md, dk = lt / tot, md / tot, dk / tot
    m_down = min(1.0, md / SLEEVES_DOWN["p"])
    return {"down": {"light": round(lt * (1 - m_down) / (lt + dk), 4), "mid": round(m_down, 4),
                     "dark": round(dk * (1 - m_down) / (lt + dk), 4)},
            "rolled": {"light": round(lt / (lt + dk), 4), "mid": 0.0, "dark": round(dk / (lt + dk), 4)}}


SHIRT_TONE = _shirt_tone()


def _apron_tone(row):
    a = _shares(row)
    return _norm({"light": a.get("long_light", 0), "mid": a.get("long_mid", 0), "dark": a.get("long_dark", 0)})


APRON_TONE = _apron_tone(COSTUME["apron"]["all"])
APRON_TONE_BY_DEPT = {d: _apron_tone(COSTUME["apron"][c]) for d, c in DEPTS.items()}
_ot = _shares(COSTUME["lowerBody"]["overallsTone"])
OVERALL_TONE = _norm({"dark": _ot["dark"], "mid": _ot["mid"], "pale": _ot["new_pale"], "hickory": _ot["new_hickory_stripe"]})
_tt = _shares(COSTUME["lowerBody"]["trousers"])
TROUSER_TONE = _norm({"dark": _tt["dark"], "mid": _tt["mid"]})
MID_CLASSES = {"shirt": ["mid"], "overall": ["mid", "hickory"], "trouser": ["mid"], "apron": ["mid"]}


def mid_palette(pal, skin):
    """Entries of a mid class that print at least MID_SKIN["minRatio"] apart from the skin; else the farthest entry."""
    ts = plate_tone(skin)
    out = [(c, w) for c, w in pal if max(ts / plate_tone(c), plate_tone(c) / ts) >= MID_SKIN["minRatio"]]
    if out:
        return out
    return [max(pal, key=lambda e: max(ts / plate_tone(e[0]), plate_tone(e[0]) / ts))]


def class_palette(kind, cls, pal, skin, k=None):
    """The entries of class cls of a garment kind that a man of this skin may wear: a mid class by MID_SKIN, any other
    by COVER_SKIN (after the shirt's contrast rule when k is given)."""
    if cls in MID_CLASSES[kind]:
        return mid_palette(pal, skin)
    return cover_palette(contrast_palette(pal, skin, k) if k else pal, skin)


# Crowd r38 fix (D226 ruling 3, D221 tightened; dev_crowd_r38.md: "reads as shirtless" in R112). A shirt shown on the torso is
# a body-covering top: the 1.3x mid separation (MID_SKIN) is kept only for small regions, so
#  - a mid-class shirt takes the shirt rule against the man's own skin (SHIRT_SKIN, 1.8x either way). The COVER_SKIN rule
#    (lighter 1.8 / darker 2.5) would leave mid shirts only to the two darkest skins (0.055 of men), short of the census
#    share (0.149 of sleeves-down shirts), so the shirt rule is the separation used; a conflict noted for the lead;
#  - the class is drawn first at the census share, raised for the men who can wear a mid shirt by 1 / F (F = their
#    share of the state's skin weights, TOP_SKIN mid feasible share) and taken from light and dark in proportion for the
#    men who cannot, so the pooled class shares hold (costumeShares.test.ts);
#  - a light-class top prints at least lightFloorRatio x the palest skin of the palette (0.221 -> 0.33): the cream
#    #a2a295 (0.302) and the grey-blue #7d8a9c (0.331) sat 1.37-1.50x over the palest skin, and the R112 man in the cream
#    shirt (rolled sleeves, a belt, no braces) read as a bare torso. Estimate: 1.5 lies between the mid (1.3) and the
#    shirt (1.8) separations; the light class share is unchanged, only its entries.
# Aprons, overalls and trousers are worn over or below a shirt and keep MID_SKIN.
TOP_SKIN = dict(midMinRatio=SHIRT_SKIN["minRatio"], lightFloorRatio=1.5)


def top_light_floor():
    """lightFloorRatio x the plate tone of the palest skin of the palette."""
    return TOP_SKIN["lightFloorRatio"] * max(plate_tone(c) for c in SKIN_TONES)


def top_mid_ok(skin):
    """Whether a man of this skin can wear a mid-class top (an entry SHIRT_SKIN apart from his skin)."""
    ts = plate_tone(skin)
    return any(max(ts / plate_tone(c), plate_tone(c) / ts) >= TOP_SKIN["midMinRatio"] for c, _ in SHIRT_CLASSES["mid"])


def top_mid_feasible(state=None):
    """F: share of the state's skin weights that can wear a mid-class top."""
    sw = skin_weights(state)
    tot = sum(w for _, w in sw)
    return sum(w for c, w in sw if top_mid_ok(c)) / tot


def top_tone_weights(tones, skin, state=None):
    """Class weights of a top for this man: mid raised by 1 / F where he can wear it, else 0; light and dark scaled to
    the rest, so the pooled shares equal the census's (mid capped at 1 when F is too small)."""
    mid = tones.get("mid", 0.0)
    tot = sum(tones.values())
    mid /= tot
    if mid <= 0:
        return list(tones.items())
    m = min(1.0, mid / round(top_mid_feasible(state), 6)) if top_mid_ok(skin) else 0.0   # rounded as in tables()
    f = (1.0 - m) / (1.0 - mid)
    return [(k, m if k == "mid" else v / tot * f) for k, v in tones.items()]


def top_palette(cls, skin):
    """Entries of a top's class this man may wear: mid by the shirt rule, light above the floor, then the usual rules."""
    pal = SHIRT_CLASSES[cls]
    if cls == "mid":
        return [(c, w) for c, w in pal if max(plate_tone(skin) / plate_tone(c), plate_tone(c) / plate_tone(skin))
                >= TOP_SKIN["midMinRatio"]] or mid_palette(pal, skin)
    if cls == "light":
        pal = [(c, w) for c, w in pal if plate_tone(c) >= round(top_light_floor(), 6)] or pal
    return cover_palette(contrast_palette(pal, skin, SHIRT_SKIN["minRatio"]), skin)


# Crowd r38 fix (D226 item 5; S379 census note: "The bowler is a foreman in a dark suit", costume_census.md): the bowler
# is worn only with a dark jacket (BOWLER_OUTFITS); for those men its weight is raised by 1 / J (J = the jacket outfits'
# share of the state's and department's outfit weights) so the pooled share stays the census's 0.01; the other men
# draw their headwear without it. Not a placement rule: it depends on the man's own outfit only.
BOWLER_OUTFITS = ["jacket", "jacket_apron_long"]


def man_headwear_weights(outfit, state=None, dept=None):
    hw = headwear_weights(state, dept)
    ow = outfit_weights(state, dept)
    tot = sum(w for _, w in ow)
    j = sum(w for o, w in ow if o in BOWLER_OUTFITS) / tot if tot else 0.0
    if outfit in BOWLER_OUTFITS and j > 0:
        return [(h, w / j if h == "hat_bowler" else w) for h, w in hw]
    return [(h, 0.0 if h == "hat_bowler" else w) for h, w in hw]


def decode(worker_id, state=None, dept=None):
    """Appearance of a worker from his id (stable across runs; outfit, headwear and skin follow the plant
    state's weights when a state is given, OUTFIT_WEIGHTS_BY_STATE, HEADWEAR_BY_STATE, SKIN_WEIGHTS_BY_STATE; and the
    department's (benches, machineShop, chassisLine; department_of) where the census splits them, crowd r38)."""
    body = pick(unit(worker_id, "body"), list(zip(BODY_IDS, BODY_WEIGHTS)))
    outfit = pick(unit(worker_id, "outfit"), outfit_weights(state, dept))
    o = next(x for x in OUTFITS if x["id"] == outfit)
    rolled, opieces = outfit_pieces(o, worker_id)
    head = pick(unit(worker_id, "headwear"), man_headwear_weights(outfit, state, dept))
    skin = pick(unit(worker_id, "skin"), skin_weights(state))
    hair = pick(unit(worker_id, "hair"), hair_palette(skin, head))
    k = SHIRT_SKIN["minRatio"]
    if o["shirt"] == "light":
        # crowd r38: class first (census shirt tone; no mid on a rolled sleeve), then an entry clear of the skin
        cls = pick(unit(worker_id, "tone"), top_tone_weights(SHIRT_TONE["rolled" if rolled else "down"], skin, state))
        shirt_pal = top_palette(cls, skin)
    elif o["shirt"] == "stripe":
        shirt_pal = SHIRT_STRIPE
        if not any(max(plate_tone(skin) / plate_tone(c), plate_tone(c) / plate_tone(skin)) >= k for c, _ in shirt_pal):
            shirt_pal = SHIRT_LIGHT_WHITES     # crowd r11: no stripe ground passes (SHIRT_STRIPE_FALLBACK)
        shirt_pal = cover_palette(contrast_palette(shirt_pal, skin, k), skin)     # crowd r12: COVER_SKIN
    else:
        shirt_pal = SHIRT_LIGHT                # under a jacket or coat: not shown
    shirt = pick(unit(worker_id, "shirt"), shirt_pal)
    if outfit == "overalls":
        ocls = pick(unit(worker_id, "overallTone"), list(OVERALL_TONE.items()))
        trousers = pick(unit(worker_id, "trousers"), class_palette("overall", ocls, OVERALL_CLASSES[ocls], skin))
    else:
        tcls = pick(unit(worker_id, "trouserTone"), list(TROUSER_TONE.items()))
        trousers = pick(unit(worker_id, "trousers"), class_palette("trouser", tcls, TROUSER_CLASSES[tcls], skin))
    acls = pick(unit(worker_id, "apronTone"), list((APRON_TONE_BY_DEPT.get(dept) or APRON_TONE).items()))
    apron = pick(unit(worker_id, "apron"), class_palette("apron", acls, APRON_CLASSES[acls], skin))
    jacket = pick(unit(worker_id, "jacket"), cover_palette(COAT_LIGHT if o["shirt"] == "coat" else JACKET, skin))
    waistcoat = pick(unit(worker_id, "waistcoat"), cover_palette(WAISTCOAT, skin))
    capc = pick(unit(worker_id, "capColour"), {"cap_flat": CAP, "cap_knit": KNIT, "hat_bowler": BOWLER, "hat_felt": FELT,
                                                 "cap_flat_low": CAP, "cap_flat_back": CAP, "none": CAP}[head])
    must = unit(worker_id, "moustache") < MOUSTACHE_P
    face = pick(unit(worker_id, "face"), FACES)
    torso = jacket if o["shirt"] in ("jacket", "coat") else shirt
    colours = {
        "skin_head": skin, "skin_hands": skin, "neck": skin,
        "forearm_lower": skin if rolled else torso,
        "torso_upper": torso, "sleeve_upper": torso,
        "trousers": trousers, "boots": BOOTS, "hair": hair, "moustache": hair,
        "cap": capc, "cap_band": "#121110" if head in HAT_PIECES else capc,
        "apron": apron, "waistcoat": waistcoat, "overall_bib": trousers, "eyes": EYES,
    }
    pieces = ["body", "face_detail"] + opieces
    if head != "none":
        pieces.append(head)
    if must:
        pieces.append("moustache")
    if unit(worker_id, "spectacles") < SPECTACLES_P:
        pieces.append("spectacles")
    return dict(id=worker_id, body=body, outfit=outfit, headwear=head, moustache=must, face=face,
                pieces=pieces, colours=colours)


# crowd r38: the brimmed felt hats take the near-black ribbon band (cap_band)
HAT_PIECES = ["hat_bowler", "hat_felt"]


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
        headwearByState=HEADWEAR_BY_STATE, skinWeightsByState=SKIN_WEIGHTS_BY_STATE, sleevesDown=SLEEVES_DOWN, moustacheProbability=MOUSTACHE_P, faces=[list(x) for x in FACES],
        bareHeadHair=dict(BARE_HEAD_HAIR, plateWeights=PLATE_W), shirtSkin=dict(SHIRT_SKIN, stripeFallback=SHIRT_STRIPE_FALLBACK),
        coverSkin=dict(COVER_SKIN, pieces=["shirt", "trousers", "denim", "jacket", "waistcoat", "apron"],
                       fallback="the single entry farthest from the skin in plate tone (first on ties)"),
        palettes=dict(skin=SKIN, hair=HAIR, shirtLight=SHIRT_LIGHT, shirtStripe=SHIRT_STRIPE,
                      shirtLightWhites=SHIRT_LIGHT_WHITES, trousers=TROUSERS,
                      denim=DENIM, jacket=JACKET, waistcoat=WAISTCOAT, apron=APRON, cap=CAP, knit=KNIT,
                      bowler=BOWLER, boots=BOOTS, eyes=EYES, felt=FELT, coatLight=COAT_LIGHT),
        # crowd r38 (D217): census-driven tables (world/crowd/costume_mix.json) and the two-step tone picks
        costumeSource=COSTUME_SRC, costumeSchema=COSTUME.get("schema"),
        departments=dict(census=DEPTS, machineGroups=MACHINE_GROUPS,
                         rule="world/src/crowdPosture.ts departmentOf: bg.man.<group>.<nn> -> machineShop if group in machineGroups else benches; a line man -> chassisLine if his transport id contains 'chassis', else benches"),
        outfitWeightsByStateDept=OUTFIT_WEIGHTS_BY_STATE_DEPT, headwearByStateDept=HEADWEAR_BY_STATE_DEPT,
        outfitSource=OUTFIT_SOURCE, headwearSource=HEADWEAR_SOURCE,
        toneClass=dict(TONE_CLASS, plateWeights=PLATE_W), midSkin=MID_SKIN, midClasses=MID_CLASSES,
        shirtTone=SHIRT_TONE, apronTone=APRON_TONE, apronToneByDept=APRON_TONE_BY_DEPT, overallTone=OVERALL_TONE,
        overallPrint=OVERALL_PRINT, trouserTone=TROUSER_TONE,
        classPalettes=dict(shirt=SHIRT_CLASSES, overall=OVERALL_CLASSES, trouser=TROUSER_CLASSES, apron=APRON_CLASSES),
        support=SUPPORT, spectaclesProbability=SPECTACLES_P, hatPieces=HAT_PIECES,
        # crowd r38 fix (D226): the top rule and the bowler rule (char_style.top_tone_weights, top_palette,
        # man_headwear_weights)
        topSkin=dict(TOP_SKIN, lightFloorTone=round(top_light_floor(), 6),
                     midFeasible={st: round(top_mid_feasible(st), 6) for st in ("A", "B")}),
        bowlerOutfits=BOWLER_OUTFITS,
        rules=["shirt palette: shirtStripe if outfit.shirt == 'stripe' else shirtLight",
               "crowd r38, shirt (outfit.shirt == 'light'): class = pick(u(tone), shirtTone[rolled ? 'rolled' : 'down']); palette = classPalettes.shirt[class] filtered: a class in midClasses.shirt keeps the entries at least midSkin.minRatio apart from the skin in plate tone (else the single farthest), any other the shirtSkin filter then the coverSkin filter",
               "crowd r38, trousers: overalls -> class = pick(u(overallTone), overallTone), palette classPalettes.overall[class]; else class = pick(u(trouserTone), trouserTone), palette classPalettes.trouser[class]; filtered as the shirt (mid classes by midSkin, others by coverSkin), entry = pick(u(trousers))",
               "crowd r38, apron: class = pick(u(apronTone), apronToneByDept[dept] or apronTone), palette classPalettes.apron[class] filtered as above, entry = pick(u(apron))",
               "crowd r38, jacket: palette coatLight if outfit.shirt == 'coat' else jacket (coverSkin); torso colour = jacket if outfit.shirt is 'jacket' or 'coat'",
               "crowd r38, belt: after the sleeves rule, when the pieces hold support.swap[0] and u(support) < support.p it is replaced by support.swap[1]",
               "crowd r38, spectacles: pieces += 'spectacles' when u(spectacles) < spectaclesProbability (after the moustache)",
               "crowd r38, department: outfitWeightsByStateDept[state][dept] and headwearByStateDept[state][dept] when both are known, else the state's",
               "trousers palette: denim if outfit == 'overalls' else trousers (before crowd r38)",
               "capColour palette by headwear: cap_flat, cap_flat_low, cap_flat_back->cap, cap_knit->knit, hat_bowler->bowler, hat_felt->felt, none->cap (unused)",
               "torso colour = jacket if outfit.shirt == 'jacket' else shirt",
               "sleeves (crowd r34 follow-up): when outfit.id is in sleevesDown.outfits and u(sleeves) < sleevesDown.p, the man wears his sleeves down: rolled = false and the piece sleevesDown.swap[0] is replaced by sleevesDown.swap[1]; else rolled = outfit.rolled and the outfit's pieces",
               "forearm_lower = skin if rolled else torso colour",
               "cap_band = #121110 for a piece in hatPieces, else capColour; overall_bib = trousers; moustache = hair",
               "pieces = body, face_detail, outfit.pieces (after the sleeves rule), headwear (unless none), moustache (if u < p)",
               "outfit weights: outfitWeightsByState[state] when the plant state (A or B) is known (missing id = 0), else outfit.weight",
               "headwear weights: headwearByState[state] when the plant state is known (missing kind = 0), else headwear",
               "skin weights (crowd r36): skinWeightsByState[state] (one weight per palettes.skin entry, in order) when the plant state is known, else skinWeightsByState.B; entries of weight 0 are left out before the pick",
               "hair palette: hair, except headwear none: only the hair entries h with max(t(skin)/t(h), t(h)/t(skin)) >= bareHeadHair.minRatio, t(c) = sum(bareHeadHair.plateWeights * linear(c)) (all of hair if none passes)",
               "shirt palette filter: when outfit.shirt != 'jacket', only the entries s of the shirt palette with max(t(skin)/t(s), t(s)/t(skin)) >= shirtSkin.minRatio (t as for hair; all of the palette if none passes)",
               "stripe fallback: when outfit.shirt == 'stripe' and no entry of shirtStripe passes the shirt filter, the palette is palettes[shirtSkin.stripeFallback] (then filtered the same way)"],
    )


def hex_to_linear(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)
