"""Light pass 47 (D206 ruling 2): part of the bake (world/blender/floor_refl.sh). Light pass 46's
renders/dev/light/pass46/scripts/frefl_hybrid46.py with the directories taken from HP_FREFL_DIR (default
build/light/frefl: ps/ the probe-scene panoramas, ref/ the reference scene's) and the scripts from world/blender.
Light pass 46: the floor reflection table regenerated for the current probes and layout, with light pass 38's
method unchanged (frefl_hybrid38.py): per state D = D_ps x clip(T_state / T_ps, 0, 1), D_ps = T_ps - M.
  - panoramas: floorrefl46.py (= floorrefl38.py), 128 x 64, 256 samples, at the 324 floor-level coarse probes;
    build/p46/freflps (P38_PROBESCENE=1, state A only: the scene the coarse probes hold) and build/p46/frefl (the
    reference scene with each state's line), run by frefl_run.sh;
  - T and M per probe: frefl46.py (= frefl38.py) on those panoramas, M from the SHIPPED SH (assets/light/shop_se.probes.json).
New in pass 46: the record names the inputs the table was built from (floorRefl.inputs), so a stale table is detected
(world/src/lit/bakeCheck.ts checkFloorReflInputs, at runtime and in world/tools/check_bake_inputs.ts):
  probesSH (sh.sha256 of the SH half floats M used), specWindow (sh.specWindow.sigma), floorMask (the mask pixels of
  the panorama scene), layout (world/blender/layout_digest.py over the files the panorama scene was built from),
  bakeAssets (SHA-256 of the bake record's asset hashes, bakeAssetsText).
  HP_FREFL_DIR=build/light/frefl <blender python> world/blender/floorrefl_hybrid.py   (after floorrefl_table.py on ps/ and ref/;
  world/blender/floor_refl.sh runs the whole chain)
"""
import base64, hashlib, json, os, sys
import numpy as np
ROOT = os.getcwd()
FD = os.environ.get("HP_FREFL_DIR", "build/light/frefl")
PS, REF = os.path.join(FD, "ps"), os.path.join(FD, "ref")
sys.argv = [sys.argv[0], PS]
src = open(os.path.join(ROOT, "world/blender/floorrefl_table.py")).read()
exec(src.split("def dirs(")[0])        # constants and the probe grid only
sys.path.insert(0, os.path.join(ROOT, "world/blender"))
import layout_digest as LD

Dps = np.load(os.path.join(PS, "table_A.npy")); Tps = np.load(os.path.join(PS, "T_A.npy"))
out = []
stats = {}
for st in ("A", "B"):
    Ts = np.load(os.path.join(REF, f"T_{st}.npy"))
    k = np.clip(Ts / np.maximum(Tps, 1e-9), 0, 1)
    stats[st] = [round(float(np.percentile(k, q)), 3) for q in (10, 50, 90)]
    print(f"state {st}: T_state/T_ps p10 {stats[st][0]:.2f} p50 {stats[st][1]:.2f} p90 {stats[st][2]:.2f}")
    out.append(Dps * k)
arr = np.stack(out).astype("<f2")

# the inputs
lm_path = os.path.join(ROOT, "assets/light/shop_se.lightmap.json")
raw = open(lm_path).read(); j = json.loads(raw)
sh_bytes = base64.b64decode(PJ["sh"]["data"])
sh = hashlib.sha256(sh_bytes).hexdigest()
assert sh == PJ["sh"]["sha256"] == j["probesSH"]["sha256"], "probes.json SH, its sha256 and the bake record's probesSH disagree"
runs = [json.load(open(os.path.join(d, "run_frefl_A.json"))) for d in (PS, REF)] + [json.load(open(os.path.join(REF, "run_frefl_B.json")))]
masks = {r.get("floorMaskPixelSha256") for r in runs} - {None}
mask = j["floorMask"]["pixelSha256"]
assert not masks or masks == {mask}, f"panoramas rendered with another floor mask: {masks}"
lay = LD.layout_digest(ROOT)


def norm(h):
    h = (h.get("sha256") if isinstance(h, dict) else h) or ""
    h = h.strip().lower()
    return h[7:] if h.startswith("sha256:") else h


lines = sorted([f"env|{i}|{norm(r)}" for i, r in j.get("assets", {}).items()] + [f"bg|{i}|{norm(r)}" for i, r in j.get("background", {}).get("assets", {}).items()])
bake_assets = hashlib.sha256("".join(s + "\n" for s in lines).encode("utf-8")).hexdigest()

fn = "assets/light/shop_se.floorRefl.bin"
arr.tofile(os.path.join(ROOT, fn)); b = open(os.path.join(ROOT, fn), "rb").read()
rec = {"file": fn, "states": ["A", "B"], "dims": [nx, ny], "level_ft": PJ["Z_ft"][0], "azimuths": NAZ, "roughness": RS, "nv": NVS,
       "layout": "float16 little endian, [state][probe y][probe x][azimuth k][roughness][N.V], N.V fastest; azimuth phi_k = k 360/azimuths deg of the reflected direction, world atan2(R.z, R.x)",
       "unit": "luminance (Rec.709) of lobe-averaged radiance, E/pi units as the probes",
       "what": "light pass 38's method, regenerated in light pass 46: D = (T_ps - M) x clip(T_state / T_ps, 0, 1) at each floor-level coarse probe. T: the exact GGX single-scatter reflection of a horizontal floor at the probe over DFG, from path-traced panoramas (128 x 64, 256 samples, world/blender/floorrefl_pano.py): T_ps in the coarse probe bake's scene, T_state in the reference scene with the state's line; M the runtime's own SH L2 zonal probe specular there (lit.ts). The runtime adds D (x the probe's L00 chroma) to the floor's probe specular after the specular occlusion, faded out from N.V 0.15 to 0.3 (world/blender/floorrefl_hybrid.py, light pass 47; method of light pass 46)",
       "inputs": {"probesSH": sh, "specWindow": PJ["sh"].get("specWindow", {}).get("sigma"), "floorMask": mask, "layout": lay["sha256"], "bakeAssets": bake_assets},
       "bytes": len(b), "sha256": hashlib.sha256(b).hexdigest()}
j["floorRefl"] = rec
open(lm_path, "w").write(json.dumps(j, separators=(",", ":")) + ("\n" if raw.endswith("\n") else ""))
json.dump({"stateShare": stats, "layout": lay, "inputs": rec["inputs"]}, open(os.path.join(FD, "hybrid_stats.json"), "w"), indent=1)
print("wrote", fn, len(b), rec["sha256"])
