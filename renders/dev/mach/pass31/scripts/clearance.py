# Scratch (machinery pass 31): clearances of the north-west end piece (mach.bg.pipe_r112_nw_end, bg.r112_member_ends.03)
# to its neighbours, from the same numbers the builders use (build_background.py, build_env.py, the layouts): every
# piece as a segment with a radius (its half-diagonal for boxes), distance = axis-to-axis minus both radii.
# Negative = overlap; ~0 where contact is intended (strap tab on the chord).
#   python3 build/pass31/clearance.py   (from the worktree root)
import json
import math

D = json.load(open("world/layout/dressing_se.json"))
B = json.load(open("world/layout/background_se.json"))
SE = (589.96, 141.309)
ROT = math.radians(125.179)
L = 11.588
R_M = 0.25
ZC = 9.3 + R_M
TOP = 9.3 + 2 * R_M
CHORD_UNDER = 13.0 - 0.15 - 0.25 / 2       # build_background CHORD_UNDER
YF = 30 + round((150.0 - 30) / (538 / 27 / 2)) * (538 / 27 / 2)   # frame line Y (SE block Y 30-568, 27 teeth, 2 frames)


def along(s, z):
    return (SE[0] + s * math.cos(ROT), SE[1] + s * math.sin(ROT), z)


def segdist(p1, q1, p2, q2):
    """Closest distance between segments p1q1 and p2q2 (3D), by dense sampling plus refinement."""
    def lerp(a, b, t):
        return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))
    best = (1e9, 0, 0)
    N = 200
    for i in range(N + 1):
        a = lerp(p1, q1, i / N)
        for j in range(N + 1):
            b = lerp(p2, q2, j / N)
            d = math.dist(a, b)
            if d < best[0]:
                best = (d, i / N, j / N)
    return best[0]


foot = along(L - 0.2, TOP + 0.02)
FX = foot[0]
head = (FX, YF + 0.125 + 0.02, CHORD_UNDER)
tab_top = (FX, head[1], CHORD_UNDER + 0.25 + 0.02)
lip_end = (FX, head[1] - 0.1 - 0.02, tab_top[2])
STRAP_R = math.hypot(0.05, 0.02)
pieces = {
    "strap": (foot, head, STRAP_R),
    "tab": (head, tab_top, STRAP_R),
    "lip": ((FX, head[1] + 0.02, tab_top[2]), lip_end, STRAP_R),
    "cap": (along(L - 0.12, ZC), along(L + 0.03, ZC), 3.25 / 12 + 0.02),
}
print(f"frame line Y {YF:.3f}; strap foot ({foot[0]:.3f}, {foot[1]:.3f}, {foot[2]:.3f}) head ({head[0]:.3f}, {head[1]:.3f}, {head[2]:.3f}); "
      f"length {math.dist(foot, head):.3f} ft, {math.degrees(math.atan2(foot[1] - head[1], head[2] - foot[2])):.1f} deg off vertical")
zs = 10.25
ys = foot[1] - (foot[1] - head[1]) * (zs - foot[2]) / (head[2] - foot[2])
print(f"strap centre at shaft height {zs}: Y {ys:.3f}, {ys - YF:.3f} ft north of the shaft axis")

# neighbours
JS_R = max(1.9375 / 24, 0.07)
seg0 = next(p for p in D["placements"] if p.get("id") == "far.far_line_bay_shafting.01")["at"]
W0 = seg0["X"]
nb = {}
nb["hung shaft (Y 149.556, 10.25 ft, r 0.081)"] = ((W0, YF, 10.25), (W0 + 19.846, YF, 10.25), JS_R)
nb["shaft west coupling (r 0.3)"] = ((W0 + 0.02, YF, 10.25), (W0 + 0.26, YF, 10.25), 0.3)
for hx in (5.0, 15.0):
    for sg in (-1, 1):
        nb[f"shaft hanger rod x+{hx:.0f} side {sg:+d}"] = ((W0 + hx, YF + sg * 0.15, CHORD_UNDER - 0.06), (W0 + hx, YF + sg * 0.1, 10.45), math.hypot(0.05, 0.035))
    nb[f"shaft bearing box x+{hx:.0f}"] = ((W0 + hx - 0.22, YF, 10.25), (W0 + hx + 0.22, YF, 10.25), math.hypot(0.15, 0.19))
    nb[f"shaft clamp plate x+{hx:.0f}"] = ((W0 + hx - 0.3, YF, CHORD_UNDER - 0.03), (W0 + hx + 0.3, YF, CHORD_UNDER - 0.03), math.hypot(0.2, 0.03))
