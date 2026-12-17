"""Light pass 35e: the shipped instance atlas EXR (top-down rows) around the sash_walk pier seam (instance 1 of
env.wall.bay_4storey, rect at 3512, 2638): luminance x1e4 for rows 2736-2748 at columns x0..x1, old and new.
  <blender python> -I piercol.py <old lightdir> <new lightdir> x0 x1"""
import os, sys
import numpy as np
import OpenImageIO as oiio
REC = np.array([0.2126, 0.7152, 0.0722])
x0, x1 = int(sys.argv[3]), int(sys.argv[4])
for d in sys.argv[1:3]:
    i = oiio.ImageInput.open(os.path.join(d, "shop_se.inst.lm.exr")); sp = i.spec()
    a = i.read_image(0, 0, 0, sp.nchannels, "float").reshape(sp.height, sp.width, sp.nchannels); i.close()
    print(d)
    for r in range(2736, 2749):
        print(r, " ".join(f"{v * 1e4:8.2f}" for v in a[r, x0:x1, :3] @ REC))
