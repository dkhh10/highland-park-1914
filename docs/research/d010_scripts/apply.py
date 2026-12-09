import json, sys, copy, os
sys.path.insert(0,'/Users/dk/Projects/First Ford Factory 3D/docs/research/d010_scripts')
from regroup import station, ORDER
ROOT='/Users/dk/Projects/First Ford Factory 3D'
SRC=ROOT+'/sim/params/magneto_B.json'
BS=ROOT+'/sim/params/sensitivity/magneto_B_bothsides.json'
TAG='D010 (b), 2026-12-09'
d=json.load(open(SRC)); orig=copy.deepcopy(d)
def dump(obj,path):
    os.makedirs(os.path.dirname(path),exist_ok=True)
    open(path,'w').write(json.dumps(obj,indent=2,ensure_ascii=False)+'\n')
LEAK_OLD="The quote's output part ('160 in excess') is NOT an input; see kpi_evidence_magneto.md."
LEAK_NEW="The rest of the source sentence carries an output figure, which is NOT an input; see kpi_evidence_magneto.md."
def fix_leak(t):
    for p in t['params']:
        if p['id']=='magneto.B.crew.total':
            assert LEAK_OLD in p['notes']; p['notes']=p['notes'].replace(LEAK_OLD,LEAK_NEW)+f" [Output phrase removed from these notes, {TAG.replace('(b)','(e)')}.]"
# ---------- both-sides sensitivity table: the D009 table unchanged apart from header and the leak fix
bs=copy.deepcopy(orig); fix_leak(bs)
new={}
for k in bs:
    new[k]=bs[k]
    if k=='as_of':
        new['status']=("SENSITIVITY TABLE, NOT THE SCORED BASELINE (D010 b, 2026-12-09). Complete alternative to sim/params/magneto_B.json with the same ids: "
          "the 1914 line worked from both sides (D009 d), station values as committed under D009. A scenario loads this file INSTEAD of magneto_B.json "
          "(paramTables: \"sensitivity/magneto_B_bothsides.json\"), never together with it (duplicate ids). It sits in a subfolder so that check 7 (b), "
          "which indexes every table in sim/params/ together, does not see the ids twice. It can become the baseline only after the July 1914 Engineering "
          "Magazine photographs have been measured under docs/research/protocol_em_july1914_photos.md.")
bs=new
bs['summary']="SENSITIVITY (both sides worked), not the scored baseline; see 'status'. "+bs['summary']
dump(bs,BS)
# ---------- baseline: one-sided
fix_leak(d)
P={p['id']:p for p in d['params']}
ELEM={'op01':'1 x load 144.8 TMU','op29':'1 x unload 138.9 TMU','op06':'1 x align_check 121.0 TMU','op28':'1 x inspect 232.0 TMU'}
for o in ['op02','op03','op04','op05']: ELEM[o]='4 x magnet_set 151.1 TMU'
for o in ['op07','op08','op09','op10','op17','op18','op19','op20']: ELEM[o]='4 x rundown_geared 71.4 TMU'
for o in ['op11','op12']: ELEM[o]='8 x support 55.3 TMU'
for o in ['op13','op14','op15','op16']: ELEM[o]='4 x clamp_screw 113.9 TMU'
for o in ['op21','op22','op23','op24']: ELEM[o]='8 x tighten 48.0 TMU'
def note(g,s,both_val,extra=''):
    t=s[3]
    return ("Blind bottom-up estimate (guardrail 1): no output figure of this line was used. MTM-1 normal time, no allowances. Element ops (excluding re-presentations): "
      + ' | '.join(f"{o}: {ELEM[o]}" for o in g)
      + f"; plus {s[2]} x rotate 27.5 TMU (re-presentations, one-sided working: every re-presentation of the 1913 method charged), {len(t)} tool pick-up(s) 30.3 TMU ({', '.join(t) if t else 'none'}) and return walk 1.40 s. Range {s[4]:.1f}-{s[5]:.1f} s."
      + extra
      + f" {TAG}: one-sided working restored as the scored baseline (D009 d withdrawn); recomputed by the D007 (a) rule with the other D009 changes kept, see docs/research/magneto_inputs_review.md item 12. "
      + f"Both-sides value {both_val} s is in sim/params/sensitivity/magneto_B_bothsides.json. Earlier revision 2026-12-09 (D009), items 1-4 and 9.")
