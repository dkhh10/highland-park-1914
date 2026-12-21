"""Slice 1 workers: near-camera skinned glbs, far-crowd meshes, vertex animation textures.

Run headless from the repository root (one Blender process, no rendering, no Cycles):

    blender -b --factory-startup -P world/blender/build_workers.py -- [--only b1]

Writes (raw glbs go to build/assets/char/ (build_paths.raw_glb), git-ignored; world/tools/pack_char.ts
packs them with Meshopt into the shipped assets/char/<id>.glb and sets bytes in the manifest)
  build/assets/char/char.worker.<body>.glb      skinned, 3 LODs, every clip (30 fps)
  build/assets/char/char.worker.<body>.far.glb  far-crowd mesh (= lod2 geometry, unskinned)
  assets/char/vat/char.worker.<body>.<set>.vat.bin   vertex animation texture per clip set (15 fps)
  assets/char/vat/char.worker.<body>.bones.bin       bone-matrix texture, all clips (15 fps)
  assets/char/char.worker.anim.json           clip catalogue + texture layout
  assets/char/char.worker.variants.json       worker-id -> appearance tables
and merges manifest entries into assets/manifest.json.

Deterministic: everything comes from char_rig / char_clips / char_style and, when present, the
MakeHuman CC0 base mesh and targets (char_mh.py, char_mh_build.py; fixed-seed AO rays).
"""

import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402

import build_paths  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_meshcheck as cmc  # noqa: E402
import char_rig as cr  # noqa: E402
import char_style as cs  # noqa: E402
import char_uv as cu  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(REPO, "assets", "char")
GEN = ("world/blender/build_workers.py (+ char_rig.py, char_clips.py, char_bake.py, char_style.py, "
       "char_mh.py, char_mh_build.py) + world/tools/pack_char.ts")
FPS_NEAR, FPS_FAR = 30, 15
RIGHTS = ("Body: MakeHuman base mesh hm08 and macro targets, CC0 1.0 (github.com/makehumancommunity/"
          "makehuman, makehuman/data; LICENSE.md sec. C; fetched 2026-12-09, see "
          "LICENSE.ASSETS.md in the MakeHuman data folder, build_paths.makehuman_dir()); MakeHuman code and rig not used. Skin weights, "
          "clothing, pieces and motion authored by script (no scans, no motion capture); no photograph or "
          "restricted source is embedded or used as texture input. Reference photos were looked at for "
          "clothing and posture only. Atlas textures (assets/char/tex) procedural, world/blender/gen_char_textures.py.")
PHOTOS = ["R001", "R002", "R003", "R004", "R053", "R054"]


# Named posture variants (QA round 05 item 6): every body also carries the other two posture
# variants (char_rig.VARIANTS: stance foot, stagger, lean, head set, hip) of these clip families
# as <clip>.<v>, so the runtime can pick a variant per worker or per station instead of per body
# (world/layout/crowd_stagger.json). All clips a man plays at his place on the line carry them,
# because the variants also hold the D015 depth/yaw stagger (char_rig.STAGGER_CLIPS).
VARIANT_CLIPS = cr.STAGGER_CLIPS


def far_fps(c):
    """Far-crowd sampling rate per clip: the slow standing clips (idle, wait: weight shifts, hands to
    the hips) at half rate; the runtime interpolates between rows and reads each clip's frame count
    (world/src/crowd.ts bodyRows), so the rate may differ per clip."""
    return FPS_FAR / 2 if c.set in ("idle", "wait") else FPS_FAR


def rel(p):
    return os.path.relpath(p, REPO)


def visible_tris(arr, pieces):
    keep = np.isin(arr["PIECE"], [cr.PC[p] for p in pieces])
    return int(keep[arr["F"]].all(axis=1).sum())


def max_visible(arr):
    best = 0
    # crowd r38: every outfit form (sleeves, belt) and the spectacles
    for o in cs.outfit_variants():
        for hw, _ in cs.HEADWEAR:
            pcs = ["body", "face_detail"] + o["pieces"] + ([hw] if hw != "none" else []) + ["moustache", "spectacles"]
            best = max(best, visible_tris(arr, pcs))
    return best


def require_makehuman():
    """D054 item 6: without the MakeHuman data the build used to fall back silently to the procedural
    bodies (char_rig.Body) and overwrite the shipped workers with them. Fail loudly instead; the
    procedural bodies are built only on explicit request (CHAR_PROCEDURAL=1, char_rig.mh_available)."""
    if os.environ.get("CHAR_PROCEDURAL"):
        print("build_workers: CHAR_PROCEDURAL is set: building the procedural bodies on request")
        return
    import char_mh
    if not char_mh.available():
        raise SystemExit("build_workers: MakeHuman base mesh not found (looked for base.obj in %s). Set "
                         "HP_MAKEHUMAN_DIR to the MakeHuman data folder (build_paths.makehuman_dir), or set "
                         "CHAR_PROCEDURAL=1 to build the procedural bodies on purpose." % char_mh.SRC)


