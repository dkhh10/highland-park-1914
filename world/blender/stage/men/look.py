"""Look at simulated clothes with the CPU preview: look.py x <man> <clip> [show]."""
import sys
from sim import *
import pickle
S=os.path.join(BUILD,'')
m,c=sys.argv[2:4]
if len(sys.argv)<5 or sys.argv[4]!='show':
    f,F,res,b,lay=dress(m,c); pickle.dump({k:(v[0].Fs,v[1],v[0].name) for k,v in res.items()}|{'body':(b[1],np.stack(b[0][b[2]:b[2]+b[3]+1]),'body')},open(CACHE+'/dbg_%s_%s.pkl'%(m,c),'wb'))
d=pickle.load(open(CACHE+'/dbg_%s_%s.pkl'%(m,c),'rb'))
col={'shirt':(.42,.42,.4),'trousers':(.1,.095,.09),'waistcoat':(.17,.12,.08),'body':(.42,.28,.2),'apron':(.3,.27,.2),'braces':(.2,.1,.07)}
T=len(d['body'][1])-1; P=[]
views=[(0,.5),(int(T*.25),-.7),(int(T*.5),1.9),(int(T*.75),3.6)]
for k,(i,rt) in enumerate(views):
    M=rexp(np.array([0,rt,0])[None])[0]; o=[k*.95-1.425,0,0]
    for n,(Fa,X,_) in d.items(): P.append((X[i]@M.T+o,Fa,col[n]))
preview(S+'look_%s.png'%m,P,(0,1.2,9),(0,.86,0),fov=12.2,W=1900,H=960,ss=3,nao=6)
