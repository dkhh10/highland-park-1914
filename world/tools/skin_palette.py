"""Crowd r36 (D203 ruling 6): the skin palette from measured skin reflectance, not from plate greys.

    python3 world/tools/skin_palette.py [--json]

Pure Python, no dependencies. Prints the derivation table and the six sRGB hex tones that
world/blender/char_style.py SKIN carries (the runtime reads a palette hex as sRGB and stores it linear,
world/src/crowd.ts rowFor: c.setStyle(hex, SRGBColorSpace); so the hex is the sRGB encoding of the
linear diffuse albedo wanted).

Inputs (docs/sources.md; tabulated in docs/research/hist_r12.md section 2.2):
  S326 NIST (Cooksey, Allen, Tsai 2017), 100 subjects, inner forearm, 8 deg / hemispherical reflectance
       factor (specular included). Per-wavelength percentiles at 400, 451, 499, 649 nm and the 649-nm groups
       light / medium / dark (band 400-451 mean, 499 mean, 649 mean, blue/red 451/649).
  S327 Xiao et al. 2017, d/8 specular included, D65 2 deg: Caucasian forehead L* 59.2 a* 11.6 b* 15.1 and
       inner arm L* 63.0 a* 5.6 b* 14.0 (the only rows of Table 2 held in the ledger).

Method (every step an explicit choice; the estimates are marked):
  1. Spectrum of each tone: piecewise linear through the S326 points at 400, 451, 499 and 649 nm. Between
     499 and 649 nm the measured points miss the haemoglobin band (542/577 nm) and the steep rise after it;
     ESTIMATE (shape of skin spectra, no ledger figure): r(550) = 1.03 r(499), r(577) = r(499),
     r(600) = r(499) + 0.55 (r(649) - r(499)); beyond 649 nm flat to 700 nm x 1.03; below 400 nm flat.
     The linear-interpolation alternative (no dip) is printed for sensitivity.
  2. Reflectance to linear sRGB: CIE 1931 2-deg colour matching functions (the multi-lobe Gaussian fit of
     Wyman, Sloan and Shirley 2013, JCGT 2(2)) under a 6504 K Planck illuminant (stand-in for D65), XYZ to
     linear sRGB (IEC 61966-2-1 matrix), divided by the same for a perfect white so that reflectance 1
     gives (1, 1, 1): the albedo convention of the material library (linear, white = 1).
  3. Check of step 2: the S327 Caucasian inner arm (L*a*b*, D65) converted to linear sRGB must lie near the
     S326 light-group forearm from step 2 (both forearm, both specular included).
  4. Face factor per channel: S327 Caucasian forehead / inner arm, both converted to linear sRGB. Applied to
     every tone (ESTIMATE that the Caucasian ratio holds for the other tones; S327's other groups give the
     same blue ratio, 0.78-0.82, per hist_r12).
  5. Surface reflection: both instruments include the specular part; the runtime material adds its own
     dielectric specular (MeshStandardNodeMaterial, F0 0.04). SURFACE = 0.028 (Fresnel F0 of n = 1.4, a
     textbook index of the stratum corneum: ESTIMATE, no ledger figure) is taken off every channel.
  6. Tones (the six of the palette kept; D203 ruling 6 keeps the count):
       1 S326 90th percentile   2 light group mean   3 median   4 medium group mean
       5 10th percentile (the darkest olive and weathered faces, D203 ruling 5: about 5 %)
       6 dark group mean (n = 8; the State B 0.5 % tone, D203 ruling 5)
     451 nm of the groups = blue/red x 649 nm mean (the group table gives the 400-451 band and the ratio).
"""
import json
import math
import sys

SURFACE = 0.028
# S326 rows (451, 499, 649 nm) and 400 nm where tabulated (hist_r12 2.2); groups: 451 = ratio x 649
TONES = [
    ("p90", "S326 90th percentile", dict(r400=0.237, r451=0.313, r499=0.394, r649=0.620)),
    ("light", "S326 light group mean (n 52)", dict(r400=0.256 * 0.87, r451=0.49 * 0.602, r499=0.369, r649=0.602)),
    ("median", "S326 median", dict(r400=0.195, r451=0.268, r499=0.342, r649=0.574)),
    ("medium", "S326 medium group mean (n 40)", dict(r400=0.201 * 0.87, r451=0.44 * 0.537, r499=0.307, r649=0.537)),
    ("p10", "S326 10th percentile", dict(r400=0.116, r451=0.176, r499=0.245, r649=0.479)),
    ("dark", "S326 dark group mean (n 8)", dict(r400=0.091 * 0.87, r451=0.31 * 0.353, r499=0.148, r649=0.353)),
]
# r400 of the groups: the 400-451 band mean x 0.87 (400 nm is 0.61-0.83 of 451 nm, hist_r12 2.2; the band mean of a
# line from 0.72 x r451 to r451 is 0.86 x r451, so r400 is about 0.87 x the band mean of the light group). The
# 400 nm value moves blue by under 0.002 (CIE z-bar is small there); it is printed in the table, not tuned.
S327 = {"forehead": (59.2, 11.6, 15.1), "inner_arm": (63.0, 5.6, 14.0)}


def g(x, mu, s1, s2):
    s = s1 if x < mu else s2
    return math.exp(-0.5 * ((x - mu) / s) ** 2)