pul = next(p for p in D["placements"] if p.get("id") == "far.far_line_bay_shafting.05")["at"]
# hidden 24-in pulley (laid out, not drawn): a disc of radius 1 ft, face 0.4 ft, in the Y-Z plane
best = 1e9
for k in range(360):
    a = math.radians(k)
    for rr in (1.0, 0.75, 0.5, 0.25, 0.0):
        c = (pul["X"], YF + rr * math.cos(a), 10.25 + rr * math.sin(a))
        best = min(best, segdist(foot, head, (c[0] - 0.2, c[1], c[2]), (c[0] + 0.2, c[1], c[2])) - STRAP_R) if k % 10 == 0 else best
print(f"  strap  to hidden 24-in pulley at X {pul['X']} (disc r 1 ft, face 0.4 ft; not drawn): {best:.3f} ft")
for p in D["placements"]:
    if p.get("asset") == "env.shop.drop_cord" and math.hypot(p["at"]["X"] - FX, p["at"]["Y"] - YF) < 8:
        nb[f"drop cord {p['id']} ({p['at']['X']}, {p['at']['Y']}) state {p.get('state')}"] = ((p["at"]["X"], p["at"]["Y"], 5.3), (p["at"]["X"], p["at"]["Y"], 12.5), 0.16)
for (y, z, nom) in [(143.0, 11.0, 3.0), (145.0, 10.6, 1.25), (146.5, 11.2, 2.0), (155.0, 10.7, 1.25), (156.5, 11.1, 3.0), (157.5, 10.6, 2.0)]:
    od = {1.25: 1.660, 2.0: 2.375, 3.0: 3.500}[nom]
    nb[f"lattice run Y {y} z {z} ({nom} in)"] = ((582.231, y, z), (602.077, y, z), od / 24)
for sx in (4.0, 14.0):
    nb[f"lattice hanger bar X {582.231 + sx:.3f}"] = ((582.231 + sx, 141.5, 12.725), (582.231 + sx, 159.5, 12.725), 0.1)
nb["chord on Y 149.556 (contact intended: tab)"] = ((582.83, YF, 12.85), (598.0, YF, 12.85), 0.0)
for name, (p, q, r) in nb.items():
    for pn, (a, b, ra) in pieces.items():
        if name.startswith("chord"):
            # box Y +-0.125, z 12.725-12.975: report the gap to its faces
            d = segdist(a, b, (582.83, YF + 0.125, 12.725), (598.0, YF + 0.125, 12.725))
            d2 = segdist(a, b, (582.83, YF + 0.125, 12.975), (598.0, YF + 0.125, 12.975))
            print(f"  {pn:5s} to chord north edge (underside / top): {d - 0.02:.3f} / {d2 - 0.02:.3f} ft (axis distance minus half-thickness)")
            continue
        d = segdist(a, b, p, q) - r - ra
        print(f"  {pn:5s} to {name}: {d:.3f} ft")
# lamps within 6 ft in plan
for p in D["placements"] + B["placements"]:
    if "lamp" in p.get("asset", "") and math.hypot(p["at"]["X"] - FX, p["at"]["Y"] - YF) < 6:
        print("  lamp within 6 ft:", p["id"], p["at"])
print("lamps within 6 ft in plan in the layouts: listed above (none if no line)")
