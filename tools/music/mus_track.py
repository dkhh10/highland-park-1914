import sys,numpy as np
from mus_an import load
from scipy.signal import stft
def onset(x,sr,hop=240,lo=0,hi=20000):
    f,t,Z=stft(x,sr,nperseg=2048,noverlap=2048-hop,boundary='zeros'); k=(f>=lo)&(f<hi)
    m=np.log1p(300*abs(Z[k])); fl=np.maximum(0,np.diff(m,axis=1,prepend=m[:,:1])).sum(0)
    fl=fl-np.convolve(fl,np.ones(80)/80,'same'); s=np.convolve(fl**2,np.ones(400)/400,'same')**.5+1e-9
    return np.maximum(0,fl/s)
def track(o,fr,bpm,t0,t1,tight=300,local=None):
    a,b=int(t0*fr),int(t1*fr); o=o[a:b]; P=fr*60/bpm; n=len(o); C=np.zeros(n); B=-np.ones(n,int)
    L=np.arange(int(P*.75),int(P*1.3))
    for i in range(n):
        j=i-L; ok=j>=0
        if ok.any():
            s=C[j[ok]]-tight*np.log(L[ok]/P)**2; k=s.argmax()
            if s[k]>0: C[i]=o[i]+s[k];B[i]=j[ok][k]; continue
        C[i]=o[i]
    i=n-int(P)+C[-int(P):].argmax(); r=[]
    while i>=0: r.append((i+a)/fr); i=B[i]
    return np.array(r[::-1])
