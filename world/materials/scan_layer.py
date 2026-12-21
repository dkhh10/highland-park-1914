"""
Scanned-surface layer for the procedural texture generator (mat-scanned, D209).

D209 allows CC0 scanned PBR textures from ambientCG and Poly Haven. They are used here as the
SURFACE of a slot (grain, pores, dents, scratches, casting skin, paint film), never as its colour
or its dirt: the slot's sourced or estimated colour, its meanY (bounce budget) and every grime and
wear term of library.json stay as they were. From a scan this module takes
  lum    relative luminance detail (mean 1): albedo = recipe albedo x lum ** detail
  chroma relative colour detail (mean 1 per channel), mixed in by `chroma` (0: the palette's hue only)
  nrm    tangent normal XY of the scan (OpenGL, +Y up), combined with the recipe's normal
  rough  the scan's roughness (0..1), mixed into the recipe's roughness range by `roughMix`
  h      the scan's displacement (mean 0, in metres by `height_m`), added to the recipe's height
         before the cavity term (so the ORM occlusion follows the scan)

Repetition: the scan is never tiled as such inside the slot's tile. Two placements:
  boards  (floor planks): each board piece of the recipe's layout takes the interior of a random
          board of the scan at a random offset along the grain (the layout stays the recipe's);
  bomb    (isotropic or directional surfaces): four staggered grids of cells; each cell shows the
          scan at a random offset (and a random quarter turn where `rotate` is "quarter", a half turn
          where "half"), blended with sin^2 windows (a partition of unity) and a variance-preserving
          sum (Heitz and Neyret 2018), so neither the scan's own period nor a blur shows.
Downloads are untrusted data: they are only decoded as images (Blender's image loader), nothing
in them is executed. The raw files stay outside the repository (.claude/downloads/textures,
git-ignored); only the processed maps ship (assets/tex).
"""
import math
import os

import bpy
import numpy as np


def scan_root(repo_root):
    env = os.environ.get("HP_SCAN_DIR")
    if env:
        return env
    main = repo_root.split(os.sep + ".claude" + os.sep + "worktrees" + os.sep)[0]
    return os.path.join(main, ".claude", "downloads", "textures")


def _load(path, channels):
    if not os.path.exists(path):
        raise SystemExit(f"[scan] {path} missing: download it as recorded in docs/sources.md (D209 scanned textures)")
    im = bpy.data.images.load(path, check_existing=False)
    im.colorspace_settings.name = "Non-Color"         # raw stored values; sRGB decoded below where needed
    W, H = im.size
    a = np.empty(W * H * 4, np.float32)
    im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    a = a.reshape(H, W, 4)[::-1]                       # row 0 = top of the image as viewed
    return np.ascontiguousarray(a[..., :channels])


