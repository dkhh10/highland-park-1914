"""Head detail texture of the near workers (crowd pass 8, 2026-12-10): skin pores, creases and age
from the MakeHuman CC0 skins, iris fibres and a lid shadow from the MakeHuman CC0 eye textures,
re-registered into the head chart of the shared character atlas (char_uv.py, TEXCOORD_2).

    blender -b --factory-startup --python-exit-code 1 -P world/blender/gen_char_heads.py

(Blender only for its Python with numpy and mathutils, which char_uv imports; nothing is rendered,
no bpy call). Inputs: the files fetched by world/tools/fetch_makehuman_heads.ts
into $HP_MAKEHUMAN_DIR/system_assets_cc0/ (CC0 1.0, each file's own statement checked by the fetch
script; ledger S160 in docs/sources.md). The PNGs are untrusted data: they are decoded here by a
small own PNG reader (zlib + the five PNG row filters), nothing else reads them.

Writes
  assets/char/tex/tex.char.head.webp   RGBA, linear, 1024 x 580, covers the head chart rect only:
      R  young skin detail  (MakeHuman young_lightskinned_male: luminance / its 12 mm blur)
      G  old skin detail    (MakeHuman old_lightskinned_male: the same; deeper creases and spots)
      B  eyes: iris fibres and limbal ring (MakeHuman brown_eye luminance, high-passed) and a lid
         shadow over the upper third of each eye opening; 0.5 elsewhere
      A  hair strands (MakeHuman short02 strand texture, high-pass, tiled) on the hair zone
      every channel: 0.5 = no change, value v multiplies the colour by 2v (range 0.5x .. 1.5x)
  build/assets/char/tex/head_preview.png   the three channels side by side (git-ignored)
  and adds files.head and the head rule to assets/char/tex/tex.char.atlas.json (binding: see
  gen_char_textures.BINDING).

Registration (estimate, by landmarks measured on the MakeHuman head island, 2048 px texture):
the MakeHuman head island is a cylinder unwrap turned 90 deg (crown to the left). Our head chart
is a cylinder about a point behind the eyes (char_uv.params head()): u = 0.5 +- 0.07 at the eyes,
+- 0.265 at the ears, 0.5 at the back; v 0 collar, 0.25 chin, 0.40 mouth, 0.58 eyes, 1 crown.
The map u -> island row and v -> island column is piecewise linear through those landmarks
(eyes, ears, mouth, chin, crown measured on the island by eye to about 5 px = 1.5 mm). Only the
high-pass detail is kept, so a mismatch of a few millimetres moves pores, not features; the
MakeHuman eye region is neutralised (our eyes are geometry) and replaced by the iris channel.
"""

import json
import math
import os
import struct
import sys
import zlib

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import build_paths  # noqa: E402
import char_uv as cu  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(REPO, "assets", "char", "tex")
SRC = os.path.join(REPO, build_paths.CHAR_TEX_BUILD)
MH = os.path.join(os.environ.get("HP_MAKEHUMAN_DIR", os.path.join(REPO, "build", "vendor", "makehuman")),
                  "system_assets_cc0")
W = 1024
HPX = int(round(W * cu.RECTS["head"][3] / cu.RECTS["head"][2]))

SKIN = {"young": "skins/young_caucasian_male/young_lightskinned_male_diffuse.png",
        "old": "skins/old_caucasian_male/old_lightskinned_male_diffuse.png"}
EYE = "eyes/materials/brown_eye.png"

# landmarks on the MakeHuman head island of the 2048 px skin textures (pixel x = column, y = row)
ISLAND_Y0 = 1057          # row of the face centre line (nose, mouth)
ISLAND_U = ([0.0, 0.07, 0.265, 0.50], [0.0, 72.0, 290.0, 700.0])          # |u - 0.5| -> row offset
ISLAND_V = ([0.0, 0.25, 0.40, 0.58, 1.0], [2035.0, 1947.0, 1860.0, 1715.0, 1350.0])   # v -> column
# eye openings in the head chart (u = 0.5 +- EYE_U, v = EYE_V), half sizes in chart units (estimate
# from the eye spacing of the five bodies: iris 11.5 mm, opening 28 x 11 mm, H 1.7)
EYE_U, EYE_V = 0.07, 0.58
IRIS_HU, IRIS_HV = 0.0125, 0.0140
OPEN_HU, OPEN_HV = 0.030, 0.0135
# the iris in brown_eye.png (1024 px): centre and radius, measured
IRIS_PX = (296.0, 724.0, 116.0)
EYE_PAINT = False         # crowd r11: see main(); the eyes are geometry


# ------------------------------------------------------------------ own PNG reader (untrusted input)

