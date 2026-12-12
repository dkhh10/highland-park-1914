# Lighting diagnostic (light pass 11): the runtime haze source (mean of the six probe faces) at 15 ft and 5 ft along each matched view ray.
import json, math, sys
# usage: python3 probe_ray.py <repo> R001 R002 ...  -> haze source (mean of the six probe faces, x1000) at 15 ft / 5 ft along each view ray
R = sys.argv[1]
d = json.load(open(R + '/assets/light/shop_se.probes.json'))
nx, ny, nz = d['dims']; o = d['origin_ft']; st = d['step_ft']; data = d['data']
def face(ix, iy, iz):
    b = ((iz * ny + iy) * nx + ix) * 18
    f = [data[b + 3 * k: b + 3 * k + 3] for k in range(6)]
    return [0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] for c in f]
def mean6(X, Y, iz):
    fx = min(max((X - o['X']) / st, 0), nx - 1); fy = min(max((Y - o['Y']) / st, 0), ny - 1)
    x0, y0 = int(fx), int(fy); x1, y1 = min(x0 + 1, nx - 1), min(y0 + 1, ny - 1); ax, ay = fx - x0, fy - y0
    v = 0
    for (xx, wx) in ((x0, 1 - ax), (x1, ax)):
        for (yy, wy) in ((y0, 1 - ay), (y1, ay)):
            v += wx * wy * sum(face(xx, yy, iz)) / 6
    return v
for cam in sys.argv[2:]:
    c = json.load(open(f'{R}/world/cameras/{cam}.json')); p, t = c['position'], c['target']
    dx, dy = t['X'] - p['X'], t['Y'] - p['Y']; n = math.hypot(dx, dy); dx /= n; dy /= n
    row = []
    for dm in (0, 5, 10, 20, 30, 45):
        f = dm / 0.3048
        row.append(f"{dm}m:{mean6(p['X'] + dx * f, p['Y'] + dy * f, 2) * 1000:.2f}/{mean6(p['X'] + dx * f, p['Y'] + dy * f, 1) * 1000:.2f}")
    print(cam, ' '.join(row))