g14=P['magneto.B.stations.grouping_14']['value']
G18=[['op01','op02'],['op03'],['op04'],['op05'],['op06','op07'],['op08','op09'],['op10','op11'],['op12'],['op13'],['op14'],['op15'],['op16','op17'],['op18','op19'],['op20','op21'],['op22'],['op23'],['op24'],['op28','op29']]
assert [o for g in G18 for o in g]==ORDER
OP={o['op_id']:o for o in d['operations']}
OPB={o['op_id']:o for o in orig['operations']}
st14=[station(tuple(g),'one') for g in g14]
lo=hi=tot=0
rows14=[]
for k,(g,s) in enumerate(zip(g14,st14),1):
    oid=f'magneto.B.st{k:02d}'; op=OP[oid]; both=OPB[oid]['time_s']['value']
    op['time_s']['value']=round(s[0],1); op['time_s']['notes']=note(g,s,both)
    assert 'Man works from side' in op['description']
    op['description']=op['description'].split(' Man works from side')[0]+f" One-sided working (all men on side 1), {TAG}; both-sides placement in the sensitivity table."
    op['notes']=op['notes'].replace('Revised 2026-12-09, see docs/research/magneto_inputs_review.md item 9.',f'Revised 2026-12-09 (D009), item 9; side values all 1 since {TAG}.')
    lo+=s[4]; hi+=s[5]; tot+=s[0]; rows14.append((k,g,s,both))
oa=OP['magneto.B.op_all']; both_all=oa['time_s']['value']
oa['time_s']['value']=round(tot,1)
oa['time_s']['notes']=(f"Blind bottom-up estimate (guardrail 1): no output figure of this line was used. AGGREGATE ONLY: sum of the 14 station operations magneto.B.st01-st14 below (range {lo:.0f}-{hi:.0f} s). Do not simulate both this entry and the stations. "
   f"{TAG}: one-sided working restored as the scored baseline; the D009 both-sides value {both_all} s is in sim/params/sensitivity/magneto_B_bothsides.json. Values before D009: 503.9 s. See docs/research/magneto_inputs_review.md item 12.")
# 18
st18=[station(tuple(g),'one') for g in G18]
lo18=hi18=tot18=0; rows18=[]
for k,(g,s) in enumerate(zip(G18,st18),1):
    pid=f'magneto.B_early.station.s{k:02d}.time_s'; p=P[pid]; both=p['value']
    p['value']=round(s[0],1); p['notes']=note(g,s,both,extra=f" Ops {', '.join(g)}.")
    lo18+=s[4]; hi18+=s[5]; tot18+=s[0]; rows18.append((k,g,s,both))
w=P['magneto.B_early.work_content_total_s']; both_w=w['value']
w['value']=round(sum(round(s[0],1) for s in st18),1)
w['notes']=(f"Blind bottom-up estimate (guardrail 1): no output figure of this line was used. Range {lo18:.0f}-{hi18:.0f} s. Aggregate only (sum of the 18 rounded station values; unrounded {tot18:.2f} s). "
   f"{TAG}: one-sided working restored as the scored baseline and the 18 stations regrouped by the D007 (a) rule (magneto.B_early.stations.grouping_18); the D009 both-sides value {both_w} s is in sim/params/sensitivity/magneto_B_bothsides.json. Value before D009: 510.6 s. See docs/research/magneto_inputs_review.md item 12.")
p=P['magneto.B_early.stations.grouping_18']; old18=p['value']; p['value']=G18
p['notes']=("Contiguous grouping of the 26 reconstructed operations into 18 one-man stations by the D007 (a) rule (minimise the largest station time), with the one-sided 1914 element times (geared driver, no push, every re-presentation charged). "
   "Ties: keep the committed grouping if it attains the minimum; otherwise take, among the minimisers, the one whose station times sorted from largest down are smallest in order (lexicographic minimax). "
   f"The committed D009 grouping does not attain the one-sided minimum (largest station 33.4 s against 31.7 s), so the stations are regrouped; two groupings attain 31.7 s and differ only at the end (op24 | op28+op29 against op24+op28 | op29); the rule picks the first. "
   f"Assumes the geared drivers were already in use at the start-up. {TAG}; D009 grouping kept in the sensitivity table. See docs/research/magneto_inputs_review.md item 12.")
