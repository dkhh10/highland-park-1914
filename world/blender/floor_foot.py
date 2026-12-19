"""Light pass 43 (D194 ruling 4, D195 (a)): floor wear from foot traffic, for the plan floor mask.

Pure numpy, no bpy: light_pass.py floor_mask() calls `foot_traffic` (loaded with runpy), and the
pass-43 preview script calls it on the shipped mask to judge the term without Blender.

Inputs are positions only (never a KPI value):
- `men`: where a man stands to work, as the crowd places him: background_se.json `men` (X, Y, rotZ,
  state, group; every state since light pass 45) and the magneto stations of both layouts (the station rule of light_pass.py
  cause_grime: entry end + base + step x index along the axis, standOff off it on the station's side).
- `aisles`: the worn aisles along the magneto lines (both states; centre line and half width from the
  pattern's aisle band, light_pass.py line_pattern), walked by the men of the line and the men who fill
  its troughs.

Model (values in world/materials/library.json grimeModel.floorMask.footTraffic, every one an estimate):
- standing: at each man's feet an oval, long along the bench or line (he shifts sideways), short
  towards it: oil and dirt trodden in from boots and hands (R), worn grain (G, the runtime draws it
  along the boards with the strands noise), a little grit ground in at the feet (B);
- row lane: the walk behind a row of men (to the next place, the bins, out of the row), a lighter
  worn lane joining neighbours of the same group within maxGap_ft, offset behind them;
- aisle walk: dirt trodden into the line aisles (R). The aisles' worn grain (G) is the pattern's
  (light pass 20) and is not changed.
State: the mask is shared by both states (one floor atlas, and the floor material is at the 16-texture
limit). The magneto lines of both states are drawn (cause_grime, line_pattern), so the stations of both
states are. Light pass 45: the background men of both states are drawn too (footTraffic.states
"union"; pass 43 took only men standing in both states). Wear is long-term: the piston benches stood
in both states (D199), so the old-style crews' wear is still in the boards under the 1914 crews. The
caller passes the one-state men after the others, so the draws of the rest do not move.
Everything is combined with max(), as the other terms of the mask are.
"""
import math

import numpy as np


def _rows(men, along_tol_ft, max_gap_ft):
    """Rows of men: same group, state and facing, on one line across (within along_tol_ft), split where
    neighbours are more than max_gap_ft apart. Returns lists of man dicts sorted along the row."""
    by = {}
    for m in men:
        if not m.get("group"):
            continue
        a = math.radians(m["rotZ"])
        ux, uy = math.cos(a), math.sin(a)                 # along the bench (local X)
        across = -m["X"] * uy + m["Y"] * ux
        key = (m["group"], m["state"], round(m["rotZ"]) % 360)
        by.setdefault(key, []).append((across, m["X"] * ux + m["Y"] * uy, m))
    rows = []
    for key, lst in by.items():
        lst.sort(key=lambda t: t[0])
        clusters, cur = [], [lst[0]]
        for t in lst[1:]:
            if abs(t[0] - cur[-1][0]) <= along_tol_ft:
                cur.append(t)
            else:
                clusters.append(cur)
                cur = [t]
        clusters.append(cur)
        for c in clusters:
            c.sort(key=lambda t: t[1])
            row = [c[0]]
            for t in c[1:]:
                if t[1] - row[-1][1] > max_gap_ft:
                    rows.append([r[2] for r in row])
                    row = []
                row.append(t)
            rows.append([r[2] for r in row])
    return rows


