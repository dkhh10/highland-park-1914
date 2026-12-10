"""
Procedural PBR texture generator for the shared material library (world/materials/library.json).

Everything is computed from seeded, tileable value noise in numpy: no image of any kind is read,
and never a reference photograph (CLAUDE.md guardrail 6). Deterministic: the seed of a slot is a
hash of its id, so a re-run gives identical files.

Run from the repository root (Blender only provides numpy and image writing):
    blender -b --factory-startup -P world/materials/gen_textures.py -- [--only mat.env.wood_block,...]

Outputs per slot (file stem = slot id):
    build/tex/<id>.albedo.png   sRGB colour (RGBA when the slot has alpha)      git-ignored
    build/tex/<id>.normal.png   tangent-space normal, OpenGL convention (+Y up)  git-ignored
    build/tex/<id>.orm.png      R occlusion (cavity), G roughness, B metalness   git-ignored
    assets/tex/<id>.{albedo,normal,orm}.webp   downscaled to shipPx (temporary until KTX2,
                                               world/tools/encode_ktx2.sh)
    assets/tex/tex.macro.noise.webp           world-space macro variation (linear)
    assets/tex/index.json                     file list, sizes, bytes
"""
import hashlib
import json
import math
import os
import sys

import bpy
import numpy as np

ROOT = os.getcwd()
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ONLY = ARGS[ARGS.index("--only") + 1].split(",") if "--only" in ARGS else None
LIB = json.load(open(os.path.join(ROOT, "world/materials/library.json")))
SRC = os.path.join(ROOT, "build/tex")      # pass 4: intermediates outside the scanned trees (D017 item 5)
OUT = os.path.join(ROOT, "assets/tex")


# ---- noise ---------------------------------------------------------------------------------
def rng_for(key):
    return np.random.default_rng(int(hashlib.sha1(key.encode()).hexdigest()[:8], 16))


def vnoise(rng, R, cx, cy=None):
    """Tileable value noise, R x R pixels, cx x cy lattice cells (periodic), smoothstep blend."""
    cy = cx if cy is None else cy
    g = rng.random((cy, cx)).astype(np.float32)
    xs = np.arange(R, dtype=np.float32) * cx / R
    ys = np.arange(R, dtype=np.float32) * cy / R
    x0 = np.floor(xs).astype(int); fx = xs - x0; x1 = (x0 + 1) % cx
    y0 = np.floor(ys).astype(int); fy = ys - y0; y1 = (y0 + 1) % cy
    sx = fx * fx * (3 - 2 * fx)
    sy = fy * fy * (3 - 2 * fy)
    a = g[np.ix_(y0, x0)]; b = g[np.ix_(y0, x1)]
    c = g[np.ix_(y1, x0)]; d = g[np.ix_(y1, x1)]
    top = a + (b - a) * sx[None, :]
    bot = c + (d - c) * sx[None, :]
    return top + (bot - top) * sy[:, None]


def fbm(rng, R, c0, octaves=5, gain=0.5, aspect=1.0):
    """Tileable fBm in [0, 1]; aspect > 1 stretches features along X (cells fewer in X)."""
    out = np.zeros((R, R), np.float32)
    amp, tot = 1.0, 0.0
    c = c0
    for _ in range(octaves):
        cx = max(1, int(round(c / aspect)))
        out += amp * vnoise(rng, R, cx, int(c))
        tot += amp
        amp *= gain
        c *= 2
    return out / tot


def blur(a, r):
    """Separable periodic box blur (3 passes ~ gaussian), radius r px."""
    if r < 1:
        return a
    out = a
    for _ in range(3):
        for ax in (0, 1):
            acc = np.zeros_like(out)
            for k in range(-r, r + 1):
                acc += np.roll(out, k, axis=ax)
            out = acc / (2 * r + 1)
    return out


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def col(c):
    return np.array(c, np.float32)[None, None, :]


