"""Close CPU preview of hands on their objects: handlook.py <out.png>."""
import sys
from sim import *
def box(a, b, r, r2=None):
    a, b = np.array(a, float), np.array(b, float); d = b - a; d /= np.linalg.norm(d); u = np.cross(d, [0, 0, 1.]); u /= np.linalg.norm(u); v = np.cross(d, u); r2 = r2 or r; V = np.array([p + u * r * i + v * r2 * j for p in (a, b) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); F = [(0, 1, 5), (0, 5, 4), (1, 2, 6), (1, 6, 5), (2, 3, 7), (2, 7, 6), (3, 0, 4), (3, 4, 7), (4, 5, 6), (4, 6, 7), (0, 2, 1), (0, 3, 2)]; return V, np.array(F, np.int32)
P = []; o = 0
def put(V, F, c, cen, off, M=np.eye(3)): P.append(((V - cen) @ M.T + off, F, c))
for m, clip, side, x in (("A", "work", "R", -.36), ("A", "work", "L", -.12), ("C", "push", "R", .12), ("B", "walk", "L", .36)):
    f = figure(m); z = np.load(os.path.join(CACHE, "clips_%s.npz" % m)); t = 40 if m == "A" else 10; R, r = z[clip + "_R"][t], z[clip + "_root"][t]; J = f["J"]; Pj = fk(J, R, r); V = skin(f["V"], f["W"], J, R, Pj); hw = f["W"][:, BI["hand." + side]] + f["W"][:, BI["foreb." + side]] + sum(f["W"][:, i] for b, i in BI.items() if b[0] == "f" and b[1].isdigit() and b.endswith(side)); F = f["bf"][(hw[f["bf"]] > .4).all(1)]; c = Pj[BI["f31." + side]]; tl = np.load(os.path.join(CACHE, "tool_%s.npz" % m)); ex = []
    if m == "A" and side == "R": s = tl["shaft"][t]; ex = [box(tl["nut"], tl["nut"] + s * .25, .004, .008)]
    elif m == "A": ex = [box(tl["rail"] - [.5, .038, 0], tl["rail"] + [.5, -.038, 0], .003, .038), box(tl["rail"] + [-.5, -.003, .015], tl["rail"] + [.5, -.003, .015], .018, .003)]
    elif m == "C": h = tl["handle"]; ex = [box(h - [.4, 0, 0], h + [.4, 0, 0], .017)]
    for k, yaw in ((.13, 2.6 if m != "B" else 1.2), (-.13, .5 if m != "B" else -1.4)):
        M = rot_y(yaw) if (rot_y := lambda a: np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])) else 0; put(V, F, (.42, .28, .2), c, [x, k, 0], M)
        for a, b in ex: q = a.copy(); mid = c; q = np.where(np.abs(q - mid) > .12, mid + np.sign(q - mid) * .12, q) if m != "A" or side == "L" else q; put(q, b, (.25, .27, .3), c, [x, k, 0], M)
preview(sys.argv[1] if len(sys.argv) > 1 else os.path.join(BUILD, "hands.png"), P, (0, .25, 1.6), (0, 0, 0), fov=20, W=1600, H=900, ss=4)
