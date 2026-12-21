"""
Slice 2 lighting (light-johnr): bake of the John R Final Assembly room, State B (April 1914), with
the same system as the magneto shop (world/blender/light_pass.py): a planar floor lightmap, the
shell atlas (TEXCOORD_1 of env.bldg.johnR_fa.shell), a per-instance atlas (lightmapST) for the
columns, east-wall bays, sash, platforms and the street/roof exterior, and an ambient-cube probe
grid. Settings: world/lighting/johnr_fa.json. Geometry: the SHIPPED .glb files (decoded by
world/tools/prep_johnr_bake.ts into build/light_johnr/glb), placed by world/src/johnR.ts and the
line hardware of world/src/chassisLayout.ts roomHardware (occluders, probe-lit at run time).

One bake part per Blender process (memory), run by world/blender/bake_johnr.sh:
    blender -b --factory-startup --python-exit-code 1 -P world/blender/light_johnr.py -- --part floor|shell|inst|probes
    <blender python> world/blender/light_johnr.py --finalize      (no Blender scene: merges, encodes, hashes)

Reuses light_pass.py's helpers (sky, Cycles settings, glass, bake, image io, probe mesh, validity,
rgb9e5): that file's main() is not guarded, so its source is executed without its last line.
Materials in the bake are the runtime albedo means of the library slots (texture mean x cavity),
flat: the bake carries irradiance (white Lambertian), the albedo only sets the bounce.
"""
import json
import math
import os
import sys
import time

ROOT = os.getcwd()
FINALIZE = "--finalize" in sys.argv
CFG = json.load(open(os.path.join(ROOT, "world/lighting/johnr_fa.json")))
BS = CFG["bakeSettings"]
BUILD = os.path.join(ROOT, "build/light_johnr")
OUT = os.path.join(ROOT, "assets/light")
NAME = "johnr_fa"
FT = 0.3048
T0 = time.time()


def log(*a):
    print(f"[johnr {time.time() - T0:7.1f}s]", *a, flush=True)


# ------------------------------------------------------------------ floor mask (numpy only)
def floor_mask(scene):
    """Plan mask R oil, G wear, B litter over the floor atlas rect (row 0 = south), from the
    line footprint (derived line axes, rails' south end) and johnr_fa.json floorMask.pattern."""
    import numpy as np
    fl = BS["atlases"]["floor"]
    W, H = fl["px"]
    X0, X1 = fl["X_ft"]
    Y0, Y1 = fl["Y_ft"]
    P = CFG["floorMask"]["pattern"]
    d = scene["derived"]
    X = X0 + (np.arange(W) + 0.5) / W * (X1 - X0)
    Y = Y0 + (np.arange(H) + 0.5) / H * (Y1 - Y0)
    XX, YY = np.meshgrid(X, Y)
    rails = [h for k, v in scene["hardware"].items() if k.startswith("mach.chassis.rail_bay") for h in v]
    yEnd = max(h["Y"] for h in rails) + 4.0
    south = d["southEndY"]

    def band(dist, half, soft):
        return np.clip(1 - (np.abs(dist) - half) / soft, 0, 1)

    def along(y, a, b, soft=4.0):
        return np.clip((y - a) / soft + 0.5, 0, 1) * np.clip((b - y) / soft + 0.5, 0, 1)

    rng = np.random.default_rng(P["mottle"]["seed"])
    # value noise at scale_ft, bilinear
    sc = P["mottle"]["scale_ft"]
    gx, gy = int((X1 - X0) / sc) + 3, int((Y1 - Y0) / sc) + 3
    g = rng.random((gy, gx))
    fx, fy = (XX - X0) / sc, (YY - Y0) / sc
    ix, iy = np.floor(fx).astype(int), np.floor(fy).astype(int)
    tx, ty = fx - ix, fy - iy
    tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
    noise = (g[iy, ix] * (1 - tx) * (1 - ty) + g[iy, ix + 1] * tx * (1 - ty) + g[iy + 1, ix] * (1 - tx) * ty + g[iy + 1, ix + 1] * tx * ty)
    mott = 1 + (noise - 0.5) * 2 * P["mottle"]["amplitude"]
    oil = np.zeros_like(XX)
    wear = np.zeros_like(XX)
    lit = np.zeros_like(XX)
    lo, mo, so, aw, lt = P["lineOil"], P["motorOil"], P["starterOil"], P["aisleWear"], P["litter"]
    for x in d["lineX"]:
        dx = XX - x
        a = along(YY, south + lo["fromS_ft"], yEnd)
        oil = np.maximum(oil, band(dx, lo["halfWidth_ft"], lo["soft_ft"]) * a * (lo["oil"] + mo["oil"] * along(YY, south + mo["fromS_ft"], yEnd, 12.0)))
        s0, s1 = so["s_ft"]
        oil = np.maximum(oil, band(dx, so["halfWidth_ft"], lo["soft_ft"]) * along(YY, south + s0, south + s1, 6.0) * so["oil"])
        lane = np.clip((np.abs(dx) - aw["from_ft"]) / aw["soft_ft"] + 0.5, 0, 1) * np.clip((aw["to_ft"] - np.abs(dx)) / aw["soft_ft"] + 0.5, 0, 1)
        wear = np.maximum(wear, lane * a * aw["wear"])
        lit = np.maximum(lit, band(dx, lt["halfWidth_ft"], 2.0) * a * lt["line"])
    # cross lanes at the supply platforms (plant.json finalAssembly.platforms s ranges)
    pl = scene.get("platformsS") or []
    cw = P["crossWear"]
    for s in pl:
        wear = np.maximum(wear, band(YY - (south + s), cw["halfWidth_ft"], 2.0) * cw["wear"] * (XX < d["eastWallInner"] - 1))
    inside = (XX >= d["westWallInner"]) & (XX <= d["eastWallInner"]) & (YY >= d["builtExtent"]["Y"][0]) & (YY <= d["builtExtent"]["Y"][1])
    R = np.clip(oil * mott, 0, 1) * inside
    G = np.clip(wear * (2 - mott), 0, 1) * inside
    B = np.clip(lit * mott, 0, 1) * inside
    return np.stack([R, G, B], -1).astype(np.float32)