def read_png(path):
    """8-bit, non-interlaced greyscale / RGB / RGBA PNG -> float array H x W x C in [0, 1]."""
    with open(path, "rb") as f:
        data = f.read()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError("not a PNG: %s" % path)
    pos, idat, hdr = 8, [], None
    while pos + 8 <= len(data):
        n, t = struct.unpack(">I4s", data[pos:pos + 8])
        body = data[pos + 8:pos + 8 + n]
        if t == b"IHDR":
            hdr = struct.unpack(">IIBBBBB", body)
        elif t == b"IDAT":
            idat.append(body)
        elif t == b"IEND":
            break
        pos += 12 + n
    w, h, depth, ctype, _, _, inter = hdr
    if depth != 8 or inter != 0 or ctype not in (0, 2, 4, 6):
        raise ValueError("unsupported PNG (depth %d, colour type %d, interlace %d)" % (depth, ctype, inter))
    if w * h > 4096 * 4096:
        raise ValueError("PNG too large")
    c = {0: 1, 2: 3, 4: 2, 6: 4}[ctype]
    raw = np.frombuffer(zlib.decompress(b"".join(idat)), dtype=np.uint8)
    stride = w * c
    raw = raw[:h * (stride + 1)].reshape(h, stride + 1)
    out = np.zeros((h, stride), dtype=np.int32)
    prev = np.zeros(stride, dtype=np.int32)
    for r in range(h):
        ft, line = raw[r, 0], raw[r, 1:].astype(np.int32)
        if ft == 0:
            cur = line
        elif ft == 1:
            cur = _sub(line, c)
        elif ft == 2:
            cur = (line + prev) & 255
        elif ft == 3:
            cur = _avg(line, prev, c)
        elif ft == 4:
            cur = _paeth(line, prev, c)
        else:
            raise ValueError("bad PNG filter")
        out[r] = cur
        prev = cur
    return out.reshape(h, w, c).astype(np.float64) / 255.0


def _sub(line, c):
    return (np.cumsum(line.reshape(-1, c), axis=0) & 255).reshape(-1).astype(np.int32)


def _avg(line, prev, c):
    x, p = line.reshape(-1, c), prev.reshape(-1, c)
    cur = np.zeros_like(x)
    a = np.zeros(c, dtype=np.int32)
    for i in range(len(x)):          # per pixel, all channels at once
        a = (x[i] + ((a + p[i]) >> 1)) & 255
        cur[i] = a
    return cur.reshape(-1)


def _paeth(line, prev, c):
    x, p = line.reshape(-1, c), prev.reshape(-1, c)
    cur = np.zeros_like(x)
    a = np.zeros(c, dtype=np.int32)
    cc = np.zeros(c, dtype=np.int32)
    for i in range(len(x)):
        b = p[i]
        q = a + b - cc
        pa, pb, pc = np.abs(q - a), np.abs(q - b), np.abs(q - cc)
        pr = np.where((pa <= pb) & (pa <= pc), a, np.where(pb <= pc, b, cc))
        a = (x[i] + pr) & 255
        cur[i] = a
        cc = b
    return cur.reshape(-1)


# ------------------------------------------------------------------ helpers

def lum(img):
    return img[..., :3] @ np.array([0.2126, 0.7152, 0.0722])


def blur(a, sigma):
    """Separable Gaussian (reflect edges)."""
    r = int(3 * sigma) + 1
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    p = np.pad(a, r, mode="reflect")
    p = np.apply_along_axis(lambda x: np.convolve(x, k, "valid"), 0, p)
    return np.apply_along_axis(lambda x: np.convolve(x, k, "valid"), 1, p)


def bilinear(img, x, y):
    h, w = img.shape[:2]
    x = np.clip(x, 0, w - 1.001)
    y = np.clip(y, 0, h - 1.001)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - x0, y - y0
    a = img[y0, x0] * (1 - fx) + img[y0, x0 + 1] * fx
    b = img[y0 + 1, x0] * (1 - fx) + img[y0 + 1, x0 + 1] * fx
    return a * (1 - fy) + b * fy


def chart_grid():
    """u, v of the head chart (char_uv convention) at each texel of the head texture."""
    m = cu.WRAP_PAD
    lx = (np.arange(W) + 0.5) / W
    ly = (np.arange(HPX) + 0.5) / HPX
    X, Y = np.meshgrid(lx, ly)
    u = ((X - m) / (1 - 2 * m)) % 1.0
    v = 1.0 - Y
    return u, v


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ channels

