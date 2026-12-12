"""Experiment E2 for crowd r10 item 1: the apron push is held short of the hands and forearms in front of it."""
import sys
p = sys.argv[1]
s = open(p).read()

s = s.replace('''APRON_MAX_PUSH = 0.040
APRON_ALL_CLIPS = True
_A = __import__("os").environ.get("HP_APRON_EXP")       # "<max push m>,<all clips 0|1>": diagnostic scans only
if _A:
    APRON_MAX_PUSH, APRON_ALL_CLIPS = float(_A.split(",")[0]), _A.split(",")[1] == "1"''', '''APRON_MAX_PUSH = 0.040
APRON_ALL_CLIPS = True
# a hand or forearm working in front of the apron: the push stops APRON_HAND_HOLD short of it in every frame
# (pushed further, the canvas went into the hands: apron against the visible skin rose on 12 clips)
APRON_HAND_HOLD = True
_A = __import__("os").environ.get("HP_APRON_EXP")       # "<max push m>,<all clips 0|1>[,<hold 0|1>]": scans only
if _A:
    APRON_MAX_PUSH, APRON_ALL_CLIPS = float(_A.split(",")[0]), _A.split(",")[1] == "1"
    APRON_HAND_HOLD = len(_A.split(",")) < 3 or _A.split(",")[2] == "1"''')

s = s.replace('''        need = {g: np.zeros(len(gv[g])) for g in GARMENTS}''', '''        need = {g: np.zeros(len(gv[g])) for g in GARMENTS}
        room = {g: np.full(len(gv[g]), 9.0) for g in GARMENTS}''')

s = s.replace('''                for k, i in enumerate(idx):
                    v = Vector(X[i])
                    q = None''', '''                hands = [ts[p] for p in (1, 2) if p in ts] if (APRON_HAND_HOLD and g.startswith("apron")) else []
                rm = room[g]
                for k, i in enumerate(idx):
                    v = Vector(X[i])
                    for th in hands:
                        qh, nh, _, _ = th.find_nearest(v, 0.03)
                        if qh is not None:
                            gap = (v - qh).dot(nh)
                            if 0.0 < gap < rm[k]:
                                rm[k] = gap
                    q = None''')

s = s.replace('''            pv = np.zeros(len(V))
            pv[idx] = push''', '''            if APRON_HAND_HOLD and g.startswith("apron"):
                push = np.minimum(push, np.maximum(room[g] - CLEAR_SKIN, 0.0))
            pv = np.zeros(len(V))
            pv[idx] = push''')
s = s.replace('''    h.update(repr((APRON_MAX_PUSH, APRON_ALL_CLIPS)).encode())''',
              '''    h.update(repr((APRON_MAX_PUSH, APRON_ALL_CLIPS, APRON_HAND_HOLD)).encode())''')
for k in ("room[g] - CLEAR_SKIN", "rm = room[g]", "APRON_HAND_HOLD)).encode", "room = {g:"):
    assert k in s, k
open(p, "w").write(s)
print("patched")