p=P['magneto.B.stations.grouping_14']
p['notes']=("Contiguous grouping of the 26 reconstructed operations left after items 1-2 (magneto_A.json; ops 07-09 taken whole) by the D007 (a) rule (minimise the largest station time), 1914 element times (geared driver, no push). "
   "A method assumption (Ford balanced by trial), not a source. The grouping committed under D009 (both sides) also attains the minimum of the largest station under one-sided working (36.3 s, st11; 37 groupings tie), so it is kept (tie rule: keep the committed grouping if it attains the minimum). "
   f"Station times are the operations magneto.B.st01-st14. {TAG}: one-sided baseline; see docs/research/magneto_inputs_review.md item 12. Earlier revision 2026-12-09 (D009), item 9.")
for pid,n in [('magneto.B.stations.side_14',14),('magneto.B_early.stations.side_18',18)]:
    p=P[pid]; p['value']=[1]*n; p['source']='S001'
    p['notes']=(f"Side of the line each man works from. One-sided working is the scored baseline ({TAG}; D009 d withdrawn): every man on side 1, the working side, as in the 1913 views (magneto.A.workers.side_of_line). "
      "Which compass side that was in 1914 is unknown. For 3D placement; with one-sided working the side does not change station times. The D009 per-station sides are in sim/params/sensitivity/magneto_B_bothsides.json.")
p=P['magneto.B.workers.side_of_line']
p['value']='one_side'
p['notes']=("Scored baseline: one side worked, as on the 1913 line (magneto.A.workers.side_of_line), every re-presentation charged. "
  f"{TAG}: D009 (d) both_sides withdrawn as the baseline and kept as a declared sensitivity in sim/params/sensitivity/magneto_B_bothsides.json, because the blind Phase 0 reading of the same photos already said 'probably both sides' and chose not to model it, and no new source has arrived (QA round 03, N5). "
  "Evidence for both sides, unchanged: p.109 'West End' shows one man on each side of the 35-in line facing each other across the work; p.110 'Middle' shows men on the far side and two dark-clad men on the near side bent over the line. Against: the near-side men could be stock men or supervisors; S001's text says nothing about sides. "
  "To be decided by the July 1914 Engineering Magazine photographs (S106) under docs/research/protocol_em_july1914_photos.md. Values before: possibly_both_sides (Phase 0), both_sides (D009).")
p=P['magneto.B.station.max_effective_men']
p['notes']+=(f" {TAG}: the scored baseline is one-sided working (magneto.B.workers.side_of_line); a second man in a zone would need the far side, which only the both-sides sensitivity assumes. Value unchanged (what-if use only).")
d['gaps']=[ (g if not g.startswith('Whether men worked both sides') else
   "Whether men worked both sides of the 1914 line: two 1914 photos (p.109 west end, p.110 middle) show men on both sides at the work, but the near-side men may be stock men or supervisors and no text says so. Scored baseline one side (D010 b, 2026-12-09); both sides is a sensitivity table (sim/params/sensitivity/magneto_B_bothsides.json). To be measured on the July 1914 Engineering Magazine printing (S106, not held) under docs/research/protocol_em_july1914_photos.md.") for g in d['gaps']]
dump(d,SRC)
json.dump({'rows14':[(k,g,s[0],s[2],s[3],s[4],s[5],b) for k,g,s,b in rows14],'rows18':[(k,g,s[0],s[2],s[3],s[4],s[5],b) for k,g,s,b in rows18],'tot14':tot,'lo14':lo,'hi14':hi,'tot18':tot18,'lo18':lo18,'hi18':hi18,'old18':old18},open('/private/tmp/claude-501/s/727385340958/scratchpad/rows.json','w'))
print('14 sum %.2f (%.0f-%.0f)  18 sum %.2f rounded-sum %.1f (%.0f-%.0f)'%(tot,lo,hi,tot18,sum(round(s[0],1) for s in st18),lo18,hi18))
