# Bake 17 diagnosis: path-trace floor (object index 1) luminance and diffuse colour, this run against
# pass 14's R001 path trace (same camera; the floor is static). Blender python (numpy).
import json, sys
import numpy as np
P14 = "/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a301aadb4ab7749fc/build/pass14"
B17 = "build/bake17"
cam = sys.argv[1] if len(sys.argv) > 1 else "R001"
def load(d, var):
    m = json.load(open(f"{d}/{cam}_pt_{var}.json"))
    W, H = m["width"], m["height"]
    f = lambda n, c: np.fromfile(f"{d}/{cam}_pt_{var}.{n}.f32", np.float32).reshape(H, W, c)
    return f("Combined", 3), f("ObjectIndex", 1)[..., 0], f("DiffuseColor", 3)
L = lambda a: 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
c14, o14, d14 = load(P14, "nohaze")
c17, o17, d17 = load(B17, "nohaze")
m = (np.round(o14) == 1) & (np.round(o17) == 1)
print("floor px", int(m.sum()))
print("radiance mean b17/p14", float(L(c17)[m].mean() / L(c14)[m].mean()))
print("diffuse colour mean b17/p14", float(L(d17)[m].mean() / L(d14)[m].mean()), "b17", float(L(d17)[m].mean()), "p14", float(L(d14)[m].mean()))
print("irradiance-like (radiance/diffuse) b17/p14", float((L(c17)[m] / np.maximum(L(d17)[m], 1e-6)).mean() / (L(c14)[m] / np.maximum(L(d14)[m], 1e-6)).mean()))
