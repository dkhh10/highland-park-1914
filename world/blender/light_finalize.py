"""
Finalise a bake for the runtime's bake check (world/src/lit/bakeCheck.ts), after the bake parts of
world/blender/light_pass.py --bake-part <part> (pass 4: one Blender process per part, each writing
a fragment build/light/part_<part>.json). No Blender needed (numpy + Pillow; Blender's bundled
Python has both):

    <blender python> world/blender/light_finalize.py [--run <id>] [--keep-old]

Merges the fragments into assets/light/shop_se.lightmap.json (every part must be present), re-encodes the floor
mask LOSSLESSLY from build/light/shop_se.floor_mask.png (pass 4: the lossy webp leaked chroma
between its channels), and writes into assets/light/shop_se.lightmap.json:
  bakeId          the lighting condition baked (world/lighting/shop_se.json bakes[].id)
  bakeRun         which bake run made the files (date, pass)
  assets          {asset id: {sha256}} of every .glb the bake addresses (the instanced assets and
                  the shell), hashed from assets/env/<id>.glb as they are on disk NOW, so run this
                  only when those files are the ones the bake was made from (light_pass.py builds
                  the scene from world/blender/build_env.py; the env .glb files are packed from
                  the same build by world/tools/pack_env.ts)
  atlases.*.fileLow  half-resolution copies (first view), RGBA channels resampled separately so the
                  AO alpha is not premultiplied into the colour
  atlases.*.encodingError.pngPixelSha256 (light pass 47, D206 ruling 3): lossless atlases only (shell,
                  inst, bg): SHA-256 of the png's RGBA as encoded, asserted equal to the written file's
                  decode; the CI ship gate (world/test/lightmapEncoding.test.ts) needs no png
  layout.bakedWith (light pass 46, D204 ruling 3): per part, the layout digest its fragment
                  records (layout_digest.py); checked like the floor mask (bakeCheck.ts checkLayoutInput)
  floorMask.sha256, floorMask.pixelSha256, floorMask.bakedWith (light pass 45, D198 gap): the
                  floor mask is a bake input (the floor's albedo in every part's bounce). sha256 =
                  the shipped lossless webp's bytes, pixelSha256 = its decoded RGB bytes (uint8,
                  file rows top first); bakedWith[part] = the mask pixels each part's fragment says
                  it was baked with (light_pass.py floor_mask_input). The runtime and
                  world/tools/check_bake_inputs.ts reject the bake when the shipped mask is not the
                  recorded file or any mask-reading part was baked with another mask
                  (world/src/lit/bakeCheck.ts checkFloorMaskInput).
and into assets/light/shop_se.probes.json:
  dominantDirection  per probe x, y, z, w (world frame, unit vector TOWARDS the light; w = the
                  lobe's Rec.709 luminance Ld, E/pi units), the form probeDirections() reads

A full finalize (no --parts) rebuilds the record from every fragment in build/light. light-season54 (D237
ruling 5): it refuses (exit, nothing written) when the result would lose a floorLine state the shipped record
holds, i.e. when build/light has no part_floorline@<state>.json for it; bake_all.sh now bakes floorline@A and
floorline@B by default. --drop-floorline drops the record on purpose.

Partial bake (light pass 24, D122 ruling 1a):

    <blender python> world/blender/light_finalize.py --parts lineao,bg [--run <id>]
    <blender python> world/blender/light_finalize.py --probes-only [--run <id>]

writes exactly the records of the named parts into the existing shop_se.lightmap.json and nothing
else: each named part's fragment replaces that part's records (its atlas, timing and peak memory,
and the records the fragment carries: floorMask, instances, background, probes/keyLight, lineAO,
lineProbes.<state>); only those atlases are re-encoded; only the hashes that part's bake addressed
are recomputed (inst: the instanced env assets; shell: the shell asset; bg: background.assets from
its placements; probes@<state>: that state's .bin and its layout inputs). Every other record, the
`assets` hashes of parts not baked included, is left byte-for-byte as it was, so a stale part stays
visibly stale (world/src/lit/bakeCheck.ts). The run is appended to `partialBakes`. --probes-only
names every build/light/part_probes@<state>.json present. inst@<state> and instenc are processes of
the inst part (bake_all.sh) and count as `inst`. The former --keep-old (kept the old entries but
rehashed every asset on disk, hiding staleness) is refused.
"""
import hashlib
import json
import math
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.getcwd()
META = os.path.join(ROOT, "assets/light/shop_se.lightmap.json")
PROBES = os.path.join(ROOT, "assets/light/shop_se.probes.json")
# light-rebake53: the default was the fixed label "pass5-2026-12-10", so every later full finalize without --run
# recorded the pass-5 run; the default is now the date of the finalize.
RUN = sys.argv[sys.argv.index("--run") + 1] if "--run" in sys.argv else "full-" + __import__("time").strftime("%Y-%m-%d")
BUILD = os.path.join(ROOT, "build/light")
# bake 17: probes@A, probes@B = the per-state line probes (light_pass.py bake_line_probes)
PARTS = ("floor", "shell", "inst", "bg", "probes", "lineao", "probes@A", "probes@B")
# light pass 35e (D180 ruling 2): floorline@A, floorline@B = the floor inside the line rect per state (light_pass.py
# bake_floor_line); optional in a full merge (a bake without them keeps the line AO path)
OPTIONAL_PARTS = ("floorline@A", "floorline@B")