def normal_from_height(h, strength, tile_m, R):
    """OpenGL tangent normal from a height field in metres-equivalent units (periodic)."""
    px = tile_m / R
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px)
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px)
    nx, ny = -dx * strength, -dy * strength
    nz = np.ones_like(h)
    L = np.sqrt(nx * nx + ny * ny + nz * nz)
    return np.stack([nx / L * 0.5 + 0.5, ny / L * 0.5 + 0.5, nz / L * 0.5 + 0.5], -1)


def cavity(h, r=3):
    """Cavity occlusion: how far below its neighbourhood a texel lies (0 = deep, 1 = open)."""
    d = h - blur(h, r)
    s = np.std(d) + 1e-6
    return np.clip(1.0 + np.minimum(d, 0) / (3 * s), 0.4, 1.0)


# ---- recipes: return (albedo sRGB HxWx3, alpha or None, height (m), rough, metal) ------------
def woodBlock(p, R, rng, tile):
    bw, bh = p["block_m"]                      # block length along U, width along V
    nu, nv = int(round(tile / bw)), int(round(tile / bh))
    u = (np.arange(R) + 0.5) / R * nu
    v = (np.arange(R) + 0.5) / R * nv
    V, U = np.meshgrid(v, u, indexing="ij")
    row = np.floor(V).astype(int)
    Us = U + 0.5 * (row % 2)                   # running bond
    cu = np.floor(Us).astype(int) % nu
    fu, fv = Us - np.floor(Us), V - row
    ident = rng.random((nv, nu)).astype(np.float32)
    bid = ident[row % nv, cu]
    c0, c1 = col(p["colors"][0]), col(p["colors"][1])
    base = lerp(c0, c1, bid[..., None])
    # end-grain growth rings, centre per block
    ccx = rng.random((nv, nu)).astype(np.float32)[row % nv, cu] * 2 - 0.5
    ccy = rng.random((nv, nu)).astype(np.float32)[row % nv, cu] * 2 - 0.5
    rr = np.sqrt(((fu - ccx) * bw) ** 2 + ((fv - ccy) * bh) ** 2)
    ring = 0.5 + 0.5 * np.sin(rr * 2 * math.pi / 0.004 + fbm(rng, R, 32, 3) * 6)
    base = base * (0.85 + 0.15 * ring[..., None])
    # joints (tar-filled) and edge wear
    e = np.minimum(np.minimum(fu, 1 - fu) * bw, np.minimum(fv, 1 - fv) * bh)
    joint = 1 - smooth(0.0008, 0.003, e)
    oil = smooth(0.5, 0.75, fbm(rng, R, 14, 5)) * 0.8 + joint * 0.6
    alb = lerp(base, col(p["oil"]), np.clip(oil, 0, 1)[..., None])
    n = fbm(rng, R, 64, 4)
    alb *= (0.9 + 0.2 * n)[..., None]
    h = -joint * 0.004 + (bid - 0.5) * 0.0015 + (n - 0.5) * 0.0006 + ring * 0.0002
    r0, r1 = p["roughness"]
    rough = lerp(r1, r0, np.clip(oil, 0, 1)) + (n - 0.5) * 0.08
    return alb, None, h, rough, np.zeros_like(h)


