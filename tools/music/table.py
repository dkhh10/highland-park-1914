"""How loud voice, music and hall are, from the parts film.ts --parts writes: python table.py <folder> <piece>. Per 3 s, RMS dB of voice, music alone, hall alone; full band and above 300 Hz"""
import sys,json,numpy as np,soundfile as sf
from scipy.signal import butter,sosfiltfilt
d,k=sys.argv[1:3];SR=48000;h=butter(4,300,"high",fs=SR,output="sos");X={q:sf.read(f"{d}/music_{k}_{q}.wav")[0] for q in("voice","music","hall")};H={q:sosfiltfilt(h,x,axis=0) for q,x in X.items()}
db=lambda x:10*np.log10((x**2).mean()+1e-9)
J=json.load(open(f"{d}/music_{k}.json"));T=len(X["voice"])/SR;mask=np.zeros(len(X["voice"]),bool)
for q in J["spoken"]:mask[int(q["t"]*SR):int((q["t"]+q["seconds"])*SR)]=1
print("   s       voice music hall | >300: voice music hall");a=0
while a<T-.5:
    s=slice(int(a*SR),int(min(a+3,T)*SR));f=[db(X[q][s]) for q in X];g=[db(H[q][s]) for q in H]
    if f[1]>-60 or 57<a<93 or "all" in sys.argv: print(f"{a:3.0f}-{a+3:3.0f}  {f[0]:6.1f}{f[1]:6.1f}{f[2]:6.1f} |     {g[0]:6.1f}{g[1]:6.1f}{g[2]:6.1f}  speech {100*mask[s].mean():.0f}%")
    a+=3
print("while the voice speaks and music plays: music under voice, hall under voice; full, >300, in the LUFS sense of 300-4000")
bp=butter(4,[300,4000],"band",fs=SR,output="sos");B={q:sosfiltfilt(bp,x,axis=0) for q,x in X.items()}
for q in J["spoken"]:
    s=slice(int(q["t"]*SR),int((q["t"]+q["seconds"])*SR))
    if db(X["music"][s])>-60: print(q["row"],q["who"],"%.1f"%q["t"],"music",*["%.1f"%(db(Z["voice"][s])-db(Z["music"][s])) for Z in(X,H,B)],"hall",*["%.1f"%(db(Z["voice"][s])-db(Z["hall"][s])) for Z in(X,H,B)],"both 300-4000 %.1f"%(db(B["voice"][s])-db(B["music"][s]+B["hall"][s])))
for m in J["music"]:
    if m["what"] in("layer 1","phrase","phrase again"):
        s=slice(int(m["t"]*SR),int((m["t"]+1)*SR));print(m["what"],"%.2f"%m["t"],"first second: music %.1f, >300 %.1f; hall %.1f, >300 %.1f"%(db(X["music"][s]),db(H["music"][s]),db(X["hall"][s]),db(H["hall"][s])))
