# Environment pass 10: re-record the .glb hashes of the bake (assets/light/shop_se.lightmap.json
# assets.*.sha256 and background.assets.*.sha256) for assets whose lower-LOD TEXCOORD_1 changed.
# Only valid because lod0 (geometry and the TEXCOORD_1 the atlases were baked through) and every
# LOD's triangle set are unchanged (build/env10/cmp_lod0.mts, cmp_tris.mts); the bake does not
# read lower LODs. Edits the hash strings in place so the file's layout is unchanged.
#   python3 build/env10/rehash.py
import hashlib
import json
import os

META = "assets/light/shop_se.lightmap.json"
raw = open(META).read()
m = json.loads(raw)
sha = lambda p: hashlib.sha256(open(p, "rb").read()).hexdigest()
recs = [(i, f"assets/env/{i}.glb", r["sha256"]) for i, r in m["assets"].items()]
recs += [(i, r["file"], r["sha256"]) for i, r in m.get("background", {}).get("assets", {}).items()]
n = 0
for i, f, old in recs:
    new = sha(f)
    if new != old:
        assert raw.count(old) == 1, (i, old)
        raw = raw.replace(old, new)
        n += 1
        print(f"{i}: {old[:12]} -> {new[:12]}")
open(META, "w").write(raw)
print(f"{n} of {len(recs)} hashes re-recorded")