def main():
    require_makehuman()
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    only = argv[argv.index("--only") + 1] if "--only" in argv else None
    os.makedirs(os.path.join(OUT, "vat"), exist_ok=True)
    ctx = cc.build_context()
    cc.make_clips(cr.Skeleton(cr.BODY_TYPES["b1"]), ctx)   # fills ctx heights[*].source_info
    style = cs.default_style()
    meta = {"schema": "char-anim/0.1", "generator": GEN, "fpsNear": FPS_NEAR, "fpsFar": FPS_FAR,
            "frame": "glTF: metres, +Y up, the worker faces +Z, his right hand is -X; line centre at "
                     "z = +standOff in front of him, material flows to his right (-X)",
            "joints": cr.BONE_ORDER, "regions": cr.REGIONS, "pieces": cr.PIECES,
            "standOffDefinition": cc.__doc__.split("Stand-off (definition proposed for docs/interfaces/world_scene.md): ")[1]
                                     .split("\n\n")[0].replace("\n", " "),
            "lineHeights": {k: {"rail_m": round(v["h"], 4), "standOff_m": round(v["so"], 4), "param": v["param"],
                                "standOffFrom": v["layout"], "partsSources": v.get("source_info")}
                            for k, v in ctx["heights"].items()},
            "clipVariants": ("bodies.<b>.clipVariants maps a clip name to its posture variants {v0, v1, v2: clip "
                             "name} for that body (the body's own variant, bodies.<b>.postureVariant, is the "
                             "unsuffixed clip). Proposed runtime rule: v = ['v0','v1','v2'][floor(u * 3)] with "
                             "u = fmix32(fnv1a32(workerId) ^ 0x7F4A7C15) / 2^32; play clipVariants[clip][v] when "
                             "the entry exists, else the clip itself"),
            "uvAtlas": {"attribute": "TEXCOORD_2 (three.js 'uv2')", "layout": cu.report(),
                        "textures": "assets/char/tex/tex.char.atlas.json",
                        "note": "one landmark-normalised atlas shared by all five bodies (char_uv.py); TEXCOORD_0 "
                                "(region, AO) and TEXCOORD_1 (vertex index, piece) are unchanged"},
            "clips": {}, "bodies": {}}
    entries = []
    import char_head as chd
    if chd.ON and os.environ.get("HP_CHAR_SKIN_TEX") != "0":
        # crowd r21 (D117 ruling 1a): the shared skin textures of the new head (char_head.py), baked once on the
        # reference body b1, which is the only body that carries the new head in this step
        chd.bake_textures()
    for bid in cs.BODY_IDS:
        if only and bid != only:
            continue
        t0 = time.time()
        bt = cr.BODY_TYPES[bid]
        sk = cr.Skeleton(bt)
        lods = [cr.body_arrays(sk, l) for l in (0, 1, 2)]
        # rest-pose sanity (long edges, cross-piece triangles, stray vertices): stop the build
        bad = []
        for l, a in enumerate(lods):
            p, st = cmc.check(a, l, bid)
            print("mesh check %s lod%d: %s" % (bid, l, st))
            bad += p
        if bad:
            raise SystemExit("mesh check failed:\n  " + "\n  ".join(bad))
        far = lods[2]
        solver = cr.Solver(sk)
        clips = cc.make_clips(sk, ctx)
        near_baked, far_baked = [], []
        for c in clips:
            ts, poses, vis, lean = cb.sample(sk, solver, c, FPS_NEAR)
            near_baked.append((c, ts, poses))
            if bid == "b1" or c.name not in meta["clips"]:
                meta["clips"][c.name] = {
                    "set": c.set, "duration_s": round(c.duration, 4), "loop": c.loop,
                    "nominal_s": round(c.nominal, 4), "line": c.line, "prop": c.prop,
                    "propVisible": cb.prop_ranges(ts, vis) if c.prop else [],
                    "rootSpeed_mps": round(c.root_speed, 4), "events": [[round(t, 3), e] for t, e in c.events],
                    "maxTrunkFlex_deg_b1": round(float(max(lean)), 1),
                    "flowDependent": bool(c.flow), "notes": c.notes}
            fts, fposes, _, _ = cb.sample(sk, solver, c, far_fps(c))
            far_baked.append((c, fts, fposes))
        base_var = cr.variant_name(sk)
        variant_map = {}
        for v in sorted(cr.VARIANTS):
            if v == base_var:
                continue
            sk.variant = v
            for c in cc.make_clips(sk, ctx):
                if not c.name.startswith(VARIANT_CLIPS) or c.posture is None or not cr.variant_applies(v, c.name):
                    continue
                base = c.name
                c.name = "%s.%s" % (base, v)
                clips.append(c)
                ts, poses, vis, lean = cb.sample(sk, solver, c, FPS_NEAR)
                near_baked.append((c, ts, poses))
                if c.name not in meta["clips"]:
                    meta["clips"][c.name] = dict(meta["clips"][base], variantOf=base, variant=v,
                                                 maxTrunkFlex_deg_b1=round(float(max(lean)), 1))
                fts, fposes, _, _ = cb.sample(sk, solver, c, far_fps(c))
                far_baked.append((c, fts, fposes))
                variant_map.setdefault(base, {base_var: base})[v] = c.name
            sk.variant = None
        aid = "char.worker." + bid
        extras = {"assetId": aid, "state": "AB", "bodyType": bid, "label": bt["label"], "stature_m": bt["H"],
                  "joints": cr.BONE_ORDER, "regions": cr.REGIONS, "pieces": cr.PIECES,
                  "clipCatalogue": "assets/char/char.worker.anim.json"}
        near_path = os.path.join(OUT, aid + ".glb")          # shipped (packed) path
        near_raw = build_paths.raw_glb(REPO, aid)
        os.makedirs(os.path.dirname(near_raw), exist_ok=True)
        nbytes = cb.write_near_glb(near_raw, aid, sk, lods, style, near_baked, extras)
        # far crowd: VAT per clip set + bone texture
        frames_all = {}
        for c, fts, fposes in far_baked:
            frames_all[c.name] = (c, fts, cb.vat_frames(sk, far, fposes), fposes)
        allp = np.concatenate([np.concatenate([p for p, n in fr]) for _, _, fr, _ in frames_all.values()])
        bmin = allp.min(axis=0) - 0.01
        bmax = allp.max(axis=0) + 0.01
        sets = {}
        for name, (c, fts, fr, _) in frames_all.items():
            sets.setdefault(c.set, []).append((name, c, fts, fr))
        vat_meta = {}
        vat_bytes = 0
        for sname, items in sets.items():
            rows, clipinfo, row = [], {}, 0
            for name, c, fts, fr in items:
                enc = cb.vat_encode(fr, bmin, bmax)
                rows.append(enc)
                clipinfo[name] = {"row": row, "frames": len(fts), "duration_s": round(c.duration, 4), "loop": c.loop}
                row += len(fts)
            data = np.concatenate(rows).astype("<u2")
            path = os.path.join(OUT, "vat", "%s.%s.vat.bin" % (aid, sname))
            data.tofile(path)
            vat_bytes += os.path.getsize(path)
            vat_meta[sname] = {"file": rel(path), "width": int(data.shape[1]), "height": int(data.shape[0]),
                               "clips": clipinfo, "bytes": os.path.getsize(path)}
        brows, binfo, row = [], {}, 0
        for name, (c, fts, fr, fposes) in frames_all.items():
            br = cb.bone_rows(sk, fposes)
            brows.append(br)
            binfo[name] = {"row": row, "frames": len(fts), "fps": far_fps(c)}
            row += len(fts)
        bdata = np.concatenate(brows).astype("<f2")
        bpath = os.path.join(OUT, "vat", "%s.bones.bin" % aid)
        bdata.tofile(bpath)
        far_id = aid + ".far"
        far_path = os.path.join(OUT, far_id + ".glb")
        fbytes = cb.write_far_glb(build_paths.raw_glb(REPO, far_id), far_id, far, style,
                                  {"assetId": far_id, "state": "AB", "bodyType": bid,
                                   "vat": "assets/char/char.worker.anim.json#bodies.%s.vat" % bid})
        meta["bodies"][bid] = {
            "label": bt["label"], "stature_m": bt["H"], "near": rel(near_path), "far": rel(far_path),
            "postureVariant": base_var,
            "clipVariants": {k: dict(sorted(m.items())) for k, m in sorted(variant_map.items())},
            "farVertices": int(len(far["V"])), "farTriangles": int(len(far["F"])),
            "vat": {"encoding": "RGBA16UI little-endian, row = frame, column = vertex index (TEXCOORD_1.x); "
                                "RGB = position quantised to [bboxMin, bboxMax] (glTF frame, metres), "
                                "A = octahedral normal, x in the low byte, y in the high byte",
                    "bboxMin": [round(float(x), 5) for x in bmin], "bboxMax": [round(float(x), 5) for x in bmax],
                    "fps": FPS_FAR, "sets": vat_meta},
            "bones": {"file": rel(bpath), "encoding": "RGBA16F little-endian, row = frame, 3 texels per joint "
                                                      "(rows 0-2 of the 3x4 skinning matrix pose*inverse(bind), glTF frame), "
                                                      "the first 'joints' (count) entries of the catalogue's 'joints' "
                                                      "order only (fingers, thumbs and toes are near-rig only; the lod2 "
                                                      "mesh is skinned to these joints alone); frame rate per clip "
                                                      "(clips.*.fps; idle and wait at half rate), frames span the clip "
                                                      "duration, interpolate between rows; use with the skinned lod2 mesh",
                      "joints": cr.FAR_JOINTS,
                      "width": int(bdata.shape[1]), "height": int(bdata.shape[0]), "fps": FPS_FAR, "clips": binfo,
                      "bytes": os.path.getsize(bpath)}}
        tris = [int(len(a["F"])) for a in lods]
        common = {"textures": [], "state": "AB", "sources": [], "photoRefs": PHOTOS, "rights": RIGHTS,
                  "generator": GEN, "compression": "pending: run world/tools/pack_char.ts",
                  "materials": "one material mat.char.worker; colours per region from the outfit palette "
                               "(assets/char/char.worker.variants.json), COLOR_0 holds a default outfit"}
        entries.append(dict(common, id=aid, file=rel(near_path), **{"class": "char"},
                            bbox_m=_bbox(lods[0]), triangles=tris,
                            trianglesVisibleMax=[max_visible(a) for a in lods],
                            bytes=nbytes, bytesRaw=nbytes, skinned=True, joints=len(cr.BONE_ORDER),
                            clips=[c.name for c in clips],
                            notes="Near-camera worker, body type %s (%s, stature %.2f m). Triangle counts include every "
                                  "optional clothing piece; trianglesVisibleMax is the largest outfit actually shown. "
                                  "Hide pieces by TEXCOORD_1.y (see variants file). Prop joint '%s/prop' carries the "
                                  "tool or held part." % (bid, bt["label"], bt["H"], aid)))
        entries.append(dict(common, id=far_id, file=rel(far_path), **{"class": "char"},
                            bbox_m=_bbox(far), triangles=[len(far["F"])] * 3,
                            trianglesVisibleMax=[max_visible(far)] * 3, bytes=fbytes, bytesRaw=fbytes,
                            vatFiles=[v["file"] for v in vat_meta.values()], vatBytes=vat_bytes,
                            boneTexture=rel(bpath), boneTextureBytes=os.path.getsize(bpath),
                            notes="Far-crowd worker (instanced, vertex animation textures per clip set). One mesh, all "
                                  "LOD slots identical; drawn only beyond the near radius."))
        print("built %s: near %d B tris %s, far %d tris, VAT %d B, bones %d B, %.1f s" %
              (bid, nbytes, tris, len(far["F"]), vat_bytes, os.path.getsize(bpath), time.time() - t0))
    if not only:
        with open(os.path.join(OUT, "char.worker.anim.json"), "w") as f:
            json.dump(meta, f, indent=1)
            f.write("\n")
        with open(os.path.join(OUT, "char.worker.variants.json"), "w") as f:
            json.dump(dict(schema="char-variants/0.1", generator="world/blender/char_style.py",
                           reference="world/src/workerVariant.ts implements decode(); keep both in step",
                           regions=cr.REGIONS, pieces=cr.PIECES,
                           shader=("region = floor(TEXCOORD_0.x * 16); piece = TEXCOORD_1.y; a vertex whose piece "
                                   "bit is not set in the worker's piece mask is moved outside the clip volume "
                                   "(all its triangles are culled). Colours are sRGB hex; convert to linear."),
                           **cs.tables()), f, indent=1)
            f.write("\n")
    mpath = os.path.join(REPO, "assets", "manifest.json")
    man = json.load(open(mpath))
    byid = {a["id"]: a for a in man["assets"]}
    for e in entries:
        byid[e["id"]] = e
    man["assets"] = sorted(byid.values(), key=lambda a: a["id"])
    with open(mpath, "w") as f:
        json.dump(man, f, indent=2)
        f.write("\n")


def _bbox(arr):
    P = cb.to_gltf_v(arr["V"])
    return {"min": [round(float(x), 4) for x in P.min(axis=0)], "max": [round(float(x), 4) for x in P.max(axis=0)]}


if __name__ == "__main__":
    main()
