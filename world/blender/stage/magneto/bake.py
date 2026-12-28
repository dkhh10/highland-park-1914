"""The hall's own bake (world/blender/stage/hall/bake.py, unchanged) for the magneto room: other layout, other output folder, a shorter
probe grid (one plane a metre along the room, as in the hall).   Needs layout.py of this folder first.
  tools/gpu_lock.sh magneto-bake blender -b --factory-startup -t 4 -P world/blender/stage/magneto/bake.py -- --year 1914 --samples 192
  python3.13 world/blender/stage/magneto/bake.py --pack [years]        combine, denoise, encode into assets/stage/magneto/light
  python3.13 world/blender/stage/magneto/bake.py --splat               wear of the floor: assets/stage/magneto/splat_<year>.webp
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); HALL = os.path.join(HERE, "..", "hall"); ROOT = os.path.abspath(os.path.join(HERE, "..", "..", "..", ".."))
sys.path.insert(0, HALL)
LAY = json.load(open(f"{ROOT}/assets/stage/magneto/layout.json")); FT = .3048; PLANES = round((LAY["y"][1] - LAY["y"][0]) / 1.0) + 1


def swap(text, *pairs):
    for a, b in pairs:
        assert a in text, a
        text = text.replace(a, b)
    return text


def run(name, *pairs):
    p = os.path.join(HALL, name); exec(compile(swap(open(p).read(), *pairs), p, "exec"), {"__name__": "__main__", "__file__": p})


PATHS = [("build/hall/bake", "build/magneto/bake"), ("assets/stage/hall/layout.json", "assets/stage/magneto/layout.json")]
if "--pack" in sys.argv:
    sys.argv = [a for a in sys.argv if a != "--pack"]; os.makedirs(f"{ROOT}/assets/stage/magneto/light", exist_ok=True)
    Y = [LAY["y"][0] / FT + 20 * i for i in range(7)]
    # The tracer stops after a few bounces, and beyond the west windows lies more of the plant; the dark half gets a little of that back (estimate, D410): up to 1.9 times
    # where next to nothing arrives, nothing where the windows light it.
    LIFT = "* (1 + 1.1 * np.exp(-(%s @ LUM) / .05))[..., None]"
    run("bake_pack.py", *PATHS, ("    Y = np.maximum(out @ LUM, 1e-5); rng", "    out = out " + LIFT % "out" + "; Y = np.maximum(out @ LUM, 1e-5); rng"), ("    P = [F[..., k, :]", "    m0 = F.mean(3); F = F " + LIFT % "m0" + "[..., None]; P = [F[..., k, :]"), ("assets/stage/hall/light", "assets/stage/magneto/light"), ("(24, 6, 229)", f"(24, 6, {PLANES})"), ("[:, 2, 12:]", "[:, 2, 2:]"), ('D["planBoxes"]["westWall"]', "[]"))
elif "--splat" in sys.argv:
    import numpy as np
    from PIL import Image
    src = open(os.path.join(HALL, "floor_splat.py")).read().split("def make(year)")[0]
    G = {"__name__": "splat", "__file__": os.path.join(HALL, "floor_splat.py")}
    fy = [round(LAY["y"][0] / FT + 20 * i, 3) for i in range(7)]
    exec(swap(src, ("W, H = 512, 4096", "W, H = 512, 768"), ('D["facadeY"][0], D["facadeY"][-1]', f"{fy[0]}, {fy[-1]}")), G)
    band, along, spot, X, Yy, X0, X1, Y0, Y1 = (G[k] for k in ("band", "along", "spot", "X", "Y", "X0", "X1", "Y0", "Y1")); line = LAY["line"] / FT
    for year in ("1913", "1914"):
        s = int(year) + 40; rng = np.random.default_rng(s); n1, n2, n3 = G["big_noise"](s, 9), G["big_noise"](s + 1, 3.1), G["big_noise"](78, 21)
        oil = .05 + .26 * (n3 - .45); wear = np.zeros_like(oil); wet = np.zeros_like(oil)
        for x in G["D"]["rowsX"]:
            for y in fy: oil = oil + .34 * spot(x, y, 2.6, 2.6, 3) * (.5 + n2)
        oil = oil + .28 * np.clip((X0 + 5 - X) / 5, 0, 1) * (.4 + n2) + .2 * np.clip((X - X1 + 2.2) / 2.2, 0, 1)
        # where the men of the line stand all day the floor is trodden bright; under the rail it stays dark, with the oil of the bolts
        a, b = Y0 + 26, Y1 - 26
        wear += .75 * band(line - 2.6, 1.0, 1.6) * along(a, b, 4) + (.75 * band(line + 2.6, 1.0, 1.6) * along(a, b, 4) if year == "1914" else 0) + .5 * band(790, 1.8, 2.5) * along(Y0 + 4, Y1 - 4) + .6 * band(764, 2.2, 2.5) * along(Y0 + 4, Y1 - 4) + .35 * band(782.5, 1.5, 2) * along(Y0 + 12, Y1 - 14)
        oil = oil + .42 * band(line, .9, 1.4) * along(a, b, 4) * (.5 + n2)
        for y in np.arange(a, b, 2.6): oil += .5 * rng.random() * spot(line + rng.uniform(-3, 3), y, rng.uniform(.25, .9), rng.uniform(.25, .9))
        tr = G["tracks"](rng, [([(790, Y0 + 3), (790, Y1 - 3)], 9, .8), ([(764, Y0 + 3), (764, Y1 - 3)], 8, .8), ([(764, Y0 + 50), (770, Y0 + 52), (784, Y0 + 52), (790, Y0 + 56)], 5, .5)], .9)
        wear += .55 * tr; oil += .22 * tr * (.4 + n2)
        for _ in range(7): wet += rng.uniform(.25, .7) * spot(rng.uniform(X0 + 2, X1 - 2), rng.uniform(Y0, Y1), rng.uniform(.8, 2.4), rng.uniform(.8, 3))
        out = np.dstack([oil * (.62 + .8 * n1), wear * (.6 + .7 * n2), wet * (.55 + .9 * n2)])
        Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8), "RGB").save(f"{ROOT}/assets/stage/magneto/splat_{year}.webp", quality=84, method=4); print(year, out.reshape(-1, 3).mean(0).round(3))
else:
    run("bake.py", *PATHS, (", 229)", f", {PLANES})"))