def _lin(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def _box_wrap(a, r):
    """Periodic box blur of half-width r (pixels, float allowed: rounded) along both axes."""
    r = int(round(r))
    if r < 1:
        return a
    out = a
    for ax in (0, 1):
        c = np.cumsum(np.concatenate([np.take(out, range(-r - 1, 0), axis=ax), out, np.take(out, range(0, r), axis=ax)], axis=ax), axis=ax)
        n = out.shape[ax]
        hi = np.take(c, range(2 * r + 1, 2 * r + 1 + n), axis=ax)
        lo = np.take(c, range(0, n), axis=ax)
        out = (hi - lo) / (2 * r + 1)
    return out


def _bilinear(img, X, Y):
    """Periodic bilinear sample of img (H x W x C) at float pixel coords X (column), Y (row)."""
    H, W = img.shape[:2]
    x0 = np.floor(X).astype(np.int64); fx = (X - x0)[..., None].astype(np.float32)
    y0 = np.floor(Y).astype(np.int64); fy = (Y - y0)[..., None].astype(np.float32)
    x0 %= W; y0 %= H
    x1 = (x0 + 1) % W; y1 = (y0 + 1) % H
    a = img[y0, x0]; b = img[y0, x1]; c = img[y1, x0]; d = img[y1, x1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


class Scan:
    """One scanned material, decoded and pre-filtered for an output density (pixels per metre)."""

    def __init__(self, cfg, repo_root, out_px_per_m):
        d = os.path.join(scan_root(repo_root), cfg["asset"])
        f = cfg["files"]
        diff = _lin(_load(os.path.join(d, f["albedo"]), 3))
        nrm = _load(os.path.join(d, f["normal"]), 3) * 2 - 1
        rough = _load(os.path.join(d, f["roughness"]), 1)[..., 0]
        disp = _load(os.path.join(d, f["height"]), 1)[..., 0] if f.get("height") else np.zeros_like(rough)
        # the generator's own convention (gen_textures.normal_from_height): n = (-dh/dcolumn, -dh/drow),
        # rows top first. Each scan's normal map is brought to it by the sign of its correlation with
        # the normal the same formula gives from the scan's displacement (printed; no constant chosen by eye)
        if f.get("height"):
            gx = -(np.roll(disp, -1, 1) - np.roll(disp, 1, 1))
            gy = -(np.roll(disp, -1, 0) - np.roll(disp, 1, 0))
            cx = float(np.corrcoef(gx.ravel(), nrm[..., 0].ravel())[0, 1])
            cy = float(np.corrcoef(gy.ravel(), nrm[..., 1].ravel())[0, 1])
            print(f"[scan] {cfg['asset']}: normal vs displacement correlation x {cx:+.2f}, y {cy:+.2f}")
            # a displacement map too smooth to correlate (|r| < 0.1) decides nothing: the file's declared
            # convention is used instead (OpenGL: +Y up, i.e. the rows-down gradient sign flipped)
            gl = f.get("normalConvention", "gl") == "gl"
            if (cx < 0) if abs(cx) >= 0.1 else False:
                nrm[..., 0] *= -1
            if (cy < 0) if abs(cy) >= 0.1 else gl:
                nrm[..., 1] *= -1
        elif f.get("normalConvention", "gl") == "gl":
            nrm[..., 1] *= -1                              # OpenGL (+Y up) -> rows-down gradient sign
        self.size_m = float(cfg["size_m"])
        H, W = rough.shape
        self.px_per_m = W / self.size_m
        # anti-alias for the output density: box of the output pixel's footprint in scan pixels
        foot = self.px_per_m / out_px_per_m
        r = 0.5 * foot - 0.5 if foot > 1.5 else 0
        lum = diff[..., 0] * 0.2126 + diff[..., 1] * 0.7152 + diff[..., 2] * 0.0722
        m = float(lum.mean())
        chroma = diff / np.maximum(lum[..., None], 1e-4)
        chroma /= chroma.reshape(-1, 3).mean(0)[None, None, :]
        disp = disp - float(disp.mean())
        disp /= float(disp.std()) + 1e-6
        rel = lum / m
        # dev critic of mat-scanned (dev_mat_scanned.md): a scan's own broad patches, cut into board pieces or
        # cells, print as stencil-like rectangles. highpass_m: luminance relative to its own local mean over that
        # radius (the patches go, grain and scratches stay); keepLow: the share of the broad variation kept
        hp = float(cfg.get("highpass_m", 0.0))
        if hp > 0:
            low = _box_wrap(lum[..., None], hp * self.px_per_m)[..., 0]
            rel = (lum / np.maximum(low, 1e-4)) * (low / m) ** float(cfg.get("keepLow", 0.0))
        stack = np.concatenate([rel[..., None], chroma, nrm[..., :2], rough[..., None], disp[..., None]], -1).astype(np.float32)
        # smooth_m: drop the scan's finest detail (a pitted rust scan prints as granite speckle on small castings)
        r = max(r, float(cfg.get("smooth_m", 0.0)) * self.px_per_m)
        self.img = _box_wrap(stack, r) if r >= 1 else stack
        # the means every variance-preserving blend centres on
        self.mean = self.img.reshape(-1, self.img.shape[2]).mean(0)
        self.H, self.W = H, W

    def sample(self, X, Y, A=None):
        """X, Y: scan pixel coords. A = (a11, a12, a21, a22), scalars or per-pixel arrays: the lookup's
        linear map from output (column, row) offsets to scan (column, row) offsets; the scan's normal XY
        (a gradient) maps back by its transpose."""
        s = _bilinear(self.img, X, Y)
        if A is not None:
            a11, a12, a21, a22 = A
            nx, ny = s[..., 4].copy(), s[..., 5].copy()
            s[..., 4] = a11 * nx + a21 * ny
            s[..., 5] = a12 * nx + a22 * ny
        return s


def bomb(scan, R, tile, rng, cell_m, rotate="quarter", aniso=None):
    """Fields over an R x R texture covering tile x tile metres, periodic in the tile."""
    n = max(1, int(round(tile / cell_m)))
    ppm = scan.px_per_m
    u = (np.arange(R, dtype=np.float32) + 0.5) / R * n          # in cells
    U, V = np.meshgrid(u, u, indexing="xy")                      # U: column (x), V: row (y)
    acc = None
    wsum2 = np.zeros((R, R), np.float32)
    cell_px = (tile / n) * ppm
    for ox, oy in ((0.0, 0.0), (0.5, 0.0), (0.0, 0.5), (0.5, 0.5)):
        cu, cv = U + ox, V + oy
        iu = np.floor(cu).astype(np.int64) % n
        iv = np.floor(cv).astype(np.int64) % n
        fu, fv = cu - np.floor(cu), cv - np.floor(cv)
        w = (np.sin(math.pi * fu) * np.sin(math.pi * fv)) ** 2
        offx = rng.random((n, n)).astype(np.float32) * scan.W
        offy = rng.random((n, n)).astype(np.float32) * scan.H
        if rotate == "quarter":
            q = rng.integers(0, 4, (n, n))
        elif rotate == "half":
            q = rng.integers(0, 2, (n, n)) * 2
        else:
            q = np.zeros((n, n), np.int64)
        qq = q[iv, iu]
        lx, ly = (fu - 0.5) * cell_px, (fv - 0.5) * cell_px   # local pixel offsets from the cell centre
        # rotate the lookup by the cell's quarter turn (image turned counter-clockwise by q x 90 deg)
        cs = np.array([1, 0, -1, 0], np.float32)[qq]; sn = np.array([0, 1, 0, -1], np.float32)[qq]
        X = offx[iv, iu] + cs * lx + sn * ly
        Y = offy[iv, iu] - sn * lx + cs * ly
        s = scan.sample(X, Y, (cs, sn, -sn, cs)) - scan.mean[None, None, :]
        acc = s * w[..., None] if acc is None else acc + s * w[..., None]
        wsum2 += w * w
    return acc / np.sqrt(np.maximum(wsum2, 1e-6))[..., None] + scan.mean[None, None, :]


def boards(scan, R, tile, rng, row, seg, fv, U, w_m, cfg):
    """Board placement: the recipe's board piece (row, seg) shows a random board of the scan.
    row, seg, fv (0..1 across the board), U (metres along) are the recipe's per-pixel layout arrays."""
    ppm = scan.px_per_m
    pitch = float(cfg["boardPitch_px"]); phase = float(cfg["boardPhase_px"])
    nb = int(round((scan.W if cfg.get("boardsRun", "V") == "V" else scan.H) / pitch))
    margin = float(cfg.get("boardMargin", 0.08))           # stay off the scan's own seams
    nrow = int(row.max()) + 1
    k = rng.integers(0, nb, (nrow, 2))
    off = rng.random((nrow, 2)).astype(np.float32) * (scan.H if cfg.get("boardsRun", "V") == "V" else scan.W)
    flip = rng.integers(0, 2, (nrow, 2))                       # a board laid end for end
    si = seg.astype(np.int64)
    kk, oo, ff = k[row, si], off[row, si], flip[row, si]
    across_px = min(w_m * ppm, pitch * (1 - 2 * margin))
    a = phase + kk * pitch + (pitch - across_px) / 2 + np.where(ff == 1, 1 - fv, fv) * across_px
    along = oo + np.where(ff == 1, -1, 1) * U * ppm
    f = np.where(ff == 1, -1.0, 1.0).astype(np.float32)
    if cfg.get("boardsRun", "V") == "V":
        # the scan's boards run down its image, ours along U (columns): the lookup is a transpose
        # (scan column <- our row, scan row <- our column), end for end where flipped
        return scan.sample(a, along, (0.0, f, f, 0.0))
    return scan.sample(along, a, (f, 0.0, 0.0, f))


def apply(alb, h, rough, fields, cfg, r_range):
    """Combine the scan fields with the recipe's maps. Returns albedo, height (m), roughness, normal XY."""
    lum = np.clip(fields[..., 0], 0.05, 6.0)
    chroma = np.clip(fields[..., 1:4], 0.2, 5.0)
    det = float(cfg.get("detail", 1.0))
    ch = float(cfg.get("chroma", 0.0))
    alb = alb * (lum ** det)[..., None] * (1 + ch * (chroma - 1))
    h = h + fields[..., 7] * float(cfg.get("height_m", 0.0))
    r0, r1 = r_range
    sr = r0 + (r1 - r0) * np.clip(fields[..., 6], 0, 1)
    rough = rough + float(cfg.get("roughMix", 0.5)) * (sr - rough)
    nxy = fields[..., 4:6] * float(cfg.get("normalMix", 1.0))
    return alb, h, rough, nxy


def combine_normals(base, nxy):
    """Whiteout blend of the recipe's normal map (H x W x 3, encoded 0..1) with the scan's XY."""
    b = base * 2 - 1
    x = b[..., 0] + nxy[..., 0]
    y = b[..., 1] + nxy[..., 1]
    z = b[..., 2] * np.sqrt(np.clip(1 - nxy[..., 0] ** 2 - nxy[..., 1] ** 2, 0.04, 1))
    L = np.sqrt(x * x + y * y + z * z)
    return np.stack([x / L, y / L, z / L], -1) * 0.5 + 0.5
