import os, sys, numpy as np
W=np.array([0.2126,0.7152,0.0722]); REF=os.environ["P33_REF"]
for v in sys.argv[1:]:
    D=[np.load(f"{REF}/ref_{v}_s{s}.npz") for s in (1,2)]; d0=D[0]
    P=np.stack([d0["Position_X"],d0["Position_Y"],d0["Position_Z"]],-1); valid=np.abs(P).sum(-1)>1e-6
    fl=(np.abs(d0["Material Index_X"]-1)<0.5)&(np.abs(P[...,2])<0.15)&valid
    dist=np.linalg.norm(P-d0["cam"],axis=-1); m=valid&~fl&(dist>=30)
    def L(k): return np.mean([sum(W[i]*d[f"{k}_{c}"] for i,c in enumerate("RGB")) for d in D],0)
    tr=np.mean([sum(W[i]*d[f"Transmission Color_{c}"]*(d[f"Transmission Direct_{c}"]+d[f"Transmission Indirect_{c}"]) for i,c in enumerate("RGB")) for d in D],0)
    comb=L("Combined"); em=L("Emission"); env=L("Environment") if "Environment_R" in d0 else 0*comb
    dif=np.mean([sum(W[i]*d[f"Diffuse Color_{c}"]*(d[f"Diffuse Direct_{c}"]+d[f"Diffuse Indirect_{c}"]) for i,c in enumerate("RGB")) for d in D],0)
    print(v, "farfield px", m.sum(), "combined", comb[m].mean(), "diffuse", dif[m].mean(), "transmission", tr[m].mean(), "emit", em[m].mean(), "env", env[m].mean(), "px with transmission>0:", (tr[m]>1e-6).mean())