def mask_pixels(mask):
    """The mask as the shipped file holds it: uint8 RGB, rows north-up (row 0 = north), as write_mask_png writes it."""
    import numpy as np
    return np.ascontiguousarray(np.round(np.clip(mask, 0, 1) * 255).astype(np.uint8)[::-1])


def mask_input(mask):
    """Light pass 46: the floor mask is a bake input of every part (its mean oil sets the floor albedo in the bounce),
    so each part records the SHA-256 of the mask pixels it was baked with (finalize: floorMask.bakedWith[part]; the
    runtime and world/tools/check_bake_inputs.ts compare it with the shipped mask, world/src/lit/bakeCheck.ts)."""
    import hashlib
    px = mask_pixels(mask)
    return {"pixelSha256": hashlib.sha256(px.tobytes()).hexdigest(), "px": [int(px.shape[1]), int(px.shape[0])]}


def write_mask_png(mask, path):
    """Rows north-up in the file (the runtime decodes the planar maps with a vertical flip)."""
    import numpy as np
    a = np.round(np.clip(mask, 0, 1) * 255) / 255          # row 0 = south
    LP["save_np"](a.astype(np.float32), path, "PNG", bottom_up=True)   # file rows north-up


# ------------------------------------------------------------------ finalize (no Blender scene)
def sha(path):
    import hashlib
    h = hashlib.sha256()
    with open(path, "rb") as f:
        h.update(f.read())
    return h.hexdigest()


def peak_gb(part):
    """Peak memory footprint (GB) from /usr/bin/time -l (bake_johnr.sh)."""
    p = os.path.join(BUILD, f"time_{part}.txt")
    out = {}
    if not os.path.exists(p):
        return out
    for line in open(p):
        t = line.strip().split()
        if line.strip().endswith("maximum resident set size"):
            out["rss"] = round(int(t[0]) / 1e9, 2)
        if line.strip().endswith("peak memory footprint"):
            out["footprint"] = round(int(t[0]) / 1e9, 2)
        if line.strip().endswith("real"):
            out["wall_s"] = float(t[0])
    return out


def bake_settings_record(o):
    """bakeSettings without prose keys (same rule as world/src/lit/bakeCheck.ts bakeSettingsRecord)."""
    import re
    if isinstance(o, dict):
        return {k: bake_settings_record(v) for k, v in o.items() if not re.search(r"(_why\w*|_src\w*|_withdrawn\w*|^note)$", k)}
    if isinstance(o, list):
        return [bake_settings_record(v) for v in o]
    return o


