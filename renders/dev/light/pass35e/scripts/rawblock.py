"""Light pass 35e: a block of the raw instance-atlas bake (diag_inst.sh, row 0 = bottom) in the atlas's top-down texel
coordinates: coverage, diffuse L (x1e4), world position and normal per texel.
  <blender python> -I rawblock.py <rawdir> x0 x1 y0 y1"""
import os, sys
import numpy as np
raw = sys.argv[1]; x0, x1, y0, y1 = [int(v) for v in sys.argv[2:6]]
D = np.load(os.path.join(raw, "inst_AB_DIFFUSE.npy"), mmap_mode="r"); P = np.load(os.path.join(raw, "inst_AB_POSITION.npy"), mmap_mode="r")
N = np.load(os.path.join(raw, "inst_AB_NORMAL.npy"), mmap_mode="r"); H = D.shape[0]
REC = np.array([0.2126, 0.7152, 0.0722])
for y in range(y0, y1):
    by = H - 1 - y
    cells = []
    for x in range(x0, x1):
        d = D[by, x]
        if d[3] < 0.5:
            cells.append(f"{'.':>28s}")
            continue
        n = N[by, x] * 2 - 1
        p = P[by, x]
        cells.append(f"{(d[:3] @ REC) * 1e4:7.1f} n{n[0]:+.0f}{n[1]:+.0f}{n[2]:+.0f} p{p[0]:6.2f},{p[1]:5.2f},{p[2]:4.1f}")
    print(f"y {y}: " + " |".join(cells))
