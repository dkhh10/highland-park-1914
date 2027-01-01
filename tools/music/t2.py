import numpy as np
from mus_an import load
from mus_track import *
B="/Users/dk/Projects/First Ford Factory 3D/build/clips/stage-music/";sr=48000;fr=200
N="C C# D Eb E F F# G Ab A Bb B".split()
x=load(B+"dl_bach/09.flac");print([round(float(np.sqrt(np.mean(x[int(i*sr/10):int((i+1)*sr/10)]**2))*1000,)) for i in range(0,16)])
b=np.load("bach_beats.npy")[1:]
o=onset(x,sr,lo=60,hi=330);print("16th phase, low onsets:",[round(float(np.mean([o[int(((b[i]*(4-k)+b[i+1]*k)/4)*fr)-5:int(((b[i]*(4-k)+b[i+1]*k)/4)*fr)+6].max() for i in range(120)])),2) for k in range(4)])
F=lambda s:(abs(np.fft.rfft(s*np.hanning(len(s)),sr*4)),np.arange(sr*2+1)/4)
for i in range(0,len(b)-4,4):
    r=[]
    for j in range(4):
        S,f=F(x[int(b[i+j]*sr):int(b[i+j]*sr)+int(.16*sr)]);k=(f>55)&(f<300);q=f[k][S[k].argmax()];r.append(N[int(round(12*np.log2(q/261.63)))%12])
    s=x[int(b[i]*sr):int(b[i+4]*sr)];S,f=F(s);c=np.zeros(12);k=(f>60)&(f<1500);np.add.at(c,(np.round(12*np.log2(f[k]/261.63))%12).astype(int),S[k])
    print(i//4+1,"%.2f"%b[i],"%.1f dB"%(10*np.log10(np.mean(s**2))),r,[N[j] for j in np.argsort(-c)[:5]])
x=load(B+"dl_holst/chaconne.ogg");b=np.load("holst_beats.npy")
for lo,hi in((40,160),(160,20000),(40,20000)):
    o=onset(x,sr,lo=lo,hi=hi);e=[]
    for i in range(len(b)-1):
        s=int(b[i]*fr);e.append(o[max(0,s-8):s+9].max())
    e=np.array(e);w=(b[:-1]>200)&(b[:-1]<242);idx=np.arange(len(e));print(lo,hi,[round(float(e[w&(idx%3==k)].mean()),2) for k in range(3)])
# chroma change between beats
prev=None;d=np.zeros(3);n=np.zeros(3)
for i in range(len(b)-1):
    S,f=F(x[int(b[i]*sr):int(b[i+1]*sr)]);c=np.zeros(12);k=(f>60)&(f<1500);np.add.at(c,(np.round(12*np.log2(f[k]/261.63))%12).astype(int),S[k]);c/=np.linalg.norm(c)
    if prev is not None and 200<b[i]<242:d[i%3]+=1-c@prev;n[i%3]+=1
    prev=c
print("change",d/n)
