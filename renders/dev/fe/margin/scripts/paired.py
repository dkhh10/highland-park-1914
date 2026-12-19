import json,sys,glob,os,re,statistics as st
# usage: ana.py resdir [resdir...]; base name = first build in refs order assumed 'M'
for d in sys.argv[1:]:
    runs={}
    for f in sorted(glob.glob(os.path.join(d,'a*_*.json'))):
        m=re.match(r'a(\d+)_(\w+)\.json',os.path.basename(f))
        r,n=int(m.group(1)),m.group(2)
        j=json.load(open(f)); ft=j['frameTimesMs']
        runs.setdefault(n,{})[r]=dict(mean=j['meanMs'],med=j['medianMs'],o25=sum(1 for x in ft if x>25),o40=sum(1 for x in ft if x>40),n=len(ft),
            sum=sum(ft), p50=st.median(ft), lo=st.mean(sorted(ft)[:int(len(ft)*0.9)]))
    print('==',d)
    names=list(runs)
    for n in names:
        rs=runs[n]
        print(n, 'mean', [round(rs[r]['mean'],2) for r in sorted(rs)], 'o25',[rs[r]['o25'] for r in sorted(rs)],'o40',[rs[r]['o40'] for r in sorted(rs)],'lo90',[round(rs[r]['lo'],2) for r in sorted(rs)])
    base=__import__('os').environ.get('BASE','M')
    for n in names:
        if n==base: continue
        dm=[runs[n][r]['mean']-runs[base][r]['mean'] for r in runs[base] if r in runs[n]]
        dl=[runs[n][r]['lo']-runs[base][r]['lo'] for r in runs[base] if r in runs[n]]
        do=[runs[n][r]['o25']-runs[base][r]['o25'] for r in runs[base] if r in runs[n]]
        print(f'  {n}-{base}: mean d {st.mean(dm):+.3f} per round {[round(x,2) for x in dm]}  lo90 d {st.mean(dl):+.3f}  o25 d {st.mean(do):+.1f}')
