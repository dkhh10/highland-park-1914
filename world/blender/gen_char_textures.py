"""Procedural textures of the shared character atlas (char_uv.py, TEXCOORD_2): worn clothing and
heads, written by script from seeded numpy noise. No image input of any kind (no photograph, no
scan, no downloaded texture pack).

    blender -b --factory-startup -P world/blender/gen_char_textures.py

(Blender only for its Python with mathutils, which char_uv imports; nothing is rendered.)

Writes
  build/assets/char/tex/*.png                  2048 px sources and previews (git-ignored)
  assets/char/tex/tex.char.atlas.soil.webp     RGBA, linear: R oil and grease, G sweat and body
                                               soil, B wool mottle / fade (0.5 = neutral),
                                               A fold cavity (creases, seams)
  assets/char/tex/tex.char.atlas.normal.webp   RGB tangent-space normal in TEXCOORD_2 space
                                               (x along +u, y along +v of the glTF uv): creases,
                                               seams, wool nap, skin pores and wrinkles
  assets/char/tex/tex.char.atlas.json          layout, channel meaning, the shading rule, bytes

Channel meaning per chart (what soils where; estimates by eye from R001, R003, R108 and the
shift-change plates R053/R054: dark, greasy cuffs and forearms, knees and thigh fronts where the
hands are wiped, apron fronts stained below the waist, sweat at the collar, under the arms and
down the back, wool fading at the shoulders):
  shirt torso: G collar band, underarms, centre back, chest; R the belly where the man leans on the
    line and hip wipes; sleeves: R from mid-forearm to the cuff (rolled band included), elbow;
    G armpit
  waistcoat/braces: B strong mottle (wool), R pocket fronts, G armholes and back
  trousers and overall legs: R knees, thigh fronts, hems; B mottle; A creases behind the knee and
    at the hip; seat shine (R, low roughness)
  apron: R lower front, wipes at the hips, scattered stains and splashes; G bib top
  cap: G the sweat band at the brim, B mottle, A crown creases
  head (registered on the eyes, mouth and chin, so every body's features land on the same
    texels): R beard and stubble zone (jaw, chin, upper lip, sideburns) with hair-dot noise, G
    brows, B cheek, nose and ear flush, A eye sockets, under the brow, nasolabial fold, under the
    nose and lower lip, the ear bowl
  hands: R grime on the palms and fingers, B flush at the knuckles; boots: R dust and scuffs

Shading rule proposed to the frontend (per worker seed s in [0,1)^4 from the worker id; colour =
the look colour of the region):
  garments: c *= (1 - kOil*R*s0) * (1 - kSweat*G*s1) * (1 + kMottle*(B-0.5)*2) * (1 - kCav*A)
            roughness = mix(base, base - 0.3, R*s0)
  head:     c *= (1 - kBeard*R*s2) * (1 - kBrow*G) * (1 + flush*B*vec3(0.06,-0.02,-0.03)) * (1 - kCav*A)
  constants in tex.char.atlas.json; the seed also offsets the stain field (u + s3) on aprons.
The build also samples the same field at the vertices for the per-vertex wear the runtime draws
today (char_mh_build._wear).
"""

import json
import math
import os
import struct
import subprocess
import sys
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402

import build_paths  # noqa: E402
import char_uv as cu  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
SRC = os.path.join(REPO, build_paths.CHAR_TEX_BUILD)
OUT = os.path.join(REPO, "assets", "char", "tex")
N = 2048
SHIP = 1024
SEED = 19140401

RULE = {"garment": {"kOil": 0.42, "kSweat": 0.22, "kMottle": 0.16, "kCav": 0.30, "oilRoughness": -0.30},
        "head": {"kBeard": 0.38, "kBrow": 0.55, "flush": [0.06, -0.02, -0.03], "kCav": 0.35},
        "seed": "s = (u0..u3) from fmix32(fnv1a32(workerId) ^ (k * 0x9E3779B9)) for k = 101..104 (outside the decode() field indices); "
                "s0 oil 0.35-1.0, s1 sweat 0.3-1.0, s2 beard 0-1 (0 = shaved), s3 stain offset; "
                "s4 (k = 105) skin age 0 young .. 1 old (head detail, gen_char_heads.py)"}

