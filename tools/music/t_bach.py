import numpy as np
from mus_an import load
from mus_track import *
B="/Users/dk/Projects/First Ford Factory 3D/build/clips/stage-music/"
x=load(B+"dl_bach/09.flac");sr=48000;fr=200
o=onset(x,sr)+1.5*onset(x,sr,lo=60,hi=330)
b=track(o,fr,108.5,0,74); print("first onset",np.argmax(abs(x)>.02)/sr, "beats",len(b),b[:6]); np.save("bach_beats.npy",b)
F=np.fft.rfftfreq(sr,1/sr)
def chroma(s):
    S=abs(np.fft.rfft(s*np.hanning(len(s)),sr*2))[:4000];f=np.arange(len(S))/2;c=np.zeros(12);k=(f>60)&(f<1500);np.add.at(c,(np.round(12*np.log2(f[k]/261.63))%12).astype(int),S[k]);return c/np.linalg.norm(c)
N="C C# D Eb E F F# G Ab A Bb B".split()
for i in range(0,len(b)-4,4):
    s=x[int(b[i]*sr):int(b[i+4]*sr)]; c=chroma(s); lo=chroma
    S=abs(np.fft.rfft(s,sr*2));f=np.arange(len(S))/2;k=(f>60)&(f<240);bf=f[k][S[k].argmax()]
    print(i//4+1,"%.2f"%b[i],"bpm %.1f"%(240/(b[i+4]-b[i])),"%.1f dB"%(10*np.log10(np.mean(s**2))),"bass",N[int(round(12*np.log2(bf/261.63)))%12]," ".join(N[j] for j in np.argsort(-c)[:5]))
