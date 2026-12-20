"""Light pass 46 (D204 ruling 3, lead's re-bake rule): record the layout digest of the current layout files into the
existing bake record WITHOUT a re-bake, as layout.bakedWith[part] for every layout-reading part
(world/src/lit/bakeCheck.ts layoutReadingParts). Allowed only because the layout files (world/layout/*, the expansion
code world/src/instances.ts, dressing.ts, lampVariation.ts, world/tools/expand_instances.ts) are byte-identical between
the bake's tree (light-pass45 acd01de5 = 6b4318c0, merged into main as 3eb9906a) and main 8ca41658 (git diff empty;
docs/research/light_pass46.md section 2). Run from the repository root after `npx tsx world/tools/expand_instances.ts`:
    python3 renders/dev/light/pass46/scripts/record_layout.py
"""
import json, os, sys
ROOT = os.getcwd()
sys.path.insert(0, os.path.join(ROOT, "world/blender"))
import layout_digest as LD
sys.argv = [sys.argv[0]]
import light_finalize as LF   # LAYOUT_RULE only (its main() is guarded)

META = os.path.join(ROOT, "assets/light/shop_se.lightmap.json")
raw = open(META).read()
m = json.loads(raw)
d = LD.layout_digest(ROOT)
parts = [k for k in ("floor", "shell", "inst", "bg") if k in m["atlases"]]
parts += sorted(f"floorline@{k.split('_', 1)[1]}" for k in m["atlases"] if k.startswith("floorLine_"))
parts += ["probes"] + sorted(f"probes@{s}" for s in m.get("lineProbes", {})) + (["lineao"] if m.get("lineAO") else [])
m["layout"] = {"bakedWith": {p: d["sha256"] for p in parts}, "rule": LF.LAYOUT_RULE,
               "recorded": "light pass 46 without a re-bake: layout files byte-identical to the bake's tree (light-pass45 acd01de5, main 3eb9906a)"}
open(META, "w").write(json.dumps(m, separators=(",", ":")) + ("\n" if raw.endswith("\n") else ""))
print("layout", d["sha256"], d["counts"], "parts", parts)