# How the runtime binds the atlas (crowd pass 8; stated for the frontend, which binds it):
BINDING = {
    "attribute": "TEXCOORD_2 of the char.worker.* near glbs, lod0 only since crowd r13 (pack_char.ts strips it "
                 "elsewhere; three r187 GLTFLoader: geometry attribute 'uv2'); textures read it with texture.channel = 2",
    "runtime": "crowd r13: only the normal file is bound, by world/src/garmentDetail.ts garmentAtlasNodes on the "
               "near men (crowd.ts NearCrowdMaterial; ?clothatlas=0 turns it off): R, G perturb the normal by the "
               "derivative frame of uv2, B * TONE_MAX multiplies the cloth colour; bare skin, hair, eyes, braces "
               "and the bowler/knit cap take neither (garmentKinds.ts atlasKinds). The soil file is not bound (the "
               "per-vertex wear carries it, sampled in the r12 layout, char_uv.UV2_LEGACY)",
    "textures": "every file under files: colorSpace NoColorSpace (linear data, not sRGB), flipY false (glTF "
                "convention: uv (0,0) is the top-left texel), wrapS = wrapT = ClampToEdge, minFilter "
                "LinearMipmapLinear, magFilter Linear, channel 2",
    "chart_test": "a fragment is on the head chart when uv2 lies inside the head rect in glTF uv: x0 <= uv2.x <= "
                  "x0 + w and 1 - y0 - h <= uv2.y <= 1 - y0 with (x0, y0, w, h) = layout.charts head.rect; it then "
                  "takes rule.head (and rule.headDetail); every other fragment takes rule.garment",
    "soil": "sampled at uv2 (whole atlas); channels as in channels.soil; applied to the base colour of the "
            "region as rule.garment / rule.head state, after the per-vertex region colour and before lighting",
    "normal": "sampled at uv2; tangent-space normal, x along +u and y along +v of the glTF uv (v grows downward "
              "in the image), z out; with flipY false this is the three.js normalMap convention with "
              "normalScale (1, 1). Tangents: derivative frame (no TANGENT attribute is shipped). B: garment tone "
              "(see channels.normal)",
    "seed": "s0..s4 per worker from the worker id: fmix32(fnv1a32(id) ^ (k * 0x9E3779B9)) / 2^32 for k = 101..105",
    "lod": "lod0 and lod1: soil, normal and head detail; lod2 (far, VAT instancing) may skip all three",
}


# ------------------------------------------------------------------ helpers

def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def band(x, c, w):
    return np.exp(-((x - c) / w) ** 2)


def wrapd(x, c):
    """Signed distance on the unit circle (u of a cylinder chart)."""
    return (x - c + 0.5) % 1.0 - 0.5


def periodic_noise(rng, h, w, scale_px, octaves=4, gain=0.55):
    """Tileable fractal noise in [0, 1] (FFT-filtered white noise; periodic in both axes)."""
    out = np.zeros((h, w))
    amp, tot = 1.0, 0.0
    fy = np.fft.fftfreq(h)[:, None]
    fx = np.fft.fftfreq(w)[None, :]
    f2 = fx * fx + fy * fy
    for o in range(octaves):
        s = scale_px / (2 ** o)
        wn = rng.normal(size=(h, w))
        filt = np.exp(-f2 * (math.pi * s) ** 2 / 2.0)
        n = np.real(np.fft.ifft2(np.fft.fft2(wn) * filt))
        n /= max(n.std(), 1e-9)
        out += amp * n
        tot += amp
        amp *= gain
    out /= tot
    return np.clip(0.5 + 0.18 * out, 0.0, 1.0)


def dots(rng, h, w, density, radius_px):
    """Sparse hair-dot / speck field in [0, 1] (stubble, dust)."""
    out = np.zeros((h, w))
    n = int(density * h * w)
    ys = rng.integers(0, h, n)
    xs = rng.integers(0, w, n)
    out[ys, xs] = rng.uniform(0.5, 1.0, n)
    if radius_px > 0.6:
        fy = np.fft.fftfreq(h)[:, None]
        fx = np.fft.fftfreq(w)[None, :]
        filt = np.exp(-(fx * fx + fy * fy) * (math.pi * radius_px) ** 2 / 2.0)
        out = np.real(np.fft.ifft2(np.fft.fft2(out) * filt))
        out /= max(out.max(), 1e-9)
    return np.clip(out, 0, 1)