def merge_floor_line(m, v):
    """The floorLine record of one floorline@<state> fragment merged into the others' (states accumulate)."""
    fl = m.setdefault("floorLine", {})
    states = {**fl.get("states", {}), **v.get("states", {})}
    fl.update(v)
    fl["states"] = states


def set_floor_mask_record(m, v):
    """The floor part's floorMask record (file, px, channels) replaces the old one; the per-part
    floor-mask inputs (bakedWith) are kept, since the other parts' entries still describe their bakes."""
    bw = (m.get("floorMask") or {}).get("bakedWith")
    m["floorMask"] = dict(v)
    if bw:
        m["floorMask"]["bakedWith"] = bw


def mask_baked_with(m, part, v):
    """Light pass 45: the floor mask a part was baked with (its fragment's floorMaskInput)."""
    m.setdefault("floorMask", {}).setdefault("bakedWith", {})[part] = v["pixelSha256"]


def layout_baked_with(m, part, v):
    """Light pass 46 (D204 ruling 3): the layout a part was baked with (its fragment's layoutInput, layout_digest.py)."""
    lay = m.setdefault("layout", {})
    lay.setdefault("bakedWith", {})[part] = v["sha256"]
    lay["rule"] = LAYOUT_RULE


LAYOUT_RULE = "light pass 46: bakedWith[part] = digest of every placement the part's scene held (world/blender/layout_digest.py); the runtime and check_bake_inputs.ts recompute it and reject the bake if any part differs"


def mask_pixel_sha(path):
    """SHA-256 of a mask image's RGB bytes (uint8, rows as in the file, top first): light_pass.py floor_mask_input."""
    a = np.ascontiguousarray(np.asarray(Image.open(path).convert("RGB"), dtype=np.uint8))
    return hashlib.sha256(a.tobytes()).hexdigest()


def hash_floor_mask(m):
    """Light pass 45: record the shipped mask (file bytes and pixels) and warn about every part whose
    recorded input differs from it (the runtime rejects such a bake; nothing is rehashed to hide it)."""
    f = os.path.join(ROOT, m.get("floorMask", {}).get("file", "assets/light/shop_se.floor_mask.webp"))
    if not os.path.exists(f):
        return
    fm = m.setdefault("floorMask", {})
    fm["sha256"] = sha(f)
    fm["pixelSha256"] = mask_pixel_sha(f)
    stale = sorted(p for p, h in fm.get("bakedWith", {}).items() if h != fm["pixelSha256"])
    if stale:
        print("WARNING: floor mask changed since these parts were baked (bake check will reject):", ", ".join(stale))


def partial_parts(argv):
    """Light pass 24: the parts named by --parts a,b or --probes-only (None: a full finalize)."""
    assert "--keep-old" not in argv, "--keep-old is withdrawn (light pass 24): it rehashed every asset on disk and hid stale parts; use --parts <part,...> or --probes-only"
    if "--probes-only" in argv:
        found = sorted(f[5:-5] for f in os.listdir(BUILD) if f.startswith("part_probes@") and f.endswith(".json")) if os.path.isdir(BUILD) else []
        assert found, "--probes-only: no build/light/part_probes@<state>.json fragment"
        return found
    if "--parts" not in argv:
        return None
    out = []
    for p in argv[argv.index("--parts") + 1].replace(" ", ",").split(","):
        if not p:
            continue
        p = "inst" if p == "instenc" or p.startswith("inst@") else p
        assert p in PARTS + OPTIONAL_PARTS, f"unknown bake part {p} (parts: {', '.join(PARTS + OPTIONAL_PARTS)})"
        if p not in out:
            out.append(p)
    assert out, "--parts: no part named"
    return out