def cmf(lam):
    x = 1.056 * g(lam, 599.8, 37.9, 31.0) + 0.362 * g(lam, 442.0, 16.0, 26.7) - 0.065 * g(lam, 501.1, 20.4, 26.2)
    y = 0.821 * g(lam, 568.8, 46.9, 40.5) + 0.286 * g(lam, 530.9, 16.3, 31.1)
    z = 1.217 * g(lam, 437.0, 11.8, 36.0) + 0.681 * g(lam, 459.0, 26.0, 13.8)
    return x, y, z


def planck(lam_nm, T=6504.0):
    lam = lam_nm * 1e-9
    return 1.0 / (lam ** 5 * (math.exp(1.4388e-2 / (lam * T)) - 1.0))


M = ((3.2406, -1.5372, -0.4986), (-0.9689, 1.8758, 0.0415), (0.0557, -0.2040, 1.0570))


def xyz_to_lin(X, Y, Z):
    return tuple(r[0] * X + r[1] * Y + r[2] * Z for r in M)


def spectrum(t, dip=True):
    pts = [(380, t["r400"]), (400, t["r400"]), (451, t["r451"]), (499, t["r499"])]
    if dip:
        pts += [(550, 1.03 * t["r499"]), (577, t["r499"]), (600, t["r499"] + 0.55 * (t["r649"] - t["r499"]))]
    pts += [(649, t["r649"]), (700, 1.03 * t["r649"]), (780, 1.03 * t["r649"])]

    def f(lam):
        for (a, ra), (b, rb) in zip(pts, pts[1:]):
            if a <= lam <= b:
                return ra + (rb - ra) * (lam - a) / (b - a)
        return pts[-1][1]
    return f


def to_lin(refl):
    acc = [0.0, 0.0, 0.0]
    wht = [0.0, 0.0, 0.0]
    for lam in range(380, 781, 1):
        e = planck(lam)
        c = cmf(lam)
        r = refl(lam)
        for i in range(3):
            acc[i] += e * c[i] * r
            wht[i] += e * c[i]
    rgb = xyz_to_lin(*acc)
    w = xyz_to_lin(*wht)
    return tuple(a / b for a, b in zip(rgb, w))


def lab_to_lin(L, a, b):
    # D65 white, CIE 1976; then the same white normalisation (Xn, Yn, Zn) -> (1, 1, 1)
    fy = (L + 16) / 116
    fx, fz = fy + a / 500, fy - b / 200
    inv = lambda t: t ** 3 if t ** 3 > 0.008856 else (t - 16 / 116) / 7.787
    Xn, Yn, Zn = 0.95047, 1.0, 1.08883
    rgb = xyz_to_lin(inv(fx) * Xn, inv(fy) * Yn, inv(fz) * Zn)
    w = xyz_to_lin(Xn, Yn, Zn)
    return tuple(x / y for x, y in zip(rgb, w))


def enc(c):
    c = max(0.0, min(1.0, c))
    return 12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055


def hexc(rgb):
    return "#" + "".join("%02x" % round(255 * enc(c)) for c in rgb)


def derive():
    arm = lab_to_lin(*S327["inner_arm"])
    fh = lab_to_lin(*S327["forehead"])
    face = tuple(a / b for a, b in zip(fh, arm))
    rows = []
    for key, label, t in TONES:
        fore = to_lin(spectrum(t, True))
        fore_lin = to_lin(spectrum(t, False))
        alb = tuple(max(0.0, c * k - SURFACE) for c, k in zip(fore, face))
        alb_lin = tuple(max(0.0, c * k - SURFACE) for c, k in zip(fore_lin, face))
        rows.append(dict(tone=key, source=label, input=t, forearm_lin=fore, face_albedo_lin=alb, hex=hexc(alb),
                         face_albedo_lin_nodip=alb_lin, hex_nodip=hexc(alb_lin),
                         lum=0.2126 * alb[0] + 0.7152 * alb[1] + 0.0722 * alb[2], b_over_r=alb[2] / alb[0]))
    light_fore = rows[1]["forearm_lin"]
    return dict(s327_inner_arm_lin=arm, s327_forehead_lin=fh, face_factor=face, surface=SURFACE,
                check_light_forearm_vs_s327_arm=tuple(a / b for a, b in zip(light_fore, arm)), rows=rows)


if __name__ == "__main__":
    d = derive()
    if "--json" in sys.argv:
        print(json.dumps(d, indent=1))
        sys.exit(0)
    f3 = lambda v: " ".join("%.3f" % x for x in v)
    print("S327 Caucasian inner arm, linear sRGB: %s; forehead %s; face factor (forehead / arm) %s" % (
        f3(d["s327_inner_arm_lin"]), f3(d["s327_forehead_lin"]), f3(d["face_factor"])))
    print("check: S326 light-group forearm / S327 Caucasian inner arm = %s" % f3(d["check_light_forearm_vs_s327_arm"]))
    print("%-7s %-32s %-20s %-20s %-8s %-6s %-6s %s" % ("tone", "source", "forearm lin", "face albedo lin", "hex", "lum", "B/R", "hex (no dip)"))
    for r in d["rows"]:
        print("%-7s %-32s %-20s %-20s %-8s %.3f  %.2f   %s" % (r["tone"], r["source"], f3(r["forearm_lin"]),
                                                            f3(r["face_albedo_lin"]), r["hex"], r["lum"], r["b_over_r"], r["hex_nodip"]))
