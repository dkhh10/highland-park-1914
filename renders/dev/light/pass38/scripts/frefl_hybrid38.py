"""Light pass 38: the shipped floor reflection table, per state: D = D_ps x clip(T_state / T_ps, 0, 1).
D_ps = T_ps - M from the probe-bake scene's panoramas (build/p38/freflps: no line, no state-tagged instance, the far field
the SH holds); T_state / T_ps = the share of that reflection the state's line and instances (and the haze) leave at the
probe (build/p38/frefl, reference scene per state). The line takes away reflected light the specular occlusion (a
diffuse ratio) does not; without the factor R001's near floor (magneto line) reached 1.31 to 1.43 of the PT.
  <blender python> frefl_hybrid38.py        (writes assets/light/shop_se.floorRefl.bin and the lightmap.json record)"""
import hashlib, json, os, sys
import numpy as np
ROOT = os.getcwd()
sys.argv = [sys.argv[0], "build/p38/freflps"]
src = open(os.path.join(ROOT, "renders/dev/light/pass38/scripts/frefl38.py")).read()
exec(src.split("def dirs(")[0])        # constants and the probe grid only
Dps = np.load("build/p38/freflps/table_A.npy"); Tps = np.load("build/p38/freflps/T_A.npy")
out = []
for st in ("A", "B"):
    Ts = np.load(f"build/p38/frefl/T_{st}.npy")
    k = np.clip(Ts / np.maximum(Tps, 1e-9), 0, 1)
    print(f"state {st}: T_state/T_ps p10 {np.percentile(k, 10):.2f} p50 {np.percentile(k, 50):.2f} p90 {np.percentile(k, 90):.2f}")
    out.append(Dps * k)
arr = np.stack(out).astype("<f2")
fn = "assets/light/shop_se.floorRefl.bin"
arr.tofile(os.path.join(ROOT, fn)); b = open(os.path.join(ROOT, fn), "rb").read()
rec = {"file": fn, "states": ["A", "B"], "dims": [nx, ny], "level_ft": PJ["Z_ft"][0], "azimuths": NAZ, "roughness": RS, "nv": NVS,
       "layout": "float16 little endian, [state][probe y][probe x][azimuth k][roughness][N.V], N.V fastest; azimuth phi_k = k 360/azimuths deg of the reflected direction, world atan2(R.z, R.x)",
       "unit": "luminance (Rec.709) of lobe-averaged radiance, E/pi units as the probes",
       "what": "light pass 38: D = (T_ps - M) x clip(T_state / T_ps, 0, 1) at each floor-level coarse probe. T: the exact GGX single-scatter reflection of a horizontal floor at the probe over DFG, from path-traced panoramas (128 x 64, 256 samples, renders/dev/light/pass38/scripts/floorrefl38.py): T_ps in the coarse probe bake's scene (the far field the SH holds), T_state in the reference scene with the state's line; M the runtime's own SH L2 zonal probe specular there (lit.ts). The runtime adds D (x the probe's L00 chroma) to the floor's probe specular after the specular occlusion, faded out from N.V 0.15 to 0.3 (frefl_hybrid38.py)",
       "bytes": len(b), "sha256": hashlib.sha256(b).hexdigest()}
lm = os.path.join(ROOT, "assets/light/shop_se.lightmap.json"); raw = open(lm).read(); j = json.loads(raw); j["floorRefl"] = rec
open(lm, "w").write(json.dumps(j, separators=(",", ":")) + ("\n" if raw.endswith("\n") else ""))
print("wrote", fn, len(b))