def sha(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        h.update(f.read())
    return h.hexdigest()


def half(src, dst, factor=2, quality=88):
    """Low-resolution first-view copy (factor 2 in pass 4, 4 from pass 5: shop_se.json
    bakeSettings.fileEncoding.lowFactor), RGBA channels resampled separately (no premultiplied AO)."""
    im = Image.open(src)
    bands = [b.resize((max(1, im.width // factor), max(1, im.height // factor)), Image.Resampling.BOX) for b in im.split()]
    out = Image.merge(im.mode, bands)
    out.save(dst, "WEBP", quality=quality, method=6, exact=True)
    return os.path.getsize(dst)


def decode_err(png, webp, rng_):
    """Encoding error of a lightmap file against its lossless png, on covered texels (any rgb > 0):
    relative error of the decoded irradiance (L = (v / 255)^2.2 x range) and absolute AO error."""
    a = np.asarray(Image.open(png).convert("RGBA"), np.float32) / 255
    b = np.asarray(Image.open(webp).convert("RGBA"), np.float32) / 255
    cov = a[..., :3].max(-1) > 2 / 255
    La = (a[..., :3] ** 2.2) @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    Lb = (b[..., :3] ** 2.2) @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    ok = cov & (La > 1e-4)
    rel = np.abs(np.log2(np.maximum(Lb[ok], 1e-6) / La[ok]))
    ao = np.abs(b[..., 3] - a[..., 3])[cov]
    # light pass 7d: the error a visible surface sees, on the means of fully covered 4 x 4 texel
    # blocks (charts smaller than a block drop out); the ship gate (check_encoding) reads this one
    H, W = La.shape
    h, w = H // 4, W // 4
    blk = lambda x: x[:h * 4, :w * 4].reshape(h, 4, w, 4).mean(axis=(1, 3))
    Ba, Bb = blk(La), blk(Lb)
    okb = (blk(cov.astype(np.float32)) == 1) & (Ba > 1e-4)
    relb = np.abs(np.log2(np.maximum(Bb[okb], 1e-6) / Ba[okb])) if okb.any() else np.zeros(1)
    return {"log2LumMean": round(float(rel.mean()), 4), "log2LumP99": round(float(np.percentile(rel, 99)), 4),
            "block4Log2LumMean": round(float(relb.mean()), 4), "block4Log2LumP99": round(float(np.percentile(relb, 99)), 4),
            "aoAbsMean": round(float(ao.mean()), 4), "aoAbsP99": round(float(np.percentile(ao, 99)), 4), "texels": int(ok.sum()),
            "pngSha256": sha(png), "fileSha256": sha(webp)}


def lossless_pixels(png, webp, e):
    """Light pass 47 (D206 ruling 3): for a lossless atlas, record encodingError.pngPixelSha256 = SHA-256 of the png's
    RGBA as encode_full encodes it (Image.open(png).convert("RGBA"), uint8, rows top first) after asserting that the
    written file decodes to exactly those bytes. world/test/lightmapEncoding.test.ts decodes the shipped file (sharp)
    and requires the same digest, so the ship gate of shell, inst and bg runs without the png (CI)."""
    a = np.ascontiguousarray(np.asarray(Image.open(png).convert("RGBA")))
    b = np.ascontiguousarray(np.asarray(Image.open(webp).convert("RGBA")))
    assert a.shape == b.shape and (a == b).all(), f"{webp}: lossless file does not decode to its png's pixels"
    e["pngPixelSha256"] = hashlib.sha256(a.tobytes()).hexdigest()
    e.pop("pngPixelShaFrom", None)


def check_encoding(name, a, enc):
    """Light pass 7d ship gate: the shipped file against the bake's png. Fails (AssertionError) when
    the 99th percentile |log2| luminance error on 4 x 4 texel block means exceeds
    bakeSettings.fileEncoding.maxError.block4Log2LumP99 (log2 1.2: a visible surface moved by more
    than the fixed-point tolerance of check:photo)."""
    lim = enc.get("maxError", {}).get("block4Log2LumP99")
    e = a.get("encodingError") or {}
    if lim is None or "block4Log2LumP99" not in e:
        return
    assert e["block4Log2LumP99"] <= lim, f"{name}: shipped file moves 4x4 block means by p99 |log2| {e['block4Log2LumP99']} > {lim}; ship it lossless (perAtlas.{name}.lossless)"


def encode_full(name, a, enc):
    """Pass 5 (bundle size): re-encode a full-resolution lightmap from its lossless png
    (build/light/shop_se.<name>.lm.png) with Pillow/libwebp at the quality of shop_se.json
    bakeSettings.fileEncoding (method 6, alpha quality separate, exact: AO alpha 0 keeps its rgb)."""
    src = os.path.join(BUILD, f"shop_se.{name}.lm.png")
    dst = os.path.join(ROOT, a["file"])
    if not os.path.exists(src):
        print("no lossless png for", name, "- keeping", a["file"])
        return
    if enc.get("lossless"):
        # light pass 7d: lossless (the lossy instance atlas moved the decoded light of small
        # charts by up to a factor 2.7, p99; shop_se.json bakeSettings.fileEncoding.perAtlas)
        Image.open(src).convert("RGBA").save(dst, "WEBP", lossless=True, quality=50, method=4, exact=True)
        a["encodingError"] = decode_err(src, dst, a["range"])
        lossless_pixels(src, dst, a["encodingError"])
        a["encoding"] = "lossless webp, method 4, exact (light_finalize.py, light pass 7d)"
        return
    Image.open(src).convert("RGBA").save(dst, "WEBP", quality=enc["rgbQuality"], alpha_quality=enc["alphaQuality"], method=6, exact=True)
    a["encodingError"] = decode_err(src, dst, a["range"])
    a["encoding"] = f"lossy webp, rgb quality {enc['rgbQuality']}, alpha quality {enc['alphaQuality']}, method 6, exact (light_finalize.py, pass 5)"


def merge():
    """Assemble shop_se.lightmap.json from the per-part fragments of the bake."""
    lighting = json.load(open(os.path.join(ROOT, "world/lighting/shop_se.json")))
    bs = lighting["bakeSettings"]
    m = {"schema": "lightmap/0.1", "bake": lighting["bakes"][0],
         "generator": "world/blender/light_pass.py --bake-part <part> (one Blender process per part, world/blender/bake_all.sh) + world/blender/light_finalize.py",
         "encoding": {"rgb": "stored = (L / range)^(1/2.2); L = outgoing radiance of a white Lambertian surface (E/pi) relative to overcast zenith radiance 1.0",
                      "alpha": "baked ambient occlusion, distance %.1f m (1 = open); the same distance drives the grime AO of the Blender reference (pass 4)" % bs["aoDistance_m"],
                      "three": "material.lightMap = texture (colorSpace NoColorSpace, flipY false for atlases); decode in the shader: L = pow(texel.rgb, 2.2) * range"},
         "atlases": {}, "instances": {}, "timings_s": {}, "peakMemory_GB": {}}
    prev_states = floor_line_states_on_disk()
    for part in PARTS + OPTIONAL_PARTS:
        f = os.path.join(BUILD, f"part_{part}.json")
        if part in OPTIONAL_PARTS and not os.path.exists(f):
            continue
        assert os.path.exists(f), f"missing bake fragment {f} (a partial bake: --parts <part,...> or --probes-only)"
        fr = json.load(open(f))
        for k, v in fr.items():
            if k in ("atlases", "timings_s", "instances"):
                m[k].update(v)
            elif k == "cyclesDevices":      # light print 48: per part, GPU only unless --hybrid
                m.setdefault("cyclesDevices", {}).update(v)
            elif k == "floorLine":
                merge_floor_line(m, v)
            elif k == "lineProbes":
                m.setdefault("lineProbes", {}).update(v)
            elif k == "floorMask":
                set_floor_mask_record(m, v)
            elif k == "floorMaskInput":
                mask_baked_with(m, part, v)
            elif k == "layoutInput":
                layout_baked_with(m, part, v)
            else:
                m[k] = v
        mem = os.path.join(BUILD, f"time_{part}.txt")
        if os.path.exists(mem):
            for line in open(mem):
                if "maximum resident set size" in line:
                    m["peakMemory_GB"][part] = round(int(line.split()[0]) / 1e9, 2)
                if "peak memory footprint" in line:
                    m["peakMemory_GB"][part + ".footprint"] = round(int(line.split()[0]) / 1e9, 2)
    # bake 15: the inst part runs as several processes (inst@<state>, inst, instenc; bake_all.sh);
    # their peaks are recorded under their own names
    for f in sorted(os.listdir(BUILD)):
        part = f[5:-4] if f.startswith("time_") and f.endswith(".txt") else None
        if not part or part in PARTS or not part.startswith("inst"):
            continue
        for line in open(os.path.join(BUILD, f)):
            if "maximum resident set size" in line:
                m["peakMemory_GB"][part] = round(int(line.split()[0]) / 1e9, 2)
            if "peak memory footprint" in line:
                m["peakMemory_GB"][part + ".footprint"] = round(int(line.split()[0]) / 1e9, 2)
    refuse_floor_line_drop(prev_states, m, sys.argv)
    encode_floor_mask(m)
    json.dump(m, open(META, "w"), separators=(",", ":"))


def floor_line_states_on_disk():
    """light-season54 (D237 ruling 5): the floorLine states the shipped record holds before a full merge."""
    if not os.path.exists(META):
        return set()
    try:
        return set(((json.load(open(META)).get("floorLine") or {}).get("states") or {}).keys())
    except ValueError:
        return set()


def refuse_floor_line_drop(prev_states, m, argv):
    """light-season54 (D237 ruling 5): a full merge rebuilds the record from the fragments in build/light; the
    floorline@<state> parts are optional there, so a full finalize without their fragments used to drop the
    floorLine record silently (and the runtime fell back to the line AO path). Refuse that, unless asked for by
    --drop-floorline. Bake them with the rest (bake_all.sh default parts) or name them in a partial run."""
    lost = sorted(prev_states - set(((m.get("floorLine") or {}).get("states") or {}).keys()))
    if lost and "--drop-floorline" not in argv:
        raise SystemExit("light_finalize.py: REFUSED. A full finalize would drop the floorLine record of state(s) "
                         + ", ".join(lost) + " (no build/light/part_floorline@<state>.json fragment). Bake floorline@"
                         + " floorline@".join(lost) + " as well (bake_all.sh default parts), or pass --drop-floorline "
                         "to drop it on purpose. Nothing was written.")


def encode_floor_mask(m):
    """Floor mask: lossless, exact (R oil, G wear, B litter since materials pass 1; until then B 0)."""
    src = os.path.join(BUILD, "shop_se.floor_mask.png")
    if os.path.exists(src):
        im = Image.open(src).convert("RGB")
        a = np.asarray(im).copy()
        dst = os.path.join(ROOT, "assets/light/shop_se.floor_mask.webp")
        Image.fromarray(a).save(dst, "WEBP", lossless=True, exact=True, quality=100, method=6)
        back = np.asarray(Image.open(dst).convert("RGB"))
        assert (back == a).all(), "floor mask webp is not lossless"
        m.setdefault("floorMask", {})["encoding"] = "lossless webp (pass 4): R oil/dirt, G worn paths, B litter (materials pass 1)"
        m["floorMask"]["bytes"] = os.path.getsize(dst)


def peak_memory(m, part):
    """Peak memory of a part's processes from build/light/time_<process>.txt (/usr/bin/time -l)."""
    procs = [part] + ([f[5:-4] for f in sorted(os.listdir(BUILD)) if f.startswith("time_inst") and f.endswith(".txt") and f[5:-4] != "inst"] if part == "inst" else [])
    for pr in procs:
        f = os.path.join(BUILD, f"time_{pr}.txt")
        if not os.path.exists(f):
            continue
        for line in open(f):
            if "maximum resident set size" in line:
                m["peakMemory_GB"][pr] = round(int(line.split()[0]) / 1e9, 2)
            if "peak memory footprint" in line:
                m["peakMemory_GB"][pr + ".footprint"] = round(int(line.split()[0]) / 1e9, 2)


def finish_atlas(k, a, enc, png_required=True):
    """Re-encode one atlas from its lossless png, gate its encoding, write its first-view copy."""
    if "rgbQuality" in enc and "--no-reencode" not in sys.argv:
        encode_full(k, a, {**enc, **enc.get("perAtlas", {}).get(k, {})})
        check_encoding(k, a, enc)
    src = os.path.join(ROOT, a["file"])
    png = os.path.join(BUILD, f"shop_se.{k}.lm.png")
    assert os.path.exists(png) or not png_required, f"{k}: no lossless png {png} from this bake"
    low = a["file"].replace(".lm.webp", ".lm.low.webp")
    a["fileLow"] = low
    a["bytesLow"] = half(png if os.path.exists(png) else src, os.path.join(ROOT, low), enc.get("lowFactor", 2), enc.get("lowQuality", 88))
    a["lowFactor"] = enc.get("lowFactor", 2)
    a["bytes"] = os.path.getsize(src)


def finish_line_probes(st, rec):
    """bake 17: the line probe files are hashed as written (world/test/lineProbes.test.ts checks
    them), with the inputs the grid was baked from besides the env glbs: the state's line layout,
    the tagged dressing and the proxy men (stale-probe test)."""
    f = os.path.join(ROOT, rec["file"])
    rec["sha256"] = sha(f)
    rec["bytes"] = os.path.getsize(f)
    rec["inputs"] = {p: sha(os.path.join(ROOT, p)) for p in (f"world/layout/magneto_{st}.json", "world/layout/dressing_se.json", "world/lighting/probe_men.json")}


def background_assets(m):
    """Background layer (D014): hashes of the placed assets with a bg-atlas rect, from their
    manifest files (assets/mach, assets/prop), kept apart from `assets` so the env bake check
    (world/src/lit/bakeCheck.ts) does not wait for files it does not load."""
    man = {a["id"]: a for a in json.load(open(os.path.join(ROOT, "assets/manifest.json")))["assets"]}
    used = sorted({p["asset"] for p in m["background"]["placements"].values()})
    m["background"]["assets"] = {a: {"file": man[a]["file"], "sha256": sha(os.path.join(ROOT, man[a]["file"]))} for a in used}


def dominant_direction():
    p = json.load(open(PROBES))
    dom = np.array(p["dominantLobe"]["data"] if "dominantLobe" in p else p["dominant"]["data"]).reshape(-1, 6)
    if "dominant" in p and isinstance(p["dominant"], dict):
        p["dominantLobe"] = p.pop("dominant")
    w = dom[:, 3:] @ np.array([0.2126, 0.7152, 0.0722])
    p["dominantDirection"] = [round(float(x), 5) for x in np.concatenate([dom[:, :3], w[:, None]], 1).ravel()]
    p["directionConvention"] = "towards the light"
    p["dominantDirectionLayout"] = "per probe x, y, z, w: unit vector TOWARDS the light in the world frame (frame above); w = Rec.709 luminance of the dominant lobe Ld (E/pi units, see dominantLobe)"
    json.dump(p, open(PROBES, "w"), separators=(",", ":"))


SH_BAND = np.array([1, 1.5, 1.5, 1.5, 4, 4, 4, 4, 4])      # 1 / (A_l / pi)
LUM = np.array([0.2126, 0.7152, 0.0722])


def sh9(d):
    """three.js SH basis to l = 2 (light_pass.py sh9; world/src/lighting/probes.ts basis)."""
    x, y, z = d[:, 0], d[:, 1], d[:, 2]
    return np.stack([np.full_like(x, 0.282095), 0.488603 * y, 0.488603 * z, 0.488603 * x,
                     1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)], 1)


def fib_sphere(n=2048):
    i = np.arange(n) + 0.5
    z = 1 - 2 * i / n
    r = np.sqrt(1 - z * z)
    a = math.pi * (3 - math.sqrt(5)) * np.arange(n)
    return np.stack([np.cos(a) * r, np.sin(a) * r, z], 1)


def hanning(w):
    """Hanning window of width w over the SH bands (Sloan 2008, Stupid Spherical Harmonics Tricks):
    sigma_l = (1 + cos(pi l / w)) / 2 for l < w."""
    return np.array([1.0] + [(1 + math.cos(math.pi * l / w)) / 2 if l < w else 0.0 for l in (1, 2)])


def finish_probe_sh(gate):
    """Light pass 32: hash, decode and validate the coarse probes' radiance SH (light_pass.py
    probe_sh), and derive the specular window. Written into shop_se.probes.json sh:
      bytes, sha256          of the shipped half floats (sh.data, base64)
      quantisation           shipped half floats against the bake's float32 record (build/light/probes_sh.npy)
      reconstruction         the irradiance of the shipped coefficients against the 26 baked directions
                             (build/light/probes_dirs26.npy), |log2| of Rec.709 luminance; gate: p99
                             <= bakeSettings.fileEncoding.maxError.block4Log2LumP99 (the 0.2
                             fixed-point tolerance, as the lightmap files)
      negativeLobes          radiance reconstructed on 2048 directions: probes with a negative minimum
      specWindow             the Hanning width w the probe specular applies on top of its roughness
                             lobe: the largest w for which the windowed radiance (no roughness) is
                             non-negative on every probe and direction; null when the unwindowed
                             radiance already is (no window). Not a free choice: the non-negativity
                             rule fixes it."""
    p = json.load(open(PROBES))
    import base64
    rec = p["sh"]
    n = len(p["data"]) // 18
    buf = base64.b64decode(rec["data"])
    raw = np.frombuffer(buf, "<f2")
    assert raw.size == n * 27, f"probes sh: {raw.size} halfs, expected {n * 27}"
    sh = raw.astype(np.float64).reshape(n, 9, 3)
    assert np.isfinite(sh).all(), "non-finite SH coefficient"
    rec["bytes"] = len(buf)
    rec["base64Chars"] = len(rec["data"])
    rec["sha256"] = hashlib.sha256(buf).hexdigest()
    f32 = os.path.join(BUILD, "probes_sh.npy")
    d26 = os.path.join(BUILD, "probes_dirs26.npy")
    assert os.path.exists(f32) and os.path.exists(d26), "no float32 SH record of this bake (build/light/probes_sh.npy, probes_dirs26.npy)"
    ref = np.load(f32).astype(np.float64)
    q = np.abs(sh - ref)
    assert (q <= np.abs(ref) * 2.0 ** -11 + 2.0 ** -24).all(), "half floats do not round-trip the bake's coefficients"
    rec["quantisation"] = {"maxAbs": float(q.max()), "maxRelOfL00": round(float((q.max(axis=(1, 2)) / np.maximum(sh[:, 0, :] @ LUM, 1e-9)).max()), 6)}
    v26 = np.load(d26).astype(np.float64)
    assert np.allclose(v26[:, :6, :].ravel(), np.array(p["data"]), atol=1e-5 + 1e-4 * np.abs(v26).max()), "the six faces of data are not the first six baked directions"
    # directions of the bake: Lebedev 26 (light_pass.py lebedev26), axes first
    s2, s3 = 1 / math.sqrt(2), 1 / math.sqrt(3)
    dirs = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]
    for a, b in ((0, 1), (0, 2), (1, 2)):
        for sa in (1, -1):
            for sb in (1, -1):
                v = [0.0, 0.0, 0.0]
                v[a], v[b] = sa * s2, sb * s2
                dirs.append(v)
    dirs += [(sx * s3, sy * s3, sz * s3) for sx in (1, -1) for sy in (1, -1) for sz in (1, -1)]
    Y26 = sh9(np.array(dirs, float))
    E = np.einsum("kl,nlc->nkc", Y26, sh / SH_BAND[None, :, None])          # E/pi of the shipped coefficients
    le, lv = E @ LUM, v26 @ LUM
    ok = lv > 1e-5
    err = np.abs(np.log2(np.maximum(le[ok], 1e-9) / lv[ok]))
    # Gate on the error relative to the probe's mean irradiance (band 0, the sphere mean of E/pi), the
    # measure an L2 truncation is bounded in (Ramamoorthi and Hanrahan 2001): per direction |log2| is
    # unbounded where a face is a few % of the probe's mean (the downward faces, 0.0005 against 0.02
    # upward; 677 of 33696 L2 values <= 0 there), where the absolute error is a fraction of the mean.
    mean = (sh[:, 0, :] @ LUM) * 0.282095
    relm = np.abs(le - lv) / np.maximum(mean[:, None], 1e-9)
    rec["reconstruction"] = {"absOverProbeMeanP50": round(float(np.percentile(relm, 50)), 4), "absOverProbeMeanP99": round(float(np.percentile(relm, 99)), 4),
                             "absOverProbeMeanMax": round(float(relm.max()), 4),
                             "log2LumP50": round(float(np.percentile(err, 50)), 4), "log2LumP99": round(float(np.percentile(err, 99)), 4), "samples": int(ok.sum()),
                             "nonPositive": int((le <= 0).sum()), "of": int(le.size),
                             "faces": {"absOverProbeMeanP99": round(float(np.percentile(relm[:, :6], 99)), 4)}}
    # The six-face ambient cube this replaces, on the same 26 baked directions (exact on its axes).
    f6, D = lv[:, :6], np.array(dirs, float)
    cube = np.stack([D[k, 0] ** 2 * (f6[:, 0] if D[k, 0] > 0 else f6[:, 1]) + D[k, 1] ** 2 * (f6[:, 2] if D[k, 1] > 0 else f6[:, 3])
                     + D[k, 2] ** 2 * (f6[:, 4] if D[k, 2] > 0 else f6[:, 5]) for k in range(len(D))], 1)
    relc = np.abs(cube - lv) / np.maximum(mean[:, None], 1e-9)
    rec["reconstruction"]["ambientCube"] = {"absOverProbeMeanP50": round(float(np.percentile(relc, 50)), 4), "absOverProbeMeanP99": round(float(np.percentile(relc, 99)), 4)}
    lim = 2.0 ** gate - 1 if gate is not None else None
    rec["reconstruction"]["fixedPointTolerance"] = {"limit": None if lim is None else round(lim, 4), "absOverProbeMeanP99": rec["reconstruction"]["absOverProbeMeanP99"],
                                                    "within": None if lim is None else bool(rec["reconstruction"]["absOverProbeMeanP99"] <= lim),
                                                    "note": "information: an L2 truncation is not an encoding; light pass 32 measured 0.235 against 0.2 (the cube it replaces: 1.01)"}
    rec["reconstruction"]["gate"] = "the SH irradiance reproduces the 26 baked directions better than the six-face cube it replaces: p50 and p99 of |E - E_bake| / probe mean E both lower"
    rec["reconstruction"]["gateHistory"] = ("changed after the first numbers (light pass 32, lead's ruling 2): first per-direction |log2| p99 <= 0.263 (failed at 18.3: "
                                            "unbounded on the downward faces), then |dE| / probe mean p99 <= 0.2 (failed at 0.235, kept above as information); the pass's acceptance test is the path trace")
    rec["clamp"] = ("runtime (lit.ts ProbeGridLightNode.setup, Lighting.probeIrr): max(0) on the SH specular radiance and the SH irradiance, the physical floor "
                    "(radiance cannot be negative) against the L2 ringing below the overhead light (negativeLobes); accepted provisionally by the lead "
                    "(light pass 32 ruling 1), to be decided by the path-trace comparison and the crops")
    r = rec["reconstruction"]
    assert r["absOverProbeMeanP50"] < r["ambientCube"]["absOverProbeMeanP50"] and r["absOverProbeMeanP99"] < r["ambientCube"]["absOverProbeMeanP99"], f"SH irradiance is not closer to the bake than the cube: {r}"
    Yd = sh9(fib_sphere())
    L = np.einsum("kl,nl->nk", Yd, sh @ LUM)                                  # radiance luminance (n, 2048)
    neg = L.min(axis=1) < 0
    up = fib_sphere()[:, 1] > 0
    rec["negativeLobes"] = {"probes": int(neg.sum()), "of": n, "minOverL00": round(float((L.min(axis=1) / np.maximum(sh[:, 0, :] @ LUM * 0.282095, 1e-9)).min()), 4),
                            "fractionOfDirections": round(float((L < 0).mean()), 4), "fractionUpperHemisphere": round(float((L[:, up] < 0).mean()), 4),
                            "fractionLowerHemisphere": round(float((L[:, ~up] < 0).mean()), 4)}
    # The Hanning width applied (light pass 32): the one whose windowed radiance best reproduces the
    # bake, i.e. the smallest p99 of |E_w - E_bake| / mean E over the 26 baked directions (E_w the
    # cosine-convolved windowed radiance, max 0), searched over w = 1.75 .. 64 and no window.
    def fit_err(sig):
        Ew = np.maximum(np.einsum("kl,nl->nk", Y26 * np.repeat(sig, [1, 3, 5])[None, :], (sh @ LUM) / SH_BAND), 0)
        return float(np.percentile(np.abs(Ew - lv) / np.maximum(mean[:, None], 1e-9), 99))
    cands = [(fit_err(np.ones(3)), None)] + [(fit_err(hanning(w)), w) for w in np.geomspace(1.75, 64, 60)]
    best = min(cands, key=lambda c: c[0])
    nonneg = None
    if neg.any():
        lo, hi = 1.0 + 1e-6, 64.0          # w just above 1 leaves band 0 only (always >= 0)
        ok_at = lambda w: (np.einsum("kl,nl->nk", Yd * np.repeat(hanning(w), [1, 3, 5])[None, :], sh @ LUM).min() >= 0)
        assert ok_at(lo), "even band 0 alone is negative"
        if ok_at(hi):
            lo = hi
        for _ in range(40):
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if ok_at(mid) else (lo, mid)
        nonneg = round(lo - 1e-4, 4)
    win = None if best[1] is None else round(float(best[1]), 4)
    rec["specWindow"] = {"kind": "hanning", "w": win, "sigma": [round(float(x), 5) for x in (hanning(win) if win else np.ones(3))],
                         "fitP99": round(best[0], 4), "noWindowFitP99": round(cands[0][0], 4),
                         "rule": "the Hanning width (Sloan 2008) whose windowed radiance best reproduces the 26 baked irradiance directions (smallest p99 |E_w - E_bake| / probe mean E, finish_probe_sh); null: no window fits best",
                         "nonNegativeW": nonneg, "nonNegativeSigma": None if nonneg is None else [round(float(x), 5) for x in hanning(nonneg)],
                         "nonNegativeFitP99": None if nonneg is None else round(fit_err(hanning(nonneg)), 4),
                         "nonNegativeNote": "information: the largest w with the windowed radiance non-negative on every probe and 2048 directions; not applied (it zeroes band 2 and reproduces the bake worse than the cube)"}
    p["sh"] = rec
    json.dump(p, open(PROBES, "w"), separators=(",", ":"))
    return rec


def probe_sh_summary(rec):
    """The bake record's copy (shop_se.lightmap.json probesSH): file, bytes, sha256 and the validation."""
    return {k: rec[k] for k in ("bytes", "base64Chars", "sha256", "quantisation", "reconstruction", "negativeLobes", "specWindow", "clamp")}


def partial(parts):
    """Light pass 24 (D122 ruling 1a): write exactly the records of the parts baked, nothing else."""
    import datetime
    m = json.load(open(META))
    lighting = json.load(open(os.path.join(ROOT, "world/lighting/shop_se.json")))
    enc = lighting["bakeSettings"].get("fileEncoding", {})
    touched = {"atlases": [], "lineProbes": [], "records": []}
    m.pop("haze", None)     # light pass 34: no haze copy in the record (main)
    for part in parts:
        f = os.path.join(BUILD, f"part_{part}.json")
        assert os.path.exists(f), f"missing bake fragment {f}"
        fr = json.load(open(f))
        if part == "inst":
            assert fr.get("atlases", {}).get("inst", {}).get("encodedBy") != "instenc", "part_inst.json is not encoded yet: run bake part instenc first"
        for k, v in fr.items():
            if k == "atlases":
                m["atlases"].update(v)
                touched["atlases"] += list(v)
            elif k == "timings_s":
                m["timings_s"].update(v)
            elif k == "cyclesDevices":     # light print 48: per part, GPU only unless --hybrid
                m.setdefault("cyclesDevices", {}).update(v)
            elif k == "lineProbes":
                m.setdefault("lineProbes", {}).update(v)
                touched["lineProbes"] += list(v)
            elif k == "floorLine":
                merge_floor_line(m, v)
                touched["records"].append(k)
            elif k == "floorMask":
                set_floor_mask_record(m, v)
                touched["records"].append(k)
            elif k == "floorMaskInput":
                mask_baked_with(m, part, v)
                touched["records"].append("floorMask.bakedWith")
            elif k == "layoutInput":
                layout_baked_with(m, part, v)
                touched["records"].append("layout.bakedWith")
            else:
                m[k] = v
                touched["records"].append(k)
        peak_memory(m, part)
    for k in touched["atlases"]:
        finish_atlas(k, m["atlases"][k], enc)
    if "inst" in parts:
        for i in m["instances"]:
            m["assets"][i] = {"sha256": sha(os.path.join(ROOT, f"assets/env/{i}.glb"))}
    if "shell" in parts:
        i = m["atlases"]["shell"]["asset"]
        m["assets"][i] = {"sha256": sha(os.path.join(ROOT, f"assets/env/{i}.glb"))}
    if "bg" in parts:
        background_assets(m)
    if "floor" in parts:
        encode_floor_mask(m)
    hash_floor_mask(m)
    for st in touched["lineProbes"]:
        finish_line_probes(st, m["lineProbes"][st])
    m.setdefault("partialBakes", []).append({
        "run": RUN if "--run" in sys.argv else "partial-" + datetime.date.today().isoformat(), "parts": parts,
        "records": sorted(set(touched["records"])), "atlases": touched["atlases"], "lineProbes": touched["lineProbes"],
        "rule": "light_finalize.py --parts: only these parts' records were replaced and only the hashes their bake addressed were recomputed; every other record is as the previous run left it"})
    json.dump(m, open(META, "w"), separators=(",", ":"))
    if "probes" in parts:
        dominant_direction()
        m["probesSH"] = probe_sh_summary(finish_probe_sh(enc.get("maxError", {}).get("block4Log2LumP99")))
        json.dump(m, open(META, "w"), separators=(",", ":"))
    print("partial finalize:", parts, "atlases", {k: (m["atlases"][k]["bytes"], m["atlases"][k]["bytesLow"]) for k in touched["atlases"]}, "lineProbes", touched["lineProbes"])


def main():
    parts = partial_parts(sys.argv)
    if parts is not None:
        return partial(parts)
    if os.path.isdir(BUILD) and any(f.startswith("part_") for f in os.listdir(BUILD)):
        merge()
    m = json.load(open(META))
    lighting = json.load(open(os.path.join(ROOT, "world/lighting/shop_se.json")))
    m["bakeId"] = m["bake"]["id"]
    assert m["bakeId"] in [b["id"] for b in lighting["bakes"]], "bake id not defined in shop_se.json"
    m["bakeRun"] = RUN
    m.pop("partialBakes", None)     # a full finalize supersedes every partial run
    # light-glazing55 (D238 addendum): the material inputs the bake read, written by bake_all.sh at its start
    # (check_bake_inputs.ts --material-digest); without that file the record is dropped, so the check reports it
    mi = os.path.join(BUILD, "material_inputs.json")
    if os.path.exists(mi):
        m["materialInputs"] = {**json.load(open(mi)), "rule": "check_bake_inputs.ts materialDigestOf: sha256 of library.json without prose (canonical JSON) and of gen_textures.py, as bake_all.sh read them", "run": RUN}
    else:
        m.pop("materialInputs", None)
        print("WARNING: build/light/material_inputs.json missing: no materialInputs record (check_bake_inputs reports the bake stale)")
    ids = list(m["instances"].keys()) + [m["atlases"]["shell"]["asset"]]
    m["assets"] = {i: {"sha256": sha(os.path.join(ROOT, f"assets/env/{i}.glb"))} for i in ids}
    if "background" in m:
        background_assets(m)
    enc = lighting["bakeSettings"].get("fileEncoding", {})
    for k, a in m["atlases"].items():
        finish_atlas(k, a, enc, png_required=False)
    for st, rec in m.get("lineProbes", {}).items():
        finish_line_probes(st, rec)
    hash_floor_mask(m)
    # light pass 34: no haze copy in the bake record. The runtime reads world/lighting/shop_se.json
    # (lit.ts LIGHTING.haze) and nothing read this copy; a partial run never refreshed it, so it went
    # stale (roof 0.012 against the live 0.008 after light pass 33).
    m.pop("haze", None)
    json.dump(m, open(META, "w"), separators=(",", ":"))
    dominant_direction()
    if "sh" in json.load(open(PROBES)):
        m["probesSH"] = probe_sh_summary(finish_probe_sh(enc.get("maxError", {}).get("block4Log2LumP99")))
        json.dump(m, open(META, "w"), separators=(",", ":"))
    print("bakeId", m["bakeId"], "assets", len(m["assets"]), {k: (a["bytes"], a["bytesLow"]) for k, a in m["atlases"].items()})


if __name__ == "__main__":
    main()
