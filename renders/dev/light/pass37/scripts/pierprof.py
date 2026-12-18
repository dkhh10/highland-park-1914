"""Light pass 36 item 4: height profile of the pier face in a dedicated pier view (cams/pier_*.json): path-trace diffuse light
(Diffuse Direct + Indirect) against the runtime's baked L (lmdiag35d debug 2), per 0.25 m of height, pier columns only
(sashL.py's pier and band selection; exec'd head). Also the profile of a 1-D box filter of the PT over the given width, to see
whether the runtime's profile is the PT's blurred by the atlas texel.
  <blender python> -I pierprof.py <pt.npz> <view> <lmdir> [<texel_m>]"""
import os, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "sashL.py")).read()
head = src.split("rts = []")[0]
argv = sys.argv[:]
sys.argv = argv[:3] + [argv[3] + ":rt"]
exec(head)
tex = float(argv[4]) if len(argv) > 4 else 0.0
rt = down(decode(os.path.join(argv[3], f"{view}_L_auto.png")))
pm2 = wall & pm & np.isfinite(rt)
edges = np.arange(0.0, 4.01, 0.25)
prof = []
for a, b in zip(edges[:-1], edges[1:]):
    m = pm2 & (z >= a) & (z < b)
    if m.sum() < 20:
        continue
    prof.append(((a + b) / 2, Lpt[m].mean(), rt[m].mean(), int(m.sum())))
print(f"{view}: z (m)   PT E/pi    RT E/pi   RT/PT   n" + ("   PT box/PT" if tex else ""))
zs = np.array([p[0] for p in prof]); pts = np.array([p[1] for p in prof])
for zc, p, r, n in prof:
    extra = ""
    if tex:
        w = np.abs(zs - zc) <= tex / 2
        extra = f"   {pts[w].mean() / p:6.2f}"
    print(f"   {zc:5.2f}  {p:9.3e}  {r:9.3e}  {r / p:5.2f}  {n:5d}{extra}")