def blotches(rng, h, w, n, r_px, wrap=True):
    """Stains: n soft blobs with ragged edges, radius r_px (+-50 %)."""
    out = np.zeros((h, w))
    yy, xx = np.mgrid[0:h, 0:w]
    edge = periodic_noise(rng, h, w, r_px * 0.35, 3)
    for _ in range(n):
        cy, cx = rng.uniform(0, h), rng.uniform(0, w)
        r = r_px * rng.uniform(0.5, 1.5)
        dx = xx - cx
        if wrap:
            dx = (dx + w / 2) % w - w / 2
        d = np.sqrt(dx * dx + (yy - cy) ** 2) / r + (edge - 0.5) * 1.2
        out = np.maximum(out, rng.uniform(0.4, 1.0) * (1 - smoothstep(0.6, 1.0, d)))
    return out


def creases(rng, cu_, cv, n, length, width, along_u=True):
    """Fold lines: short ridges (height field) round a band, mostly across the axis."""
    h = np.zeros_like(cu_)
    for _ in range(n):
        c = rng.uniform(0, 1)
        a = rng.uniform(0, 1)
        ang = rng.normal(0.0, 0.25)
        du = wrapd(cu_, a) if along_u else cu_ - a
        dv = cv - c - du * ang
        h += np.exp(-(dv / width) ** 2) * np.exp(-(du / length) ** 2) * rng.uniform(0.5, 1.0)
    return h


# ------------------------------------------------------------------ chart pixel grids

def chart_grid(name, rects=None):
    """Pixel window of a chart and its normalised coordinates (cu wraps for cylinders)."""
    x0, y0, w, h = (rects or cu.RECTS)[name]
    c0, c1 = int(math.floor(x0 * N)), int(math.ceil((x0 + w) * N))
    r0, r1 = int(math.floor((1 - (y0 + h)) * N)), int(math.ceil((1 - y0) * N))
    cols = (np.arange(c0, c1) + 0.5) / N
    rows = (np.arange(r0, r1) + 0.5) / N
    uu, yy = np.meshgrid(cols, rows)
    vv = 1.0 - yy
    wraps = name not in ("bib", "apron")
    m = cu.WRAP_PAD if wraps else 0.0
    cU = ((uu - x0) / w - m) / (1 - 2 * m)
    cV = (vv - y0) / h
    if wraps:
        cU = cU % 1.0
    return (r0, r1, c0, c1), np.clip(cU, -0.2, 1.2), np.clip(cV, 0.0, 1.0), wraps


# ------------------------------------------------------------------ per chart content

