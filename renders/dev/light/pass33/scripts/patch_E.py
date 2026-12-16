"""Light pass 33 step E: carry the like-with-like far-field comparison of build/p33/compare2.py into the
pass 31 and pass 32 copies (renders/dev/light/pass31|32/scripts/compare2.py), and label the old
far-field line as legacy in all three. Text-level, idempotent.
  python3 build/p33/patch_E.py
"""
import re

SRC = "build/p33/compare2.py"
s33 = open(SRC).read()
helpers = s33[s33.index("# Light pass 33 step E: the runtime's coarse SH"):s33.index("BANDS = [")]
block = s33[s33.index("    # Light pass 33 step E: the far-field comparison like with like."):s33.index('    for nm in ("mid", "far"):')]
LEGACY_OLD = '        print(f"  {name:8s} n {row[\'n\']:6d} | diffuse PT'
LEGACY_NEW = '        print(f"  {(name if name != \'farfield\' else \'farfield (legacy: specLm-0 capture over PT diffuse; probe specular of probe-lit surfaces still in; see \\"farfield corrected\\")\'):8s} n {row[\'n\']:6d} | diffuse PT'


def patch(path, add):
    s = open(path).read()
    if add and "Light pass 33 step E" not in s:
        s = s.replace("BANDS = [", helpers + "BANDS = [", 1)
        s = s.replace('    for nm in ("mid", "far"):', block + '    for nm in ("mid", "far"):', 1)
        if "RTDIR" not in s.split("BANDS = [")[0]:
            s = s.replace("BANDS = [", 'RTDIR = os.environ.get("RTDIR", "")\n' + "BANDS = [", 1)
    if LEGACY_OLD in s:
        s = s.replace(LEGACY_OLD, LEGACY_NEW, 1)
    open(path, "w").write(s)
    print(path, "patched; corrected block", "Light pass 33 step E" in s, "legacy label", "legacy: specLm-0" in s)


patch(SRC, False)
for p in ("renders/dev/light/pass31/scripts/compare2.py", "renders/dev/light/pass32/scripts/compare2.py"):
    patch(p, True)
