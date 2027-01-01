import numpy as np
from mus_an import load
from mus_track import *
B="/Users/dk/Projects/First Ford Factory 3D/build/clips/stage-music/"
x=load(B+"dl_holst/chaconne.ogg");sr=48000;fr=200
b=track(onset(x,sr)+onset(x,sr,lo=50,hi=400),fr,76,168,262,tight=150); np.save("holst_beats.npy",b)
N="C C# D Eb E F F# G Ab A Bb B".split()
def top(s,lo,hi):
    S=abs(np.fft.rfft(s*np.hanning(len(s)),sr*4));f=np.arange(len(S))/4;k=(f>lo)&(f<hi);r=f[k][S[k].argmax()];return N[int(round(12*np.log2(r/261.63)))%12]+"%d"%(4+np.floor(np.log2(r/261.63)+1/24))
for i in range(len(b)-1):
    s=x[int(b[i]*sr):int(b[i+1]*sr)]; print("%.2f %.0f %.1f %s/%s"%(b[i],60/(b[i+1]-b[i]),10*np.log10(np.mean(s**2)),top(s,40,180),top(s,180,1200)),end=" | "+("\n" if i%6==5 else ""))
