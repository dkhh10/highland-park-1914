# Shoulder-width fit for docs/research/flash_exposure_practice.md section 2.3 (historian, hist-flash, 2026-12-19).
# Data: S365 (Hurter and Driffield 1890, Exp. 21 p.102, Exp. 22 pp.103-104, theory p.111) and S334 Tables 2-3 (pp.9-10),
# transcribed from archive.org OCR. Run: python3 -I shoulder_fit.py (pure Python, no packages).
# Shoulder-only fit: straight line fixed from the source's own straight segment; fit L (line end, slope = gamma/2)
# and w of the model's softplus shoulder, deficit(x) = gamma * w * ln(1 + exp((x - L)/w)), to points from the
# line's upper part to the maximum. Grid search, least squares. Pure Python.
import math
def sp(u,w):
    z=u/w
    return w*(z+math.log1p(math.exp(-z))) if z>30 else w*math.log1p(math.exp(z))
def run(name,pts,line_pts):
    xs=[math.log10(e) for e,_ in line_pts]; ys=[d for _,d in line_pts]
    n=len(xs); mx=sum(xs)/n; my=sum(ys)/n
    g=sum((a-mx)*(b-my) for a,b in zip(xs,ys))/sum((a-mx)**2 for a in xs); c=my-g*mx
    best=None
    for Li in range(0,400):
        L=min(xs)+Li*0.01
        for wi in range(2,150):
            w=wi*0.01
            r=0
            for e,d in pts:
                x=math.log10(e); r+=(c+g*x-g*sp(x-L,w)-d)**2
            if best is None or r<best[0]: best=(r,L,w)
    r,L,w=best
    rms=math.sqrt(r/len(pts))
    # profile: rms at fixed w
    prof={}
    for w2 in (0.1,0.2,0.3,0.5,0.8):
        bb=None
        for Li in range(0,400):
            L2=min(xs)+Li*0.01; rr=sum((c+g*math.log10(e)-g*sp(math.log10(e)-L2,w2)-d)**2 for e,d in pts)
            if bb is None or rr<bb[0]: bb=(rr,L2)
        prof[w2]=(round(math.sqrt(bb[0]/len(pts)),4),round(bb[1],2))
    print(f"{name}: gamma={g:.3f} best L={L:.2f} (E={10**L:.0f}) w={w:.2f} rms={rms:.4f}; rms,L at fixed w: {prof}")
e21=[(40,.755),(80,1.010),(160,1.270),(320,1.555),(640,1.885),(1280,2.088),(2560,2.262),(5120,2.352)]
run('H&D Exp 21 (Manchester Slow), line 40-1280 per H&D',e21[4:],e21[:6])
e22=[(16,.715),(32,.940),(64,1.345),(128,1.875),(256,2.290),(512,2.535),(1024,2.985),(2048,3.115),(4096,3.280),(8192,3.405),(16384,3.508)]
run('H&D Exp 22, line 16-2048 per H&D, shoulder to Dmax',e22[6:],e22[:8])
dw=[(10**(-2.2+0.3*k),d) for k,d in enumerate([0,0.03,0.08,0.20,0.40,0.65,0.90,1.15,1.40,1.65,1.90,2.13,2.30,2.45,2.55])]
run('Davis-Walters 1922 Tables 2-3 (illustrative), line logE -1.0..0.8',dw[8:],dw[4:11])
calc22=[(16,.735),(32,1.050),(64,1.405),(128,1.800),(256,2.165),(512,2.518),(1024,2.860),(2048,3.138),(4096,3.328),(8192,3.405)]
run('H&D 1890 theory (calculated densities for Exp 22)',calc22[5:],calc22[:7])