def finalize():
    import numpy as np
    from PIL import Image
    meta = {
        "schema": "lightmap/0.1",
        "room": "johnR",
        "bake": {**CFG["bake"], "skyModel": json.load(open(os.path.join(ROOT, "world/lighting/shop_se.json")))["bakes"][0]["sky"]},
        "generator": "world/blender/light_johnr.py --part <part> (one Blender process per part, world/blender/bake_johnr.sh) + light_johnr.py --finalize",
        "encoding": {"rgb": "stored = (L / range)^(1/2.2); L = outgoing radiance of a white Lambertian surface (E/pi) relative to overcast zenith radiance 1.0 (as shop_se.lightmap.json)",
                     "alpha": f"baked ambient occlusion, distance {BS['aoDistance_m']} m (1 = open)"},
        "atlases": {}, "instances": {}, "assets": {}, "timings_s": {}, "peakMemory_GB": {},
    }
    scene = json.load(open(os.path.join(BUILD, "scene.json")))
    for part in ("floor", "shell", "inst", "probes"):
        fp = os.path.join(BUILD, f"part_{part}.json")
        if not os.path.exists(fp):
            raise SystemExit(f"{fp} missing: bake part {part} first")
        frag = json.load(open(fp))
        meta["timings_s"][part] = frag.get("bake_s")
        if "floorMaskInput" in frag:      # light pass 46: the mask each part was baked with
            meta.setdefault("floorMask", {}).setdefault("bakedWith", {})[part] = frag["floorMaskInput"]["pixelSha256"]
        pk = peak_gb(part)
        if pk:
            meta["peakMemory_GB"][part] = pk
        if part in ("floor", "shell", "inst"):
            a = frag["atlas"]
            png = os.path.join(BUILD, f"{NAME}.{part}.lm.png")
            dst = os.path.join(ROOT, a["file"])
            Image.open(png).convert("RGBA").save(dst, "WEBP", lossless=True, quality=50, method=4, exact=True)
            a["bytes"] = os.path.getsize(dst)
            a["sha256"] = sha(dst)
            a["encoding"] = "lossless webp, method 4, exact (as shop_se's shell and inst atlases, light pass 7d)"
            # no low-resolution first-view copies: the room streams in on demand and its atlases are small
            meta["atlases"][part] = a
            if part == "floor":
                mp = os.path.join(BUILD, f"{NAME}.floor_mask.png")
                md = os.path.join(ROOT, f"assets/light/{NAME}.floor_mask.webp")
                arr = np.asarray(Image.open(mp).convert("RGB"))
                Image.fromarray(arr).save(md, "WEBP", lossless=True, exact=True, quality=100, method=6)
                assert (np.asarray(Image.open(md).convert("RGB")) == arr).all(), "floor mask webp is not lossless"
                meta["floorMask"] = {**meta.get("floorMask", {}), "file": f"assets/light/{NAME}.floor_mask.webp", "px": list(arr.shape[1::-1]), "planar": a["planar"],
                                     "channels": CFG["floorMask"]["channels"], "bytes": os.path.getsize(md),
                                     "encoding": "lossless webp; rows north-up (decode with a vertical flip, as the floor atlas)",
                                     "generator": "light_johnr.py floor_mask from world/lighting/johnr_fa.json floorMask.pattern",
                                     # light pass 46: the file and its pixels, against which bakedWith is checked
                                     "sha256": sha(md), "pixelSha256": __import__("hashlib").sha256(np.ascontiguousarray(arr).tobytes()).hexdigest()}
            if part == "inst":
                meta["instances"] = frag["instances"]
                meta["instanceOrder"] = "index i = i-th entry of expandJohnRInstances(plant, [chassis_B]).assets[assetId] (world/src/johnR.ts)"
        if part == "probes":
            meta["probes"] = frag["probes"]
            meta["keyLight"] = frag["keyLight"]
    for aid, rec in scene["assets"].items():
        if aid in scene["fabric"]:
            meta["assets"][aid] = {"file": rec["file"], "sha256": rec["sha256"]}
    meta["hardwareInBake"] = {"assets": sorted(scene["hardware"]), "role": "occluders and reflectors (flat albedo); drawn probe-lit at run time",
                              "sha256": {k: scene["assets"][k]["sha256"] for k in sorted(scene["hardware"]) if k in scene["assets"]}}
    # light-rebake53 (coordinator ruling 3): the bake settings it was baked with (johnr_fa.json bakeSettings without its
    # prose: keys ending in _why, _src..., _withdrawn..., note), so world/tools/check_bake_inputs.ts can see a changed
    # setting such as aoDistance_m. Recorded at finalize, which bake_johnr.sh runs straight after the parts.
    meta["bakeSettings"] = bake_settings_record(BS)
    # light-glazing55 (D238 addendum): the material inputs the parts read (library.json without prose, gen_textures.py),
    # written by bake_johnr.sh before the parts (check_bake_inputs.ts --material-digest); without it no record
    mi = os.path.join(BUILD, "material_inputs.json")
    if os.path.exists(mi):
        meta["materialInputs"] = {**json.load(open(mi)), "rule": "check_bake_inputs.ts materialDigestOf, as bake_johnr.sh read them"}
    else:
        meta.pop("materialInputs", None)
        log("WARNING: build/light_johnr/material_inputs.json missing: no materialInputs record (check_bake_inputs reports John R stale)")
    json.dump(meta, open(os.path.join(OUT, f"{NAME}.lightmap.json"), "w"), indent=1)
    log("wrote", os.path.join(OUT, f"{NAME}.lightmap.json"))


