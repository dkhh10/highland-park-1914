"""
Procedural PBR texture generator for the shared material library (world/materials/library.json).

Everything is computed from seeded, tileable value noise in numpy, never from a reference photograph
(CLAUDE.md guardrail 6). Exception (mat-scanned, D209): a slot with a `scan` entry also reads a CC0
scanned PBR surface (ambientCG or Poly Haven, recorded in docs/sources.md) from
.claude/downloads/textures (git-ignored; HP_SCAN_DIR overrides), as surface detail under the slot's
own colour and grime (world/materials/scan_layer.py). Deterministic: the seed of a slot is a hash of
its id, so a re-run gives identical files.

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

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import scan_layer  # noqa: E402  (mat-scanned, D209: scanned CC0 surfaces under the sourced colour and grime)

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


LAYOUT = {}   # mat-scanned: per-pixel board layout of the last woodPlank call (scan_layer.boards)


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
    # mat-scanned: with a scanned surface the grain comes from the scan (scan_layer.boards); the
    # noise is still drawn so every later draw of the recipe is unchanged
    base *= (1 + p.get("noiseGrain", 1.0) * (0.35 * grain - 0.2))[..., None]
    LAYOUT["board"] = {"row": row % nv, "seg": seg, "fv": fv, "U": U, "w": w}
    LAYOUT["joint"] = None
    # pass 5 (blind-pair tell "empty, even floor"): per-seam gap width (boards shrink unevenly: some
    # seams tight, some open and black with packed dirt), patched boards (short replacement pieces,
    # paler and less oiled, with their own butt joints and nail pairs), worn crowns, oil drips
    gw = p.get("gap_m", [0.0006, 0.0006])
    gap = (gw[0] + (gw[1] - gw[0]) * rng.random(nv + 1).astype(np.float32) ** 2)
    gap_v = np.where(fv < 0.5, gap[row % nv], gap[(row + 1) % nv])
    jgap = (gw[0] + (gw[1] - gw[0]) * rng.random((nv, 2)).astype(np.float32) ** 2)[row % nv, seg.astype(int)]
    ev, eu = np.minimum(fv, 1 - fv) * w, du
    joint = np.maximum(1 - smooth(gap_v * 0.4, gap_v * 1.6, ev), 1 - smooth(jgap * 0.4, jgap * 1.6, eu))
    nails = np.zeros_like(U)
    for cu0 in np.arange(0.3, tile, 0.6):
        for side in (0.2, 0.8):
            d2 = ((U - cu0) / 0.004) ** 2 + ((fv - side) * w / 0.004) ** 2
            nails = np.maximum(nails, np.exp(-d2))
    patch = np.zeros_like(U)
    share = p.get("patchShare", 0.0)
    if share:
        npatch = int(round(share * nv * tile / 0.8))
        for _ in range(npatch):
            r_ = int(rng.integers(0, nv))
            u0 = float(rng.random() * tile)
            ln = 0.35 + 0.7 * float(rng.random())
            uu = (U - u0) % tile
            inside = (row % nv == r_) & (uu < ln)
            patch = np.maximum(patch, inside.astype(np.float32))
            edge = np.minimum(uu, ln - uu) * inside
            joint = np.maximum(joint, inside * (1 - smooth(0.0005, 0.002, edge)))
            for end in (0.03, ln - 0.03):
                for side in (0.25, 0.75):
                    d2 = (((uu - end) / 0.0045) ** 2 + ((fv - side) * w / 0.0045) ** 2)
                    nails = np.maximum(nails, np.exp(-d2) * inside)
        pt = col(p.get("patchColor", p["colors"][0]))
        base = lerp(base, pt * (0.85 + 0.3 * grain)[..., None], (patch * 0.8)[..., None])
    stain = smooth(0.55, 0.8, fbm(rng, R, 14, 5))
    oil = np.clip(stain * p.get("cloudStain", 0.85) * (1 - 0.6 * patch) + joint * 0.5 + nails * 0.6, 0, 1)
    # materials pass 23 (QA round 12): oil goes into a plank floor along its structure, not in
    # clouds: it wicks into the board edges from the seams and butt joints (seamWick_m deep), soaks
    # the open latewood of the grain (grainOil: fine stripes along the boards), and the crown of each
    # board, cupped up and scuffed by boots, keeps less of it (crownWear). Draws come after every
    # older draw, so the older layers are unchanged.
    sw = p.get("seamWick_m", 0.0)
    if sw:
        wick = np.exp(-np.minimum(ev, eu) / sw)
        oil = np.clip(oil + p.get("seamWickOil", 0.4) * wick * (0.7 + 0.6 * fbm(rng, R, 24, 3, aspect=10.0)), 0, 1)
    go = p.get("grainOil", 0.0)
    if go:
        late = smooth(0.55, 0.75, fbm(rng, R, 160, 3, aspect=40.0))
        oil = np.clip(oil + go * late * (1 - oil), 0, 1)
    cw = p.get("crownWear", 0.0)
    if cw:
        crown = np.sin(np.clip(fv, 0, 1) * math.pi) ** 2 * smooth(0.35, 0.75, fbm(rng, R, 8, 4, aspect=6.0))
        oil = np.clip(oil * (1 - cw * crown), 0, 1)
    nd = p.get("drips_per_m2", 0)
    if nd:
        drip = np.zeros_like(U)
        Vm = V * w                                       # metres across the planks
        for _ in range(int(nd * tile * tile)):
            cx, cy, rr = float(rng.random() * tile), float(rng.random() * tile), 0.006 + 0.03 * float(rng.random()) ** 2
            dx = (U - cx + tile / 2) % tile - tile / 2
            dy = (Vm - cy + tile / 2) % tile - tile / 2
            d = np.sqrt(dx * dx + dy * dy) / rr
            drip = np.maximum(drip, (1 - smooth(0.7, 1.0, d)) * (0.6 + 0.4 * smooth(0.6, 0.95, d)))   # darker rim
        oil = np.clip(np.maximum(oil, drip * 0.95), 0, 1)
    alb = lerp(base, col(p["oil"]), oil[..., None])
    alb = lerp(alb, col([0.02, 0.018, 0.015]), (joint * smooth(0.0012, 0.0025, np.maximum(gap_v, jgap)) * 0.8)[..., None])   # open seams packed with black dirt
    alb *= (1 - 0.25 * smooth(0.6, 0.9, fbm(rng, R, 24, 3, aspect=8.0)))[..., None]   # scuffs
    # mat-scanned (dev critic, bright seam lines): a seam packed with dirt is filled, not an open groove: seamFill
    # (0..1) takes that share of the groove's depth out of the relief where the seam is packed (as the albedo below)
    packed = joint * smooth(0.0012, 0.0025, np.maximum(gap_v, jgap))
    h = -joint * (0.002 + np.maximum(gap_v, jgap)) * (1 - p.get("seamFill", 0.0) * packed / np.maximum(joint, 1e-6)) + (grain - 0.5) * 0.0008 + (pid - 0.5) * 0.001 - nails * 0.0008 + patch * 0.0008
    r0, r1 = p["roughness"]
    rough = lerp(r1, r0, oil) + (grain - 0.5) * 0.1
    LAYOUT["joint"] = joint
    return alb, None, h, rough, np.zeros_like(h)


def sawnBoards(p, R, rng, tile):
    """Materials pass 23 (QA round 12: the W04 rack top read as modern plywood): period sawn boards
    in place of the rotary-veneer figure of woodGrain. Boards run along U (box-projected UV0: the
    long faces of a board built along its local X); widths from p['boards_m'] (summing to the tile).
    Per board: its own tone, ring spacing and a slow sweep of the rings (flat-sawn boards show long,
    narrow arches; quarter-sawn ones near-straight lines); straight-grain latewood stripes; a few
    knots with the grain deflected round them; circular-saw arcs across the face (left on sawn
    stock, half planed off a handled top: sawMarks); seams between boards packed with dirt; oil
    and grime soaked in from the board edges and into the latewood, and handled patches."""
    widths = np.array(p["boards_m"], np.float32)
    edges = np.concatenate([[0.0], np.cumsum(widths)]) / widths.sum() * tile
    nb = len(widths)
    u = (np.arange(R, dtype=np.float32) + 0.5) / R * tile
    v = (np.arange(R, dtype=np.float32) + 0.5) / R * tile
    V, U = np.meshgrid(v, u, indexing="ij")
    bi = np.clip(np.searchsorted(edges, v, side="right") - 1, 0, nb - 1)
    B = np.broadcast_to(bi[:, None], (R, R))
    v0, v1 = edges[bi][:, None], edges[bi + 1][:, None]
    fv = (V - v0) / (v1 - v0)
    ev = np.minimum(V - v0, v1 - V)                          # metres to the nearest seam
    tone = rng.random(nb).astype(np.float32)[B]
    ringPitch = (p["ringPitch_m"][0] + (p["ringPitch_m"][1] - p["ringPitch_m"][0]) * rng.random(nb).astype(np.float32))[B]
    # flat-sawn sweep: ring index changes slowly along the board (period = tile, so it tiles)
    amp = (rng.random(nb).astype(np.float32) ** 2 * p.get("sweep_m", 0.02))[B]
    ph = (rng.random(nb).astype(np.float32) * 2 * math.pi)[B]
    warp = fbm(rng, R, 6, 4, aspect=8.0)
    knot_d = np.ones((R, R), np.float32)
    defl = np.zeros((R, R), np.float32)
    for _ in range(int(p.get("knots", 2))):
        kb = int(rng.integers(0, nb))
        ku = float(rng.random() * tile)
        kv = float(edges[kb] + (0.3 + 0.4 * rng.random()) * (edges[kb + 1] - edges[kb]))
        kr = 0.006 + 0.012 * float(rng.random())
        du = (U - ku + tile / 2) % tile - tile / 2
        dv = V - kv
        d = np.sqrt((du / 2.2) ** 2 + dv ** 2) / kr              # elongated along the grain
        knot_d = np.minimum(knot_d, np.clip(d / 4.0, 0, 1))
        defl += kr * 1.2 * np.exp(-(du / (kr * 6)) ** 2) * np.sign(dv) * np.exp(-np.abs(dv) / (kr * 2.5)) * (B == kb)
    # growth rings are irregular: the stripe phase wanders across the board (irr) as well as along it
    irr = fbm(rng, R, 40, 4, aspect=25.0)
    ring = (V - v0) + amp * np.sin(2 * math.pi * U / tile + ph) + (warp - 0.5) * 0.004 + (irr - 0.5) * p.get("ringIrr_m", 0.02) + defl
    late = smooth(0.55, 0.85, 0.5 + 0.5 * np.sin(2 * math.pi * ring / ringPitch))
    late *= 0.75 + 0.5 * fbm(rng, R, 48, 3, aspect=20.0)          # latewood strength varies along
    fibre = fbm(rng, R, 192, 2, aspect=30.0)                        # fine fibre streaks
    c0, c1 = col(p["colors"][0]), col(p["colors"][1])
    ts = p.get("toneSpread", 0.25)
    base = lerp(c0, c1, np.clip(late * 0.85 + (fibre - 0.5) * 0.3, 0, 1)[..., None])
    base *= (1 - ts / 2 + ts * tone)[..., None]
    knot = 1 - smooth(0.15, 0.3, knot_d)
    base = lerp(base, col(p["colors"][1]) * 0.55, (knot * 0.9)[..., None])
    # circular-saw arcs: a blade of radius sawR_m fed along U, one arc every sawPitch_m of feed
    sawR, sawP = p.get("sawR_m", 0.3), p.get("sawPitch_m", 0.004)
    cvo = (rng.random(nb).astype(np.float32) - 0.5)[B] * 0.2
    arc = U + sawR - np.sqrt(np.maximum(sawR ** 2 - (V - v0 - (v1 - v0) / 2 + cvo) ** 2, 0))
    saw = 0.5 + 0.5 * np.sin(2 * math.pi * arc / sawP + fbm(rng, R, 12, 3) * 3)
    sawAmt = p.get("sawMarks", 0.5) * (0.6 + 0.8 * fbm(rng, R, 5, 3))
    base *= (1 - 0.14 * sawAmt * saw)[..., None]
    # seams, edge soak, latewood dirt, handled patches
    seam = 1 - smooth(p.get("seam_m", 0.0008) * 0.5, p.get("seam_m", 0.0008) * 1.8, ev)
    oil = p.get("edgeOil", 0.5) * np.exp(-ev / p.get("edgeOil_m", 0.01))
    oil = np.maximum(oil, p.get("grainDirt", 0.3) * late)
    oil = np.clip(oil + p.get("handled", 0.4) * smooth(0.5, 0.85, fbm(rng, R, 5, 5, aspect=3.0)), 0, 1)
    alb = lerp(base, col(p["oil"]), (oil * 0.8)[..., None])
    alb = lerp(alb, col([0.03, 0.026, 0.022]), (seam * 0.85)[..., None])
    nails = np.zeros((R, R), np.float32)
    for k in range(nb):
        for uu in rng.random(2) * tile:
            d2 = ((U - uu) / 0.003) ** 2 + ((V - (edges[k] + edges[k + 1]) / 2) / 0.003) ** 2
            nails = np.maximum(nails, np.exp(-d2))
    alb = lerp(alb, col([0.05, 0.045, 0.04]), (nails * 0.8)[..., None])
    h = late * 0.0003 + (fibre - 0.5) * 0.0001 + saw * sawAmt * 0.00025 - seam * 0.002 - knot * 0.0002 - nails * 0.0005 + (tone - 0.5) * 0.0004
    r0, r1 = p["roughness"]
    rough = lerp(r1, r0, oil) + (fibre - 0.5) * 0.06 + seam * 0.1
    return alb, None, h, rough, np.zeros_like(h)


def woodGrain(p, R, rng, tile):
    if p.get("cut") == "sawn":
        return sawnBoards(p, R, rng, tile)
    grain = fbm(rng, R, 24, 5, aspect=12.0)
    rings = 0.5 + 0.5 * np.sin(grain * 40)
    base = lerp(col(p["colors"][0]), col(p["colors"][1]), rings[..., None])
    # John R materials pass: oilAmount (default 1, unchanged noise draws) scales the oil-patch
    # mask for timber that is handled rather than oil-soaked (mat.johnr.timber)
    oil = smooth(0.45, 0.8, fbm(rng, R, 4, 5)) * p.get("oilAmount", 1.0)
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
    met = np.zeros((R, R), np.float32)
    if p.get("bareChips"):
        # pass 5: handled edges and knocks chip through the primer to bare iron (light grey,
        # metallic), in clusters rather than an even sprinkle
        cl = smooth(0.45, 0.8, fbm(rng, R, 6, 4))
        bare = smooth(1 - p["bareChips"] - 0.015, 1 - p["bareChips"] + 0.015, fbm(rng, R, 40, 4) * (0.7 + 0.6 * cl))
        alb = lerp(alb, col([0.36, 0.35, 0.33]), bare[..., None])
        met = np.maximum(met, bare * 0.8)
        chips = np.maximum(chips, bare)
    oilf = 0.0
    if p.get("oilRuns"):
        # pass 5: oil films and runs (troughs, machine bodies): darker, smoother streaks
        runs = smooth(0.5, 0.85, fbm(rng, R, 5, 4, aspect=0.08)) * p["oilRuns"]
        alb *= (1 - 0.45 * runs)[..., None]
        oilf = runs
    dustf = 0.0
    # materials pass 2 (QA round 09: weathered structure paint): drawn after every earlier term so
    # the noise draws of slots without these parameters are unchanged
    if p.get("streaks"):
        # grime runs: soot and dirt carried down the faces by condensate from the roof and by oil
        # mist, long and narrow along V (the vertical on the box-projected column and girder faces)
        st = smooth(0.55, 0.9, fbm(rng, R, 7, 4, aspect=0.05)) * p["streaks"]
        alb *= (1 - 0.5 * st)[..., None]
    if p.get("dust"):
        # settled dust and fines: a grey film in broad, uneven drifts that lightens dark paint and
        # dulls it (rougher); thin, so the paint tone still dominates
        # materials pass 3 (QA round 10: sharp pale blotches up whole columns): optional softer
        # drift edges (dustEdge: the smoothstep range) and a periodic blur of the noise (dustBlur:
        # radius as a share of the tile) so the film has no ragged camouflage outline; the noise
        # draws stay as before (same fbm call)
        e0, e1 = p.get("dustEdge", [0.4, 0.85])
        dn = fbm(rng, R, 3, 5)
        if p.get("dustBlur"):
            dn = blur(dn, int(round(R * p["dustBlur"])))
        dustf = smooth(e0, e1, dn) * p["dust"]
        alb = lerp(alb, col(p.get("dustColor", [0.3, 0.28, 0.26])), dustf[..., None])
    h = chips * -0.0003 + (fine - 0.5) * 0.00015 - seam * 0.002
    r0, r1 = p["roughness"]
    rough = lerp(r0, r1, np.clip(n * 0.6 + soot, 0, 1))
    rough = lerp(rough, r0 * 0.7, oilf)
    rough = lerp(rough, np.minimum(r1 + 0.1, 1.0), dustf)
    return alb, None, h, rough, met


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
    if p["weave_m"] / (tile / R) < 3:
        weave = np.full((R, R), 0.5, np.float32)        # pass 5: unresolved at the larger tile: its mean
    if p.get("cloth23"):
        return canvas23(p, R, rng, tile, weave)
    if p.get("stains") == "hung":
        # pass 5 (critic round 06: the tarpaulins read as green camouflage): a hung sheet greys
        # evenly with soot, with long water and oil runs and soft hanging folds; no blotches. No
        # height gradient: the box-projected UV0 tiles over the sheet, so a gradient would seam.
        runs = smooth(0.55, 0.9, fbm(rng, R, 6, 4, aspect=0.06))
        soft = fbm(rng, R, 2, 4)
        dirt = np.clip(0.4 + 0.35 * runs + 0.3 * (soft - 0.5), 0, 1)
        fold = 0.5 + 0.5 * np.sin((np.arange(R) + 0.5) / R * 2 * math.pi * p.get("folds", 5) + fbm(rng, R, 3, 3)[0] * 4)[None, :] * np.ones((R, 1))
        alb = lerp(col(p["color"]), col(p["dirt"]), dirt[..., None]) * (0.95 + 0.05 * weave)[..., None]
        alb *= (0.88 + 0.24 * fold)[..., None]
        h = weave * 0.0004 + fold * 0.004
        r0, r1 = p["roughness"]
        return alb, None, h, lerp(r0, r1, weave), np.zeros_like(h)
    dirt = smooth(0.4, 0.85, fbm(rng, R, 4, 6))
    fold = fbm(rng, R, 3, 3, aspect=0.2)
    alb = lerp(col(p["color"]), col(p["dirt"]), (dirt * 0.8)[..., None]) * (0.88 + 0.12 * weave)[..., None]
    alb *= (0.85 + 0.3 * fold)[..., None]
    h = weave * 0.0004
    r0, r1 = p["roughness"]
    return alb, None, h, lerp(r0, r1, weave), np.zeros_like(h)


def canvas23(p, R, rng, tile, weave):
    """Materials pass 23 (QA round 12: hanging cloths at W03 and W10 smeared and low-resolution).
    The old maps held only soft blobs a few to 40 cm across (5 kB albedo for a 2 m tile), so at any
    distance they read as a blurred photo of cloth. What makes cotton duck read as cloth from a few
    metres is fine, sharp, directional structure: slubs (thick and thin places in the yarn) as short
    streaks along warp and weft, the plain weave where the texel resolves it, sewn seams between the
    loom-width strips a tarpaulin or sheet is made of, and stains with hard tide lines where water
    or oil dried. Columns of the map = U = across a hung sheet (box-projected vertical faces: u
    horizontal, v height); rows = V = down it."""
    U, V = np.meshgrid((np.arange(R) + 0.5) / R * tile, (np.arange(R) + 0.5) / R * tile)
    px = tile / R
    # slubs: short thick or thin places along the warp (rows) and the weft (columns)
    wid, ln = p.get("slub_m", 0.008), p.get("slubLen_m", 0.08)        # streak width (>= ~2 shipped texels) and length
    sw = fbm(rng, R, max(1, int(round(tile / ln))), 2, aspect=wid / ln)   # warp streaks, long down the cloth
    sf = fbm(rng, R, max(1, int(round(tile / wid))), 2, aspect=ln / wid)  # weft streaks, long across
    slub = (sw - 0.5) * 0.6 + (sf - 0.5) * 0.4
    tex = 1 + p.get("slub", 0.12) * slub * 2 + p.get("weaveAmp", 0.06) * (weave - 0.5) * 2
    # dirt: an even soot film, darker toward the seams and hems where it is handled and folded
    soft = fbm(rng, R, 3, 5)
    dirt = np.clip(p.get("dirtBase", 0.35) + 0.25 * (soft - 0.5), 0, 1)
    seam = np.zeros((R, R), np.float32)
    pw = p.get("panel_m", 0)
    if pw:
        n = max(1, int(round(tile / pw)))
        pw = tile / n
        du = np.abs(((U + pw / 2) % pw) - pw / 2)                     # metres to the nearest seam
        sw_ = p.get("seamWidth_m", 0.025)
        seam = 1 - smooth(sw_ * 0.45, sw_ * 0.55, du)                  # the doubled flat-felled band
        stitch = np.zeros((R, R), np.float32)
        for off in (-0.35 * sw_, 0.35 * sw_):
            d_ = np.abs(du - abs(off))
            st_ = 1 - smooth(0.0, 1.5 * px, d_)
            dash = (np.sin(V / 0.004 * 2 * math.pi) > -0.3).astype(np.float32)     # 4 mm stitches
            stitch = np.maximum(stitch, st_ * dash)
        dirt = np.clip(dirt + 0.12 * seam + 0.15 * np.exp(-du / 0.05), 0, 1)
    else:
        stitch = np.zeros((R, R), np.float32)
    # hard-edged stains: a few tide-line rings (dried water and oil), irregular outlines
    tide = np.zeros((R, R), np.float32)
    body = np.zeros((R, R), np.float32)
    for _ in range(int(p.get("tides", 0))):
        cx, cy = float(rng.random() * tile), float(rng.random() * tile)
        r0 = tile * (0.03 + 0.09 * float(rng.random()))
        dx = (U - cx + tile / 2) % tile - tile / 2
        dy = ((V - cy + tile / 2) % tile - tile / 2) * (0.6 if p.get("stains") == "hung" else 1.0)   # runs: taller than wide
        wob = (fbm(rng, R, 6, 4) - 0.5) * 1.2
        d = np.sqrt(dx * dx + dy * dy) / r0 + wob
        body = np.maximum(body, (1 - smooth(0.9, 1.0, d)) * (0.4 + 0.4 * float(rng.random())))
        tide = np.maximum(tide, np.exp(-((d - 0.97) / 0.035) ** 2))
    dirt = np.clip(dirt + p.get("stainBody", 0.12) * body + p.get("stainRim", 0.2) * tide, 0, 1)
    if p.get("stains") == "hung":
        runs = smooth(0.6, 0.85, fbm(rng, R, 10, 4, aspect=0.05))      # thinner, crisper runs than pass 5
        dirt = np.clip(dirt + 0.25 * runs, 0, 1)
    alb = lerp(col(p["color"]), col(p["dirt"]), dirt[..., None]) * tex[..., None]
    alb = lerp(alb, col(p["dirt"]) * 0.8, (stitch * 0.5)[..., None])
    # folds: in the normal map (a hung sheet's folds are lit by the scene, not painted into the
    # albedo); only a trace of grime in the hollows
    nf = p.get("folds", 0)
    if nf:
        fold = 0.5 + 0.5 * np.sin(U / tile * 2 * math.pi * nf + fbm(rng, R, 3, 3)[0][None, :] * 4)
        alb *= (0.97 + 0.03 * fold)[..., None]
    else:
        fold = fbm(rng, R, 3, 3, aspect=0.2)
    # slub relief only where the map is fine enough to carry it (small cloths); on the 2 m hung tiles
    # it is below the shipped texel and only added noise to the cavity channel
    h = weave * 0.0003 + (sw - 0.5) * 0.0003 * p.get("slubRelief", 1.0) + seam * 0.0012 + fold * p.get("foldDepth_m", 0.004)
    r0, r1 = p["roughness"]
    # roughness: the weave's own variation only where the weave is resolved (p weaveAmp > 0.08);
    # elsewhere its mean, so the ORM map carries no unresolved noise (bytes before the first view)
    wr = weave if p.get("weaveAmp", 0.06) > 0.08 else np.full_like(weave, 0.5)
    rough = lerp(r0, r1, wr) - 0.08 * body * (p.get("oilyStains", 0.0))
    return alb, None, h, rough, np.zeros_like(h)


def glassWired(p, R, rng, tile):
    U, V = np.meshgrid((np.arange(R) + 0.5) / R * tile, (np.arange(R) + 0.5) / R * tile)
    wire = np.zeros((R, R), np.float32)
    if p["wirePitch_m"] > 0:
        pitch = tile / round(tile / p["wirePitch_m"])
        if pitch / (tile / R) >= 4:
            for A in (U, V):
                d = np.abs(((A + pitch / 2) % pitch) - pitch / 2)
                wire = np.maximum(wire, 1 - smooth(0.0002, 0.0007, d))
        else:
            # pass 5: the larger tile does not resolve the 12.5 mm mesh; its mean cover instead
            # (two 0.7 mm wires per pitch), no aliasing
            wire = np.full((R, R), 2 * 0.0007 / pitch, np.float32)
    rib = np.zeros((R, R), np.float32)
    if p["ribPitch_m"] > 0 and p["ribPitch_m"] / (tile / R) >= 4:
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
        # pass 5 (blind-pair tell "clean, even glazing"): whole-tile soot gradient (the sloped
        # glazing fouls more towards its foot, where rain water and soot run down), whole columns
        # of panes darker (a sash cleaned or replaced at another time), and odd panes painted out
        # (opaque, dark from inside) or broken and open (clean sky light; params paneBroken,
        # panePainted are shares of panes)
        grad = p.get("footDirt", 0.0)
        if grad:
            pane = pane * (1 - grad * smooth(0.0, 1.0, V / tile))
        cols_ = p.get("sashColumnSpread", 0.0)
        if cols_:
            pane = pane * (1 - cols_ * rng.random(nu + 1).astype(np.float32)[iu % nu])
        pane = pane * (1 - 0.25 * smooth(0.6, 1.0, fpv)) * (0.85 + 0.3 * streak)
        sel = rng.random((nv + 1, nu + 1)).astype(np.float32)[iv % nv, iu % nu]
        painted = (sel < p.get("panePainted", 0.0)).astype(np.float32)
        broken = ((sel >= p.get("panePainted", 0.0)) & (sel < p.get("panePainted", 0.0) + p.get("paneBroken", 0.0))).astype(np.float32)
    else:
        painted = broken = np.zeros((R, R), np.float32)
    dirt = np.clip(dirt + (1 - pane) * 0.8, 0, 1)
    alb = lerp(col(p["tint"]), col(p["dirt"]), dirt[..., None]) * pane[..., None]
    # normalise in linear light so the mean pane luminance equals the clean tint's times meanScale:
    # the slot's `transmission` is then the transmission of a pane whose map value equals the clean
    # tint (runtime: albedo / tintLum x transmission), and the MEAN is transmission x meanScale
    # (pass 5: room above the mean for broken panes; pass 2-4 had meanScale 1)
    lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    enc = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.clip(c, 0, None), 1 / 2.4) - 0.055)
    lum = lambda c: c[..., 0] * 0.2126 + c[..., 1] * 0.7152 + c[..., 2] * 0.0722
    tl = float(lum(lin(col(p["tint"]))).mean())
    ms = p.get("meanScale", 1.0)
    T = float(p["transmission"])
    # light-glazing55 (D242 r4). Map units: a pixel's transmission is lum(map) / tl x T (light_pass.py build_glass,
    # lit.ts glassMaterial). Rules: (1) no glazed pixel transmits more than a clean pane (map luminance <= tl, i.e.
    # transmission <= T, the hemispherical clean value); (2) a broken pane is an open hole and transmits exactly 1.0
    # (map = tl / T, grey), never more; (3) the mean over the whole tile is T x meanScale. The pane-to-pane dirt
    # pattern (paneDirt, footDirt, sashColumnSpread, streaks; an unsourced estimate first set by eye from R108, on the
    # D230 / D238 r7 audit list) is narrowed about its mean by the least amount that lets the glazed mean be reached
    # under the cap: its relative transmission q is contracted, q_c = qm + c (q - qm), with c the largest value <= 1
    # whose 99.5th percentile, scaled to the target mean, stays at or under the cap. The structure (foot gradient,
    # column spread, streaks, wire) is kept, only its amplitude shrinks. A final bisection on the scale (with the cap)
    # makes the mean exact; a target the cap cannot reach is a hard error.
    B = tl / T                                            # broken: map luminance of an open hole (transmission 1.0)
    Pv = float(lum(lin(col(p.get("paintColor", [0.1, 0.1, 0.095])))).mean())   # painted out: nearly opaque
    fb, fp = float(broken.mean()), float(painted.mean())
    normal_ = (1 - broken - painted)
    M = tl * ms                                           # target mean map luminance over the whole tile
    m0 = (M - fb * B - fp * Pv) / max(1 - fb - fp, 1e-6)  # ... over the glazed (normal) pixels
    r0 = m0 / tl                                          # glazed mean relative to a clean pane
    al0 = lin(alb)                                        # the dirt pattern, before the wire
    if r0 > 1:
        raise SystemExit(f"glassWired: glazed mean {r0:.4f} of clean is not reachable under the clean-pane cap (meanScale too high for the broken / painted shares)")
    sel_n = normal_ > 0.5
    q0 = lum(al0) / tl                                    # relative transmission per pixel (1 = clean pane)
    qm0 = float(q0[sel_n].mean())
    # light-glazing55 (D238 r4): the wire is inside the sourced wire-glass transmission (S401 'wire glasses', per cent
    # of clear), so its shadow goes in BEFORE the mean is set, and is not cut again afterwards; it is not contracted
    wire_al = lin(col([0.05, 0.05, 0.05]))
    def with_c(c):
        qc = qm0 + c * (q0 - qm0)
        a_ = al0 * (np.maximum(qc, 1e-6) / np.maximum(q0, 1e-6))[..., None]   # same hue, contracted luminance
        return a_ * (1 - wire)[..., None] + wire_al * wire[..., None]
    def over_cap(c):                                      # p99.5 of the pattern scaled to the target mean, rel. to clean
        q = lum(with_c(c))[sel_n] / tl
        return float(np.percentile(q, 99.5)) * r0 / float(q.mean())
    c = 1.0
    if over_cap(1.0) > 1:
        clo, chi = 0.0, 1.0
        if over_cap(0.0) > 1:
            raise SystemExit(f"glassWired: glazed mean {r0:.4f} of clean not reachable under the cap even with no pane spread")
        for _ in range(30):
            cm = 0.5 * (clo + chi)
            clo, chi = (cm, chi) if over_cap(cm) <= 1 else (clo, cm)
        c = clo
    al = with_c(c)
    capped = lambda k: np.minimum(lum(al) * k / tl, 1.0)  # relative transmission after scale and cap
    mean_at = lambda k: float(capped(k)[sel_n].mean())
    if mean_at(1e6) < r0:
        raise SystemExit(f"glassWired: glazed mean {r0:.4f} of clean not reachable under the cap (max {mean_at(1e6):.4f})")
    lo, hi = 0.0, 1.0
    while mean_at(hi) < r0:
        hi *= 2
    for _ in range(50):
        mid = 0.5 * (lo + hi)
        lo, hi = (mid, hi) if mean_at(mid) < r0 else (lo, mid)
    k = hi
    qf = capped(k)
    al = al * (qf * tl / np.maximum(lum(al), 1e-9))[..., None]          # luminance = capped value, hue kept
    al = np.minimum(al, 1.0)
    tq = qf[sel_n] * T
    print(f"[tex] {'glassWired T=' + str(T)}: contraction c {c:.3f}, scale {k:.4f}; glazed transmission min {tq.min():.3f} "
          f"p10 {np.percentile(tq, 10):.3f} p90 {np.percentile(tq, 90):.3f} max {tq.max():.3f}; at the cap "
          f"{100 * float((qf[sel_n] >= 0.9999).mean()):.1f} % of glazed pixels; broken {100 * fb:.1f} %, painted {100 * fp:.1f} %")
    al = al * normal_[..., None] + B * broken[..., None] + lin(col(p.get("paintColor", [0.1, 0.1, 0.095]))) * painted[..., None]
    alb = enc(np.clip(al, 0, 1))
    # alpha = opacity of the straight-through share: wire opaque, dirt diffuses (the rest of
    # the transmitted light leaves diffusely, library.json params.diffuseShare); a broken pane is
    # an open hole (all straight), a painted pane scatters what little it passes
    alpha = np.clip(p.get("diffuseShare", 0.6) + dirt * 0.15 + wire, 0, 1)
    alpha = alpha * (1 - broken) + painted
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


def _lin(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def _enc(c):
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.clip(c, 0, None), 1 / 2.4) - 0.055)


def norm_mean_y(alb, target, ship_px):
    """Materials pass 4 (D076 item 2): scale the albedo in linear light so that the luminance Y
    (Rec. 709) of the SHIPPED map's mean, i.e. after the sRGB box downscale to shipPx, equals the
    slot's `meanY`. One factor on R, G and B keeps the hue and the relative weathering contrast;
    a few iterations absorb the clipping at 1 and the sRGB-space downscale."""
    lum = lambda c: c[..., 0] * 0.2126 + c[..., 1] * 0.7152 + c[..., 2] * 0.0722
    base = _lin(alb)
    k = 1.0
    for _ in range(6):
        out = _enc(np.clip(base * k, 0, 1))
        m = float(lum(_lin(down(out, ship_px))).mean())
        k *= target / max(m, 1e-6)
    out = _enc(np.clip(base * k, 0, 1)).astype(np.float32)
    print(f"[tex] meanY: target {target}, shipped-size mean {float(lum(_lin(down(out, ship_px))).mean()):.4f}, factor {k:.3f}")
    return out


def gen_slot(s, index):
    R, tile = s["px"], s["tile_m"]
    rng = rng_for(s["id"])
    LAYOUT.clear()
    alb, alpha, h, rough, metal = RECIPES[s["recipe"]](s["params"], R, rng, tile)
    h_relief = h
    scan_nxy = None
    if s.get("scan"):
        # mat-scanned (D209): the scanned surface under the slot's own colour and grime terms
        sc = s["scan"]
        srng = rng_for(s["id"] + "/scan")
        scan = scan_layer.Scan(sc, ROOT, R / tile)
        if sc["placement"] == "boards":
            L = LAYOUT["board"]
            fields = scan_layer.boards(scan, R, tile, srng, L["row"], L["seg"], L["fv"], L["U"], L["w"], sc)
        else:
            fields = scan_layer.bomb(scan, R, tile, srng, sc["cell_m"], sc.get("rotate", "quarter"))
        # a slot without meanY keeps the recipe's own shipped mean luminance (the bounce the lightmaps
        # were baked with): the scan adds structure, not light or dark
        lum = lambda c: c[..., 0] * 0.2126 + c[..., 1] * 0.7152 + c[..., 2] * 0.0722
        keepY = None if "meanY" in s else float(lum(_lin(down(np.clip(alb, 0, 1), s["shipPx"]))).mean())
        alb, h_relief, rough, scan_nxy = scan_layer.apply(alb, h, rough, fields, sc, s["params"]["roughness"])
        if LAYOUT.get("joint") is not None and "seamRough" in s["params"]:
            # dirt-packed seams are matte: the oil the recipe wicks into the seams made them the glossiest
            # texels of the floor (long bright plank-edge lines in the dev critic's pairs, main and branch)
            rough = lerp(rough, s["params"]["seamRough"], LAYOUT["joint"])
        if keepY is not None:
            alb = norm_mean_y(np.clip(alb, 0, 1), keepY, s["shipPx"])
    alb = np.clip(alb, 0, 1)
    if "meanY" in s:
        alb = norm_mean_y(alb, s["meanY"], s["shipPx"])
    nrm = normal_from_height(h, s["params"].get("normalStrength", 1.0), tile, R)
    if scan_nxy is not None:
        nrm = scan_layer.combine_normals(nrm, scan_nxy)
    ao = cavity(h_relief)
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
    index = {"schema": "tex-index/0.1", "generator": "world/materials/gen_textures.py", "rights": "Procedural (seeded numpy noise); slots with a `scan` entry in library.json also read a CC0 scanned surface (ambientCG or Poly Haven, D209; recorded in docs/sources.md). CC BY 4.0 (repository licence).", "slots": [], "totalBytes": 0}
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
    else:
        # materials pass 4: --only updates (or adds, in library order) the regenerated slots'
        # entries in the existing index instead of leaving them stale
        old = json.load(open(os.path.join(OUT, "index.json")))
        new = {e["id"]: e for e in index["slots"]}
        order = [s["id"] for s in LIB["slots"]]
        have = {e["id"]: e for e in old["slots"]}
        have.update(new)
        old["rights"] = index["rights"]
        old["slots"] = [have[i] for i in order if i in have] + [e for i, e in have.items() if i not in order]
        old["totalBytes"] = sum(e["bytes"] for e in old["slots"]) + sum(e["bytes"] for e in old.get("detail", [])) + old.get("macro", {}).get("bytes", 0)
        json.dump(old, open(os.path.join(OUT, "index.json"), "w"), indent=1)
    print(f"[tex] shipped total {index['totalBytes'] / 1024 / 1024:.2f} MiB")


main()