def garment(name, cU, cV, rng, px_m):
    """(R oil, G sweat, B mottle, A cavity, height) for a garment chart."""
    h, w = cU.shape
    mott_scale = 0.06 * px_m       # wool fade patches about 6 cm
    B = periodic_noise(rng, h, w, mott_scale, 5)
    fine = periodic_noise(rng, h, w, 0.008 * px_m, 2)
    grime = periodic_noise(rng, h, w, 0.03 * px_m, 4)
    R = np.zeros_like(cU)
    G = np.zeros_like(cU)
    H = np.zeros_like(cU)
    if name in ("torso", "vest"):
        front = 1 - np.abs(wrapd(cU, 0.5)) / 0.5            # 1 at the front, 0 at the centre back
        back = 1 - front
        if name == "torso":
            G += 0.85 * smoothstep(0.90, 0.99, cV) * (0.6 + 0.4 * back)
            G += 0.75 * (band(wrapd(cU, 0.25), 0, 0.05) + band(wrapd(cU, 0.75), 0, 0.05)) * band(cV, 0.74, 0.07)
            G += 0.45 * band(wrapd(cU, 0.0), 0, 0.10) * smoothstep(0.55, 0.85, cV)
            R += 0.70 * band(wrapd(cU, 0.5), 0, 0.10) * band(cV, 0.47, 0.06)            # leaning on the line
            R += 0.45 * (band(wrapd(cU, 0.36), 0, 0.04) + band(wrapd(cU, 0.64), 0, 0.04)) * band(cV, 0.40, 0.08)
            H += 0.5 * creases(rng, cU, cV, 40, 0.06, 0.010)
            H += 0.7 * band(cV, 0.43, 0.02) * (0.5 + fine)                             # bunching at the waist
        else:
            B = 0.5 + 1.6 * (B - 0.5)
            G += 0.6 * (band(wrapd(cU, 0.2), 0, 0.05) + band(wrapd(cU, 0.8), 0, 0.05)) * smoothstep(0.6, 0.85, cV)
            G += 0.35 * band(wrapd(cU, 0.0), 0, 0.12) * smoothstep(0.5, 0.9, cV)
            R += 0.6 * (band(wrapd(cU, 0.40), 0, 0.05) + band(wrapd(cU, 0.60), 0, 0.05)) * band(cV, 0.30, 0.09)
            R += 0.35 * front * smoothstep(0.35, 0.0, cV)
            H += 0.4 * creases(rng, cU, cV, 18, 0.05, 0.012)
            H += 0.8 * band(np.abs(wrapd(cU, 0.5)), 0.012, 0.004)                     # front opening / buttons
    elif name.startswith("sleeve"):
        R += 0.85 * smoothstep(0.55, 0.98, cV) * (0.65 + 0.35 * grime)
        R += 0.35 * band(cV, 0.52, 0.05) * band(wrapd(cU, 0.5), 0, 0.15)                 # elbow
        G += 0.6 * smoothstep(0.12, 0.0, cV) * band(wrapd(cU, 0.0), 0, 0.15)
        H += 0.9 * creases(rng, cU, cV, 22, 0.12, 0.012) * (0.4 + band(cV, 0.52, 0.12))
    elif name.startswith("leg"):
        frontc = 0.75 if name.endswith("L") else 0.25
        fr = band(wrapd(cU, frontc), 0, 0.14)
        R += 0.75 * fr * band(cV, 0.56, 0.06) * (0.6 + 0.4 * grime)                     # knees
        R += 0.55 * band(wrapd(cU, frontc + (0.06 if name.endswith("R") else -0.06)), 0, 0.12) * band(cV, 0.25, 0.08)
        R += 0.60 * smoothstep(0.88, 1.0, cV)                                            # hems: mud and dust
        R += 0.25 * band(wrapd(cU, frontc + 0.5), 0, 0.15) * band(cV, 0.16, 0.06)       # seat shine
        H += 0.8 * creases(rng, cU, cV, 26, 0.15, 0.010) * (band(cV, 0.56, 0.08) + band(cV, 0.30, 0.05) + 0.3)
        H += 0.6 * band(cV, 0.94, 0.03) * (0.5 + fine)                                  # break over the boot
    elif name in ("apron", "bib"):
        x = cU - 0.5
        if name == "apron":
            R += 0.75 * smoothstep(0.55, 0.15, cV) * band(x, 0, 0.28) * (0.5 + 0.5 * grime)
            R += 0.6 * (band(x, -0.36, 0.07) + band(x, 0.36, 0.07)) * band(cV, 0.48, 0.07)
            st = blotches(rng, h, w, 26, 0.022 * px_m, wrap=False)
            st = np.maximum(st, 0.6 * dots(rng, h, w, 0.00025, 0.004 * px_m))
            R = np.maximum(R, 0.85 * st * smoothstep(0.9, 0.5, cV))
            G += 0.45 * smoothstep(0.85, 1.0, cV)
            H += 0.5 * creases(rng, cU, cV, 14, 0.25, 0.02, along_u=False)
        else:
            R += 0.5 * smoothstep(0.5, 0.0, cV)
            H += 0.4 * creases(rng, cU, cV, 8, 0.2, 0.02, along_u=False)
        B = 0.5 + 0.7 * (B - 0.5)
    elif name == "cap":
        G += 0.8 * smoothstep(0.18, 0.02, cV)
        H += 0.6 * creases(rng, cU, cV, 16, 0.08, 0.02) * smoothstep(0.2, 0.6, cV)
        H += 0.8 * band(cV, 0.13, 0.015)
        B = 0.5 + 1.3 * (B - 0.5)
    elif name.startswith("boot"):
        R += 0.6 * smoothstep(0.6, 0.0, cV) * (0.5 + grime) + 0.4 * dots(rng, h, w, 0.002, 0.003 * px_m)
        H += 0.5 * creases(rng, cU, cV, 10, 0.1, 0.02) * band(cV, 0.35, 0.15)
        B = 0.5 + 0.5 * (B - 0.5)
    elif name.startswith("hand"):
        R += 0.7 * smoothstep(0.55, 0.85, cV) * (0.5 + 0.6 * grime)
        R += 0.25 * smoothstep(0.3, 0.55, cV) * grime
        B = 0.5 + 0.6 * (band(cV, 0.80, 0.05) * band(wrapd(cU, 0.5), 0, 0.2))           # knuckle flush
        H += 0.3 * periodic_noise(rng, h, w, 0.002 * px_m, 2)
    A = np.clip(1.6 * H / max(H.max(), 1e-6), 0, 1) ** 1.5 * 0.8
    H = H + 0.15 * fine                                                                # nap
    return np.clip(R, 0, 1), np.clip(G, 0, 1), np.clip(B, 0, 1), np.clip(A, 0, 1), H