if FINALIZE:
    finalize()
    sys.exit(0)

# ====================================================================== Blender part
import bmesh  # noqa: E402
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
PART = ARGS[ARGS.index("--part") + 1] if "--part" in ARGS else None
assert PART in ("floor", "shell", "inst", "probes"), f"--part floor|shell|inst|probes, got {PART}"

# light_pass.py's helpers, executed without its trailing main() and with no arguments
_lp_path = os.path.join(ROOT, "world/blender/light_pass.py")
_src = open(_lp_path).read().rstrip()
assert _src.endswith("\nmain()"), "light_pass.py no longer ends with main(): update the import in light_johnr.py"
_saved = sys.argv
sys.argv = [_saved[0]]
LP = {"__name__": "light_pass_lib", "__file__": _lp_path}
exec(compile(_src[: -len("main()")], _lp_path, "exec"), LP)
sys.argv = _saved
LP["PART"] = f"johnr.{PART}"          # setup_cycles: tiled bake
LP["log"] = log

SCENE = json.load(open(os.path.join(BUILD, "scene.json")))
LIB = json.load(open(os.path.join(ROOT, "world/materials/library.json")))
SLOTS = {s["id"]: s for s in LIB["slots"]}
FACTOR = {s["id"]: s for s in LIB["factorOnly"]}
ALIAS = LIB["aliases"]


# ------------------------------------------------------------------ materials: flat runtime albedo means
_means = {}


def slot_mean(slot_id):
    """Runtime albedo mean of a slot: shipped albedo texture (linear) x cavity (0.5 + 0.5 ORM.r)."""
    if slot_id not in _means:
        a = LP["load_np"](os.path.join(ROOT, f"assets/tex/{slot_id}.albedo.webp"))[..., :3].astype(np.float64)
        lin = np.where(a > 0.04045, ((a + 0.055) / 1.055) ** 2.4, a / 12.92)
        o = LP["load_np"](os.path.join(ROOT, f"assets/tex/{slot_id}.orm.webp"))[..., :3].astype(np.float64)
        _means[slot_id] = tuple(float(v) for v in (lin * (0.5 + 0.5 * o[..., :1])).reshape(-1, 3).mean(0))
        log(f"albedo mean {slot_id}: {np.round(_means[slot_id], 4)}")
    return _means[slot_id]


def glass_png():
    """light_pass.build_glass reads build/tex/<slot>.albedo.png (gen_textures.py); on a fresh tree the
    shipped webp is decoded to it (same texture, at its shipped size)."""
    p = os.path.join(ROOT, "build/tex/mat.env.glass_window.albedo.png")
    if not os.path.exists(p):
        LP["save_np"](LP["load_np"](os.path.join(ROOT, "assets/tex/mat.env.glass_window.albedo.webp")), p, "PNG")
    return p


