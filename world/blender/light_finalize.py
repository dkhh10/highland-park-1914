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
and into assets/light/shop_se.probes.json:
  dominantDirection  per probe x, y, z, w (world frame, unit vector TOWARDS the light; w = the
                  lobe's Rec.709 luminance Ld, E/pi units), the form probeDirections() reads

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
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.getcwd()
META = os.path.join(ROOT, "assets/light/shop_se.lightmap.json")
PROBES = os.path.join(ROOT, "assets/light/shop_se.probes.json")
RUN = sys.argv[sys.argv.index("--run") + 1] if "--run" in sys.argv else "pass5-2026-12-10"
BUILD = os.path.join(ROOT, "build/light")
# bake 17: probes@A, probes@B = the per-state line probes (light_pass.py bake_line_probes)
PARTS = ("floor", "shell", "inst", "bg", "probes", "lineao", "probes@A", "probes@B")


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
        assert p in PARTS, f"unknown bake part {p} (parts: {', '.join(PARTS)})"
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
    for part in PARTS:
        f = os.path.join(BUILD, f"part_{part}.json")
        assert os.path.exists(f), f"missing bake fragment {f} (a partial bake: --parts <part,...> or --probes-only)"
        fr = json.load(open(f))
        for k, v in fr.items():
            if k in ("atlases", "timings_s", "instances"):
                m[k].update(v)
            elif k == "lineProbes":
                m.setdefault("lineProbes", {}).update(v)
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
    encode_floor_mask(m)
    json.dump(m, open(META, "w"), separators=(",", ":"))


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


def partial(parts):
    """Light pass 24 (D122 ruling 1a): write exactly the records of the parts baked, nothing else."""
    import datetime
    m = json.load(open(META))
    lighting = json.load(open(os.path.join(ROOT, "world/lighting/shop_se.json")))
    enc = lighting["bakeSettings"].get("fileEncoding", {})
    touched = {"atlases": [], "lineProbes": [], "records": []}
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
            elif k == "lineProbes":
                m.setdefault("lineProbes", {}).update(v)
                touched["lineProbes"] += list(v)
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
    for st in touched["lineProbes"]:
        finish_line_probes(st, m["lineProbes"][st])
    m.setdefault("partialBakes", []).append({
        "run": RUN if "--run" in sys.argv else "partial-" + datetime.date.today().isoformat(), "parts": parts,
        "records": sorted(set(touched["records"])), "atlases": touched["atlases"], "lineProbes": touched["lineProbes"],
        "rule": "light_finalize.py --parts: only these parts' records were replaced and only the hashes their bake addressed were recomputed; every other record is as the previous run left it"})
    json.dump(m, open(META, "w"), separators=(",", ":"))
    if "probes" in parts:
        dominant_direction()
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
    ids = list(m["instances"].keys()) + [m["atlases"]["shell"]["asset"]]
    m["assets"] = {i: {"sha256": sha(os.path.join(ROOT, f"assets/env/{i}.glb"))} for i in ids}
    if "background" in m:
        background_assets(m)
    enc = lighting["bakeSettings"].get("fileEncoding", {})
    for k, a in m["atlases"].items():
        finish_atlas(k, a, enc, png_required=False)
    for st, rec in m.get("lineProbes", {}).items():
        finish_line_probes(st, rec)
    m["haze"] = lighting["haze"]      # runtime-only parameter: the copy follows the lighting file
    json.dump(m, open(META, "w"), separators=(",", ":"))
    dominant_direction()
    print("bakeId", m["bakeId"], "assets", len(m["assets"]), {k: (a["bytes"], a["bytesLow"]) for k, a in m["atlases"].items()})


if __name__ == "__main__":
    main()
