"""Light pass 46 (D204 ruling 3): the layout digest of a bake part, the bake side.

The asset hashes and rect ids of the bake record cannot see a placement that was moved, turned,
scaled or re-tagged after the bake, yet such a move changes the light on the placement and on its
neighbours. Each bake part therefore records the SHA-256 of a canonical list of every placement its
scene held, from the same three files light_pass.py builds the scene from:

  env       build/assets/env/env_instances.json      (world/tools/expand_instances.ts: plant.json
                                                       expanded, lamp variation, draw exclusions)
  dressing  build/assets/env/dressing_instances.json (dressing_se.json expanded, draw exclusions)
  bg        world/layout/background_se.json placements

Every part places all three lists in full (state-tagged ones in hidden collections that each part
shows or hides), so the digest is over the full list; it is recorded per part so that a partial
re-bake after a layout change leaves the parts not re-baked visibly stale (all or nothing, as the
floor mask). The same rule in TypeScript: world/src/lit/layoutDigest.ts (runtime and
world/tools/check_bake_inputs.ts); world/test/layoutDigest.test.ts checks that both give the same
digest on the shipped files.

One line per placement, fields joined by "|":
  kind | id | asset | state | X | Y | Z | rotZ | sx | sy | sz [| extras]
  kind   env, dressing or bg
  id     env: <asset>#<index in the asset's list>; dressing: <asset>#<state tag><index>; bg: placement id
  state  A, B or AB
  X Y Z  plant ft x 1000, rounded (floor(v x 1000 + 0.5)); rotZ degrees x 100; scale x 1000
  extras pendant lamps only, when present: lit=0|1, dZ=<ft x 1000>, tilt=<deg x 100>, tiltAz=<deg x 100>
Per kind, the lines sorted (byte order), each ended by "\n", UTF-8, hashed: sha_env, sha_dressing, sha_bg.
The digest is the SHA-256 of "env <sha_env>\ndressing <sha_dressing>\nbg <sha_bg>\n". (Composed so that the
runtime can take the background part from the build, world/src/lit/layoutDigest.ts: the background layer is
split there and its late placements are not in memory before the first view.)
Scope (light pass 47, D206 ruling 1): only the fields a bake part reads. Every part reads the same fields (each part
places all three lists, light_pass.py main: link_instances, place_dressing, place_background), so the scope is the
same for all ten parts:
  env, dressing  the expanded instance fields above (asset, index or tag, state, X Y Z, rotZ, scale, lamp extras);
  bg             per placement id, asset, state, at.X/Y/Z, rotZ (light_pass.py place_background: RL.place(asset, at,
                 rotZ), the state's dressing collection, the object name and atlas rect keyed by id). Not read, not
                 hashed: simulated, photo, confidence, group, note (provenance and metadata).
  men            not hashed. No bake scene holds a background man (place_background: "the placement-only men are not
                 static: not baked"; the line probes' proxy men come from world/lighting/probe_men.json, hashed by
                 lineProbes.inputs). Their clip, body, pose and metadata reach no bake. Their place (at, rotZ, state,
                 group) reaches the floor part's mask generator only (light_pass.py floor_mask, foot traffic), and the
                 mask is its own hashed input (floorMask.pixelSha256 / bakedWith): a regenerated mask voids the parts
                 that read it, an unregenerated one leaves the bake consistent with the shipped mask.
  groups, assets, rules, about and the other top-level fields of background_se.json: not read by the bake (the
                 bg assets' .glb files are hashed separately, background.assets).
Plain Python (no bpy): light_pass.py imports it; python3 world/blender/layout_digest.py prints the digest
of this tree.
"""
import hashlib
import json
import math
import os

ENV_INSTANCES = "build/assets/env/env_instances.json"
DRESSING_INSTANCES = "build/assets/env/dressing_instances.json"
BACKGROUND = "world/layout/background_se.json"


def _r(v, k):
    return str(int(math.floor(float(v) * k + 0.5)))


def _line(kind, pid, asset, state, t, sx=1, sy=1, sz=1):
    f = [kind, pid, asset, state or "AB", _r(t["X"], 1000), _r(t["Y"], 1000), _r(t["Z"], 1000), _r(t["rotZ"], 100),
         _r(sx, 1000), _r(sy, 1000), _r(sz, 1000)]
    if "lit" in t:
        f.append("lit=" + ("1" if t["lit"] else "0"))
    if "dZ" in t:
        f.append("dZ=" + _r(t["dZ"], 1000))
    if "tiltDeg" in t:
        f.append("tilt=" + _r(t["tiltDeg"], 100))
    if "tiltAzDeg" in t:
        f.append("tiltAz=" + _r(t["tiltAzDeg"], 100))
    return "|".join(f)


def layout_lines(env, dressing, background):
    """env: {asset: [instance]}, dressing: {state tag: {asset: [instance]}}, background: [placement]."""
    out = []
    for aid, lst in env.items():
        for i, t in enumerate(lst):
            out.append(_line("env", f"{aid}#{i}", aid, t.get("state"), t, t["sx"], t["sy"], t["sz"]))
    for tag, assets in dressing.items():
        for aid, lst in assets.items():
            for i, t in enumerate(lst):
                out.append(_line("dressing", f"{aid}#{tag}{i}", aid, tag, t, t["sx"], t["sy"], t["sz"]))
    for p in background:
        out.append(_line("bg", p["id"], p["asset"], p["state"], {**p["at"], "rotZ": p["rotZ"]}))
    return sorted(out)


KINDS = ("env", "dressing", "bg")


def _sha(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def compose(parts):
    """The digest of the three kinds' digests {kind: sha}."""
    return _sha("".join(f"{k} {parts[k]}\n" for k in KINDS))


def layout_digest(root):
    """{"sha256", "parts", "counts"} of the layout files under `root` (the bake's inputs)."""
    env = json.load(open(os.path.join(root, ENV_INSTANCES)))["assets"]
    dress = json.load(open(os.path.join(root, DRESSING_INSTANCES)))["byState"]
    bg = json.load(open(os.path.join(root, BACKGROUND)))["placements"]
    lines = layout_lines(env, dress, bg)
    by = {k: [s for s in lines if s.startswith(k + "|")] for k in KINDS}
    parts = {k: _sha("".join(s + "\n" for s in by[k])) for k in KINDS}
    return {"sha256": compose(parts), "parts": parts, "counts": {k: len(by[k]) for k in KINDS}}


if __name__ == "__main__":
    print(json.dumps(layout_digest(os.getcwd())))
