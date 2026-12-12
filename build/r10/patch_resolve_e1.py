"""Experiment E1 for crowd r10 item 1 (applied to world/blender/char_resolve.py in place)."""
import sys
p = sys.argv[1]
s = open(p).read()

s = s.replace('''UNDER = {"waistcoat": ("shirt_long", "shirt_rolled"), "apron_long": ("shirt_long", "shirt_rolled", "trousers"),
         "apron_half": ("waistcoat", "jacket"), "braces": ("shirt_rolled",), "overalls": ("shirt_rolled",),
         "jacket": ("trousers",)}''', '''UNDER = {"waistcoat": ("shirt_long", "shirt_rolled"), "apron_long": ("shirt_long", "shirt_rolled", "trousers"),
         "apron_half": ("waistcoat", "jacket", "trousers"), "braces": ("shirt_rolled",), "overalls": ("shirt_rolled",),
         "jacket": ("trousers",)}
# crowd r10 (item 1, the apron holes of wait.h27 and the magnet clip): the waist apron hangs below the
# waistcoat's and the jacket's hem over the trouser thighs, so it is also held over the trousers (before,
# nothing kept it out of them: the measure has no apron_half/trousers pair, build/r10/apron_pen.py counts it).
# The aprons' push may go to APRON_MAX_PUSH (canvas stands off the body; the 22 mm cap of the other garments
# left the leaning and stepping frames inside), and the apron phase is resolved over the extreme frames of
# EVERY clip the body plays (APRON_ALL_CLIPS), not one clip per family. Estimates, set with the measure.
APRON_MAX_PUSH = 0.040
APRON_ALL_CLIPS = True''')

s = s.replace('''def poses(sk):
    """Rest plus the extreme frames of one clip per family (as check_workers._pose_frames)."""''', '''def poses(sk, families=FAMILIES):
    """Rest plus the extreme frames of one clip per family (as check_workers._pose_frames); families=None:
    every clip of the body (crowd r10, the apron phase)."""''')
s = s.replace('''        if c.name not in FAMILIES:
            continue''', '''        if families is not None and c.name not in families:
            continue''')

s = s.replace('''    pl = pose_list if pose_list is not None else poses(sk)
    mats = [None if p is None else cr.skin_matrices(sk, p) for p in pl]''', '''    pl = pose_list if pose_list is not None else poses(sk)
    mats = [None if p is None else cr.skin_matrices(sk, p) for p in pl]
    mats_apron = mats
    if APRON_ALL_CLIPS and pose_list is None:
        mats_apron = [None if p is None else cr.skin_matrices(sk, p) for p in poses(sk, None)]''')
s = s.replace('''    lim = np.full(len(V), MAX_PUSH)''', '''    lim = np.full(len(V), MAX_PUSH)
    for g in ("apron_half", "apron_long"):
        lim[gv[g]] = APRON_MAX_PUSH''')
s = s.replace('''        for S in mats:
            if S is None:''', '''        for S in (mats_apron if "apron_long" in phase else mats):
            if S is None:''')
s = s.replace('''            push = np.minimum(_smooth_field(nd, Fl, len(idx)), MAX_PUSH)''', '''            push = np.minimum(_smooth_field(nd, Fl, len(idx)), APRON_MAX_PUSH if g.startswith("apron") else MAX_PUSH)''')
s = s.replace('''            log("resolve %s round %d: %d of %d vertices pushed, max %.1f mm, mean %.2f mm (%d poses)"
                % (g, rnd, len(sel), len(idx), 1000 * pv[idx].max(), 1000 * pv[sel].mean() if len(sel) else 0, len(mats)))''', '''            log("resolve %s round %d: %d of %d vertices pushed, max %.1f mm, mean %.2f mm (%d poses)"
                % (g, rnd, len(sel), len(idx), 1000 * pv[idx].max(), 1000 * pv[sel].mean() if len(sel) else 0,
                   len(mats_apron if g.startswith("apron") else mats)))''')
s = s.replace('''    h.update(repr(WAIST_SHARE).encode())''', '''    h.update(repr(WAIST_SHARE).encode())
    h.update(repr((APRON_MAX_PUSH, APRON_ALL_CLIPS)).encode())''')
for k in ("APRON_MAX_PUSH = 0.040", "poses(sk, None)", "mats_apron if", "APRON_MAX_PUSH if g", "lim[gv[g]] = APRON_MAX_PUSH", "\"apron_half\": (\"waistcoat\", \"jacket\", \"trousers\")"):
    assert k in s, k
open(p, "w").write(s)
print("patched")