def foot_traffic(XX, YY, s, oil, wear, litter, men, aisles, P, rng, log=print):
    """Adds the foot-traffic terms in place. XX, YY: plan ft of each texel (row 0 south), s: ft per texel.
    men: dicts X, Y, rotZ (deg; facing = (sin, -cos)), group (None: no row lane).
    aisles: list of ((xa, ya), (xb, yb), halfWidth_ft). P: footTraffic parameters. rng: own generator."""
    H, W = XX.shape
    X0, Y0 = XX[0, 0] - s / 2, YY[0, 0] - s / 2

    def win(px, py, r):
        i0, i1 = max(int((py - Y0 - r) / s), 0), min(int((py - Y0 + r) / s) + 1, H)
        j0, j1 = max(int((px - X0 - r) / s), 0), min(int((px - X0 + r) / s) + 1, W)
        return (slice(i0, i1), slice(j0, j1)) if i1 > i0 and j1 > j0 else None

    def oval(cx, cy, rot, ha, hc, soft):
        """Flat-topped oriented oval (half axes ha along, hc across, ft), soft edge `soft` ft. -> (window, value)"""
        w_ = win(cx, cy, max(ha, hc) + soft)
        if w_ is None:
            return None, None
        ca, sa = math.cos(rot), math.sin(rot)
        dx, dy = XX[w_] - cx, YY[w_] - cy
        lx, ly = dx * ca + dy * sa, -dx * sa + dy * ca
        d = (np.hypot(lx / ha, ly / hc) - 1) * min(ha, hc)   # roughly ft outside the outline
        return w_, np.clip(0.5 - d / soft, 0, 1)

    def seg(xa, ya, xb, yb, hw, soft):
        """Lane of half width hw along a segment, soft edge, flat top. -> (window, value)"""
        r_ = hw + soft
        i0, i1 = max(int((min(ya, yb) - Y0 - r_) / s), 0), min(int((max(ya, yb) - Y0 + r_) / s) + 1, H)
        j0, j1 = max(int((min(xa, xb) - X0 - r_) / s), 0), min(int((max(xa, xb) - X0 + r_) / s) + 1, W)
        if i1 <= i0 or j1 <= j0:
            return None, None
        w_ = (slice(i0, i1), slice(j0, j1))
        dx, dy = xb - xa, yb - ya
        L2 = max(dx * dx + dy * dy, 1e-9)
        t = np.clip(((XX[w_] - xa) * dx + (YY[w_] - ya) * dy) / L2, 0, 1)
        d = np.hypot(XX[w_] - (xa + t * dx), YY[w_] - (ya + t * dy))
        return w_, np.clip(0.5 - (d - hw) / soft, 0, 1)

    def put(w_, v, k, sp):
        if w_ is None:
            return
        # worn grain shows on dry boards only: on boards already oiled towards the soak (dryUntil), abraded fibres are
        # re-wetted and stay dark (the runtime's wear term lightens, which on a soaked board would read as a pale patch)
        dry = np.clip(1 - oil[w_] / P["wearDryUntil"], 0, 1)
        if sp.get("wear", 0) > 0:
            wear[w_] = np.maximum(wear[w_], v * sp["wear"] * k * dry)
        for arr, key in ((oil, "oil"), (litter, "litter")):
            if sp.get(key, 0) > 0:
                arr[w_] = np.maximum(arr[w_], v * sp[key] * k)

    st, rl, aw = P["standing"], P["rowLane"], P["aisleWalk"]
    for m in men:
        a = math.radians(m["rotZ"])
        fx, fy = math.sin(a), -math.cos(a)                   # facing
        # feet a little towards the work from the placement point (toes at the bench edge)
        cx = m["X"] + fx * st["towardWork_ft"] + rng.normal(0, st["jitter_ft"])
        cy = m["Y"] + fy * st["towardWork_ft"] + rng.normal(0, st["jitter_ft"])
        k = 1 - st["vary"] + st["vary"] * rng.random()
        w_, v = oval(cx, cy, a, st["halfAlong_ft"], st["halfAcross_ft"], st["soft_ft"])
        put(w_, v, k, st)
    rows = _rows(men, rl["acrossTol_ft"], rl["maxGap_ft"])
    n_ln = 0
    for row in rows:
        a = math.radians(row[0]["rotZ"])
        bx, by = -math.sin(a), math.cos(a)                   # behind the men
        back = [(m["X"] + bx * rl["behind_ft"], m["Y"] + by * rl["behind_ft"]) for m in row]
        for (xa, ya), (xb, yb) in zip(back[:-1], back[1:]):
            w_, v = seg(xa, ya, xb, yb, rl["halfWidth_ft"], rl["soft_ft"])
            put(w_, v, 1.0, rl)
            n_ln += 1
    for (xa, ya), (xb, yb), hw in aisles:
        w_, v = seg(xa, ya, xb, yb, hw, aw["soft_ft"])
        put(w_, v, 1.0, aw)
    log(f"foot traffic: {len(men)} standing places, {len(rows)} rows, {n_ln} row-lane segments, {len(aisles)} line aisles")
    return {"standing": len(men), "rows": len(rows), "rowLanes": n_ln, "aisles": len(aisles)}
