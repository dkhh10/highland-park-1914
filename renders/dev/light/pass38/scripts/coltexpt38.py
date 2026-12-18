"""Light pass 37 follow-up: per atlas texel of the column facet a check:photo point reads (lmdiag UV readout), the path
trace's diffuse light over the PT pixels whose position is nearest to that texel's baked position (within 0.12 m) and
whose PT normal matches the nearest-texel facet, against the raw 1024-sample bake, main's shipped atlas and 37's.
  <blender python> -I coltexpt37.py"""
import numpy as np, OpenImageIO as o
REC = np.array([.2126, .7152, .0722])
def rdf(f):
    i = o.ImageInput.open(f); s = i.spec(); a = i.read_image(0, 0, 0, s.nchannels, 'float').reshape(s.height, s.width, s.nchannels); i.close(); return a
an = rdf('build/p38/instbak/after_inst.webp'); am = rdf('build/p38/instbak/before_inst.webp'); H = an.shape[0]
D = np.load('build/light/inst_AB_DIFFUSE.npy', mmap_mode='r'); P = np.load('build/light/inst_AB_POSITION.npy', mmap_mode='r')
for cam, ty, cols in (("R001", 279, range(1865, 1871)), ("R004", 2165, range(2672, 2681))):
    d = np.load(f'build/p38/{__import__("os").environ.get("COLPT","pt_col")}/pt_{cam}_day.npz')
    Pp = np.stack([d['Position_X'], d['Position_Y'], d['Position_Z']], -1).reshape(-1, 3)
    PL = ((np.stack([d['Diffuse Direct_R'], d['Diffuse Direct_G'], d['Diffuse Direct_B']], -1) + np.stack([d['Diffuse Indirect_R'], d['Diffuse Indirect_G'], d['Diffuse Indirect_B']], -1)) @ REC).reshape(-1)
    ok = np.abs(Pp).sum(-1) > 0
    # nearest covered texel (this instance's rect neighbourhood) for every PT pixel
    cand = [(y, x) for y in range(ty - 3, ty + 4) for x in range(cols.start - 3, cols.stop + 3) if D[H - 1 - y, x, 3] > 0.5]
    TP = np.array([P[H - 1 - y, x] for y, x in cand])
    dd = np.linalg.norm(Pp[:, None, :] - TP[None], axis=-1)
    near = np.argmin(dd, 1); dmin = dd[np.arange(len(Pp)), near]
    print(f"== {cam} facet row {ty}: texel col, z, PT px, PT L, raw/PT, before/PT, after/PT")
    rs = {"raw": [], "before": [], "after": []}
    for x in cols:
        if (ty, x) not in cand:
            continue
        k = cand.index((ty, x)); m = ok & (near == k) & (dmin < 0.12)
        if m.sum() < 5:
            continue
        pt = PL[m].mean(); r = D[H - 1 - ty, x, :3] @ REC; mm = (am[ty, x, :3] ** 2.2 * 0.855) @ REC; nn = (an[ty, x, :3] ** 2.2 * 0.855) @ REC
        rs["raw"].append(r / pt); rs["before"].append(mm / pt); rs["after"].append(nn / pt)
        print(f"   {x:5d} z {P[H - 1 - ty, x, 2]:.2f} n {int(m.sum()):4d} PT {pt:.2e}  raw {r / pt:.2f}  before {mm / pt:.2f}  after {nn / pt:.2f}")
    print("   geometric mean over the facet: " + "  ".join(f"{k} {np.exp(np.mean(np.log(v))):.2f}" for k, v in rs.items() if v))