def flat(mat, rgb, rough=0.8):
    nb = LP["NB"](mat)
    out = nb.n("ShaderNodeOutputMaterial")
    b = nb.n("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rough
    nb.link(b.outputs[0], out.inputs["Surface"])


FLOOR_FACTOR = [1.0]   # area mean of the floor mask's darkening (set in main)


def bind_bake_materials():
    unknown = set()
    for m in list(bpy.data.materials):
        nm = LP["base_name"](m.name)
        if nm == "mat.johnr.floor":
            flat(m, tuple(c * FLOOR_FACTOR[0] for c in slot_mean("mat.env.concrete")), 0.9)
        elif nm in SLOTS:
            if SLOTS[nm].get("recipe") == "glassWired":
                glass_png()
                LP["build_glass"](m, nm)
            else:
                flat(m, slot_mean(nm))
        elif nm in ALIAS:
            a = ALIAS[nm]
            t = a.get("tint", [1, 1, 1])
            flat(m, tuple(c * k for c, k in zip(slot_mean(a["slot"]), t)))
        elif nm in FACTOR:
            LP["build_factor"](m, FACTOR[nm])
        elif nm.startswith("mat.probe") or nm.startswith("mat.lineao"):
            continue
        else:
            unknown.add(nm)
            flat(m, (0.1, 0.1, 0.1))
    log(f"bake materials bound (flat runtime means); unknown names as 0.1 grey: {sorted(unknown)}")
    return sorted(unknown)


# ------------------------------------------------------------------ scene
def import_asset(aid):
    """The decoded shipped .glb; lod0 pieces (and level-free child parts) joined into one mesh in
    the asset's frame (Blender z-up, metres). Returns the mesh data, not linked to the scene."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=SCENE["assets"][aid]["decoded"])
    new = [o for o in bpy.data.objects if o not in before]

    def level_of(o):
        p = o
        while p is not None:
            n = p.name
            if "_pick" in n:
                return 9          # pick proxies (mat.pick) are not drawn
            for k in (1, 2):
                if f"_lod{k}" in n:
                    return k
            p = p.parent
        return 0
    meshes = [o for o in new if o.type == "MESH" and level_of(o) == 0]
    assert meshes, f"{aid}: no lod0 mesh"
    bm = bmesh.new()
    mats, uvn = [], None
    me_out = bpy.data.meshes.new(f"src.{aid}")
    for o in meshes:
        me = o.data.copy()
        me.transform(o.matrix_world)
        if o.matrix_world.determinant() < 0:
            me.flip_normals()
        # material indices into the joined list
        remap = []
        for ms in me.materials:
            if ms not in mats:
                mats.append(ms)
            remap.append(mats.index(ms))
        tmp = bmesh.new()
        tmp.from_mesh(me)
        for f in tmp.faces:
            f.material_index = remap[f.material_index] if remap else 0
        tmp.to_mesh(me)
        tmp.free()
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    bm.to_mesh(me_out)
    bm.free()
    for m in mats:
        me_out.materials.append(m)
    for o in new:
        bpy.data.objects.remove(o, do_unlink=True)
    return me_out


def place_obj(name, me, t, coll):
    o = bpy.data.objects.new(name, me)
    o.location = (t["X"] * FT, t["Y"] * FT, t.get("Z", 0) * FT)
    o.rotation_euler = (0, 0, math.radians(t.get("rotZ", 0)))
    o.scale = (t.get("sx", 1), t.get("sy", 1), t.get("sz", 1))
    coll.objects.link(o)
    return o


def split_shell(me):
    """Shell -> floor faces (planar UV 'LMAtlas' over the floor rect, material mat.johnr.floor) and
    the rest (TEXCOORD_1 as 'LMAtlas')."""
    fl = BS["atlases"]["floor"]
    X0, Y0 = fl["X_ft"][0], fl["Y_ft"][0]
    Wf, Hf = fl["X_ft"][1] - X0, fl["Y_ft"][1] - Y0
    out = {}
    floor_mat = bpy.data.materials.new("mat.johnr.floor")
    for part in ("floor", "rest"):
        m2 = me.copy()
        bm = bmesh.new()
        bm.from_mesh(m2)
        kill = [f for f in bm.faces if (f.normal.z > 0.99 and abs(f.calc_center_median().z) < 0.01) != (part == "floor")]
        bmesh.ops.delete(bm, geom=kill, context="FACES")
        uv2 = bm.loops.layers.uv[1] if len(bm.loops.layers.uv) > 1 else None
        la = bm.loops.layers.uv.new("LMAtlas")
        for f in bm.faces:
            for lp in f.loops:
                if part == "floor":
                    co = lp.vert.co
                    lp[la].uv = ((co.x / FT - X0) / Wf, (co.y / FT - Y0) / Hf)
                else:
                    lp[la].uv = lp[uv2].uv
        if part == "floor":
            for f in bm.faces:
                f.material_index = 0
        bm.to_mesh(m2)
        bm.free()
        if part == "floor":
            m2.materials.clear()
            m2.materials.append(floor_mat)
        m2.uv_layers.active = m2.uv_layers["LMAtlas"]
        out[part] = m2
    return out


def pack(sizes, W, H, pad):
    """Shelf packing, largest first (light_pass.pack_atlas, which raises on overflow)."""
    return LP["pack_atlas"](sizes, W, H, pad)


def rect_size(aid, t):
    ia = BS["atlases"]["inst"]
    s = ia["texelsPerInstance"][aid]
    d = SCENE["derived"]
    if "sash" in aid and t.get("Z", 0) < d["floorToFloor"] and d["builtExtent"]["Y"][0] <= t["Y"] <= d["builtExtent"]["Y"][1] + 20:
        s = ia["groundSashInRoom"]
    return s


def main():
    t0 = time.time()
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    coll = bpy.context.scene.collection
    src = {aid: import_asset(aid) for aid in SCENE["assets"]}
    log(f"imported {len(src)} assets")
    mask = floor_mask(SCENE)
    # bounce albedo of the floor: the runtime's oil darkening (grimeModel.floorMask oilDarken 0.5 x
    # (1 - mean of the oil tint 0.25/0.22/0.2) = 0.385, rounded 0.375) averaged over the floor rect
    oil = mask[..., 0]
    FLOOR_FACTOR[0] = float((1 - 0.375 * oil).mean())
    if PART == "floor":
        write_mask_png(mask, os.path.join(BUILD, f"{NAME}.floor_mask.png"))
    shell = split_shell(src["env.bldg.johnR_fa.shell"])
    unique = {"env.bldg.johnR_fa.shell", "env.bldg.johnR.exterior", "env.johnR.platforms_B", "env.bldg.johnR_fa.shafts"}
    W, H = BS["atlases"]["inst"]["px"]
    inst_assets = [a for a in BS["atlases"]["inst"]["texelsPerInstance"]]
    sizes = {a: [rect_size(a, t) for t in SCENE["fabric"][a]] for a in inst_assets}
    rects = pack(sizes, W, H, BS["atlases"]["inst"]["padding_px"])
    targets, st_gltf = [], {}
    for aid, lst in SCENE["fabric"].items():
        if aid == "env.bldg.johnR_fa.shell":
            continue
        st_gltf[aid] = []
        for i, t in enumerate(lst):
            x, y, s = rects[aid][i]
            su, sv, ou, ov = s / W, s / H, x / W, y / H
            st_gltf[aid].append([round(su, 7), round(sv, 7), round(ou, 7), round(1 - sv - ov, 7)])
            if PART == "inst":
                me = src[aid].copy()
                uv = np.empty(len(me.loops) * 2, np.float32)
                me.uv_layers[1].data.foreach_get("uv", uv)
                uv = uv.reshape(-1, 2) * (su, sv) + (ou, ov)
                la = me.uv_layers.new(name="LMAtlas")
                la.data.foreach_set("uv", uv.ravel())
                me.uv_layers.active = la
                targets.append(place_obj(f"bake.{aid}#{i}", me, t, coll))
            else:
                place_obj(f"{aid}#{i}", src[aid], t, coll)
    o_floor = place_obj("bake.shell.floor", shell["floor"], {"X": 0, "Y": 0}, coll)
    o_rest = place_obj("bake.shell.rest", shell["rest"], {"X": 0, "Y": 0}, coll)
    n = 0
    for aid, lst in SCENE["hardware"].items():
        for i, t in enumerate(lst):
            place_obj(f"{aid}#{i}", src[aid], t, coll)
            n += 1
    log(f"scene: {sum(len(v) for v in SCENE['fabric'].values())} fabric instances, {n} hardware occluders; floor factor {FLOOR_FACTOR[0]:.3f}")
    unknown = bind_bake_materials()
    LP["setup_sky"]()
    bpy.context.scene.world.light_settings.distance = BS["aoDistance_m"]
    S = BS["samples"]
    LP["setup_cycles"](S["instances"])
    # Every texel takes the full sample count: with adaptive sampling (Cycles' default, threshold
    # 0.01 relative) the dark west half of the room stopped early and kept its grain (first bake:
    # 1024 spp took 1.5 x the time of 128 spp on the floor, the grain unchanged)
    bpy.context.scene.cycles.use_adaptive_sampling = False
    log(f"adaptive sampling off; samples per part {S}")
    bpy.context.view_layer.update()
    LP["log_mem"]("scene built")
    frag = {"part": PART, "unknownMaterials": unknown, "floorMaskInput": mask_input(mask)}
    t = time.time()
    if PART in ("floor", "shell", "inst"):
        if PART == "floor":
            objs, (Wb, Hb), spp = [o_floor], BS["atlases"]["floor"]["px"], S["floor"]
        elif PART == "shell":
            objs, (Wb, Hb), spp = [o_rest], BS["atlases"]["shell"]["px"], S["shell"]
        else:
            objs, (Wb, Hb), spp = targets, (W, H), S["instances"]
        res = LP["bake_group"](f"johnr.{PART}", objs, Wb, Hb, spp)
        rng_, stats = encode(PART, res)
        a = {"file": f"assets/light/{NAME}.{PART}.lm.webp", "px": [Wb, Hb], "range": round(rng_, 6), "stats": stats, "samples": spp}
        if PART == "floor":
            fl = BS["atlases"]["floor"]
            a["planar"] = {"X0_ft": fl["X_ft"][0], "Y0_ft": fl["Y_ft"][0], "W_ft": fl["X_ft"][1] - fl["X_ft"][0], "H_ft": fl["Y_ft"][1] - fl["Y_ft"][0],
                           "uv": "u = (X - X0) / W, v = (Y - Y0) / H, texture decoded with a vertical flip (rows north-up); applies to the shell's floor faces at floor level"}
            a["texelDensity_pxPerFt"] = fl["pxPerFt"]
        if PART == "shell":
            a["asset"] = "env.bldg.johnR_fa.shell"
            a["uv"] = "TEXCOORD_1 of the shell, flipY = false; non-floor faces only"
        if PART == "inst":
            a["uv"] = "per instance: uvAtlas = TEXCOORD_1 * lightmapST.xy + lightmapST.zw (glTF UV convention, flipY = false)"
            frag["instances"] = {k: {"atlas": "inst", "count": len(v), "lightmapST": v} for k, v in st_gltf.items()}
        frag["atlas"] = a
    else:
        frag.update(bake_probes(coll))
    frag["bake_s"] = round(time.time() - t, 1)
    frag["total_s"] = round(time.time() - t0, 1)
    LP["log_mem"](f"part {PART} end")
    json.dump(frag, open(os.path.join(BUILD, f"part_{PART}.json"), "w"), separators=(",", ":"))
    log(f"bake part {PART} done in {frag['bake_s']} s")


def encode(name, res):
    """As light_pass.encode_lightmap (coverage-normalised blur, 4-texel dilation, range = 1.1 x the
    99.9th percentile), written as a lossless png to build/light_johnr (finalize writes the webp)."""
    d, ao = res["DIFFUSE"], res["AO"]
    cov = d[..., 3] > 0.5
    rgb = LP["denoise_and_dilate"](d[..., :3], cov)
    aoc = LP["denoise_and_dilate"](ao[..., :1], ao[..., 3] > 0.5)[..., 0]
    vals = rgb[cov].max(axis=1) if cov.any() else np.array([1.0])
    rng_ = float(np.percentile(vals, 99.9) * 1.1) if vals.size else 1.0
    enc = np.clip(rgb / rng_, 0, 1) ** (1 / 2.2)
    img = np.concatenate([enc, np.clip(aoc, 0, 1)[..., None]], -1)
    img[~cov & ~(np.abs(rgb).sum(-1) > 0)] = 0
    LP["save_np"](np.concatenate([rgb, aoc[..., None]], -1), os.path.join(BUILD, f"{NAME}.{name}.lm.exr"), "OPEN_EXR", bottom_up=True)
    LP["save_np"](img, os.path.join(BUILD, f"{NAME}.{name}.lm.png"), "PNG", bottom_up=True)
    stats = {"coverage": float(cov.mean()), "range": rng_, "meanEncoded": float(enc[cov].mean()) if cov.any() else 0,
             "meanL": float((rgb[cov] @ np.array([0.2126, 0.7152, 0.0722])).mean()) if cov.any() else 0}
    log(f"lightmap {name}: {stats}")
    return rng_, stats


def bake_probes(coll):
    P = BS["probes"]
    xs = np.arange(P["X_ft"][0], P["X_ft"][1] + 1e-6, P["step_ft"])
    ys = np.arange(P["Y_ft"][0], P["Y_ft"][1] + 1e-6, P["step_ft"])
    zs = P["Z_ft"]
    pts = [(float(x), float(y), float(z)) for z in zs for y in ys for x in xs]
    nx, ny, nz = len(xs), len(ys), len(zs)
    box = ((xs[0] * FT, ys[0] * FT, zs[0] * FT), (xs[-1] * FT, ys[-1] * FT, zs[-1] * FT))
    t = time.time()
    valid, back = LP["probe_validity"](pts, box)
    log(f"probes: {int((~valid).sum())} of {len(pts)} inside closed geometry ({time.time() - t:.0f}s)")
    po, geom = LP["probe_mesh"](coll, pts, name="probes_johnr")
    res = LP["bake_group"]("johnr.probes", [po], geom[0], geom[1], BS["samples"]["probes"])
    v = LP["probe_faces"](res["DIFFUSE"], len(pts), geom).reshape(nz, ny, nx, 6, 3)
    ok = valid.reshape(nz, ny, nx).copy()
    for _ in range(8):
        if ok.all():
            break
        new_ok = ok.copy()
        for k, j, i in zip(*np.nonzero(~ok)):
            sl = (slice(max(k - 1, 0), k + 2), slice(max(j - 1, 0), j + 2), slice(max(i - 1, 0), i + 2))
            m = ok[sl]
            if m.any():
                v[k, j, i] = v[sl][m].mean(axis=0)
                new_ok[k, j, i] = True
        ok = new_ok
    assert ok.all(), f"{int((~ok).sum())} probes could not be refilled"
    flat_ = v.reshape(-1, 3)
    packed = LP["rgb9e5"](flat_)
    f = f"assets/light/{NAME}.probes.bin"
    packed.tofile(os.path.join(ROOT, f))
    err = np.abs(LP["unrgb9e5"](packed) - flat_).max(axis=1) / np.maximum(flat_.max(axis=1), 1e-9)
    lum = v @ np.array([0.2126, 0.7152, 0.0722])
    rec = {
        "file": f, "bytes": os.path.getsize(os.path.join(ROOT, f)), "sha256": sha(os.path.join(ROOT, f)),
        "origin_ft": {"X": float(xs[0]), "Y": float(ys[0])}, "step_ft": P["step_ft"], "Z_ft": list(zs), "dims": [nx, ny, nz],
        "layout": "uint32 little-endian rgb9e5 per probe face, 6 faces per probe (+x, -x, +y, -y, +z, -z, world frame); probes x fastest, then plant Y, then height (Z_ft); the format of shop_se.probes_line_<state>.bin (lighting/lineProbes.ts)",
        "encodingMaxRelError": round(float(err.max()), 5),
        "invalidRefilled": {"count": int((~valid).sum()), "rule": "more than 15 of 26 rays (3 m) hit a back face first: inside closed geometry; refilled with the mean of valid neighbours (3 x 3 x 3)"},
        "samples": BS["samples"]["probes"],
        "levelMeanLum": [round(float(lum[k].mean()), 5) for k in range(nz)],
        "levelMaxFaceLum": [round(float(lum[k].max()), 5) for k in range(nz)],
    }
    # key light (light_pass.key_light's rule on this room): dominant lobe of the probes at the
    # level nearest 5 ft within 6 ft of a line axis, Ld-weighted
    k5 = int(np.argmin([abs(z - 5.0) for z in zs]))
    c = (v[k5, :, :, 0::2, :] - v[k5, :, :, 1::2, :]) / 2          # (ny, nx, 3 axes, 3 ch)
    cl = c @ np.array([0.2126, 0.7152, 0.0722])                       # (ny, nx, 3)
    nrm = np.linalg.norm(cl, axis=-1, keepdims=True)
    dd = cl / np.maximum(nrm, 1e-9)
    Ld = np.clip(2 * np.einsum("yxa,yxac->yxc", dd, c), 0, None)
    lw = Ld @ np.array([0.2126, 0.7152, 0.0722])
    near = np.zeros((ny, nx), bool)
    for x in SCENE["derived"]["lineX"]:
        near |= (np.abs(xs[None, :] - x) <= 6.0) & np.ones((ny, 1), bool)
    acc = (dd[near] * lw[near][:, None]).sum(0)
    dirw = acc / max(np.linalg.norm(acc), 1e-9)
    # world (x east, y up, z south) -> plant (X east, Y north, Z up)
    dp = {"X": round(float(dirw[0]), 4), "Y": round(float(-dirw[2]), 4), "Z": round(float(dirw[1]), 4)}
    key = {"direction_world": [round(float(x), 4) for x in dirw], "direction_plant": dp,
           "elevation_deg": round(math.degrees(math.asin(max(-1, min(1, dp["Z"])))), 1),
           "azimuthPlant_deg": round(math.degrees(math.atan2(dp["Y"], dp["X"])), 1),
           "probesUsed": int(near.sum()), "share": CFG["keyLight"]["share"],
           "how": "Ld-weighted mean dominant lobe (light_pass.read_probes rule) of the probes at the level nearest 5 ft within 6 ft of the three line axes; direction TOWARDS the light"}
    log("probes", rec["levelMeanLum"], "key", key)
    bpy.data.objects.remove(po)
    return {"probes": rec, "keyLight": key}


main()