def woodPlank(p, R, rng, tile):
    w = p["plankWidth_m"]
    nv = int(round(tile / w))
    v = (np.arange(R) + 0.5) / R * nv
    u = (np.arange(R) + 0.5) / R * tile
    V, U = np.meshgrid(v, u, indexing="ij")
    row = np.floor(V).astype(int)
    fv = V - row
    # butt joints: one per plank row inside the tile at a random position (tile-periodic)
    jpos = rng.random(nv).astype(np.float32) * tile
    du = np.abs(((U - jpos[row % nv] + tile / 2) % tile) - tile / 2)
    seg = (((U - jpos[row % nv]) % tile) > tile / 2).astype(np.float32)
    ident = rng.random((nv, 2)).astype(np.float32)
    pid = ident[row % nv, seg.astype(int)]
    base = lerp(col(p["colors"][0]), col(p["colors"][1]), pid[..., None])
    spread = p.get("plankToneSpread", 0.0)      # pass 2: plank-to-plank tone, some planks near black
    if spread:
        tone = rng.random((nv, 2)).astype(np.float32)[row % nv, seg.astype(int)]
        base *= (1 - spread + spread * 1.6 * tone)[..., None]
    grain = fbm(rng, R, 48, 5, aspect=16.0)
    base *= (0.8 + 0.35 * grain)[..., None]
    e = np.minimum(np.minimum(fv, 1 - fv) * w, du)
    joint = 1 - smooth(0.0006, 0.0025, e)
    nails = np.zeros_like(U)
    for cu0 in np.arange(0.3, tile, 0.6):
        for side in (0.2, 0.8):
            d2 = ((U - cu0) / 0.004) ** 2 + ((fv - side) * w / 0.004) ** 2
            nails = np.maximum(nails, np.exp(-d2))
    stain = smooth(0.55, 0.8, fbm(rng, R, 14, 5))
    oil = np.clip(stain * 0.85 + joint * 0.5 + nails * 0.6, 0, 1)
    alb = lerp(base, col(p["oil"]), oil[..., None])
    alb *= (1 - 0.25 * smooth(0.6, 0.9, fbm(rng, R, 24, 3, aspect=8.0)))[..., None]   # scuffs
    h = -joint * 0.003 + (grain - 0.5) * 0.0008 + (pid - 0.5) * 0.001 - nails * 0.0008
    r0, r1 = p["roughness"]
    rough = lerp(r1, r0, oil) + (grain - 0.5) * 0.1
    return alb, None, h, rough, np.zeros_like(h)


def woodGrain(p, R, rng, tile):
    grain = fbm(rng, R, 24, 5, aspect=12.0)
    rings = 0.5 + 0.5 * np.sin(grain * 40)
    base = lerp(col(p["colors"][0]), col(p["colors"][1]), rings[..., None])
    oil = smooth(0.45, 0.8, fbm(rng, R, 4, 5))
    alb = lerp(base, col(p["oil"]), (oil * 0.8)[..., None])
    h = (rings - 0.5) * 0.0004 + (fbm(rng, R, 96, 3) - 0.5) * 0.0002
    r0, r1 = p["roughness"]
    return alb, None, h, lerp(r1, r0, oil), np.zeros_like(h)


def paint(p, R, rng, tile):
    n = fbm(rng, R, 8, 6)
    fine = fbm(rng, R, 128, 3)
    chips = smooth(1 - p["chips"] - 0.02, 1 - p["chips"] + 0.02, fbm(rng, R, 24, 5))
    soot = smooth(0.3, 0.9, fbm(rng, R, 4, 5)) * p["soot"]
    alb = col(p["color"]) * (0.92 + 0.16 * n)[..., None]
    if "planks_m" in p:  # plank deck seen through the paint
        nv = int(round(tile / p["planks_m"]))
        fv = ((np.arange(R) + 0.5) / R * nv) % 1.0
        seam = (1 - smooth(0.0, 0.04, np.minimum(fv, 1 - fv)))[:, None] * np.ones((1, R))
        alb *= (1 - 0.35 * seam)[..., None]
    else:
        seam = np.zeros((R, R), np.float32)
    alb = lerp(alb, col(p["under"]), chips[..., None])
    alb *= (1 - soot)[..., None]
    h = chips * -0.0003 + (fine - 0.5) * 0.00015 - seam * 0.002
    r0, r1 = p["roughness"]
    rough = lerp(r0, r1, np.clip(n * 0.6 + soot, 0, 1))
    return alb, None, h, rough, np.zeros_like(h)