def head(cU, cV, rng, px_m):
    """Head chart (u = 0.5 at the front centre, eyes at u 0.5 +- 0.07; v: 0 collar, 0.25 chin,
    0.40 mouth, 0.58 eyes, 1 crown)."""
    h, w = cU.shape
    x = cU - 0.5
    ax = np.abs(x)
    stub = dots(rng, h, w, 0.035, 0.0009 * px_m) * 0.6 + 0.4 * periodic_noise(rng, h, w, 0.004 * px_m, 2)
    # beard zone: jaw and chin from ear to ear below the cheekbone, upper lip, sideburns
    jaw = smoothstep(0.50, 0.44, cV) * smoothstep(0.10, 0.17, cV) * smoothstep(0.27, 0.22, ax)
    lip_up = band(cV, 0.445, 0.02) * smoothstep(0.06, 0.04, ax)
    side = smoothstep(0.62, 0.55, cV) * smoothstep(0.40, 0.45, cV) * band(ax, 0.235, 0.025)
    lips = band(cV, 0.40, 0.014) * smoothstep(0.035, 0.02, ax)
    cheek_hi = band(cV, 0.53, 0.05) * band(ax, 0.10, 0.05)
    R = np.clip((jaw * (1 - 0.6 * cheek_hi) + lip_up + side) * (1 - lips), 0, 1) * (0.55 + 0.45 * stub)
    # brows: an arch over each eye, denser at the inner end
    bx = ax - 0.068
    arch = 0.655 + 0.012 * np.cos(np.clip(bx / 0.055, -1.5, 1.5) * 1.2) - 0.006 * (bx / 0.05)
    G = band(cV, arch, 0.014) * smoothstep(0.012, 0.024, ax) * smoothstep(0.135, 0.11, ax)
    G *= 0.6 + 0.4 * dots(rng, h, w, 0.06, 0.0007 * px_m) + 0.2 * smoothstep(0.08, 0.03, bx + 0.06)
    # flush: cheeks, nose tip, ears, lips
    B = 0.6 * band(cV, 0.50, 0.05) * band(ax, 0.11, 0.04) + 0.5 * band(cV, 0.47, 0.03) * band(ax, 0.0, 0.015) \
        + 0.6 * band(ax, 0.26, 0.03) * band(cV, 0.56, 0.08) + 0.6 * lips
    # cavity: sockets, under the brow, nasolabial fold, under the nose and lower lip, ear bowl, neck
    sock = band(cV, 0.595, 0.022) * band(ax, 0.07, 0.035)
    inner = band(cV, 0.59, 0.02) * band(ax, 0.028, 0.012)
    nl = band(ax - (0.035 + 0.22 * (0.47 - cV)), 0, 0.008) * smoothstep(0.37, 0.41, cV) * smoothstep(0.50, 0.46, cV)
    undern = band(cV, 0.445, 0.008) * smoothstep(0.03, 0.01, ax)
    underl = band(cV, 0.365, 0.010) * smoothstep(0.04, 0.02, ax)
    ear = band(ax, 0.265, 0.015) * band(cV, 0.56, 0.04)
    chin = band(cV, 0.20, 0.02) * smoothstep(0.2, 0.1, ax)
    A = np.clip(0.9 * sock + 0.8 * inner + 0.6 * nl + 0.6 * undern + 0.5 * underl + 0.7 * ear + 0.4 * chin, 0, 1)
    # height: pores, forehead lines, crow's feet, nasolabial fold
    pores = periodic_noise(rng, h, w, 0.0012 * px_m, 2) - 0.5
    fore = sum(band(cV, c, 0.005) for c in (0.72, 0.75, 0.785)) * smoothstep(0.12, 0.05, ax)
    crow = band(cV - (ax - 0.12) * 0.5, 0.59, 0.006) * band(ax, 0.125, 0.012)
    Hh = 0.25 * pores - 0.6 * fore - 0.5 * crow - 0.8 * nl - 0.6 * sock + 0.4 * G
    return np.clip(R, 0, 1), np.clip(G, 0, 1), np.clip(B, 0, 1), A, Hh


