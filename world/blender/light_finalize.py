"""
Finalise a bake for the runtime's bake check (world/src/lit/bakeCheck.ts), after the bake parts of
world/blender/light_pass.py --bake-part <part> (pass 4: one Blender process per part, each writing
a fragment build/light/part_<part>.json). No Blender needed (numpy + Pillow; Blender's bundled
Python has both):

    <blender python> world/blender/light_finalize.py [--run <id>] [--keep-old]

Merges the fragments into assets/light/shop_se.lightmap.json (every part must be present unless
--keep-old, which keeps the previous file's entries for parts not re-baked), re-encodes the floor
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
RUN = sys.argv[sys.argv.index("--run") + 1] if "--run" in sys.argv else "pass4-2026-12-10"
BUILD = os.path.join(ROOT, "build/light")
PARTS = ("floor", "shell", "inst", "bg", "probes", "lineao")


def sha(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        h.update(f.read())
    return h.hexdigest()


def half(src, dst):
    im = Image.open(src)
    bands = [b.resize((max(1, im.width // 2), max(1, im.height // 2)), Image.Resampling.BOX) for b in im.split()]
    out = Image.merge(im.mode, bands)
    out.save(dst, "WEBP", quality=88, method=6, exact=True)
    return os.path.getsize(dst)


def merge():
    """Assemble shop_se.lightmap.json from the per-part fragments of the bake."""
    lighting = json.load(open(os.path.join(ROOT, "world/lighting/shop_se.json")))
    old = json.load(open(META)) if os.path.exists(META) else {}
    bs = lighting["bakeSettings"]
    m = {"schema": "lightmap/0.1", "bake": lighting["bakes"][0],
         "generator": "world/blender/light_pass.py --bake-part <part> (one Blender process per part, world/blender/bake_all.sh) + world/blender/light_finalize.py",
         "encoding": {"rgb": "stored = (L / range)^(1/2.2); L = outgoing radiance of a white Lambertian surface (E/pi) relative to overcast zenith radiance 1.0",
                      "alpha": "baked ambient occlusion, distance %.1f m (1 = open); the same distance drives the grime AO of the Blender reference (pass 4)" % bs["aoDistance_m"],
                      "three": "material.lightMap = texture (colorSpace NoColorSpace, flipY false for atlases); decode in the shader: L = pow(texel.rgb, 2.2) * range"},
         "atlases": {}, "instances": {}, "timings_s": {}, "peakMemory_GB": {}}
    for part in PARTS:
        f = os.path.join(BUILD, f"part_{part}.json")
        if not os.path.exists(f):
            assert "--keep-old" in sys.argv, f"missing bake fragment {f}"
            print("keeping the previous entries for", part)
            continue
        fr = json.load(open(f))
        for k, v in fr.items():
            if k in ("atlases", "timings_s", "instances"):
                m[k].update(v)
            else:
                m[k] = v
        mem = os.path.join(BUILD, f"time_{part}.txt")
        if os.path.exists(mem):
            for line in open(mem):
                if "maximum resident set size" in line:
                    m["peakMemory_GB"][part] = round(int(line.split()[0]) / 1e9, 2)
                if "peak memory footprint" in line:
                    m["peakMemory_GB"][part + ".footprint"] = round(int(line.split()[0]) / 1e9, 2)
    if "--keep-old" in sys.argv:
        for k in ("floorMask", "probes", "keyLight", "lineAO", "background", "instanceOrder"):
            if k not in m and k in old:
                m[k] = old[k]
        for k in ("atlases", "instances"):
            for kk, v in old.get(k, {}).items():
                m[k].setdefault(kk, v)
    # floor mask: lossless, exact (R oil, G wear, B 0)
    src = os.path.join(BUILD, "shop_se.floor_mask.png")
    if os.path.exists(src):
        im = Image.open(src).convert("RGB")
        a = np.asarray(im).copy()
        a[..., 2] = 0
        dst = os.path.join(ROOT, "assets/light/shop_se.floor_mask.webp")
        Image.fromarray(a).save(dst, "WEBP", lossless=True, exact=True, quality=100, method=6)
        back = np.asarray(Image.open(dst).convert("RGB"))
        assert (back == a).all(), "floor mask webp is not lossless"
        m.setdefault("floorMask", {})["encoding"] = "lossless webp (pass 4): R oil/dirt, G worn paths, B 0 exactly"
        m["floorMask"]["bytes"] = os.path.getsize(dst)
    json.dump(m, open(META, "w"), separators=(",", ":"))


def main():
    if os.path.isdir(BUILD) and any(f.startswith("part_") for f in os.listdir(BUILD)):
        merge()
    m = json.load(open(META))
    lighting = json.load(open(os.path.join(ROOT, "world/lighting/shop_se.json")))
    m["bakeId"] = m["bake"]["id"]
    assert m["bakeId"] in [b["id"] for b in lighting["bakes"]], "bake id not defined in shop_se.json"
    m["bakeRun"] = RUN
    ids = list(m["instances"].keys()) + [m["atlases"]["shell"]["asset"]]
    m["assets"] = {i: {"sha256": sha(os.path.join(ROOT, f"assets/env/{i}.glb"))} for i in ids}
    if "background" in m:
        # background layer (D014): hashes of the placed assets with a bg-atlas rect, from their
        # manifest files (assets/mach, assets/prop), kept apart from `assets` so the env bake
        # check (world/src/lit/bakeCheck.ts) does not wait for files it does not load
        man = {a["id"]: a for a in json.load(open(os.path.join(ROOT, "assets/manifest.json")))["assets"]}
        used = sorted({p["asset"] for p in m["background"]["placements"].values()})
        m["background"]["assets"] = {a: {"file": man[a]["file"], "sha256": sha(os.path.join(ROOT, man[a]["file"]))} for a in used}
    for k, a in m["atlases"].items():
        src = os.path.join(ROOT, a["file"])
        low = a["file"].replace(".lm.webp", ".lm.low.webp")
        a["fileLow"] = low
        a["bytesLow"] = half(src, os.path.join(ROOT, low))
        a["bytes"] = os.path.getsize(src)
    m["haze"] = lighting["haze"]      # runtime-only parameter: the copy follows the lighting file
    json.dump(m, open(META, "w"), separators=(",", ":"))
    p = json.load(open(PROBES))
    dom = np.array(p["dominantLobe"]["data"] if "dominantLobe" in p else p["dominant"]["data"]).reshape(-1, 6)
    if "dominant" in p and isinstance(p["dominant"], dict):
        p["dominantLobe"] = p.pop("dominant")
    w = dom[:, 3:] @ np.array([0.2126, 0.7152, 0.0722])
    p["dominantDirection"] = [round(float(x), 5) for x in np.concatenate([dom[:, :3], w[:, None]], 1).ravel()]
    p["directionConvention"] = "towards the light"
    p["dominantDirectionLayout"] = "per probe x, y, z, w: unit vector TOWARDS the light in the world frame (frame above); w = Rec.709 luminance of the dominant lobe Ld (E/pi units, see dominantLobe)"
    json.dump(p, open(PROBES, "w"), separators=(",", ":"))
    print("bakeId", m["bakeId"], "assets", len(m["assets"]), {k: (a["bytes"], a["bytesLow"]) for k, a in m["atlases"].items()})


main()