def enamel(p, R, rng, tile):
    alb, _, h, rough, metal = paint({**p, "under": p["chip"]}, R, rng, tile)
    return alb, None, h, rough, metal


def roofing(p, R, rng, tile):
    gravel = fbm(rng, R, 160, 2)
    n = fbm(rng, R, 6, 5)
    alb = col(p["color"]) * (0.7 + 0.6 * gravel * n)[..., None]
    h = (gravel - 0.5) * 0.002
    r0, r1 = p["roughness"]
    return alb, None, h, lerp(r0, r1, gravel), np.zeros_like(h)


def brick(p, R, rng, tile):
    bl, bh = p["brick_m"]
    m = p["mortar_m"]
    nu, nv = int(round(tile / (bl + m))), int(round(tile / (bh + m)))
    u = (np.arange(R) + 0.5) / R * nu
    v = (np.arange(R) + 0.5) / R * nv
    V, U = np.meshgrid(v, u, indexing="ij")
    row = np.floor(V).astype(int)
    Us = U + 0.5 * (row % 2)
    cu = np.floor(Us).astype(int) % nu
    fu, fv = Us - np.floor(Us), V - row
    e = np.minimum(np.minimum(fu, 1 - fu) * tile / nu, np.minimum(fv, 1 - fv) * tile / nv)
    mortar = 1 - smooth(m * 0.35, m * 0.6, e)
    bid = rng.random((nv, nu)).astype(np.float32)[row % nv, cu]
    base = lerp(col(p["colors"][0]), col(p["colors"][1]), bid[..., None])
    n = fbm(rng, R, 64, 4)
    base *= (0.85 + 0.3 * n)[..., None]
    alb = lerp(base, col(p["mortar"]) * (0.9 + 0.2 * n)[..., None], mortar[..., None])
    soot = smooth(0.4, 0.9, fbm(rng, R, 3, 5)) * 0.35
    alb *= (1 - soot)[..., None]
    h = -mortar * 0.006 + (n - 0.5) * 0.001
    r0, r1 = p["roughness"]
    return alb, None, h, lerp(r0, r1, n), np.zeros_like(h)


def concrete(p, R, rng, tile):
    n = fbm(rng, R, 6, 6)
    pores = smooth(0.78, 0.9, fbm(rng, R, 200, 2))
    stain = smooth(0.5, 0.85, fbm(rng, R, 5, 5))
    alb = col(p["color"]) * (0.85 + 0.3 * n)[..., None]
    alb = lerp(alb, col(p["stain"]), (stain * 0.8)[..., None]) * (1 - 0.3 * pores)[..., None]
    h = (n - 0.5) * 0.002 - pores * 0.0008
    r0, r1 = p["roughness"]
    return alb, None, h, lerp(r1, r0 + 0.1, stain), np.zeros_like(h)


def leather(p, R, rng, tile):
    n = fbm(rng, R, 40, 4)
    worn = smooth(0.4, 0.8, fbm(rng, R, 6, 4, aspect=6.0))
    alb = lerp(col(p["color"]), col(p["dark"]), (worn * 0.7 + (1 - n) * 0.3)[..., None])
    h = (n - 0.5) * 0.0003
    r0, r1 = p["roughness"]
    return alb, None, h, lerp(r1, r0, worn), np.zeros_like(h)


