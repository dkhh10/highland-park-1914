# Lighting diagnostic (light pass 12, task 3): the runtime haze source along the rays of the
# matched views' roof and far-window zones and of the tour views' far rectangles, under
#   old: iso + Ld HG_g(keyLight . view) / 4   (lobe collimated, global keyLight direction)
#   new: c0 HG_{g g_s}(d . view)              (probe field HG-shaped: the cube's own L0 and L1)
# where c0 = mean of the six faces, d and g_s from the cube's odd part (l1 data):
#   radiance band-1 vector c1 = 1.5 x l1 (cx, cy, cz)   [the clamped cosine's band-1 factor is 2/3
#   and its odd bands above 1 vanish, so (f+ - f-)/2 is exactly 2/3 of the radiance's band 1]
#   g_s = |c1| / (3 c0), d = c1 / |c1|.
# Prints the source x1000 (Rec.709 luminance, unit of the probes) at 8, 11, 14 and 17 ft along each
# ray, at the camera's plan position (as the runtime), and the ratio new/old.
#   python3 tools/haze_source_compare.py <repo>
import json, math, sys

R = sys.argv[1]
d = json.load(open(R + '/assets/light/shop_se.probes.json'))
nx, ny, nz = d['dims']; o = d['origin_ft']; st = d['step_ft']; Z = d['Z_ft']
data, l1, lob = d['data'], d['l1']['data'], d['dominantLobe']['data']
L = json.load(open(R + '/world/lighting/shop_se.json'))
g = L['haze']['anisotropy_g']
kl = L['keyLight']['direction_plant']  # plant X east, Y north, Z up
KEY = (kl['X'], kl['Y'], kl['Z'])
lum = lambda c: 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]

def probe(ix, iy, iz):
    i = (iz * ny + iy) * nx + ix
    f = [lum(data[i * 18 + 3 * k:i * 18 + 3 * k + 3]) for k in range(6)]
    c = [lum(l1[i * 12 + 3 * k:i * 12 + 3 * k + 3]) for k in range(4)]
    # world (x, y up, z = -north) -> plant (X, Y north, Z up)
    c1 = (1.5 * c[1], -1.5 * c[3], 1.5 * c[2])
    ld = lob[i * 6:i * 6 + 6]
    ldir = (ld[0], -ld[2], ld[1])
    return sum(f) / 6, c1, ldir, lum(ld[3:6])

def at(X, Y, iz):
    fx = min(max((X - o['X']) / st, 0), nx - 1); fy = min(max((Y - o['Y']) / st, 0), ny - 1)
    x0, y0 = int(fx), int(fy); x1, y1 = min(x0 + 1, nx - 1), min(y0 + 1, ny - 1); ax, ay = fx - x0, fy - y0
    acc = [0, [0, 0, 0], [0, 0, 0], 0]
    for (xx, wx) in ((x0, 1 - ax), (x1, ax)):
        for (yy, wy) in ((y0, 1 - ay), (y1, ay)):
            c0, c1, ldir, Ld = probe(xx, yy, iz); w = wx * wy
            acc[0] += w * c0; acc[3] += w * Ld
            for k in range(3): acc[1][k] += w * c1[k]; acc[2][k] += w * ldir[k]
    return acc

def hg(G, cos):
    return (1 - G * G) / max(1 + G * G - 2 * G * cos, 1e-6) ** 1.5

def src_levels(X, Y, v):
    old, new = [], []
    for iz in range(nz):
        c0, c1, ldir, Ld = at(X, Y, iz)
        n = math.sqrt(sum(x * x for x in ldir)) or 1
        share = sum(abs(x) for x in ldir) / n / 6
        iso = max(0, c0 - Ld * share)
        cosk = sum(KEY[k] * v[k] for k in range(3))
        old.append(iso + Ld * hg(g, cosk) / 4)
        m = math.sqrt(sum(x * x for x in c1)); gs = min(0.95, m / (3 * c0)) if c0 > 0 else 0
        dd = [x / m for x in c1] if m > 0 else [0, 0, 1]
        new.append(c0 * hg(g * gs, sum(dd[k] * v[k] for k in range(3))))
    return old, new

def interp(vals, zft):
    if zft <= Z[0]: return vals[0]
    for k in range(len(Z) - 1):
        if zft <= Z[k + 1]: return vals[k] + (vals[k + 1] - vals[k]) * (zft - Z[k]) / (Z[k + 1] - Z[k])
    return vals[-1]

def ray_dir(cam, fx, fy, aspect):
    p, t = cam['position'], cam['target']
    fwd = [t['X'] - p['X'], t['Y'] - p['Y'], t['Z'] - p['Z']]; n = math.sqrt(sum(x * x for x in fwd)); fwd = [x / n for x in fwd]
    right = [fwd[1], -fwd[0], 0]; n = math.hypot(right[0], right[1]); right = [x / n for x in right]
    up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]]
    th = math.tan(math.radians(cam['hfov_deg']) / 2); tv = th / aspect
    sx, sy = (2 * fx - 1) * th, (1 - 2 * fy) * tv
    v = [fwd[k] + sx * right[k] + sy * up[k] for k in range(3)]; n = math.sqrt(sum(x * x for x in v))
    return [x / n for x in v]

zones = json.load(open(R + '/world/materials/tone_regions.json'))['regions']
tour = {w['id']: w for w in json.load(open(R + '/world/cameras/tour.json'))['waypoints']}
FAR = {'W01': [0.28, 0.28, 0.12, 0.15], 'W02': [0.00, 0.15, 0.20, 0.20], 'W10': [0.00, 0.38, 0.25, 0.15]}
rows = []
for cam_id in ['R001', 'R002', 'R003', 'R004', 'R108', 'R110', 'R111', 'R112']:
    cam = json.load(open(f'{R}/world/cameras/{cam_id}.json'))
    for z in ('roof', 'farWindow'):
        r = zones[cam_id][z]
        rows.append((cam_id, z, cam, ((r[0] + r[1]) / 2, (r[2] + r[3]) / 2), cam.get('sensorAspect', 1.5)))
for w, r in FAR.items():
    cam = dict(tour[w]); rows.append((w, 'far', cam, (r[0] + r[2] / 2, r[1] + r[3] / 2), 16 / 9))
print('view zone    elev  az   | old src x1000 at 8/11/14/17 ft | new src | new/old')
for cid, z, cam, (fx, fy), asp in rows:
    v = ray_dir(cam, fx, fy, asp)
    old, new = src_levels(cam['position']['X'], cam['position']['Y'], v)
    hs = (8, 11, 14, 17)
    o_ = [interp(old, h) * 1000 for h in hs]; n_ = [interp(new, h) * 1000 for h in hs]
    print(f"{cid} {z:9s} {math.degrees(math.asin(v[2])):5.1f} {math.degrees(math.atan2(v[1], v[0])):5.0f} | " + ' '.join(f'{x:5.2f}' for x in o_) + ' | ' + ' '.join(f'{x:5.2f}' for x in n_) + ' | ' + ' '.join(f'{b / a:4.2f}' for a, b in zip(o_, n_)))
