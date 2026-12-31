import sys,numpy as np,soundfile as sf,subprocess
from scipy.signal import stft
def load(p,sr=48000):
    r=subprocess.run(["ffmpeg","-v","error","-i",p,"-ac","1","-ar",str(sr),"-f","f32le","-"],capture_output=True).stdout
    return np.frombuffer(r,np.float32)
def tempo(x,sr,lo=50,hi=180):
    f,t,Z=stft(x,sr,nperseg=1024,noverlap=1024-240)
    m=np.log1p(100*abs(Z)); fl=np.maximum(0,np.diff(m,axis=1)).sum(0); fl-=np.convolve(fl,np.ones(100)/100,'same'); return fl,sr/240
if __name__=="__main__":
    x=load(sys.argv[1]);sr=48000
    n=len(x)//(sr*5)
    fl,fr=tempo(x,sr)
    for i in range(n+1):
        s=x[i*5*sr:(i+1)*5*sr]
        if len(s)<sr: break
        a=fl[int(max(0,i*5-4)*fr):int((i*5+9)*fr)]
        ac=np.correlate(a,a,'full')[len(a)-1:];L=np.arange(int(fr*60/200),int(fr*60/50));b=L[np.argsort(-ac[L])[:1]][0]
        S=abs(np.fft.rfft(s))**2;F=np.fft.rfftfreq(len(s),1/sr)
        print(i*5,"%.1f dB"%(10*np.log10(np.mean(s**2)+1e-12)),"bpm %.1f"%(60*fr/b),"cent %.0f"%((S*F).sum()/S.sum()),"low<150 %.0f%%"%(100*S[F<150].sum()/S.sum()))