def metal(p, R, rng, tile):
    asp = {"U": 30.0, "V": 1 / 30.0, "none": 1.0}[p["brushed"]]
    if asp >= 1:
        br = fbm(rng, R, 128, 3, aspect=asp)
    else:
        br = fbm(rng, R, 128, 3, aspect=1 / asp).T
    oil = smooth(0.4, 0.85, fbm(rng, R, 5, 5)) * p["oil"]
    n = fbm(rng, R, 12, 5)
    alb = lerp(col(p["color"]), col(p["dark"]), np.clip(oil + (1 - n) * 0.25, 0, 1)[..., None])
    alb *= (0.95 + 0.1 * br)[..., None]
    h = (br - 0.5) * 0.00005
    r0, r1 = p["roughness"]
    rough = lerp(r0, r1, np.clip(n * 0.5 + br * 0.3 + oil * 0.4, 0, 1))
    met = np.full_like(h, p["metal"]) * (1 - oil * 0.3)
    if p.get("tarnish"):
        # pass 4: tarnish film (oxide and sulphide on brass and copper, dirty oil): darker, browner,
        # rougher and less metallic in patches, so small parts stop mirroring the glazing
        t = np.clip(smooth(0.3, 0.75, fbm(rng, R, 7, 5)) * p["tarnish"] + (1 - fbm(rng, R, 40, 3)) * 0.25 * p["tarnish"], 0, 1)
        alb = lerp(alb, col(p.get("tarnishColor", [0.22, 0.18, 0.1])), t[..., None])
        rough = lerp(rough, np.maximum(rough, 0.7), t)
        met = met * (1 - 0.5 * t)
    return alb, None, h, rough, met


def machinedIron(p, R, rng, tile):
    """Pass 4: turned or faced grey cast iron (flywheel faces). Grey iron cuts to a dull, slightly
    open surface (graphite flakes pull out as dark specks), tool marks run along U, an oil film
    darkens and smooths it in patches, and handling and shop air leave a thin brown oxide bloom.
    Lower F0 and much rougher than ground steel: it shows a broad soft sheen, not a mirror."""
    marks = fbm(rng, R, 160, 3, aspect=40.0)
    flake = smooth(0.72, 0.85, fbm(rng, R, 180, 2))
    n = fbm(rng, R, 10, 5)
    oil = smooth(0.35, 0.8, fbm(rng, R, 5, 5)) * p["oil"]
    ox = smooth(0.62, 0.88, fbm(rng, R, 9, 5)) * p["oxide"]
    alb = col(p["color"]) * (0.9 + 0.12 * marks + 0.1 * (n - 0.5))[..., None]
    alb = lerp(alb, col(p["dark"]), (flake * 0.7)[..., None])
    alb = lerp(alb, col(p["dark"]), (oil * 0.5)[..., None])
    alb = lerp(alb, col(p["rust"]), ox[..., None])
    h = (marks - 0.5) * 0.00004 - flake * 0.00006
    r0, r1 = p["roughness"]
    rough = lerp(r0, r1, np.clip(0.55 * n + 0.3 * marks + 0.5 * flake, 0, 1))
    rough = lerp(rough, r0 * 0.85, oil)                 # oil film: smoother
    rough = lerp(rough, 0.85, ox)                       # oxide bloom: matte
    met = np.full_like(h, p["metal"]) * (1 - 0.8 * ox) * (1 - 0.5 * flake)
    return alb, None, h, rough, met


def clothWoven(p, R, rng, tile):
    """Pass 4, detail texture for the workers' garments (normal + roughness only): twill or plain
    weave of spun cotton or wool threads, each thread its own slight thickness (slubs), fuzz."""
    pitch = p["thread_m"]
    n = int(round(tile / pitch))
    x = (np.arange(R) + 0.5) / R * n
    X, Y = np.meshgrid(x, x)
    iu, iv = np.floor(X).astype(int), np.floor(Y).astype(int)
    fu, fv = X - iu, Y - iv
    if p.get("weave") == "twill":
        over = ((iu - iv) % 4 < 2)                      # 2/2 twill: diagonal ribs
    else:
        over = ((iu + iv) % 2 == 0)                     # plain weave (canvas, duck)
    slub_u = (0.85 + 0.3 * rng.random(n).astype(np.float32))[iu % n]
    slub_v = (0.85 + 0.3 * rng.random(n).astype(np.float32))[iv % n]
    warp = np.sin(np.pi * fu) * slub_u                  # warp thread runs along V, profile across U
    weft = np.sin(np.pi * fv) * slub_v
    top = np.where(over, warp * (0.7 + 0.3 * np.sin(np.pi * fv)), weft * (0.7 + 0.3 * np.sin(np.pi * fu)))
    fuzz = fbm(rng, R, 64, 3)
    h = top * pitch * 0.35 + (fuzz - 0.5) * pitch * 0.08
    r0, r1 = p["roughness"]
    rough = lerp(r1, r0, np.clip(top, 0, 1)) + (fuzz - 0.5) * 0.05   # thread crowns a little smoother (worn)
    alb = np.repeat((0.75 + 0.25 * top)[..., None], 3, -1)
    return alb, None, h, rough, np.zeros_like(h)


