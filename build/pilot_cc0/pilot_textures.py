"""Procedural fabric textures of the CC0 garment pilot (nothing downloaded): tileable 512 x 512
albedo factors (grey, mean about 1 after x2 in the shader) and tangent-space normal maps, per
fabric. All patterns are estimates of period cloth seen at 1 to 3 m (thread scale is far below a
pixel there; what shows is mottling, the twill or canvas grain at the closest views, and soiling).

  make_all(out_dir) -> {fabric: (albedo_png, normal_png)}
"""
import os

import numpy as np

N = 512


def _noise(seed, beta):
    """Periodic 1/f^beta noise in [-1, 1] (FFT filtered white noise, tileable)."""
    rng = np.random.default_rng(seed)
    w = rng.standard_normal((N, N))
    fx = np.fft.fftfreq(N)[:, None]
    fy = np.fft.fftfreq(N)[None, :]
    f = np.sqrt(fx * fx + fy * fy)
    f[0, 0] = 1.0
    s = np.real(np.fft.ifft2(np.fft.fft2(w) / f ** beta))
    s -= s.mean()
    return s / max(np.abs(s).max(), 1e-9)


def _grid():
    u = (np.arange(N) + 0.5) / N
    return np.meshgrid(u, u, indexing="xy")


def _normal_from_height(h, strength):
    gy, gx = np.gradient(h)
    nx, ny = -gx * strength, -gy * strength
    nz = np.ones_like(h)
    ln = np.sqrt(nx * nx + ny * ny + nz * nz)
    return np.stack([nx / ln * 0.5 + 0.5, -ny / ln * 0.5 + 0.5, nz / ln * 0.5 + 0.5], axis=-1)


def fabric(kind):
    U, V = _grid()
    lo = _noise({"shirt": 1, "trousers": 2, "waistcoat": 3, "apron": 4, "cap": 5}[kind], 1.6)
    mid = _noise(10 + len(kind), 1.0)
    hi = _noise(20 + len(kind), 0.2)
    if kind == "shirt":            # plain-woven cotton, washed: faint threads, soft mottling
        n = 96
        h = 0.03 * np.sin(2 * np.pi * U * n) * np.sin(2 * np.pi * V * n) + 0.5 * mid + 0.3 * lo
        a = 1.0 + 0.06 * lo + 0.03 * mid
        st = 3.0
    elif kind == "trousers":       # wool twill: diagonal wales
        n = 64
        h = 0.04 * np.sin(2 * np.pi * (U + V) * n) + 0.5 * mid + 0.3 * lo
        a = 1.0 + 0.08 * lo + 0.05 * mid
        st = 4.0
    elif kind == "waistcoat":      # worsted with a fine herringbone
        n = 80
        zig = np.where((np.floor(U * 16) % 2) == 0, U + V, V - U)
        h = 0.03 * np.sin(2 * np.pi * zig * n) + 0.4 * mid + 0.3 * lo
        a = 1.0 + 0.07 * lo + 0.04 * mid
        st = 3.0
    elif kind == "apron":          # heavy canvas, soiled: coarse grain, darker blotches and streaks
        n = 48
        h = 0.03 * (np.sin(2 * np.pi * U * n) + np.sin(2 * np.pi * V * n)) + 0.6 * mid + 0.4 * lo
        streak = np.clip(_noise(41, 1.2)[:, :1].repeat(N, axis=1).T, -1, 1)
        soil = np.clip(0.5 * lo + 0.35 * mid + 0.25 * streak, -1, 1)
        a = 1.0 - 0.18 * np.clip(soil, 0, 1) + 0.04 * np.clip(-soil, 0, 1)
        st = 5.0
    else:                          # cap: tweed, flecked
        h = 0.7 * hi + 0.3 * mid
        fleck = (hi > 0.55).astype(float) - (hi < -0.6).astype(float)
        a = 1.0 + 0.07 * lo + 0.10 * fleck
        st = 2.2
    alb = np.clip(a * 0.5, 0.0, 1.0)              # stored as factor / 2 (shader multiplies by 2)
    nor = _normal_from_height(h, st)
    return alb, nor


def save_png(path, arr):
    import bpy
    h, w = arr.shape[:2]
    if arr.ndim == 2:
        arr = np.repeat(arr[:, :, None], 3, axis=2)
    rgba = np.concatenate([arr, np.ones((h, w, 1))], axis=2)[::-1].astype(np.float32)
    img = bpy.data.images.new(os.path.basename(path), w, h, alpha=False, float_buffer=False)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def make_all(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    out = {}
    for k in ("shirt", "trousers", "waistcoat", "apron", "cap"):
        a, n = fabric(k)
        pa, pn = os.path.join(out_dir, "fab_%s_albedo.png" % k), os.path.join(out_dir, "fab_%s_normal.png" % k)
        save_png(pa, a)
        save_png(pn, n)
        out[k] = (pa, pn)
    return out
