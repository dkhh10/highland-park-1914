"""Rewrite assets/char/char.worker.variants.json from world/blender/char_style.py without a worker
rebuild (light pass 9): the same json.dump as world/blender/build_workers.py (indent 1, newline),
keeping the file's schema, generator, reference, regions, pieces and shader fields and replacing
the appearance tables with char_style.tables(). Pure Python (no bpy).

    python3 world/tools/write_worker_variants.py [--check]

--check: exit 1 if the file on disk differs from what would be written (no write).
Note: the glbs' COLOR_0 default outfit (build_workers.py) is not rewritten; the runtime colours each
man from these tables (world/src/crowd.ts look texture), so the default only shows where a look is
missing.
"""
import json
import os
import sys

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path.insert(0, os.path.join(REPO, "world", "blender"))
import char_style as cs  # noqa: E402

path = os.path.join(REPO, "assets", "char", "char.worker.variants.json")
old_text = open(path).read()
old = json.loads(old_text)
keep = {k: old[k] for k in ("schema", "generator", "reference", "regions", "pieces", "shader")}
# crowd r38: the piece list comes from char_style.PIECES (slot 10 renamed hat_felt, four pieces appended); the shipped
# names must be a prefix of it apart from that rename
_ren = {"hat_bowler": "hat_felt"} if keep["pieces"][10:11] == ["hat_bowler"] else {}
assert [_ren.get(p, p) for p in keep["pieces"]] == cs.PIECES[:len(keep["pieces"])], "variants pieces are not a prefix of char_style.PIECES"
keep["pieces"] = list(cs.PIECES)
new_text = json.dumps(dict(keep, **cs.tables()), indent=1) + "\n"
if "--check" in sys.argv:
    print("variants file up to date" if new_text == old_text else "variants file differs from char_style.py")
    sys.exit(0 if new_text == old_text else 1)
open(path, "w").write(new_text)
print("wrote", path, "(unchanged)" if new_text == old_text else "(changed)")