def castIron(p, R, rng, tile):
    sand = fbm(rng, R, 220, 2)
    n = fbm(rng, R, 8, 5)
    rust = smooth(0.7, 0.9, fbm(rng, R, 10, 5))
    alb = lerp(col(p["color"]), col(p["dark"]), (1 - n)[..., None] * 0.6) * (0.85 + 0.3 * sand)[..., None]
    alb = lerp(alb, col(p["rust"]), (rust * 0.6)[..., None])
    h = (sand - 0.5) * 0.0004
    r0, r1 = p["roughness"]
    return alb, None, h, lerp(r0, r1, sand * 0.5 + rust * 0.5), np.full_like(h, p["metal"]) * (1 - rust)


def canvas(p, R, rng, tile):
    nw = int(round(tile / p["weave_m"]))
    x = (np.arange(R) + 0.5) / R * nw * 2 * math.pi
    wu = 0.5 + 0.5 * np.sin(x)[None, :] * np.ones((R, 1))
    wv = 0.5 + 0.5 * np.sin(x)[:, None] * np.ones((1, R))
    checker = (np.sin(x)[None, :] * np.sin(x)[:, None] > 0).astype(np.float32)
    weave = lerp(wu, wv, checker)
    dirt = smooth(0.4, 0.85, fbm(rng, R, 4, 6))
    fold = fbm(rng, R, 3, 3, aspect=0.2)
    alb = lerp(col(p["color"]), col(p["dirt"]), (dirt * 0.8)[..., None]) * (0.88 + 0.12 * weave)[..., None]
    alb *= (0.85 + 0.3 * fold)[..., None]
    h = weave * 0.0004
    r0, r1 = p["roughness"]
    return alb, None, h, lerp(r0, r1, weave), np.zeros_like(h)


