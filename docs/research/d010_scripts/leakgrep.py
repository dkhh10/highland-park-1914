import json,re,glob,sys
pat=re.compile(r"(per (9|8|nine|eight)[- ]hour|per (day|hour|shift|man|car|chassis|motor|magneto|assembly|unit)\b|a day\b|an hour\b|in excess|turning out|turned out|output|produc|assemblies|man'?s time|minutes? (each|per|to each|of labor|of labour)|labou?r (time|minutes)|chassis (an|per)|cars? (an|per|a)\b|record|\bdaily\b|hourly|every \d+ (sec|min)|interval)",re.I)
num=re.compile(r"\d")
def walk(x,path,out):
    if isinstance(x,dict):
        for k,v in x.items(): walk(v,path+[str(k)],out)
    elif isinstance(x,list):
        for i,v in enumerate(x): walk(v,path+[str(i)],out)
    elif isinstance(x,str):
        for m in pat.finditer(x):
            a=max(0,m.start()-110); b=min(len(x),m.end()+90)
            out.append(('.'.join(path),x[a:b].replace('\n',' ')))
for f in sorted(glob.glob('sim/params/**/*.json',recursive=True)):
    d=json.load(open(f)); out=[]
    for i,p in enumerate(d.get('params',[])): walk(p,[p.get('id','?')],out)
    for o in d.get('operations',[]): walk(o,[o.get('op_id','?')],out)
    walk({'summary':d.get('summary',''),'gaps':d.get('gaps',[]),'status':d.get('status','')},['_top'],out)
    for path,ex in out: print(f'{f} | {path} | ...{ex}...')
