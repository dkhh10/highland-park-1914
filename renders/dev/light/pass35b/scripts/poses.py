# Light pass 35b crop poses: camera and target in plant feet -> plates.ts --pose (world m, yaw, pitch, hfov)
import math
FT = 0.3048
CROPS = [  # name, state, camera (X, Y, Z ft), target (X, Y, Z ft), hfov
 ("sash_johnr_near", "B", (808, 30, 5.25), (819.25, 41.3, 6.5), 55),
 ("pulleys_bg", "B", (561, 146, 5.25), (561, 161.5, 9.0), 55),
 ("barrel_bg", "B", (523.5, 107, 5.25), (523.5, 116, 1.5), 40),
 ("pipebench_bg", "B", (571, 91, 5.25), (571, 100, 2.5), 50),
 ("heaps_bench_bg", "B", (531, 124, 5.5), (531, 131, 3.2), 45),
 ("sortshelves_bg", "B", (563.7, 137, 5.25), (563.7, 144.3, 3.0), 45),
 ("rackstock_bg", "B", (512.8, 118, 5.25), (512.8, 126, 3.0), 45),
]
def pose(c, t, h):
    p = (c[0] * FT, c[2] * FT, -c[1] * FT); q = (t[0] * FT, t[2] * FT, -t[1] * FT)
    dx, dy, dz = q[0] - p[0], q[1] - p[1], q[2] - p[2]
    return f"{p[0]:.4f},{p[1]:.4f},{p[2]:.4f},{math.atan2(-dx, -dz):.5f},{math.atan2(dy, math.hypot(dx, dz)):.5f},{h}"
for n, s, c, t, h in CROPS:
    print(n, s, pose(c, t, h))