def glassWired(p, R, rng, tile):
    U, V = np.meshgrid((np.arange(R) + 0.5) / R * tile, (np.arange(R) + 0.5) / R * tile)
    wire = np.zeros((R, R), np.float32)
    if p["wirePitch_m"] > 0:
        pitch = tile / round(tile / p["wirePitch_m"])
        for A in (U, V):
            d = np.abs(((A + pitch / 2) % pitch) - pitch / 2)
            wire = np.maximum(wire, 1 - smooth(0.0002, 0.0007, d))
    rib = np.zeros((R, R), np.float32)
    if p["ribPitch_m"] > 0:
        pitch = tile / round(tile / p["ribPitch_m"])
        rib = 0.5 + 0.5 * np.cos(U * 2 * math.pi / pitch)
    dirt = np.clip(fbm(rng, R, 4, 6) * 0.7 + (1 - V / tile) * 0.15 + smooth(0.6, 0.9, fbm(rng, R, 16, 4, aspect=0.15)) * 0.3, 0, 1)
    dirt = smooth(1 - p["dirtAmount"] - 0.3, 1 - p["dirtAmount"] + 0.4, dirt)
    # per-pane dirt (pass 2): every pane of the tile its own soot level, streaked downwards and
    # heavier along the lower bar where water runs off (library.json glass src.transmission)
    pane = np.ones((R, R), np.float32)
    if "pane_m" in p:
        pw = tile / max(1, round(tile / p["pane_m"][0]))
        ph = tile / max(1, round(tile / p["pane_m"][1]))
        iu, iv = np.floor(U / pw).astype(int), np.floor(V / ph).astype(int)
        nu, nv = int(round(tile / pw)), int(round(tile / ph))
        lvl = rng.random((nv + 1, nu + 1)).astype(np.float32) ** 1.5
        lo, hi = p.get("paneDirt", [0.5, 1.0])
        fpv = V / ph - iv
        streak = fbm(rng, R, 48, 3, aspect=0.08)
        pane = lo + (hi - lo) * (1 - lvl[iv % nv, iu % nu])
        pane = pane * (1 - 0.25 * smooth(0.6, 1.0, fpv)) * (0.85 + 0.3 * streak)
    dirt = np.clip(dirt + (1 - pane) * 0.8, 0, 1)
    alb = lerp(col(p["tint"]), col(p["dirt"]), dirt[..., None]) * pane[..., None]
    # normalise in linear light so the mean pane luminance equals the clean tint's: the slot's
    # `transmission` is then the MEAN transmission (runtime: albedo / tintLum x transmission)
    lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    enc = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.clip(c, 0, None), 1 / 2.4) - 0.055)
    lum = lambda c: c[..., 0] * 0.2126 + c[..., 1] * 0.7152 + c[..., 2] * 0.0722
    tl = float(lum(lin(col(p["tint"]))).mean())
    al = lin(alb)
    alb = enc(np.clip(al * (tl / max(float(lum(al).mean()), 1e-6)), 0, 1))
    alb = lerp(alb, col([0.05, 0.05, 0.05]), wire[..., None])
    # alpha = opacity of the straight-through share: wire opaque, dirt diffuses (the rest of
    # the transmitted light leaves diffusely, library.json params.diffuseShare)
    alpha = np.clip(p.get("diffuseShare", 0.6) + dirt * 0.15 + wire, 0, 1)
    h = rib * 0.0006
    r0, r1 = p["roughness"]
    return alb, alpha, h, lerp(r0, r1, dirt), wire * 0.8


RECIPES = {f.__name__: f for f in (woodBlock, woodPlank, woodGrain, paint, enamel, roofing, brick, concrete, leather, metal, castIron, machinedIron, canvas, glassWired, clothWoven)}


# ---- writing ------------------------------------------------------------------------------
def save(arr, path, fmt, quality=88):
    """arr: H x W x C in [0, 1], row 0 = top of the image as viewed."""
    H, W, C = arr.shape
    rgba = np.ones((H, W, 4), np.float32)
    rgba[..., :C] = arr
    img = bpy.data.images.new(os.path.basename(path), W, H, alpha=(C == 4))
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(np.ascontiguousarray(rgba[::-1]).ravel())
    sc = bpy.context.scene
    s = sc.render.image_settings
    s.file_format = fmt
    s.color_mode = "RGBA" if C == 4 else "RGB"
    if fmt == "WEBP":
        s.quality = quality
    if fmt == "PNG":
        s.compression = 90
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save_render(path, scene=sc)
    bpy.data.images.remove(img)
    return os.path.getsize(path)


def down(a, n):
    """Box downscale by an integer factor (keeps tiling)."""
    R = a.shape[0]
    f = R // n
    if f <= 1:
        return a
    return a.reshape(n, f, n, f, a.shape[2]).mean(axis=(1, 3))


