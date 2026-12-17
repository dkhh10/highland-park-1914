"""mat-ceiling-albedo: like-for-like split of the ceiling band (path-trace z > 3 m) into albedo, haze and light.
Only runtime pixels whose four MSAA samples all lie on a lightmapped surface (baked-light debug b == 255) are used:
the 35d method accepted b > 127, where the log-coded light of a blended edge pixel decodes to garbage.
PT Diffuse Color carries the camera ray's haze transmittance (voltest.py), so the PT albedo is Diffuse Color / T, with T
integrated along the ray through light_pass.py add_haze's two boxes; the PT's in-scatter is in its Volume passes.
  python3 final.py <repo> <pt_VIEW_day.npz> <D_haze.png> <D_nohaze.png|-> <albedo.png> <L.png> <rt VIEW.json>"""
import numpy as np, sys, json, os
from PIL import Image
REC=np.array([0.2126,0.7152,0.0722]); FT=0.3048
ROOT, ptf, Dpng, D0png, Apng, Lpng, rtjson = sys.argv[1:8]
P_=json.load(open(os.path.join(ROOT,"world/src/photo1914.params.json")))
c=P_["colourPreview"]["displayCurve"]; s=c["white"]["displaySrgb"]
m2=s/12.92 if s<=0.04045 else ((s+0.055)/1.055)**2.4
mg=c["midGrey"]; a=(1/mg["displayLinear"]-1/m2)/(1/mg["x"]-1/c["white"]["x"]); b=1/mg["displayLinear"]-a/mg["x"]
GAIN,SH=1/a,a/b
dec=lambda v: np.where(v<=0.04045,v/12.92,((v+0.055)/1.055)**2.4)
png=lambda p: np.asarray(Image.open(p).convert('RGB')).astype(float)/255
ex=json.load(open(rtjson))["exposure"]
def inv(img): m=np.minimum(dec(img),0.999); return m/(GAIN-m/SH)/ex
d=np.load(ptf); z=d["Position_Z"]; h,w=z.shape
g3=lambda k: np.stack([d[f"{k}_R"],d[f"{k}_G"],d[f"{k}_B"]],-1).astype(float)
Lpt=(g3("Diffuse Direct")+g3("Diffuse Indirect"))@REC; Apt=g3("Diffuse Color")@REC; V=(g3("Volume Direct")+g3("Volume Indirect"))@REC
P=np.stack([d["Position_X"],d["Position_Y"],z],-1); cam=d["cam"]; dist=np.linalg.norm(P-cam,axis=-1)
m=(np.abs(z)>1e-6)&(z>3.0)&(Lpt>0)
H=json.load(open(os.path.join(ROOT,"world/lighting/shop_se.json")))["haze"]
split, top = H["layerSplit_ft"]*FT, H["top_ft"]*FT
t=np.linspace(0,1,201)[:,None,None]; zz=cam[2]+(z[None]-cam[2])*t
sig=np.where(zz<split,H["extinction_per_m"]["floor"],np.where(zz<top,H["extinction_per_m"]["roof"],0.0))
T=np.exp(-np.trapezoid(sig,t[:,0,0],axis=0)*dist)
def blocks(a): return a
RH,RW=np.asarray(Image.open(Apng)).shape[:2]
YS=np.minimum(((np.arange(RH)+.5)*h/RH).astype(int),h-1); XS=np.minimum(((np.arange(RW)+.5)*w/RW).astype(int),w-1)
rep=lambda x: x[YS][:,XS]
q=png(Lpng)*255; tt=(q[...,0]+q[...,1]/255)/255
Lall=2**(tt*24-20); bch=q[...,2]
L=blocks(np.where(bch>254.5,Lall,np.nan)); L35=np.where(bch>127,Lall,np.nan)
D=blocks(inv(png(Dpng))@REC); D0=blocks(inv(png(D0png))@REC) if D0png!="-" else None
A=blocks(png(Apng)**2.2@REC)
k=rep(m)&np.isfinite(L)&(L>0)
S=lambda x: np.where(k,x,0).sum()
LP=rep(Lpt); AP=rep(Apt); VP=rep(V); TP=rep(T)
print("clean subpixels (all 4 MSAA samples on a lightmapped surface):", k.sum(), "of", rep(m).sum(), "; L/Lpt %.3f"%(S(L)/S(LP)))
rtD=S(D)/S(L); rtA=S(A*L)/S(L); ptC=S(AP*LP)/S(LP); ptA=S(AP/TP*LP)/S(LP); ptDV=S(AP*LP+VP)/S(LP)
print(" RT  sum D_haze / sum L (35d quantity, clean px)  %.4f"%rtD)
if D0 is not None: print(" RT  sum D_nohaze_noGTAO / sum L                  %.4f   haze+GTAO factor %.3f"%(S(D0)/S(L), S(D)/S(D0)))
print(" RT  debug-7 albedo (L-wt)                        %.4f"%rtA)
print(" PT  Diffuse Color (= a(1-E) x T_cam, Lpt-wt)     %.4f"%ptC)
print(" PT  Diffuse Color / T_cam (Lpt-wt)               %.4f   (Lpt-wt T %.3f)"%(ptA, S(TP*LP)/S(LP)))
print(" PT  (Diffuse + Volume) / light                   %.4f"%ptDV)
print(" ratios: RT D_haze/L : PT DiffColor %.3f (the 35d 1.27) | : PT (Dif+Vol)/light %.3f (like for like) | RT albedo : PT albedo/T %.3f"%(rtD/ptC, rtD/ptDV, rtA/ptA))
# same weights on both sides (RT's baked light L)
ptC_L=S(AP*L)/S(L); ptA_L=S(AP/TP*L)/S(L)
print(" L-weighted PT: DiffColor %.4f, DiffColor/T %.4f (T_eff %.3f) | RT albedo : PT albedo/T %.3f | RT D_haze/L : PT DiffColor %.3f"%(ptC_L, ptA_L, ptC_L/ptA_L, rtA/ptA_L, rtD/ptC_L))
for lab,kk in [(f"{lo}-{hi} m",(dist>=lo)&(dist<hi)) for lo,hi in [(0,12),(12,16),(16,22),(22,30),(30,80)]]:
    kb=k&rep(kk); S2=lambda x: np.where(kb,x,0).sum()
    print(f"   {lab:8s} share of L {S2(L)/S(L):.2f}: RT albedo {S2(A*L)/S2(L):.4f} PT albedo/T {S2(AP/TP*L)/S2(L):.4f} ratio {S2(A*L)/S2(AP/TP*L):.3f}; RT D_haze/L {S2(D)/S2(L):.4f} PT DiffColor {S2(AP*L)/S2(L):.4f} ratio {S2(D)/S2(AP*L):.3f}")
print(" total ceiling radiance, like for like: RT sum D_haze / PT sum(Diffuse+Volume) = %.3f ; RT / PT Diffuse only = %.3f"%(S(D)/S(AP*LP+VP), S(D)/S(AP*LP)))
