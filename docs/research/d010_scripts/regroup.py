import json, itertools, functools, sys
TMU=0.036; WALK=1.40; ROT=27.5; TOOL=30.3
# op: (content TMU excl. rotations, rundown TMU part, one-sided rotations, half, tool)
ops={}
ops['op01']=(144.8,0,0,None,None)
for k,h in zip(['op02','op03','op04','op05'],[1,1,2,2]): ops[k]=(4*151.1,0,1,h,None)
ops['op06']=(121.0,0,4,'all',None)
for k,h in zip(['op07','op08','op09','op10'],[1,1,2,2]): ops[k]=(4*71.4,4*71.4,1,h,'driver')
ops['op11']=(8*55.3,0,2,1,None); ops['op12']=(8*55.3,0,2,2,None)
for k,h in zip(['op13','op14','op15','op16'],[1,1,2,2]): ops[k]=(4*113.9,0,1,h,None)
for k,h in zip(['op17','op18','op19','op20'],[1,1,2,2]): ops[k]=(4*71.4,4*71.4,1,h,'driver')
for k,h in zip(['op21','op22','op23','op24'],[1,2,1,2]): ops[k]=(8*48.0,0,2,h,'wrench')
ops['op28']=(232.0,0,4,'all',None)
ops['op29']=(138.9,0,0,None,None)
ORDER=list(ops)
def rots(o,side,mode):
    c,rd,r,h,t=ops[o]
    if mode=='one': return r
    if h=='all': return r//2
    if h is None: return 0
    return 0 if h==side else r
def station(seg,mode):
    best=None
    for side in ([1,2] if mode=='both' else [1]):
        tools=sorted({ops[o][4] for o in seg if ops[o][4]}, key=['driver','wrench'].index)
        nrot=sum(rots(o,side,mode) for o in seg)
        rd=sum(ops[o][1] for o in seg)
        other=sum(ops[o][0] for o in seg)-rd + nrot*ROT + len(tools)*TOOL
        s=(other+rd)*TMU+WALK
        lo=0.8*(other*TMU+WALK)+0.75*rd*TMU; hi=1.3*(other*TMU+WALK)+1.7*rd*TMU
        cand=(s,side,nrot,tools,lo,hi)
        if best is None or cand[0]<best[0]-1e-12: best=cand
    return best
def evaluate(groups,mode):
    return [station(g,mode) for g in groups]
def minmax(k,mode):
    n=len(ORDER)
    @functools.lru_cache(None)
    def f(i,k):
        if k==0: return 0 if i==n else float('inf')
        best=float('inf')
        for j in range(i+1,n-k+2):
            v=max(station(tuple(ORDER[i:j]),mode)[0], f(j,k-1)); best=min(best,v)
        return best
    return f(0,k)
def all_optimal(k,mode,limit):
    # enumerate partitions with max station <= limit
    n=len(ORDER); out=[]
    def rec(i,k,acc):
        if k==0:
            if i==n: out.append(list(acc))
            return
        for j in range(i+1,n-k+2):
            if station(tuple(ORDER[i:j]),mode)[0]<=limit+1e-9:
                acc.append(ORDER[i:j]); rec(j,k-1,acc); acc.pop()
    rec(0,k,[]); return out
if __name__=='__main__':
    B=json.load(open(sys.argv[1]))
    P={p['id']:p for p in B['params']}
    g14=P['magneto.B.stations.grouping_14']['value']; g18=P['magneto.B_early.stations.grouping_18']['value']
    for name,g in [('14',g14),('18',g18)]:
        for mode in ['both','one']:
            st=evaluate(g,mode)
            print(name,mode,'sum %.1f (rounded-sum %.1f) max %.2f'%(sum(s[0] for s in st),sum(round(s[0],1) for s in st),max(s[0] for s in st)))
            for gi,s in zip(g,st): print('   ',' '.join(gi),'%.1f'%s[0],'side',s[1],'rot',s[2],s[3],'%.1f-%.1f'%(s[4],s[5]))
        for mode in ['both','one']:
            m=minmax(len(g),mode); opts=all_optimal(len(g),mode,m)
            cur_max=max(s[0] for s in evaluate(g,mode))
            print(name,mode,'minmax %.3f'%m,'current max %.3f'%cur_max,'n optimal partitions',len(opts), 'current is optimal', g in opts)