def gen_slot(s, index):
    R, tile = s["px"], s["tile_m"]
    rng = rng_for(s["id"])
    alb, alpha, h, rough, metal = RECIPES[s["recipe"]](s["params"], R, rng, tile)
    alb = np.clip(alb, 0, 1)
    nrm = normal_from_height(h, s["params"].get("normalStrength", 1.0), tile, R)
    ao = cavity(h)
    orm = np.stack([ao, np.clip(rough, 0.03, 1), np.clip(metal, 0, 1)], -1)
    maps = {"albedo": np.concatenate([alb, alpha[..., None]], -1) if alpha is not None else alb, "normal": nrm, "orm": orm}
    entry = {"id": s["id"], "srcPx": R, "shipPx": s["shipPx"], "tile_m": tile, "files": {}, "bytes": 0}
    for k, a in maps.items():
        save(a, os.path.join(SRC, f"{s['id']}.{k}.png"), "PNG")
        n = save(down(a, s["shipPx"]), os.path.join(OUT, f"{s['id']}.{k}.webp"), "WEBP", 90 if k == "normal" else 85)
        entry["files"][k] = f"assets/tex/{s['id']}.{k}.webp"
        entry["bytes"] += n
    index["slots"].append(entry)
    index["totalBytes"] += entry["bytes"]
    print(f"[tex] {s['id']}: {R}px -> {s['shipPx']}px, {entry['bytes'] / 1024:.0f} KiB")


def gen_macro(index):
    R = 512
    rng = rng_for("tex.macro.noise")
    m = np.stack([fbm(rng, R, 4, 6), smooth(0.45, 0.8, fbm(rng, R, 6, 6)), fbm(rng, R, 16, 4)], -1)
    save(m, os.path.join(SRC, "tex.macro.noise.png"), "PNG")
    n = save(m, os.path.join(OUT, "tex.macro.noise.webp"), "WEBP", 90)
    index["macro"] = {"id": "tex.macro.noise", "file": "assets/tex/tex.macro.noise.webp", "px": R, "bytes": n}
    index["totalBytes"] += n


def gen_detail(d, index):
    """Detail textures (library.json detailTextures): normal and roughness only, bound by the
    consumer (frontend), not by material name."""
    R, tile = d["px"], d["tile_m"]
    rng = rng_for(d["id"])
    _, _, h, rough, metal = RECIPES[d["recipe"]](d["params"], R, rng, tile)
    nrm = normal_from_height(h, d["params"].get("normalStrength", 1.0), tile, R)
    orm = np.stack([cavity(h, 2), np.clip(rough, 0.03, 1), np.clip(metal, 0, 1)], -1)
    entry = {"id": d["id"], "srcPx": R, "shipPx": d["shipPx"], "tile_m": tile, "files": {}, "bytes": 0}
    for k, a in (("normal", nrm), ("orm", orm)):
        save(a, os.path.join(SRC, f"{d['id']}.{k}.png"), "PNG")
        n = save(down(a, d["shipPx"]), os.path.join(OUT, f"{d['id']}.{k}.webp"), "WEBP", 92)
        entry["files"][k] = f"assets/tex/{d['id']}.{k}.webp"
        entry["bytes"] += n
    index.setdefault("detail", []).append(entry)
    index["totalBytes"] += entry["bytes"]
    print(f"[tex] {d['id']}: {R}px -> {d['shipPx']}px, {entry['bytes'] / 1024:.0f} KiB")


def main():
    index = {"schema": "tex-index/0.1", "generator": "world/materials/gen_textures.py", "rights": "Procedural (seeded numpy noise); no image input. CC BY 4.0 (repository licence).", "slots": [], "totalBytes": 0}
    for s in LIB["slots"]:
        if ONLY and s["id"] not in ONLY:
            continue
        gen_slot(s, index)
    for d in LIB.get("detailTextures", []):
        if ONLY and d["id"] not in ONLY:
            continue
        gen_detail(d, index)
    if not ONLY:
        gen_macro(index)
        json.dump(index, open(os.path.join(OUT, "index.json"), "w"), indent=1)
    print(f"[tex] shipped total {index['totalBytes'] / 1024 / 1024:.2f} MiB")


main()