# ------------------------------------------------------------------ assemble

def normal_from_height(Hm, strength):
    gy, gx = np.gradient(Hm)
    n = np.stack([-gx * strength, -gy * strength, np.ones_like(Hm)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5


def write_png(path, arr):
    """8-bit PNG (RGB or RGBA) without any imaging library; arr H x W x C in [0, 1]."""
    a = np.clip(np.round(arr * 255), 0, 255).astype(np.uint8)
    h, w, c = a.shape
    raw = b"".join(b"\x00" + a[r].tobytes() for r in range(h))

    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6 if c == 4 else 2, 0, 0, 0)) \
        + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(png)


def down(a, n):
    k = a.shape[0] // n
    return a.reshape(n, k, n, k, a.shape[2]).mean(axis=(1, 3))


def to_webp(png, webp, q, lossless_alpha=False):
    cmd = ["cwebp", "-quiet", "-q", str(q), "-exact", "-metadata", "none"]
    if lossless_alpha:
        cmd += ["-alpha_q", "100"]
    subprocess.run(cmd + [png, "-o", webp], check=True)
    return os.path.getsize(webp)


def build(legacy=False):
    """Soil field and legacy relief (unitless height) of every chart. legacy=True: the pre-r13 layout
    (char_uv.ORDER_LEGACY / RECTS_LEGACY, seeds by that order), which the per-vertex wear of the
    build samples (soil_small), so the wear is unchanged by crowd r13's jacket chart."""
    order = cu.ORDER_LEGACY if legacy else cu.ORDER
    rects = cu.RECTS_LEGACY if legacy else cu.RECTS
    soil = np.zeros((N, N, 4))
    soil[..., 2] = 0.5
    height = np.zeros((N, N))
    px_m = N * (cu.DENSITY_LEGACY if legacy else cu.DENSITY)
    for k, name in enumerate(order):
        rng = np.random.default_rng(SEED + 7919 * k)
        (r0, r1, c0, c1), cU, cV, wraps = chart_grid(name, rects)
        if name == "head":
            Rr, Gg, Bb, Aa, Hh = head(cU, cV, rng, px_m * cu.HEAD_SCALE)
        else:
            Rr, Gg, Bb, Aa, Hh = garment("torso" if name == "jacket" else name, cU, cV, rng, px_m)
        soil[r0:r1, c0:c1] = np.stack([Rr, Gg, Bb, Aa], -1)
        height[r0:r1, c0:c1] = Hh
    return soil, height


def sample(img, uv):
    """Bilinear sample of an H x W x C image at glTF uv (n, 2)."""
    h, w = img.shape[:2]
    x = np.clip(uv[:, 0] * w - 0.5, 0, w - 1.001)
    y = np.clip(uv[:, 1] * h - 0.5, 0, h - 1.001)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = (x - x0)[:, None], (y - y0)[:, None]
    a = img[y0, x0] * (1 - fx) + img[y0, x0 + 1] * fx
    b = img[y0 + 1, x0] * (1 - fx) + img[y0 + 1, x0 + 1] * fx
    return a * (1 - fy) + b * fy


_CACHE = {}