def island_mask(img):
    """1 on the MakeHuman head island, 0 on the flat background and on every other island (the
    hands and the 'PUBLICDOMAIN MAKEHUMAN.ORG' stamp sit beside it): flood fill from the face
    centre over non-background texels, at 1/4 resolution, then feathered."""
    k = 4
    sm = img[::k, ::k, :3]
    bg = np.median(sm[:8, :8].reshape(-1, 3), axis=0)
    fg = np.abs(sm - bg).max(axis=-1) > 0.02
    fg = blur(fg.astype(np.float64), 1.5) > 0.5            # close pinholes of near-background skin
    m = np.zeros_like(fg)
    m[ISLAND_Y0 // k, int(ISLAND_V[1][2]) // k] = True
    for _ in range(2000):
        g = m.copy()
        g[1:] |= m[:-1]
        g[:-1] |= m[1:]
        g[:, 1:] |= m[:, :-1]
        g[:, :-1] |= m[:, 1:]
        g &= fg
        if (g == m).all():
            break
        m = g
    m = blur(m.astype(np.float64), 3.0)
    m = np.clip((m - 0.5) * 3 + 0.5, 0, 1)
    return np.repeat(np.repeat(m, k, axis=0), k, axis=1)[:img.shape[0], :img.shape[1]]


def skin_detail(path, u, v, gain):
    img = read_png(path)
    L = lum(img)
    M = island_mask(img)
    # 12 mm blur on the island (eye to mouth 145 px = 75 mm: 1.93 px/mm)
    D = L / np.maximum(blur(L, 23.0), 1e-3)
    D = 1 + (D - 1) * M
    du = u - 0.5
    row = ISLAND_Y0 + np.sign(du) * np.interp(np.abs(du), *ISLAND_U)
    col = np.interp(v, *ISLAND_V)
    d = bilinear(D, col, row)
    # neutralise the MakeHuman eye openings (our eyes are geometry) and the open mouth with its
    # teeth (our mouths are closed)
    e = np.zeros_like(u)
    for s in (-1, 1):
        e = np.maximum(e, 1 - smoothstep(0.7, 1.15, np.hypot((u - 0.5 - s * EYE_U) / OPEN_HU, (v - EYE_V) / OPEN_HV)))
    e = np.maximum(e, 1 - smoothstep(0.8, 1.2, np.hypot((u - 0.5) / 0.040, (v - 0.40) / 0.030)))
    # the scalp (stubble of a shaved head) is under the hair shell or the cap: the hair channel
    # (A) takes over there
    e = np.maximum(e, smoothstep(0.66, 0.76, v))
    d = 1 + (d - 1) * (1 - e)
    return np.clip(0.5 + 0.5 * (d - 1) * gain, 0.25, 0.75)


def eye_channel(u, v):
    img = read_png(os.path.join(MH, EYE))
    L = lum(img)
    cx, cy, r = IRIS_PX
    mean = L[int(cy - r * 0.8):int(cy + r * 0.8), int(cx - r * 0.8):int(cx + r * 0.8)].mean()
    B = np.full(u.shape, 0.5)
    for s in (-1, 1):
        a = (u - 0.5 - s * EYE_U) / IRIS_HU
        b = (v - EYE_V) / IRIS_HV
        rr = np.hypot(a, b)
        inside = rr < 1.25
        # iris fibres and the dark limbal ring: MakeHuman iris luminance relative to its mean
        smp = bilinear(L, cx + a[inside] * r, cy - b[inside] * r)
        det = np.clip(0.5 * smp / mean, 0.2, 0.9)
        fade = 1 - smoothstep(1.05, 1.25, rr[inside])
        B[inside] = 0.5 + (det - 0.5) * fade
        # lid shadow: the upper lid and lashes shade the top third of the opening (and the iris)
        oa = (u - 0.5 - s * EYE_U) / OPEN_HU
        ob = (v - EYE_V) / OPEN_HV
        inn = np.hypot(oa, ob) < 1.1
        sh = smoothstep(0.0, 0.9, ob) * (1 - smoothstep(0.9, 1.1, np.hypot(oa, ob)))
        B = np.where(inn, B * (1 - 0.45 * sh), B)
    return B


HAIR = "hair/short02/short02_diffuse.png"
# an opaque patch of the strand texture (2048 px source: rows, columns), measured on the island
HAIR_PATCH = (1088, 1588, 528, 1228)      # lower island, alpha > 0.95 throughout (searched)


def hair_channel(u, v):
    """Strand detail for the hair shell (crowd pass 8, D022: hair under the caps): a patch of the
    MakeHuman short02 strand texture, high-passed and mirror-tiled over the hair zone of the head
    chart (crown, and behind the ears down to the nape), strands running down and back; 0.5 elsewhere.
    The short02 mesh itself is not used: the hair stays the procedural shell (char_mh_build)."""
    img = read_png(os.path.join(MH, HAIR))
    r0, r1, c0, c1 = HAIR_PATCH
    p = img[r0:r1, c0:c1]
    if p.shape[2] == 4 and p[..., 3].min() < 0.9:
        raise ValueError("hair patch is not opaque: re-measure HAIR_PATCH")
    L = lum(p)
    D = L / np.maximum(blur(L, 14.0), 1e-3)
    D = D[::2, ::2]                       # about 4 px/mm on the island -> 2 px/mm, our density
    ph, pw = D.shape
    tile = np.concatenate([D, D[:, ::-1]], axis=1)
    tile = np.concatenate([tile, tile[::-1]], axis=0)
    rows = (np.arange(HPX)[:, None] % (2 * ph))
    cols = (np.arange(W)[None, :] % (2 * pw))
    d = tile[rows, cols]
    ax = np.abs(u - 0.5)
    zone = np.maximum(smoothstep(0.64, 0.72, v), smoothstep(0.27, 0.31, ax) * smoothstep(0.44, 0.52, v))
    return np.clip(0.5 + 0.5 * (d - 1) * 1.4 * zone, 0.25, 0.75)


def build():
    u, v = chart_grid()
    R = skin_detail(os.path.join(MH, SKIN["young"]), u, v, 1.6)
    G = skin_detail(os.path.join(MH, SKIN["old"]), u, v, 1.0)
    # crowd r11 (QA round 10, W05: "pupils painted off the eye"): the iris and lid shadow are painted at one
    # chart position for all five bodies (EYE_U, EYE_V, an estimate), while the eyes are geometry (sclera and
    # an iris disc, char_mh_build) whose chart position differs per body and with the head's turn; on a
    # turned face the painted iris showed beside the eye. The channel is left neutral (0.5); the eye socket
    # shading now comes from the face cavity occlusion (char_cavity.py). EYE_PAINT True restores it.
    B = eye_channel(u, v) if EYE_PAINT else np.full(u.shape, 0.5)
    A = hair_channel(u, v)
    return np.stack([R, G, B, A], -1)


HEAD_RULE = {
    "file": "assets/char/tex/tex.char.head.webp",
    "covers": "the head chart rect only (layout.charts head)",
    "sample": "hv = ((uv2.x - x0) / w, (uv2.y - (1 - y0 - h)) / h) with (x0, y0, w, h) = the head rect; "
              "only where uv2 is inside the head rect in glTF uv: x0 <= uv2.x <= x0 + w and 1 - y0 - h <= uv2.y <= 1 - y0",
    "apply": "c *= 2.0 * mix(T.r, T.g, s4) * 2.0 * T.b * 2.0 * T.a  (T = texture(head, hv), linear RGBA, "
             "alpha is data, not coverage; s4 = age seed, k = 105, 0 young .. 1 old)",
    "channels": "R young skin detail, G old skin detail (MakeHuman CC0 skins, high-pass), B 0.5 (crowd r11; was iris fibres, "
                "limbal ring and lid shadow, MakeHuman CC0 eye), A hair strands on the hair zone (MakeHuman CC0 "
                "short02 strand texture); 0.5 = no change",
    "rights": "Derived from MakeHuman system assets, CC0 1.0 (docs/sources.md S160; licence text "
              "beside the source files in $HP_MAKEHUMAN_DIR/system_assets_cc0/LICENSE.CC0.txt)",
}


def main():
    import gen_char_textures as gt
    T = build()
    os.makedirs(SRC, exist_ok=True)
    png = os.path.join(SRC, "tex.char.head.png")
    gt.write_png(png, T)
    gt.write_png(os.path.join(SRC, "head_preview.png"),
                 np.concatenate([np.repeat(T[..., i:i + 1], 3, axis=2) for i in range(4)], axis=0))
    webp = os.path.join(OUT, "tex.char.head.webp")
    n = gt.to_webp(png, webp, 90, lossless_alpha=True)
    meta_p = os.path.join(OUT, "tex.char.atlas.json")
    meta = json.load(open(meta_p))
    meta["files"]["head"] = {"file": os.path.relpath(webp, REPO), "px": [W, HPX], "bytes": n}
    meta["bytes"] = sum(f["bytes"] for f in meta["files"].values())
    meta["rule"]["headDetail"] = HEAD_RULE
    meta["binding"] = gt.BINDING
    with open(meta_p, "w") as f:
        json.dump(meta, f, indent=1)
    print("head texture %d x %d: %d B; " % (W, HPX, n) + " ".join(
        "%s %.3f..%.3f" % (c, T[..., i].min(), T[..., i].max()) for i, c in enumerate("RGBA")))


if __name__ == "__main__":
    main()
