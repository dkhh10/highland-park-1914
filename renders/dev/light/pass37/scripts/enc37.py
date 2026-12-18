"""Light pass 37: encode the instance atlas (instenc) or the bg atlas offline from kept raw bake arrays, with a chosen light
filter, into a scratch directory (nothing under assets/ is written unless --out says so). No Cycles.
  blender -b --factory-startup -P enc37.py -- --part inst|bg --raw <dir with inst_AB_*.npy + inst_state_*.npz + part_inst.json | raw_bg.npz>
      --out <dir> [--sigma S] [--range R|none]
Writes <out>/shop_se.<part>.lm.webp, <out>/shop_se.<part>.lm.exr / .png (via SRC_LIGHT = OUT_LIGHT = <out>) and <out>/part_<part>.json."""
import json, os, shutil, sys
import numpy as np

ROOT = os.getcwd()
A = sys.argv[sys.argv.index("--") + 1:]
opt = lambda k, d=None: A[A.index(k) + 1] if k in A else d
PART, RAW, OUT = opt("--part"), opt("--raw"), opt("--out")
os.makedirs(OUT, exist_ok=True)
src = open(os.path.join(ROOT, "world/blender/light_pass.py")).read()
src = src.rstrip()[: -len("main()")]
sys.argv = [sys.argv[0], "--"]
G = {"__name__": "lp", "__file__": os.path.join(ROOT, "world/blender/light_pass.py")}
exec(compile(src, "light_pass.py", "exec"), G)
G["SRC_LIGHT"] = OUT
G["OUT_LIGHT"] = OUT
flt = G["BS"].setdefault("denoiseFilter", {}).setdefault(PART, {})
if opt("--sigma"):
    flt["sigma_texels"] = float(opt("--sigma"))
if opt("--range"):
    flt["rangeSigma_ln"] = None if opt("--range") == "none" else float(opt("--range"))
print("enc37 filter", PART, flt, flush=True)
if PART == "inst":
    for f in os.listdir(RAW):
        if f.startswith("inst_AB_") or f.startswith("inst_state_") or f == "part_inst.json":
            shutil.copy(os.path.join(RAW, f), os.path.join(OUT, f))
    os.environ["HP_KEEP_RAW"] = ""
    G["inst_encode"]()
else:
    z = dict(np.load(os.path.join(RAW, "raw_bg.npz")))
    rng_, stats = G["encode_lightmap"]("bg", z)
    json.dump({"range": rng_, "stats": stats}, open(os.path.join(OUT, "part_bg.json"), "w"))
print("enc37 done", flush=True)