def soil_small():
    """The soil field at 256 px, blurred (for the per-vertex wear of the build): cached in build/."""
    if "s" in _CACHE:
        return _CACHE["s"]
    p = os.path.join(SRC, "soil_256.npy")
    if os.path.exists(p):
        _CACHE["s"] = np.load(p)
    else:
        soil, _ = build(legacy=True)
        s = down(soil, 256)
        os.makedirs(SRC, exist_ok=True)
        np.save(p, s)
        _CACHE["s"] = s
    return _CACHE["s"]


def main():
    import gen_char_cloth as gc
    legacy, _ = build(legacy=True)
    soil, height = build()
    os.makedirs(SRC, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    np.save(os.path.join(SRC, "soil_256.npy"), down(legacy, 256))
    # crowd r13: the normal file carries the cloth detail of gen_char_cloth.py (construction lines,
    # pose-derived folds) in R and G and the garment tone (AO tone break, mottle) in B
    nrm, tone, cstats = gc.build(N, height, soil[..., 2])
    ntex = np.concatenate([nrm[..., :2], (tone / gc.TONE_MAX)[..., None]], axis=-1)
    files, total = {}, 0
    for nm, a, q in (("soil", soil, 90), ("normal", ntex, 92)):
        png = os.path.join(SRC, "tex.char.atlas.%s.png" % nm)
        write_png(png, a)
        small = os.path.join(SRC, "tex.char.atlas.%s.%d.png" % (nm, SHIP))
        write_png(small, down(a, SHIP))
        webp = os.path.join(OUT, "tex.char.atlas.%s.webp" % nm)
        n = to_webp(small, webp, q, lossless_alpha=(nm == "soil"))
        files[nm] = {"file": os.path.relpath(webp, REPO), "px": SHIP, "srcPx": N, "bytes": n}
        total += n
    # previews of the channels (for the report), 1024 px
    prev = down(soil, 1024)
    for i, ch in enumerate("RGBA"):
        write_png(os.path.join(SRC, "preview_soil_%s.png" % ch), np.repeat(prev[..., i:i + 1], 3, axis=2))
    meta = {"schema": "char-tex/0.1", "generator": "world/blender/gen_char_textures.py (seeded numpy noise; no image input)",
            "uv": "TEXCOORD_2 of the char.worker.* glbs (three.js attribute 'uv2'); layout char_uv.py",
            "layout": cu.report(), "files": files, "bytes": total, "linear": True,
            "channels": {"soil": "R oil and grease, G sweat and body soil, B mottle/fade (0.5 neutral), A fold cavity; "
                                 "head chart: R beard and stubble zone, G brows, B flush, A cavity (not bound at runtime; "
                                 "the per-vertex wear carries it)",
                         "normal": "R, G: tangent-space normal x, y in TEXCOORD_2 (x along +u, y along +v of the glTF uv; "
                                   "z = sqrt(1 - x^2 - y^2)); B: garment tone = B * %.2f, an albedo multiplier with mean 1 "
                                   "over each chart's cloth (crowd r13, gen_char_cloth.py)" % gc.TONE_MAX},
            "clothDetail": {"generator": "world/blender/gen_char_cloth.py from world/blender/char_cloth_maps.py",
                            "kAO": gc.K_AO, "foldDensity": gc.FOLD_DENSITY, "charts": cstats},
            "rule": RULE, "binding": BINDING, "rights": "Procedural; CC BY 4.0 (repository licence)."}
    # keep the head detail texture written by gen_char_heads.py (its own rights statement)
    old_p = os.path.join(OUT, "tex.char.atlas.json")
    if os.path.exists(old_p):
        old = json.load(open(old_p))
        if "head" in old.get("files", {}):
            meta["files"]["head"] = old["files"]["head"]
            meta["rule"] = dict(RULE, headDetail=old["rule"].get("headDetail"))
            meta["bytes"] = sum(f["bytes"] for f in meta["files"].values())
    with open(os.path.join(OUT, "tex.char.atlas.json"), "w") as f:
        json.dump(meta, f, indent=1)
    print("char textures: %s, %.0f KiB" % (", ".join("%s %d B" % (k, v["bytes"]) for k, v in files.items()), total / 1024))


if __name__ == "__main__":
    main()
