"""
Lighting and materials pass for slice 1 (lighting and materials agent).

Builds the south-east machine shop from the environment builder's own generator
(world/blender/build_env.py, run unchanged with --no-render), binds the shared material library
(world/materials/library.json) BY MATERIAL NAME to every object, including the machinery,
part and prop assets loaded from assets/ (their files and generators are not touched), lights
the scene from world/lighting/shop_se.json, and then:

  --bake-part P   one part of the bake per Blender process (pass 4, memory): floor (with the floor
             mask), shell, inst (per-instance atlas with lightmapST), bg (background-layer atlas
             with lightmapST per placement of world/layout/background_se.json), probes, lineao
             (per-state line AO) -> assets/light/ + a fragment build/light/part_<P>.json; then
             world/blender/light_finalize.py merges the fragments and writes bake id, hashes and
             low-res atlases. world/blender/bake_all.sh runs the whole sequence under
             /usr/bin/time -l.
  --render   the five matched cameras, path traced with haze and the per-photo flash,
             in colour and in the 1914-photo mode (world/src/photo1914.params.json, applied
             here in numpy) -> renders/dev/light/
  --preview  runtime-equivalent views: baked surfaces drawn as albedo x decoded lightmap only
             (no path tracing), to check the bake and its encoding -> renders/dev/light/*_baked.png

Run from the repository root, ONE Blender process at a time (machine limit: two Cycles bakes
project-wide):
    npx tsx world/tools/expand_instances.ts
    blender -b --factory-startup -P world/materials/gen_textures.py
    sh world/blender/bake_all.sh                    (every part, sequential, peak memory logged)
    blender -b --factory-startup -P world/blender/light_pass.py -- --render --preview [--only R001,R004] [--samples 192]

Intermediate files (EXR, PNG copies, bake fragments, linear renders) go to build/light/, outside
the trees the leakage scan reads (D017 item 5).

Coordinates: Blender scene in metres with +X plant east, +Y plant north, +Z up (build_env.py);
plant feet = metres / 0.3048.
"""
import hashlib
import json
import math
import os
import runpy
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

ROOT = os.getcwd()
# Memory cap for every Cycles session this process starts (bake parts, --render, --preview):
# Cycles (Metal) sizes its pool of integrator states to the free unified memory, which took the
# preview renders of light pass 7 to a 9.2-9.8 GB footprint (D028 item 6). bake_all.sh sets the
# same value for the bake parts (measured there: same speed, 2.7 GB for the shell part). Set here
# before any Cycles session exists; an explicit value in the environment wins.
os.environ.setdefault("CYCLES_CONCURRENT_STATES_MAX", "2097152")
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
DO_RENDER = "--render" in ARGS
DO_PREVIEW = "--preview" in ARGS
ONLY = ARGS[ARGS.index("--only") + 1].split(",") if "--only" in ARGS else None
# light pass 7d diagnosis: with --preview, HP_PREVIEW_DEBUG=texuv|albedo makes the baked preview
# emit the slot-texture UV or the final albedo (lit.ts debug outputs 6 and 7) and writes only
# build/light/debug_<cam>_<mode>.png (raw: UV linear, albedo^(1/2.2)); no reference is touched
PREVIEW_DEBUG = os.environ.get("HP_PREVIEW_DEBUG", "")
# light pass 24 diagnosis: floor slots glossy only (build_slot_material); never set for a bake
DIAG_FLOOR_GLOSS = os.environ.get("HP_DIAG_FLOOR_GLOSS", "") == "1"
SAMPLES = int(ARGS[ARGS.index("--samples") + 1]) if "--samples" in ARGS else 192
CYCLES_DEVICES = "not set up"   # light print 48: the device set setup_cycles chose (GPU only unless --hybrid)
BAKE_SCALE = float(ARGS[ARGS.index("--bake-scale") + 1]) if "--bake-scale" in ARGS else 1.0
# Pass 4: one bake part per Blender process (memory: pass 3 baked everything in one process and
# peaked at 15.1 GB). Parts: floor, shell, inst, bg, probes, lineao. Only the part's own targets
# are real per-instance geometry; everything else is linked (shared mesh data, Cycles instancing).
PART = ARGS[ARGS.index("--bake-part") + 1] if "--bake-part" in ARGS else None
BAKE_PARTS = ("floor", "shell", "inst", "bg", "probes", "lineao")
# bake 15 (D062 item 1): the inst part runs as separate processes so each peaks well under 8 GB:
#   inst@<state>  the rects of the env instances of one state (one process per state tag), written
#                 to build/light/inst_state_<state>.npz (bounding box of the non-zero texels)
#   inst          the AB rects; the raw result is written to build/light/inst_AB_<kind>.npy
#   instenc       no scene: adds the state crops into the AB result, encodes the atlas and completes
#                 build/light/part_inst.json (the per-state processes must have run first)
INST_STATE = PART.split("@", 1)[1] if PART and PART.startswith("inst@") else None
# bake 17 (D077 item 2): probes@<state>, the dense per-state probe grid along the magneto line, baked
# with that state's line, furniture, state-tagged dressing and proxy men present (bake_line_probes)
PROBE_STATE = PART.split("@", 1)[1] if PART and PART.startswith("probes@") else None
# light pass 35e (D180 ruling 2): floorline@<state>, the floor inside the line rect (bakeSettings.atlases.floorLine)
# baked with that state's line, tagged instances and dressing present (bake_floor_line); the floor part hides them
FLOORLINE_STATE = PART.split("@", 1)[1] if PART and PART.startswith("floorline@") else None
PART_BASE = "inst" if INST_STATE else ("probes_line" if PROBE_STATE else ("floor" if FLOORLINE_STATE else PART))
ARG_DB = ARGS[ARGS.index("--diffuse-bounces") + 1] if "--diffuse-bounces" in ARGS else None
ARG_CLAMP = ARGS[ARGS.index("--clamp-indirect") + 1] if "--clamp-indirect" in ARGS else None
ARG_PROBE_SPP = int(ARGS[ARGS.index("--probe-samples") + 1]) if "--probe-samples" in ARGS else None
# light pass 35d: diagnosis only, the diffuse samples of an inst / inst@<state> part (noise study); a shipped bake uses bakeSettings.samples
ARG_INST_SPP = int(ARGS[ARGS.index("--inst-spp") + 1]) if "--inst-spp" in ARGS else None
# light pass 35e: diagnosis only, the diffuse samples of a floor / floorline@<state> part (texel-noise study)
ARG_FLOOR_SPP = int(ARGS[ARGS.index("--floor-spp") + 1]) if "--floor-spp" in ARGS else None
# light pass 44: floorvis, the floor's reflection-visibility channel of both states (bake_floor_vis; BVH ray casts, not a
# Cycles bake), packed by light_finalize.py under the floor-line atlas
assert PART is None or PART in BAKE_PARTS + ("instenc", "floorvis") or INST_STATE or PROBE_STATE in ("A", "B") or FLOORLINE_STATE in ("A", "B"), f"unknown bake part {PART}"
FT = 0.3048

LIB = json.load(open(os.path.join(ROOT, "world/materials/library.json")))
LIGHT = json.load(open(os.path.join(ROOT, "world/lighting/shop_se.json")))
# fe-flash-clear (D178): the pan rule's clearance constraint is computed by the runtime against the
# static scene (world/src/lit/flashClear.ts); the lamp positions it gives at the flash plates are
# written to this file (tools/flash_lamp.ts --write) and used here, so both place the lamp alike.
FLASH_LAMP = json.load(open(os.path.join(ROOT, "world/lighting/flash_lamp.json")))
PHOTO = json.load(open(os.path.join(ROOT, "world/src/photo1914.params.json")))
PLANT = json.load(open(os.path.join(ROOT, "world/layout/plant.json")))
OUT_LIGHT = os.path.join(ROOT, "assets/light")
# Intermediate files (EXR, PNG copies, per-part bake fragments, linear renders) live OUTSIDE the
# scanned trees (D017 item 5: the leakage scan reads git-ignored files under assets/ too).
SRC_LIGHT = os.path.join(ROOT, "build/light")
RENDER_DIR = os.path.join(ROOT, "renders/dev/light")
CAMERAS = ["R001", "R003", "R004", "R006", "R108", "R002", "R110", "R111", "R112"]
if "--cameras" in ARGS:      # pass 5: a subset, e.g. --cameras R001,R003
    CAMERAS = ARGS[ARGS.index("--cameras") + 1].split(",")
BS = LIGHT["bakeSettings"]
SLOTS = {s["id"]: s for s in LIB["slots"]}
FACTOR = {s["id"]: s for s in LIB["factorOnly"]}
ALIAS = LIB["aliases"]
GRIME = LIB["grimeModel"]
FLOOR_MATS = {"mat.env.wood_block", "mat.env.wood_plank", "mat.env.concrete"}
BAKED_ASSETS = list(BS["atlases"]["inst"]["texelsPerInstance"].keys())
INST_LIST = {}   # env instances per asset (build/assets/env/env_instances.json), set in main()
LINKED_ASSETS = ["env.shop.lamp_pendant", "env.wall.sash.14x10", "env.wall.sash.16x11_5", "env.wall.sash.16x8_5",
                 "mach.shafting.line_shaft.20ft", "mach.shafting.pulley.d24", "mach.shafting.pulley.d36", "mach.shafting.belt_drop"]
T0 = time.time()
# Light pass 28: background assets that carry a lightmap UV2 but are left out of the bg atlas (occluders and
# reflectors in every bake, probe-lit at runtime) because their bg-atlas texel (manifest lightmapUV2.texelsPerMetre x
# bakeSettings.atlases.bg.texelScale) is as coarse as the feature the bake would have to resolve. Rule: a texel must
# be under half the period or circumference of the asset's repeated visible feature. Measured in the first pass-28
# bake (all baked): the fill's rects read darker and banded than the rack they stand on (rect P50 0.5e-3 against
# 0.9-1.0e-3, AO mean 0.34 against 0.42-0.47), the stack faces sampled once per wheel.
BG_PROBE_LIT = {
    # mach-stacks: prop.bg.rack_flywheel_fill (10.68 x 1.5 = 16 texels/m, 6.2 cm per texel against the 2.5 in wheel
    # pitch) is replaced by single loose wheels: 50.25 x 1.5 = 75 texels/m, 1.3 cm per texel, but a wheel's rim is
    # 5.8 cm high and the runtime tilts the wheels and tones each one (instance colour), which a bake rect would not follow
    "prop.bg.flywheel_stock": "single loose wheels, tilted and toned per wheel at runtime (world/src/stackVary.ts)",
    # 3.92 x 1.5 = 5.9 texels/m: 17 cm per texel against pipe circumferences of 13 to 28 cm (1-1/4 to 3 in pipe)
    "mach.bg.pipe_lattice": "texel 17 cm against 13-28 cm pipe circumference",
}


def log(*a):
    print(f"[light {time.time() - T0:7.1f}s]", *a, flush=True)


def mem_gb():
    """Bake 14 (D057 item 2): this process's physical footprint and its lifetime peak in GB, from
    task_info(TASK_VM_INFO) (the figure /usr/bin/time -l reports as 'peak memory footprint';
    on Apple unified memory it includes the Metal allocations). (None, None) off macOS."""
    try:
        import ctypes
        import ctypes.util

        class VMInfo(ctypes.Structure):
            _fields_ = [("virtual_size", ctypes.c_uint64), ("region_count", ctypes.c_int32), ("page_size", ctypes.c_int32)]
            _fields_ += [(n, ctypes.c_uint64) for n in (
                "resident_size", "resident_size_peak", "device", "device_peak", "internal", "internal_peak",
                "external", "external_peak", "reusable", "reusable_peak", "purgeable_volatile_pmap",
                "purgeable_volatile_resident", "purgeable_volatile_virtual", "compressed", "compressed_peak",
                "compressed_lifetime", "phys_footprint", "min_address", "max_address",
                "ledger_phys_footprint_peak", "ledger_purgeable_nonvolatile", "ledger_purgeable_novolatile_compressed",
                "ledger_purgeable_volatile", "ledger_purgeable_volatile_compressed", "ledger_tag_network_nonvolatile",
                "ledger_tag_network_nonvolatile_compressed", "ledger_tag_network_volatile",
                "ledger_tag_network_volatile_compressed", "ledger_tag_media_footprint",
                "ledger_tag_media_footprint_compressed", "ledger_tag_media_nofootprint",
                "ledger_tag_media_nofootprint_compressed", "ledger_tag_graphics_footprint",
                "ledger_tag_graphics_footprint_compressed", "ledger_tag_graphics_nofootprint",
                "ledger_tag_graphics_nofootprint_compressed", "ledger_tag_neural_footprint",
                "ledger_tag_neural_footprint_compressed", "ledger_tag_neural_nofootprint",
                "ledger_tag_neural_nofootprint_compressed")]
        lib = ctypes.CDLL(ctypes.util.find_library("c"))
        lib.mach_task_self.restype = ctypes.c_uint32
        info = VMInfo()
        cnt = ctypes.c_uint32(ctypes.sizeof(VMInfo) // 4)
        if lib.task_info(lib.mach_task_self(), 22, ctypes.byref(info), ctypes.byref(cnt)) != 0:
            return None, None
        return round(info.phys_footprint / 1e9, 2), round(info.ledger_phys_footprint_peak / 1e9, 2)
    except Exception:
        return None, None


def log_mem(stage):
    now, peak = mem_gb()
    log(f"memory {stage}: footprint {now} GB, peak so far {peak} GB")


# ---- 1. scene from the environment builder's generator ---------------------------------------
def run_build_env():
    saved = sys.argv
    sys.argv = [saved[0], "--", "--no-render"]
    try:
        G = runpy.run_path(os.path.join(ROOT, "world/blender/build_env.py"), run_name="build_env")
        # build_env.py guards main() behind __name__ == "__main__" (background-layer block), so
        # the build is called explicitly; with --no-render it builds the assets and returns
        G["main"]()
    finally:
        sys.argv = saved
    for o in bpy.data.objects:
        o.hide_render = True
    return G


def lod0(aid):
    return bpy.data.objects[f"{aid}_lod0"]


def apply_xform(o, t):
    o.location = (t["X"] * FT, t["Y"] * FT, t["Z"] * FT)
    o.rotation_euler = (0, 0, math.radians(t["rotZ"]))
    o.scale = (t["sx"], t["sy"], t["sz"])


def pack_atlas(sizes, W, H, pad):
    """Shelf packing of square rects. sizes: {aid: [side px per instance]}; returns
    {aid: [(x, y, s) per instance]} in pixels, origin bottom-left (Blender image space)."""
    items = sorted(((s, a, i) for a, lst in sizes.items() for i, s in enumerate(lst)), key=lambda t: (-t[0], t[1], t[2]))
    out = {a: [None] * len(lst) for a, lst in sizes.items()}
    x = y = 0
    shelf = 0
    for s, a, i in items:
        if x + s + pad > W:
            x, y = 0, y + shelf
            shelf = 0
        if y + s + pad > H:
            raise RuntimeError(f"atlas overflow at {a}")
        out[a][i] = (x + pad, y + pad, s - pad)
        x += s + pad
        shelf = max(shelf, s + pad)
    log(f"atlas packed: {len(items)} rects, used height {y + shelf} of {H} px")
    return out


def texels_for(a, t):
    """Per-instance rect size: the near zone (all matched cameras and the line) gets more."""
    ia = BS["atlases"]["inst"]
    nz = ia.get("nearZone")
    if nz and a in nz["texelsPerInstance"] and nz["X_ft"][0] <= t["X"] <= nz["X_ft"][1] and nz["Y_ft"][0] <= t["Y"] <= nz["Y_ft"][1]:
        return nz["texelsPerInstance"][a]
    return ia["texelsPerInstance"][a]


# Light pass 35c tried bake-only smooth normals on env.shop.tarpaulin_band here (smooth below 40 deg). It did
# not reach the canvas: 44 of the band's 179 interior canvas edges (lod0) are folded by more than 40 deg, so
# they stayed hard, and the runtime kept flat normals that disagreed with the bake. Light pass 35d (D179):
# the asset itself carries smooth canvas normals (build_env.py SMOOTH_CANVAS_ASSETS); the bake uses the
# asset's normals as built, with no bake-only change.


def join(objs, name):
    with bpy.context.temp_override(active_object=objs[0], object=objs[0], selected_objects=objs, selected_editable_objects=objs):
        bpy.ops.object.join()
    objs[0].name = name
    return objs[0]


def state_coll(tagged, tag):
    """Collection of the env instances that stand in one state only (Instance.state, e.g. the
    tarpaulins of plant.json tarpaulins.extents); treated as the state-tagged dressing: hidden in
    the static bake of every atlas and the probes, visible in its own state's line AO and renders,
    and visible (with its state's dressing) while its own instance-atlas rects bake (light pass 7c)."""
    if tag not in tagged:
        c = bpy.data.collections.new(f"inst_state_{tag}")
        bpy.context.scene.collection.children.link(c)
        c.hide_render = True
        tagged[tag] = c
    return tagged[tag]


def realize_baked(inst, coll, tagged, only_state=None):
    """One joined mesh per baked asset; each instance's TEXCOORD_1 ('Lightmap') is transformed
    into its atlas rect and written to the 'LMAtlas' layer used by the bake. Instances with a
    state tag are joined per state into their own object in state_coll (key '<asset>@<state>').
    only_state (bake 15: "AB" for part inst, the state for part inst@<state>): the atlas is packed
    for every instance as always, but only the instances of that tag become real geometry; every
    other instance is linked to the shared lod0 mesh as an occluder (as link_instances does in the
    other parts)."""
    W, H = BS["atlases"]["inst"]["px"]
    W, H = int(W * BAKE_SCALE), int(H * BAKE_SCALE)
    sizes = {a: [max(4, int(texels_for(a, t) * BAKE_SCALE)) for t in inst["assets"][a]] for a in BAKED_ASSETS}
    rects = pack_atlas(sizes, W, H, BS["atlases"]["inst"]["padding_px"])
    st_gltf = {}
    objs_by_asset = {}
    for a in BAKED_ASSETS:
        src = lod0(a)
        objs = []
        per_state = {}
        st_gltf[a] = []
        for i, t in enumerate(inst["assets"][a]):
            x, y, s = rects[a][i]
            su, sv, ou, ov = s / W, s / H, x / W, y / H
            # glTF/three convention (v down, texture flipY = false): v' = 1 - v
            st_gltf[a].append([round(su, 7), round(sv, 7), round(ou, 7), round(1 - sv - ov, 7)])
            if only_state is not None and (t.get("state") or "AB") != only_state:
                o = bpy.data.objects.new(f"{a}#{i}", src.data)
                apply_xform(o, t)
                (state_coll(tagged, t["state"]) if t.get("state") else coll).objects.link(o)
                continue
            me = src.data.copy()
            lm = me.uv_layers["Lightmap"]
            n = len(me.loops)
            uv = np.empty(n * 2, np.float32)
            lm.data.foreach_get("uv", uv)
            uv = uv.reshape(-1, 2) * (su, sv) + (ou, ov)
            la = me.uv_layers.new(name="LMAtlas")
            la.data.foreach_set("uv", uv.ravel())
            o = bpy.data.objects.new(f"{a}#{i}", me)
            apply_xform(o, t)
            if t.get("state"):
                state_coll(tagged, t["state"]).objects.link(o)
                per_state.setdefault(t["state"], []).append(o)
            else:
                coll.objects.link(o)
                objs.append(o)
        for key, group in [(a, objs)] + [(f"{a}@{s}", g) for s, g in sorted(per_state.items())]:
            if not group:
                continue
            objs_by_asset[key] = join(group, f"bake.{key}")
            objs_by_asset[key].data.uv_layers.active = objs_by_asset[key].data.uv_layers["LMAtlas"]
        log(f"realized {a}: {len(objs)} instances" + "".join(f", {len(g)} in state {s} only" for s, g in sorted(per_state.items())))
    return objs_by_asset, st_gltf, (W, H)


def link_instances(inst, coll, assets=None, tagged=None):
    n = 0
    for a in assets or LINKED_ASSETS:
        src = lod0(a)
        for i, t in enumerate(inst["assets"].get(a, [])):
            o = bpy.data.objects.new(f"{a}#{i}", src.data)
            apply_xform(o, t)
            if t.get("state"):
                state_coll(tagged, t["state"]).objects.link(o)
            else:
                coll.objects.link(o)
            n += 1
    log(f"linked {n} non-baked instances")


def place_background(dress, own_mesh=True):
    """Background layer (D014, world/layout/background_se.json): every placement as its own mesh
    copy in the dressing collection of its state tag, so AB placements are occluders and
    reflectors in the static bake and A/B placements enter the per-state line AO and the renders
    like the state-tagged dressing. Placements of assets that carry a lightmap UV2 (manifest
    lightmapUV2) get a rect in the background atlas ('bg'); the others (shared props without
    UV2) are occluders only and stay probe-lit. The placement-only men are not static: not baked."""
    sys.path.insert(0, os.path.join(ROOT, "world/blender"))
    import render_line as RL
    layer = json.load(open(os.path.join(ROOT, "world/layout/background_se.json")))
    man = {a["id"]: a for a in json.load(open(os.path.join(ROOT, "assets/manifest.json")))["assets"]}
    W, H = int(BS["atlases"]["bg"]["px"][0] * BAKE_SCALE), int(BS["atlases"]["bg"]["px"][1] * BAKE_SCALE)
    placed = []
    for p in layer["placements"]:
        tag = p["state"]
        if tag not in dress:
            c = bpy.data.collections.new(f"dress_{tag}")
            bpy.context.scene.collection.children.link(c)
            c.hide_render = True
            dress[tag] = c
        before = set(bpy.data.objects)
        RL.place(p["asset"], Vector((p["at"]["X"], p["at"]["Y"], p["at"]["Z"])) * FT, p["rotZ"])
        objs = []
        for o in bpy.data.objects:
            if o not in before and not o.hide_render:
                if own_mesh:
                    o.data = o.data.copy()          # own mesh: the atlas UV is per placement
                for c in list(o.users_collection):
                    c.objects.unlink(o)
                dress[tag].objects.link(o)
                o.name = f"bg.{p['id']}"
                objs.append(o)
        uv2 = (man.get(p["asset"]) or {}).get("lightmapUV2")
        if not own_mesh:
            continue                            # occluder only (shared mesh): no atlas UV written
        if p["asset"] in BG_PROBE_LIT:
            continue                            # occluder only: its rect could not resolve it (BG_PROBE_LIT)
        if uv2 and all(len(o.data.uv_layers) > 1 for o in objs):
            placed.append((p, objs, max(4, int(uv2["atlasPx"] * BS["atlases"]["bg"].get("texelScale", 1.0) * BAKE_SCALE))))
    if not own_mesh:
        log(f"background: {len(layer['placements'])} placements as linked occluders")
        return None
    sizes = {p["id"]: [s] for p, _, s in placed}
    rects = pack_atlas(sizes, W, H, BS["atlases"]["bg"]["padding_px"])
    st, targets, tstate = {}, [], []
    for p, objs, _ in placed:
        x, y, s = rects[p["id"]][0]
        su, sv, ou, ov = s / W, s / H, x / W, y / H
        for o in objs:
            me = o.data
            src = me.uv_layers[1]
            uv = np.empty(len(me.loops) * 2, np.float32)
            src.data.foreach_get("uv", uv)
            uv = uv.reshape(-1, 2) * (su, sv) + (ou, ov)
            la = me.uv_layers.new(name="LMAtlas")
            la.data.foreach_set("uv", uv.ravel())
            me.uv_layers.active = la
            targets.append(o)
            tstate.append(p["state"])
        st[p["id"]] = {"asset": p["asset"], "state": p["state"], "lightmapST": [round(su, 7), round(sv, 7), round(ou, 7), round(1 - sv - ov, 7)]}
    log(f"background: {len(layer['placements'])} placements, {len(placed)} with a bg-atlas rect, {len(targets)} bake objects")
    return {"targets": targets, "targetState": tstate, "placements": st, "px": (W, H),
            "assets": sorted({p["asset"] for p, _, _ in placed}), "files": {a: man[a]["file"] for a in {p["asset"] for p, _, _ in placed}}}


def split_shell(coll):
    """Shell -> floor (planar lightmap) + rest (asset Lightmap UV)."""
    src = lod0("env.bldg.shop_se.shell")
    fl = BS["atlases"]["floor"]
    X0, Y0 = fl["X_ft"][0], fl["Y_ft"][0]
    Wf, Hf = fl["X_ft"][1] - X0, fl["Y_ft"][1] - Y0
    parts = {}
    for part in ("floor", "rest"):
        me = src.data.copy()
        bm = bmesh.new()
        bm.from_mesh(me)
        names = [m.name for m in me.materials]
        kill = []
        for f in bm.faces:
            is_floor = names[f.material_index] in FLOOR_MATS and f.normal.z > 0.99 and abs(f.calc_center_median().z) < 0.01
            if is_floor != (part == "floor"):
                kill.append(f)
        bmesh.ops.delete(bm, geom=kill, context="FACES")
        lmA = bm.loops.layers.uv.new("LMAtlas")
        lm = bm.loops.layers.uv["Lightmap"]
        for f in bm.faces:
            for lp in f.loops:
                if part == "floor":
                    co = lp.vert.co
                    lp[lmA].uv = ((co.x / FT - X0) / Wf, (co.y / FT - Y0) / Hf)
                else:
                    lp[lmA].uv = lp[lm].uv
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(f"bake.shell.{part}", me)
        coll.objects.link(o)
        me.uv_layers.active = me.uv_layers["LMAtlas"]
        parts[part] = o
    return parts


# ---- 2. materials -----------------------------------------------------------------------------
def tex_path(slot, kind):
    p = os.path.join(ROOT, f"build/tex/{slot}.{kind}.png")
    if not os.path.exists(p):
        raise SystemExit(f"{p} missing: run `blender -b --factory-startup -P world/materials/gen_textures.py` first (bake_all.sh does)")
    return p


def floor_mask_png():
    """Lossless floor mask for the materials of every part (pass 5: on a fresh tree only the floor
    part wrote build/light/shop_se.floor_mask.png, so any other part run on its own failed). When the
    floor part has not run in this tree, the shipped lossless webp is decoded to the same png (same
    row order: light_finalize.py writes the webp from that png)."""
    p = os.path.join(SRC_LIGHT, "shop_se.floor_mask.png")
    if not os.path.exists(p):
        src = os.path.join(OUT_LIGHT, "shop_se.floor_mask.webp")
        os.makedirs(SRC_LIGHT, exist_ok=True)
        save_np(load_np(src)[..., :3], p, "PNG")     # load_np row 0 = top; save_np keeps it
        log("floor mask png decoded from", src)
    return p


def layout_input():
    """Light pass 46 (D204 ruling 3): the layout is a bake input (a moved placement changes the light on it and its
    neighbours), so each part records the digest of every placement its scene held: world/blender/layout_digest.py
    over build/assets/env/env_instances.json, dressing_instances.json and world/layout/background_se.json, the files
    this scene is built from (light_finalize.py layout.bakedWith; world/src/lit/bakeCheck.ts checkLayoutInput)."""
    sys.path.insert(0, os.path.join(ROOT, "world/blender"))
    import layout_digest as LD
    return LD.layout_digest(ROOT)


def floor_mask_input():
    """Light pass 45 (D198 gap): the floor mask is a bake input (the floor's albedo in the bounce of every part),
    so each part records the mask it was baked with: SHA-256 of the mask's RGB bytes (uint8, rows as in the
    file, top first), the same digest light_finalize.py takes of the shipped lossless webp. A stale mask then
    fails the bake check as a stale .glb does (light_finalize.py floorMask.bakedWith; world/src/lit/bakeCheck.ts)."""
    a = load_np(floor_mask_png())[..., :3]
    px = np.ascontiguousarray(np.clip(np.round(a * 255), 0, 255).astype(np.uint8))
    return {"pixelSha256": hashlib.sha256(px.tobytes()).hexdigest(), "px": [int(px.shape[1]), int(px.shape[0])]}


_imgs = {}


def image(path, colorspace="Non-Color", ext="REPEAT"):
    key = (path, colorspace)
    if key not in _imgs:
        im = bpy.data.images.load(path, check_existing=False)
        im.colorspace_settings.name = colorspace
        _imgs[key] = im
    return _imgs[key]


class NB:
    """Small node-building helper."""

    def __init__(self, mat):
        mat.use_nodes = True
        self.nt = mat.node_tree
        self.nt.nodes.clear()
        self.y = 0

    def n(self, kind, **kw):
        node = self.nt.nodes.new(kind)
        for k, v in kw.items():
            if k.startswith("i_"):
                node.inputs[k[2:].replace("_", " ")].default_value = v
            else:
                setattr(node, k, v)
        return node

    def link(self, a, b):
        self.nt.links.new(a, b)

    def math(self, op, a, b=None, c=None, clamp=False):
        m = self.n("ShaderNodeMath", operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                m.inputs[i].default_value = v
            else:
                self.link(v, m.inputs[i])
        return m.outputs[0]

    def mixrgb(self, blend, fac, a, b):
        m = self.n("ShaderNodeMix", data_type="RGBA", blend_type=blend)
        for sock, v in ((m.inputs[0], fac), (m.inputs[6], a), (m.inputs[7], b)):
            if isinstance(v, (int, float)):
                sock.default_value = v
            elif isinstance(v, (tuple, list)):
                sock.default_value = (*v, 1.0) if len(v) == 3 else v
            else:
                self.link(v, sock)
        return m.outputs[2]

    def smooth(self, e0, e1, x):
        m = self.n("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP")
        m.inputs["From Min"].default_value = e0
        m.inputs["From Max"].default_value = e1
        self.link(x, m.inputs["Value"])
        return m.outputs[0]


def srgb_to_lin(c):
    return tuple(((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c)


def world_pos(nb):
    geo = nb.n("ShaderNodeNewGeometry")
    sep = nb.n("ShaderNodeSeparateXYZ")
    nb.link(geo.outputs["Position"], sep.inputs[0])
    return sep


USE_AO_NODE = [True]   # False while baking: the AO node costs 8 extra rays per shading point


def board_scale_across(s):
    """Light pass 20 (library.ts boardScaleAcross): repeat across the boards so that the texture's
    boards (gen_textures.py woodPlank: round(tile / plankWidth_m) per tile) show plant.json's
    structure.bldg.shop.floor.lineFinish.plankWidth, the single source of the board width."""
    if s.get("boardWidthFrom") != "plant.lineFinish.plankWidth":
        return 1.0
    wm = s["params"]["plankWidth_m"]
    tex_board_m = s["tile_m"] / round(s["tile_m"] / wm)
    return tex_board_m / (PLANT["structure"]["bldg.shop"]["floor"]["lineFinish"]["plankWidth"]["in"] * 0.0254)


def build_slot_material(mat, slot_id, tint=None, rough_add=0.0, box=False, lightmap=None, tile_m=None, variation=None):
    """Full PBR + geometry-driven grime. box: object-space box projection (machinery assets,
    whose UV0 is not guaranteed to be in metres). lightmap: (image, kind) -> emission preview
    (albedo x decoded lightmap) instead of a BSDF."""
    s = SLOTS[slot_id]
    nb = NB(mat)
    out = nb.n("ShaderNodeOutputMaterial")
    bsdf = nb.n("ShaderNodeBsdfPrincipled")
    tile = tile_m or s["tile_m"]  # an alias may set its own repeat (library.json aliases tile_m)
    if box:
        tc = nb.n("ShaderNodeTexCoord")
        vec = tc.outputs["Object"]
    else:
        uvn = nb.n("ShaderNodeUVMap", uv_map="UVMap")
        vec = uvn.outputs[0]
    mp = nb.n("ShaderNodeMapping")
    # light pass 20: slot uvScaleAcross repeats the texture more often along UV v only (narrower
    # floor boards from the same texture); lit.ts tiledUV / library.ts tiledUVTransform
    kv = 1.0 if box else board_scale_across(s)
    mp.inputs["Scale"].default_value = (1 / tile, kv / tile, 1 / tile)
    nb.link(vec, mp.inputs["Vector"])

    def tex(kind, cs):
        t = nb.n("ShaderNodeTexImage", image=image(tex_path(slot_id, kind), cs), interpolation="Linear")
        if box:
            t.projection = "BOX"
            t.projection_blend = 0.25
        nb.link(mp.outputs[0], t.inputs["Vector"])
        return t
    alb = tex("albedo", "sRGB")
    nrm = tex("normal", "Non-Color")
    orm = tex("orm", "Non-Color")
    sep = nb.n("ShaderNodeSeparateColor")
    nb.link(orm.outputs["Color"], sep.inputs[0])
    nm = nb.n("ShaderNodeNormalMap", uv_map="UVMap")
    nb.link(nrm.outputs["Color"], nm.inputs["Color"])
    col = alb.outputs["Color"]
    if tint:
        col = nb.mixrgb("MULTIPLY", 1.0, col, tuple(tint))      # linear multiplier (library.ts uses the same)
    tex_rgb = col           # materials pass 24: the texture's own value (floor soak flattening, lit.ts albedoTex)
    a_sc = (s.get("floorTerms") or {}).get("albedoScale")
    if a_sc:                # materials pass 24: floor slot albedo scale holding the room mean (lit.ts)
        col = nb.mixrgb("MULTIPLY", 1.0, col, (a_sc, a_sc, a_sc))
    hm = s.get("heightMask")
    pos = world_pos(nb)
    z = pos.outputs["Z"]
    nstrength = 1.0
    rough_hm = None
    if hm:
        # Pass 4: same order and maths as the runtime (lit.ts fromSlot): the painted dado / whitewash
        # REPLACES the brick albedo first, the brick's luminance kept only as +-15 % detail, then
        # every grime term below applies once (pass 3 mixed the paint in after the grime and
        # sooted the wall twice).
        lum = nb.n("ShaderNodeRGBToBW")
        nb.link(col, lum.inputs[0])
        detail = nb.math("MULTIPLY_ADD", nb.math("MINIMUM", nb.math("MAXIMUM", nb.math("DIVIDE", lum.outputs[0], 0.08), 0.6), 1.4), 0.15, 0.85)
        below = nb.math("LESS_THAN", z, hm["dadoTop_m"])
        lin = lambda c: tuple(srgb_to_lin([v, v, v])[0] for v in c)     # per channel, as lit.ts
        paint = nb.mixrgb("MIX", below, lin(hm["above"]["color"]), lin(hm["below"]["color"]))
        comb = nb.n("ShaderNodeCombineColor")
        for i in range(3):
            nb.link(detail, comb.inputs[i])
        col = nb.mixrgb("MULTIPLY", 1.0, paint, comb.outputs[0])
        rough_hm = nb.n("ShaderNodeMix", data_type="FLOAT")
        nb.link(below, rough_hm.inputs["Factor"])
        rough_hm.inputs[2].default_value = hm["above"]["roughness"]
        rough_hm.inputs[3].default_value = hm["below"]["roughness"]
        nstrength = hm["above"].get("keepNormal", 1.0)
    rough = rough_hm.outputs[0] if rough_hm is not None else sep.outputs[1]
    g = GRIME
    # geometry-driven grime: AO (pass 4: one distance, bakeSettings.aoDistance_m, for the bake that
    # feeds the runtime grime and for this reference; in the lightmap preview the AO comes from the
    # lightmap alpha exactly as at runtime)
    lt = None
    if lightmap is not None:
        img, decode = lightmap
        uvl = nb.n("ShaderNodeUVMap", uv_map="LMAtlas")
        lt = nb.n("ShaderNodeTexImage", image=img, extension="EXTEND")
        nb.link(uvl.outputs[0], lt.inputs["Vector"])
        ao_val = lt.outputs["Alpha"]
    elif USE_AO_NODE[0]:
        ao = nb.n("ShaderNodeAmbientOcclusion", samples=6)
        ao.inputs["Distance"].default_value = BS["aoDistance_m"]
        ao_val = ao.outputs["AO"]
    else:
        ao_val = None
    if ao_val is not None:
        occ = nb.math("POWER", nb.math("MAXIMUM", nb.math("SUBTRACT", 1.0, ao_val), 0.0), g["aoGrime"]["power"])
        col = nb.mixrgb("MULTIPLY", nb.math("MULTIPLY", occ, g["aoGrime"]["darken"]), col, (0, 0, 0))
        rough = nb.math("MULTIPLY_ADD", occ, g["aoGrime"]["roughnessAdd"], rough)
    hg = g["heightGrime"]
    # Bake 13: splash jitter, top grime and hand wear mirrored from the runtime (lit.ts fromSlot),
    # in its order (AO grime, splash, top grime, hand wear, then soot, macro, cavity, edge, floor).
    # Runtime samples the macro texture at vec2(x + z, h) / s on vertical surfaces and at
    # vec2(x, z) / s on horizontal ones (three's z = -plant Y, rows top-down); Blender's image v
    # runs bottom-up, so those are (X - Y, -Z) / s and (X, Y) / s here.
    macro_png = os.path.join(ROOT, "build/tex/tex.macro.noise.png")
    tgeo = nb.n("ShaderNodeNewGeometry")
    tnz = nb.n("ShaderNodeSeparateXYZ")
    nb.link(tgeo.outputs["True Normal"], tnz.inputs[0])
    tn_z = tnz.outputs["Z"]

    def mac_xy(u, v):            # macro texture at (u, v), sockets; returns R, G, B, A
        cx = nb.n("ShaderNodeCombineXYZ")
        nb.link(u, cx.inputs[0])
        nb.link(v, cx.inputs[1])
        im = nb.n("ShaderNodeTexImage", image=image(macro_png))
        nb.link(cx.outputs[0], im.inputs["Vector"])
        sp = nb.n("ShaderNodeSeparateColor")
        nb.link(im.outputs["Color"], sp.inputs[0])
        return sp.outputs
    vert_u = nb.math("SUBTRACT", pos.outputs["X"], pos.outputs["Y"])     # runtime x + z
    vert_v = nb.math("MULTIPLY", z, -1.0)                                 # runtime h, flipped
    # runtime isFloorFrag: only fragments of the floor-mode materials that face up at floor level
    if slot_id in FLOOR_MATS:
        is_floor = nb.math("MULTIPLY", nb.math("GREATER_THAN", tn_z, 0.7), nb.math("LESS_THAN", nb.math("ABSOLUTE", z), 0.15))
        not_floor = nb.math("SUBTRACT", 1.0, is_floor)
    else:
        not_floor = None
    h_splash = z
    if hg.get("splashJitter_m"):
        js = hg.get("splashJitterScale_m", 1.0)
        jr = mac_xy(nb.math("DIVIDE", vert_u, js), nb.math("DIVIDE", vert_v, js))[0]
        h_splash = nb.math("MULTIPLY_ADD", nb.math("SUBTRACT", jr, 0.5), hg["splashJitter_m"], z)
    splash = nb.math("MULTIPLY", nb.math("SUBTRACT", 1.0, nb.smooth(0.0, hg["floorSplash_m"], h_splash)), hg["floorSplashDarken"])
    if not_floor is not None:
        splash = nb.math("MULTIPLY", splash, not_floor)
    soot = nb.math("MULTIPLY", nb.smooth(hg["sootFrom_m"], hg["sootTo_m"], z), hg["sootDarken"])
    col = nb.mixrgb("MULTIPLY", splash, col, (0.35, 0.3, 0.25))
    is_top = nb.smooth(0.65, 0.85, tn_z)
    if not_floor is not None:
        is_top = nb.math("MULTIPLY", is_top, not_floor)
    tg = g.get("topGrime")
    if tg:
        band = nb.math("MULTIPLY", nb.smooth(tg["from_m"] - 0.1, tg["from_m"], z), nb.math("SUBTRACT", 1.0, nb.smooth(tg["to_m"], tg["to_m"] + 0.2, z)))
        blot = mac_xy(nb.math("DIVIDE", pos.outputs["X"], tg["scale_m"]), nb.math("DIVIDE", pos.outputs["Y"], tg["scale_m"]))[1]
        tfac = nb.math("MULTIPLY", nb.math("MULTIPLY", nb.math("MULTIPLY", is_top, band), blot), tg["darken"])
        col = nb.mixrgb("MULTIPLY", tfac, col, (0.0, 0.0, 0.0))
        if tg.get("roughnessAdd"):
            # materials pass 24: the oil film on the same blotches is smoother (lit.ts)
            rough = nb.math("MULTIPLY_ADD", nb.math("MULTIPLY", nb.math("MULTIPLY", is_top, band), blot), tg["roughnessAdd"], rough)
    paint_metal = None     # materials pass 24: (wear factor, metalness) of the paint's worn edges
    hw = g.get("handWear")
    if hw and s["recipe"] == "paint":
        band = nb.math("MULTIPLY", nb.smooth(hw["from_m"][0], hw["from_m"][1], z), nb.math("SUBTRACT", 1.0, nb.smooth(hw["to_m"][0], hw["to_m"][1], z)))
        band = nb.math("MULTIPLY", band, nb.math("SUBTRACT", 1.0, is_top))
        hn = mac_xy(nb.math("DIVIDE", vert_u, hw["scale_m"]), nb.math("DIVIDE", vert_v, hw["scale_m"]))[2]
        fit = LIB["macroTextures"][0]["bQuantileFit"]
        thr = fit["a"] - fit["b"] * math.sqrt(max(0.0, hw["chipCover"]))
        hwe = hw.get("edge", 0.02)     # materials pass 3: soft chip rim (lit.ts HWE)
        t_ = nb.math("DIVIDE", nb.math("SUBTRACT", hn, thr + 0.01 - hwe / 2), hwe, clamp=True)
        chip = nb.math("MULTIPLY", nb.math("MULTIPLY", nb.math("MULTIPLY", t_, t_), nb.math("MULTIPLY_ADD", t_, -2.0, 3.0)), band)
        if hw["chipCover"] <= 0:
            chip = 0.0          # materials pass 24: a cover of 0 draws no random chip (lit.ts)
        if hw.get("boot") and hw["boot"]["chipCover"] > 0:
            # materials pass 3: boot and truck scuffs at the foot (0 to about 1 ft), as lit.ts
            bt = hw["boot"]
            bband = nb.math("MULTIPLY", nb.math("SUBTRACT", 1.0, nb.smooth(bt["to_m"][0], bt["to_m"][1], z)), nb.math("SUBTRACT", 1.0, is_top))
            thr_b = fit["a"] - fit["b"] * math.sqrt(max(0.0, bt["chipCover"]))
            tb_ = nb.math("DIVIDE", nb.math("SUBTRACT", hn, thr_b + 0.01 - hwe / 2), hwe, clamp=True)
            chip_b = nb.math("MULTIPLY", nb.math("MULTIPLY", nb.math("MULTIPLY", tb_, tb_), nb.math("MULTIPLY_ADD", tb_, -2.0, 3.0)), bband)
            chip = nb.math("MAXIMUM", chip, chip_b)
        col = nb.mixrgb("MIX", chip, col, tuple(hw["bare"]))
        rough = nb.math("MULTIPLY_ADD", band, hw["roughnessAdd"], rough)
        he = hw.get("edges")
        if he and USE_AO_NODE[0] and lightmap is None:
            # materials pass 24: paint worn to metal on edges and corners within reach (lit.ts
            # handWear.edges); the edge from the Bevel node as edgeWear (the runtime uses screen-space
            # derivatives of the geometric normal); none on lightmapped env paint here
            bev_p = nb.n("ShaderNodeBevel", samples=6)
            bev_p.inputs["Radius"].default_value = he["bevelRadius_m"]
            geo_p = nb.n("ShaderNodeNewGeometry")
            dv_p = nb.n("ShaderNodeVectorMath", operation="DISTANCE")
            nb.link(bev_p.outputs[0], dv_p.inputs[0])
            nb.link(geo_p.outputs["Normal"], dv_p.inputs[1])
            edge_p = nb.smooth(he["edgeFrom"], he["edgeTo"], dv_p.outputs["Value"])
            r_hand = nb.math("MULTIPLY", nb.math("SUBTRACT", 1.0, nb.smooth(hw["to_m"][0], hw["to_m"][1], z)), he["hand"])
            r_boot = nb.math("MULTIPLY", nb.math("SUBTRACT", 1.0, nb.smooth(hw["boot"]["to_m"][0], hw["boot"]["to_m"][1], z)), he["boot"]) if hw.get("boot") else 0.0
            brk = nb.math("MULTIPLY_ADD", hn, he["amp"], he["low"], clamp=True)
            wear_e = nb.math("MULTIPLY", nb.math("MULTIPLY", edge_p, nb.math("MAXIMUM", r_hand, r_boot)), brk)
            ewm = g.get("edgeWear") or {}
            col = nb.mixrgb("MIX", nb.math("MULTIPLY", wear_e, ewm.get("lighten", {}).get("metal", 0.45)), col, tuple(ewm.get("target", {}).get("metal", (0.5, 0.5, 0.48))))
            rough = nb.math("MULTIPLY_ADD", wear_e, he["roughnessAdd"], rough)
            paint_metal = (wear_e, he["metal"])
    if variation:
        # materials pass 2 (D057 item 4): alias `variation` (mat.parts_heap_steel), mirrored from
        # lit.ts fromSlot, same place in the chain (after hand wear, before soot). Runtime samples
        # macro B at vec2(x + 0.7 h, z - 0.4 h) / s with three's z = -plant Y (rows top-down);
        # Blender's image v runs bottom-up, so that is (X + 0.7 Z, Y + 0.4 Z) / s here. Factor
        # 1 + clamp((v - 0.5) x 5 amp, -amp, amp).
        vs, va = variation["scale_m"], variation["amplitude"]
        vu = nb.math("DIVIDE", nb.math("MULTIPLY_ADD", z, 0.7, pos.outputs["X"]), vs)
        vv = nb.math("DIVIDE", nb.math("MULTIPLY_ADD", z, 0.4, pos.outputs["Y"]), vs)
        vb = mac_xy(vu, vv)[2]
        vf = nb.math("ADD", nb.math("MINIMUM", nb.math("MAXIMUM", nb.math("MULTIPLY", nb.math("SUBTRACT", vb, 0.5), 5.0 * va), -va), va), 1.0)
        col = nb.mixrgb("MULTIPLY", 1.0, col, vf)
    so = s.get("soiling")
    if so:
        # bake 18 (D086 item 3), mirrors lit.ts fromSlot: soiling layer of the roof underside,
        # albedo x tint x factor, factor from factorVertical to factorHorizontal over |n_z|
        horiz = nb.smooth(so["horizontalFrom"], so["horizontalTo"], nb.math("ABSOLUTE", tn_z))
        fac = nb.math("MULTIPLY_ADD", horiz, so["factorHorizontal"] - so["factorVertical"], so["factorVertical"])
        col = nb.mixrgb("MULTIPLY", 1.0, col, tuple(so["tint"]))
        comb_s = nb.n("ShaderNodeCombineColor")
        for i in range(3):
            nb.link(fac, comb_s.inputs[i])
        col = nb.mixrgb("MULTIPLY", 1.0, col, comb_s.outputs[0])
    if not (so and so.get("replacesHeightSoot")):
        col = nb.mixrgb("MULTIPLY", soot, col, (0.25, 0.25, 0.25))
    # macro variation in world space
    mtc = nb.n("ShaderNodeNewGeometry")
    mmap = nb.n("ShaderNodeMapping")
    sc = 1.0 / GRIME["macro"]["scale_m"]
    mmap.inputs["Scale"].default_value = (sc, sc, sc)
    nb.link(mtc.outputs["Position"], mmap.inputs["Vector"])
    mac = nb.n("ShaderNodeTexImage", image=image(os.path.join(ROOT, "build/tex/tex.macro.noise.png")))
    nb.link(mmap.outputs[0], mac.inputs["Vector"])
    msep = nb.n("ShaderNodeSeparateColor")
    nb.link(mac.outputs["Color"], msep.inputs[0])
    amp = GRIME["macro"]["amplitude"]
    mfac = nb.math("MULTIPLY_ADD", msep.outputs[0], 2 * amp, 1 - amp)
    col = nb.mixrgb("MULTIPLY", 1.0, col, mfac)
    lg = GRIME["macro"].get("large")
    if lg:   # second, larger octave (pass 2): the same texture's G channel at a larger scale
        lmap = nb.n("ShaderNodeMapping")
        lsc = 1.0 / lg["scale_m"]
        lmap.inputs["Scale"].default_value = (lsc, lsc, lsc)
        nb.link(mtc.outputs["Position"], lmap.inputs["Vector"])
        lmac = nb.n("ShaderNodeTexImage", image=image(os.path.join(ROOT, "build/tex/tex.macro.noise.png")))
        nb.link(lmap.outputs[0], lmac.inputs["Vector"])
        lsep = nb.n("ShaderNodeSeparateColor")
        nb.link(lmac.outputs["Color"], lsep.inputs[0])
        la = lg["amplitude"]
        col = nb.mixrgb("MULTIPLY", 1.0, col, nb.math("MULTIPLY_ADD", lsep.outputs[1], 2 * la, 1 - la))
    # cavity from the packed AO channel (after the grime, as lit.ts)
    cav = nb.math("MULTIPLY_ADD", sep.outputs[0], 0.5, 0.5)
    cav_f = cav           # materials pass 24: texture x cavity, for the floor soak's flattening
    col = nb.mixrgb("MULTIPLY", 1.0, col, cav)
    ew = GRIME.get("edgeWear")
    paint_edges = s["recipe"] == "paint" and bool((g.get("handWear") or {}).get("edges"))
    if box and ew and USE_AO_NODE[0] and lightmap is None:
        # edge wear and cavity grime for machinery (library.json grimeModel.edgeWear); after the
        # grime and cavity, as lit.ts. Materials pass 24: paint slots take their edge wear from
        # handWear.edges instead (edge factor 0 here), the cavity grime stays.
        bev = nb.n("ShaderNodeBevel", samples=6)
        bev.inputs["Radius"].default_value = ew["bevelRadius_m"]
        geo2 = nb.n("ShaderNodeNewGeometry")
        dv = nb.n("ShaderNodeVectorMath", operation="DISTANCE")
        nb.link(bev.outputs[0], dv.inputs[0])
        nb.link(geo2.outputs["Normal"], dv.inputs[1])
        edge = nb.smooth(ew["edgeFrom"], ew["edgeTo"], dv.outputs["Value"])
        if paint_edges:
            edge = 0.0
        metal = s["recipe"] in ("metal", "castIron")
        lit_ = ew["lighten"]["metal" if metal else "other"]
        target = tuple(ew["target"]["metal" if metal else "other"])
        col = nb.mixrgb("MIX", nb.math("MULTIPLY", edge, lit_), col, target)
        rough = nb.math("MULTIPLY_ADD", edge, ew["edgeRoughnessAdd"], rough)
        cav = nb.n("ShaderNodeAmbientOcclusion", samples=4, only_local=True)
        cav.inputs["Distance"].default_value = ew["cavityAoDistance_m"]
        cocc = nb.math("SUBTRACT", 1.0, cav.outputs["AO"])
        col = nb.mixrgb("MULTIPLY", nb.math("MULTIPLY", cocc, ew["cavityDarken"]), col, (0.2, 0.18, 0.16))
    if slot_id in FLOOR_MATS:
        fl = BS["atlases"]["floor"]
        X0, Y0 = fl["X_ft"][0] * FT, fl["Y_ft"][0] * FT
        Wf, Hf = (fl["X_ft"][1] - fl["X_ft"][0]) * FT, (fl["Y_ft"][1] - fl["Y_ft"][0]) * FT
        fm = nb.n("ShaderNodeMapping")
        fm.inputs["Location"].default_value = (-X0 / Wf, -Y0 / Hf, 0)
        fm.inputs["Scale"].default_value = (1 / Wf, 1 / Hf, 1)
        nb.link(mtc.outputs["Position"], fm.inputs["Vector"])
        mk = nb.n("ShaderNodeTexImage", image=image(floor_mask_png()), extension="EXTEND")
        nb.link(fm.outputs[0], mk.inputs["Vector"])
        ms = nb.n("ShaderNodeSeparateColor")
        nb.link(mk.outputs["Color"], ms.inputs[0])
        fmk = g["floorMask"]
        oil_s = ms.outputs[0]
        wear_s = ms.outputs[1]
        # materials pass 1: film, stains, strands and litter as the runtime (lit.ts fromSlot), same
        # macro texture and same world-space sampling. Runtime samples vec2(x, z) / s with three's
        # z = -plant Y and rows top-down (flipY false); Blender's image v runs bottom-up, so the
        # runtime's (u, v) is Blender's (X / s, Y / s), and a runtime offset (ou, ov) is (ou, -ov).
        macro_png = os.path.join(ROOT, "build/tex/tex.macro.noise.png")

        def mac(su, sv, loc=(0.0, 0.0)):
            mp_ = nb.n("ShaderNodeMapping")
            mp_.inputs["Scale"].default_value = (1.0 / su, 1.0 / sv, 1.0)
            mp_.inputs["Location"].default_value = (loc[0], loc[1], 0.0)
            nb.link(mtc.outputs["Position"], mp_.inputs["Vector"])
            im = nb.n("ShaderNodeTexImage", image=image(macro_png))
            nb.link(mp_.outputs[0], im.inputs["Vector"])
            sp = nb.n("ShaderNodeSeparateColor")
            nb.link(im.outputs["Color"], sp.inputs[0])
            return sp.outputs

        def sstep(e0, w, x):     # smoothstep(e0, e0 + w, x); e0 a socket or a number
            t_ = nb.math("DIVIDE", nb.math("SUBTRACT", x, e0), w, clamp=True)
            return nb.math("MULTIPLY", nb.math("MULTIPLY", t_, t_), nb.math("MULTIPLY_ADD", t_, -2.0, 3.0))

        def screen1(a, b):       # 1 - (1 - a)(1 - b)
            return nb.math("SUBTRACT", 1.0, nb.math("MULTIPLY", nb.math("SUBTRACT", 1.0, a), nb.math("SUBTRACT", 1.0, b)))
        fr = None
        st_wet = None       # materials pass 24: the stain patches (fresh film), for the soak's gloss
        if fmk.get("film"):
            fl_ = fmk["film"]
            fr = mac(fl_["scale_m"], fl_["scale_m"])[0]
            film = nb.math("MULTIPLY", nb.math("MULTIPLY_ADD", nb.math("SUBTRACT", fr, 0.5), 2 * fl_["mottle"], 1.0), fl_["base"], clamp=True)
            oil_s = screen1(oil_s, film)
        if fmk.get("stain"):
            sg = fmk["stain"]
            sA = mac(sg["scale_m"], sg["scale_m"])[1]
            sB = mac(sg["scale_m"] * 0.37, sg["scale_m"] * 0.37, (0.31, -0.17))[1]
            sn_ = nb.math("MULTIPLY_ADD", sA, 0.6, nb.math("MULTIPLY", sB, 0.4))
            work = nb.math("MULTIPLY", nb.math("ADD", ms.outputs[0], ms.outputs[2]), 2.0, clamp=True)
            near = nb.math("MULTIPLY_ADD", work, sg["near"] - sg["away"], sg["away"])
            st = nb.math("MULTIPLY", nb.math("MULTIPLY", sstep(sg["threshold"], sg["edge"], sn_), near), sg["strength"])
            oil_s = screen1(oil_s, st)
            st_wet = st
        if fmk.get("strands"):
            sd_ = fmk["strands"]
            sb_ = mac(sd_["along_m"], sd_["across_m"])[2]
            wear_s = nb.math("MULTIPLY", wear_s, nb.math("MULTIPLY_ADD", sb_, sd_["amp"], sd_["low"]), clamp=True)
        # runtime: oil, wear and litter density only on floor fragments (isFloorFrag)
        oil_s = nb.math("MULTIPLY", oil_s, is_floor)
        wear_s = nb.math("MULTIPLY", wear_s, is_floor)
        ftm = SLOTS[slot_id].get("floorTerms", {})      # materials pass 23: per-slot strengths (lit.ts)
        col = nb.mixrgb("MULTIPLY", nb.math("MULTIPLY", oil_s, ftm.get("oilDarken", fmk["oilDarken"])), col, (0.25, 0.22, 0.2))
        col = nb.mixrgb("SCREEN", nb.math("MULTIPLY", wear_s, ftm.get("wearLighten", fmk["wearLighten"])), col, (0.55, 0.5, 0.45))
        rough = nb.math("MULTIPLY_ADD", oil_s, fmk["oilRoughness"], rough)
        rough = nb.math("MULTIPLY_ADD", wear_s, fmk["wearRoughness"], rough)
        sk = ftm.get("soak")
        soak = None
        if sk:
            # materials pass 24: saturated boards under a paste of oil and fines (library.ts
            # FloorSoak, lit.ts): edge noise = 0.5 strands sample + 0.5 litter sample
            sd2 = fmk["strands"]
            en_s = mac(sd2["along_m"], sd2["across_m"])[2] if fmk.get("strands") else 0.5
            en_l = mac(fmk["litter"]["scale_m"], fmk["litter"]["scale_m"])[2] if fmk.get("litter") else 0.5
            en = nb.math("MULTIPLY_ADD", en_s, 0.5, nb.math("MULTIPLY", en_l, 0.5))
            sx_ = nb.math("MULTIPLY_ADD", nb.math("SUBTRACT", en, 0.5), sk["rag"], oil_s)
            soak = nb.math("MULTIPLY", sstep(sk["from"], sk["to"] - sk["from"], sx_), is_floor)
            # the board-to-board tone replaced by the texture's mean (lit.ts): col x mean / (texture x cavity)
            t0 = nb.n("ShaderNodeVectorMath", operation="MAXIMUM")
            nb.link(nb.mixrgb("MULTIPLY", 1.0, tex_rgb, cav_f), t0.inputs[0])
            t0.inputs[1].default_value = (1e-3, 1e-3, 1e-3)
            dvd = nb.n("ShaderNodeVectorMath", operation="DIVIDE")
            nb.link(nb.mixrgb("MULTIPLY", 1.0, col, tuple(c_ * sk["wet"] for c_ in sk["flatten"])), dvd.inputs[0])
            nb.link(t0.outputs[0], dvd.inputs[1])
            if ftm.get("grimeFlatten"):
                # light pass 44 (D197, library.ts GrimeFlatten, lit.ts): below the soak a dirt film covers a share
                # 1 - exp(-k oil), k = -ln(1 - cover) / to, and evens the board tone (texture -> mean, no wet factor);
                # the soak's flat (dvd) is taken from the colour before it
                gk = -math.log(1 - sk["cover"]) / sk["to"]
                gc = nb.math("SUBTRACT", 1.0, nb.math("EXPONENT", nb.math("MULTIPLY", oil_s, -gk)))
                # the correction mean / texture, bounded by the board palette's tone ratio (library.ts grimeFlattenBound)
                pc = SLOTS[slot_id].get("params", {}).get("colors") or []
                if len(pc) >= 2:
                    la_, lb_ = srgb_to_lin(pc[0]), srgb_to_lin(pc[1])
                    qb = tuple(math.sqrt(max(x, y) / max(min(x, y), 1e-6)) for x, y in zip(la_, lb_))
                else:
                    qb = (1.0, 1.0, 1.0)
                rg = nb.n("ShaderNodeVectorMath", operation="DIVIDE")
                rg.inputs[0].default_value = tuple(sk["flatten"])
                nb.link(t0.outputs[0], rg.inputs[1])
                rlo = nb.n("ShaderNodeVectorMath", operation="MAXIMUM")
                nb.link(rg.outputs[0], rlo.inputs[0])
                rlo.inputs[1].default_value = tuple(1 / v for v in qb)
                rhi = nb.n("ShaderNodeVectorMath", operation="MINIMUM")
                nb.link(rlo.outputs[0], rhi.inputs[0])
                rhi.inputs[1].default_value = qb
                col = nb.mixrgb("MIX", gc, col, nb.mixrgb("MULTIPLY", 1.0, col, rhi.outputs[0]))
            col = nb.mixrgb("MIX", nb.math("MULTIPLY", soak, sk["cover"]), col, dvd.outputs[0])
            wet = nb.math("MULTIPLY_ADD", st_wet, sk["wetRoughness"], sk["roughnessAdd"]) if st_wet is not None else sk["roughnessAdd"]
            rough = nb.math("MULTIPLY_ADD", soak, wet, rough)
        if fmk.get("dust"):
            # materials pass 3: dust and swarf film from the mask's B channel, as lit.ts
            du_ = fmk["dust"]
            d_amt = nb.math("MULTIPLY", nb.math("MULTIPLY", ms.outputs[2], is_floor), du_["strength"])
            if fr is not None:
                d_amt = nb.math("MULTIPLY", d_amt, nb.math("MULTIPLY_ADD", nb.math("SUBTRACT", fr, 0.5), 2 * du_["mottle"], 1.0))
            d_amt = nb.math("MULTIPLY", d_amt, nb.math("MULTIPLY_ADD", oil_s, -du_["oilBind"], 1.0), clamp=True)
            col = nb.mixrgb("MIX", d_amt, col, tuple(du_["color"]))
        if fmk.get("litter"):
            lt_ = fmk["litter"]
            fit = LIB["macroTextures"][0]["bQuantileFit"]
            dens = nb.math("MULTIPLY", ms.outputs[2], is_floor)
            ln = mac(lt_["scale_m"], lt_["scale_m"])[2]
            ln2 = mac(lt_["scale_m"] * 0.53, lt_["scale_m"] * 0.53, (0.43, -0.71))[0]
            thr = nb.math("MULTIPLY_ADD", nb.math("SQRT", nb.math("MULTIPLY", dens, lt_["cover"])), -fit["b"], fit["a"])
            # materials pass 2: soft rim of width edge centred on the threshold (runtime: at least
            # edge, wider where the noise changes faster than that across a pixel; its distance fade
            # to the mean cover has no counterpart here because Cycles averages the pixel itself)
            ew_ = lt_.get("edge", 0.015)
            if "edge" in lt_:
                speck = nb.math("MULTIPLY", sstep(nb.math("SUBTRACT", thr, 0.5 * ew_), ew_, ln), sstep(0.02, 0.06, dens))
                halo = nb.math("MULTIPLY", nb.math("MULTIPLY", sstep(nb.math("SUBTRACT", thr, 0.07 + 0.5 * ew_), 0.07 + 0.5 * ew_, ln), dens), lt_["gritHalo"])
            else:
                speck = nb.math("MULTIPLY", sstep(thr, 0.015, ln), sstep(0.02, 0.06, dens))
                halo = nb.math("MULTIPLY", nb.math("MULTIPLY", sstep(nb.math("SUBTRACT", thr, 0.07), 0.07, ln), dens), lt_["gritHalo"])
            col = nb.mixrgb("MULTIPLY", halo, col, (0.0, 0.0, 0.0))
            steel = sstep(0.47, 0.02, ln2)
            grit_c = tuple(lt_["grit"])
            if lt_.get("gritDry") and lt_.get("gritWetOil"):
                # light pass 40: dry grit off the oiled boards (lit.ts, library.json litter.pass40)
                gw0, gw1 = lt_["gritWetOil"]
                grit_c = nb.mixrgb("MIX", sstep(gw0, gw1 - gw0, oil_s), tuple(lt_["gritDry"]), tuple(lt_["grit"]))
            chip = nb.mixrgb("MIX", steel, grit_c, tuple(lt_["steel"]))
            if soak is not None and fmk.get("dust"):
                # materials pass 24: grit and chips in a soak bound into the paste (lit.ts)
                chip = nb.mixrgb("MIX", nb.math("MULTIPLY", soak, fmk["dust"]["oilBind"]), chip, col)
            col = nb.mixrgb("MIX", speck, col, chip)
            r_chip = nb.math("MULTIPLY_ADD", steel, lt_["steelRoughness"] - 0.9, 0.9)
            rough = nb.math("MULTIPLY_ADD", nb.math("SUBTRACT", r_chip, rough), speck, rough)
    if rough_add:
        rough = nb.math("ADD", rough, rough_add)
    rough = nb.math("MAXIMUM", nb.math("MINIMUM", rough, 1.0), 0.04)
    if lt is not None and PREVIEW_DEBUG == "light":
        # 7d diagnosis: the decoded baked light alone, (texel)^2.2 x range (lit.ts debug output 2)
        g22 = nb.n("ShaderNodeGamma")
        g22.inputs["Gamma"].default_value = 2.2
        nb.link(lt.outputs["Color"], g22.inputs["Color"])
        em = nb.n("ShaderNodeEmission")
        nb.link(g22.outputs[0], em.inputs["Color"])
        em.inputs["Strength"].default_value = decode
        nb.link(em.outputs[0], out.inputs["Surface"])
        return mat
    if lt is not None and PREVIEW_DEBUG in ("texuv", "albedo"):
        # light pass 7d diagnosis (env HP_PREVIEW_DEBUG): emit the slot-texture UV in the
        # runtime's convention (lit.ts debug output 6: fract(u), 1 - fract(v), 1) or the final
        # albedo after grime (debug output 7), instead of albedo x decoded light
        em = nb.n("ShaderNodeEmission")
        em.inputs["Strength"].default_value = 1.0
        if PREVIEW_DEBUG == "texuv":
            sx = nb.n("ShaderNodeSeparateXYZ")
            nb.link(mp.outputs[0], sx.inputs[0])
            cc = nb.n("ShaderNodeCombineColor")
            nb.link(nb.math("FRACT", sx.outputs[0]), cc.inputs[0])
            nb.link(nb.math("SUBTRACT", 1.0, nb.math("FRACT", sx.outputs[1])), cc.inputs[1])
            cc.inputs[2].default_value = 1.0
            nb.link(cc.outputs[0], em.inputs["Color"])
        else:
            nb.link(col, em.inputs["Color"])
        nb.link(em.outputs[0], out.inputs["Surface"])
        return mat
    if lt is not None:
        g22 = nb.n("ShaderNodeGamma")
        g22.inputs["Gamma"].default_value = 2.2
        nb.link(lt.outputs["Color"], g22.inputs["Color"])
        e = nb.mixrgb("MULTIPLY", 1.0, col, g22.outputs[0])
        em = nb.n("ShaderNodeEmission")
        nb.link(e, em.inputs["Color"])
        em.inputs["Strength"].default_value = decode
        nb.link(em.outputs[0], out.inputs["Surface"])
        return mat
    if DIAG_FLOOR_GLOSS and slot_id in FLOOR_MATS:
        # light pass 24 diagnosis (env HP_DIAG_FLOOR_GLOSS=1, --render only): the floor slots keep
        # roughness, normal map and the Principled dielectric Fresnel (IOR 1.5, F0 0.04) but have
        # a black base colour, so a floor pixel shows its glossy reflection alone
        bsdf.inputs["Base Color"].default_value = (0.0, 0.0, 0.0, 1.0)
    else:
        nb.link(col, bsdf.inputs["Base Color"])
    nb.link(rough, bsdf.inputs["Roughness"])
    if paint_metal is not None:
        nb.link(nb.math("ADD", sep.outputs[2], nb.math("MULTIPLY", paint_metal[0], nb.math("SUBTRACT", paint_metal[1], sep.outputs[2]))), bsdf.inputs["Metallic"])
    else:
        nb.link(sep.outputs[2], bsdf.inputs["Metallic"])
    nb.link(nm.outputs[0], bsdf.inputs["Normal"])
    nm.inputs["Strength"].default_value = nstrength
    if s.get("doubleSided") and not s.get("transmissive"):
        bsdf.inputs["Diffuse Roughness"].default_value = 0.5
    nb.link(bsdf.outputs[0], out.inputs["Surface"])
    mat.use_backface_culling = not s.get("doubleSided", False)
    return mat


def build_glass(mat, slot_id):
    """Sooted diffusing glass (pass 2). Total transmission colour C = albedo / tintLum x
    transmission, the same quantity the runtime shows (lit.ts glassMaterial); the albedo map
    carries per-pane dirt. C is split by the map's alpha into a straight share (Transparent:
    shadow rays see the sky) and a diffuse share (Translucent); a soot film reflects a little
    back into the room."""
    s = SLOTS[slot_id]
    p = s["params"]
    tint = srgb_to_lin(p["tint"])
    tlum = 0.2126 * tint[0] + 0.7152 * tint[1] + 0.0722 * tint[2]
    nb = NB(mat)
    out = nb.n("ShaderNodeOutputMaterial")
    uvn = nb.n("ShaderNodeUVMap", uv_map="UVMap")
    mp = nb.n("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1 / s["tile_m"],) * 3
    nb.link(uvn.outputs[0], mp.inputs["Vector"])
    alb = nb.n("ShaderNodeTexImage", image=image(tex_path(slot_id, "albedo"), "sRGB"))
    nb.link(mp.outputs[0], alb.inputs["Vector"])
    T = p["transmission"] / tlum
    C = nb.mixrgb("MULTIPLY", 1.0, alb.outputs["Color"], (T, T, T))
    a = alb.outputs["Alpha"]
    tr = nb.n("ShaderNodeBsdfTransparent")
    nb.link(nb.mixrgb("MULTIPLY", 1.0, C, nb.math("SUBTRACT", 1.0, a)), tr.inputs["Color"])
    tl = nb.n("ShaderNodeBsdfTranslucent")
    nb.link(nb.mixrgb("MULTIPLY", 1.0, C, a), tl.inputs["Color"])
    df = nb.n("ShaderNodeBsdfDiffuse")
    df.inputs["Color"].default_value = (0.05, 0.045, 0.04, 1)
    gl = nb.n("ShaderNodeBsdfGlossy")
    gl.inputs["Roughness"].default_value = 0.3
    gl.inputs["Color"].default_value = (0.03, 0.03, 0.03, 1)
    add1 = nb.n("ShaderNodeAddShader")
    nb.link(tr.outputs[0], add1.inputs[0])
    nb.link(tl.outputs[0], add1.inputs[1])
    add2 = nb.n("ShaderNodeAddShader")
    nb.link(df.outputs[0], add2.inputs[0])
    nb.link(gl.outputs[0], add2.inputs[1])
    add = nb.n("ShaderNodeAddShader")
    nb.link(add1.outputs[0], add.inputs[0])
    nb.link(add2.outputs[0], add.inputs[1])
    nb.link(add.outputs[0], out.inputs["Surface"])
    mat.use_backface_culling = False
    return mat


def build_factor(mat, f):
    nb = NB(mat)
    out = nb.n("ShaderNodeOutputMaterial")
    if f.get("hidden"):
        tr = nb.n("ShaderNodeBsdfTransparent")
        nb.link(tr.outputs[0], out.inputs["Surface"])
        return mat
    bsdf = nb.n("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*srgb_to_lin(f["color"]), 1)
    bsdf.inputs["Roughness"].default_value = f["roughness"]
    bsdf.inputs["Metallic"].default_value = f["metalness"]
    # Light pass 33 (D165 ruling 2): with the lamps off the glass is its own surface (factor colour
    # and roughness) for every ray, camera rays included, as the runtime draws it (lit.ts
    # fromFactor): an unlit bulb is glass lit by the room (R001, air_and_lamps.md), not a black
    # emitter. Bake rays already saw the BSDF; only what a camera sees changes.
    if "emissive" in f and LIGHT["lamps"]["on"]:
        lamps = LIGHT["lamps"]
        em = nb.n("ShaderNodeEmission")
        em.inputs["Color"].default_value = (*lamps["color_linear"], 1)
        em.inputs["Strength"].default_value = lamps["bulbRadiance_rel"] if lamps["on"] else 0.0
        lp = nb.n("ShaderNodeLightPath")
        mix = nb.n("ShaderNodeMixShader")
        nb.link(lp.outputs["Is Camera Ray"], mix.inputs[0])
        nb.link(bsdf.outputs[0], mix.inputs[1])
        nb.link(em.outputs[0], mix.inputs[2])
        nb.link(mix.outputs[0], out.inputs["Surface"])
        return mat
    nb.link(bsdf.outputs[0], out.inputs["Surface"])
    return mat


def base_name(n):
    return n.split(".0")[0] if len(n) > 4 and n[-4] == "." and n[-3:].isdigit() else n


def bind_materials():
    """Rebuild every material whose (base) name is a slot, alias or factor-only entry."""
    done, unknown = [], set()
    for m in list(bpy.data.materials):
        nm = base_name(m.name)
        users = [o for o in bpy.data.objects if o.type == "MESH" and any(ms.material == m for ms in o.material_slots)]
        box = any(not o.name.startswith(("env.", "bake.", "mach.shafting")) for o in users) and not nm.startswith("mat.env.")
        if nm in SLOTS:
            if SLOTS[nm].get("recipe") == "glassWired":
                build_glass(m, nm)
            else:
                build_slot_material(m, nm, box=box)
        elif nm in ALIAS:
            a = ALIAS[nm]
            build_slot_material(m, a["slot"], tint=a.get("tint"), rough_add=a.get("roughnessAdd", 0.0), box=True, tile_m=a.get("tile_m"), variation=a.get("variation"))
        elif nm in FACTOR:
            build_factor(m, FACTOR[nm])
        else:
            unknown.add(nm)
            continue
        done.append(nm)
    log(f"materials bound: {len(set(done))}; unbound: {sorted(unknown)}")
    return sorted(unknown)


# ---- 3. lights, sky, haze ---------------------------------------------------------------------
def setup_cycles(samples):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    # light print 48 (D215 side finding): GPU only by default. Up to light pass 47 every device was turned on, the
    # CPU included, so each Cycles job also ran a CPU render device at about 600 % CPU on the shared Mac. --hybrid
    # (or HP_CYCLES_HYBRID=1) restores the CPU + GPU set. No shipped bake depends on it: the device set changes the
    # wall time and the floating-point rounding of a texel's sum (CPU and Metal kernels round differently), not the
    # samples, the sampling pattern or any setting, so a re-bake under the new default differs from a hybrid one only at
    # that rounding level. The mode is logged and written to each part record (cyclesDevices) so it is never silent.
    global CYCLES_DEVICES
    hybrid = "--hybrid" in ARGS or os.environ.get("HP_CYCLES_HYBRID", "") == "1"
    try:
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = hybrid or d.type != "CPU"
        if not any(d.use for d in prefs.devices):
            raise RuntimeError("no GPU device listed")
        sc.cycles.device = "GPU"
        CYCLES_DEVICES = ("hybrid" if hybrid else "gpu") + ": " + ", ".join(f"{d.name} ({d.type})" for d in prefs.devices if d.use)
    except Exception as ex:
        log("GPU not available:", ex)
        sc.cycles.device = "CPU"
        CYCLES_DEVICES = f"cpu (GPU not available: {ex})"
    log(f"cycles devices {CYCLES_DEVICES}")
    sc.cycles.samples = samples
    # light pass 35d: Cycles' factory default is adaptive sampling (noise threshold 0.01, automatic minimum
    # samples), and nothing here turned it off, so the bakes stopped dark texels after a few samples whatever
    # bakeSettings.samples said: the tarpaulin band's raw texels kept a relative scatter of 0.96 at 256 and 0.93
    # at 4096 samples (docs/research/light_pass35d.md). Off: every texel takes the samples it is given.
    # --adaptive restores the old behaviour for a comparison.
    sc.cycles.use_adaptive_sampling = "--adaptive" in ARGS
    log(f"adaptive sampling {sc.cycles.use_adaptive_sampling}")
    # pass 5: bounce depth and indirect clamp from shop_se.json bakeSettings.lightPaths (the
    # convergence study there); --diffuse-bounces / --clamp-indirect override them for that study
    lp = BS.get("lightPaths", {})
    db = int(ARG_DB) if ARG_DB is not None else int(lp.get("diffuseBounces", 4))
    sc.cycles.diffuse_bounces = db
    sc.cycles.max_bounces = max(8, db + 4)
    sc.cycles.glossy_bounces = int(lp.get("glossyBounces", 2))
    sc.cycles.transmission_bounces = int(lp.get("transmissionBounces", 4))
    sc.cycles.transparent_max_bounces = 16
    sc.cycles.volume_bounces = 1
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    sc.cycles.sample_clamp_indirect = float(ARG_CLAMP) if ARG_CLAMP is not None else float(lp.get("clampIndirect", 4.0))
    log(f"light paths: diffuse {sc.cycles.diffuse_bounces}, max {sc.cycles.max_bounces}, clamp indirect {sc.cycles.sample_clamp_indirect}")
    sc.cycles.use_light_tree = True
    if PART:
        # pass 4 (memory): the bake renders the whole target image as one tile by default; the
        # GPU path-state buffers scale with the tile's pixel count and, on unified memory, count
        # in the process footprint (floor 9.9 GB, shell 10.3 GB with the default 2048 tile)
        sc.cycles.use_auto_tile = True
        # bake 14 (D057 item 2): bake_all.sh may lower the tile for one part (HP_BAKE_TILE_PX);
        # the tile only schedules the work, the per-texel samples do not depend on it
        sc.cycles.tile_size = int(os.environ.get("HP_BAKE_TILE_PX") or BS.get("bakeTile_px", 512))
        log(f"bake tile {sc.cycles.tile_size} px, CYCLES_CONCURRENT_STATES_MAX {os.environ.get('CYCLES_CONCURRENT_STATES_MAX')}")


def setup_sky():
    b = LIGHT["bakes"][0]
    sky = b["sky"]
    w = bpy.data.worlds.new("overcast")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    # CIE overcast: L = Lz (1 + 2 cos(theta)) / 3, cos(theta) = z; below horizon: ground radiance
    zc = nt.nodes.new("ShaderNodeMath")
    zc.operation = "MAXIMUM"
    zc.inputs[1].default_value = 0.0
    nt.links.new(sep.outputs["Z"], zc.inputs[0])
    lum = nt.nodes.new("ShaderNodeMath")
    lum.operation = "MULTIPLY_ADD"
    nt.links.new(zc.outputs[0], lum.inputs[0])
    lum.inputs[1].default_value = 2 * sky["zenithRadiance"] / 3
    lum.inputs[2].default_value = sky["zenithRadiance"] / 3
    gt = nt.nodes.new("ShaderNodeMath")
    gt.operation = "GREATER_THAN"
    gt.inputs[1].default_value = 0.0
    nt.links.new(sep.outputs["Z"], gt.inputs[0])
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "FLOAT"
    nt.links.new(gt.outputs[0], mix.inputs["Factor"])
    mix.inputs[2].default_value = sky["groundRadiance"]
    nt.links.new(lum.outputs[0], mix.inputs[3])
    bg.inputs["Color"].default_value = (*sky["color_linear"], 1)
    nt.links.new(mix.outputs[0], bg.inputs["Strength"])
    nt.links.new(bg.outputs[0], out.inputs["Surface"])
    w.light_settings.distance = BS["aoDistance_m"]


def add_lamps(inst, coll):
    L = LIGHT["lamps"]
    shop = PLANT["structure"]["bldg.shop"]["lighting"]
    zb = (shop["bottomHeight"]["ft"] + 0.25) * FT
    ld = bpy.data.lights.new("lamp", "POINT")
    ld.energy = L["power_rel"] if L["on"] else 0.0
    ld.color = L["color_linear"]
    ld.shadow_soft_size = 0.04
    for i, t in enumerate(inst["assets"]["env.shop.lamp_pendant"]):
        # pass 5 (change request to the environment builder and the frontend: lamps not identical):
        # a lamp instance marked `lit: false` (burnt out, switched off) does not light the bake;
        # a per-instance drop `dZ` (ft) moves its bulb. Neither exists in plant.json yet.
        if t.get("lit", True) is False:
            continue
        o = bpy.data.objects.new(f"light.lamp#{i}", ld)
        o.location = (t["X"] * FT, t["Y"] * FT, zb + t.get("dZ", 0.0) * FT)
        coll.objects.link(o)


HAZE_MARGIN_M = 2.0     # light pass 36: the haze box clears every surface by this (> aoDistance_m)


def add_haze(coll):
    """The shop's haze for the renders (not in any bake: bakeSettings.hazeInBake): two homogeneous layers, floor
    (0.01 m to layerSplit_ft) and roof (layerSplit_ft to top_ft), over the plan extents of the shop's blocks.

    Light pass 36: one box larger than the building by HAZE_MARGIN_M on every side, its extinction set per sample
    from the position (the layers' heights, extents and densities as before). Before, each layer was its own box,
    and Cycles' AO node counts a volume box's faces as occluders (it traces with shadow visibility: a volume-only
    box 1 cm above a plane gives AO 0.002, 1.000 with the box hidden; renders/dev/light/pass36/scripts/aotest.py).
    The floor box's underside 1 cm above the floor, the split faces at 8 ft, the roof box's top at 20 ft and the
    sides at the walls all lay within aoDistance_m of surfaces, so the AO grime (build_slot_material) took those
    surfaces to their fully occluded albedo (x 0.55) in every haze render, the path-trace references included;
    the runtime's grime reads the baked AO, which has no haze. Hiding the boxes from shadow rays is not used: that
    also drops the haze from the shadow rays' transmittance. Now no box face lies within 2 m of the building."""
    h = LIGHT["haze"]
    # whole shop (pass 2): a box over the SE block alone showed its far edge as a hard band
    bl = PLANT["structure"]["bldg.shop"]["blocks"]
    x0, x1 = min(b["X"][0] for b in bl) * FT, max(b["X"][1] for b in bl) * FT
    y0, y1 = min(b["Y"][0] for b in bl) * FT, max(b["Y"][1] for b in bl) * FT
    split = h["layerSplit_ft"] * FT
    top = h["top_ft"] * FT
    M = HAZE_MARGIN_M
    keep = os.environ.get("HP_DIAG_HAZE_LAYERS")     # light pass 25 diagnosis: floor|roof keeps one layer (render only)
    me = bpy.data.meshes.new("haze")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("haze", me)
    ztop = max((max((o.matrix_world @ Vector(c)).z for c in o.bound_box) for o in bpy.data.objects if o.type == "MESH"), default=top)
    zlo, zhi = -M, max(top, ztop) + M
    o.location = ((x0 + x1) / 2, (y0 + y1) / 2, (zlo + zhi) / 2)
    o.scale = (x1 - x0 + 2 * M, y1 - y0 + 2 * M, zhi - zlo)
    m = bpy.data.materials.new("mat.fx.haze")
    nb = NB(m)
    out = nb.n("ShaderNodeOutputMaterial")
    geo = nb.n("ShaderNodeNewGeometry")
    sxyz = nb.n("ShaderNodeSeparateXYZ")
    nb.link(geo.outputs["Position"], sxyz.inputs[0])
    X, Y, Z = sxyz.outputs["X"], sxyz.outputs["Y"], sxyz.outputs["Z"]

    def between(v, a, b):        # 1 inside (a, b), else 0
        return nb.math("MULTIPLY", nb.math("GREATER_THAN", v, a), nb.math("LESS_THAN", v, b))
    inside = nb.math("MULTIPLY", between(X, x0, x1), between(Y, y0, y1))
    sig = 0.0
    for nm, za, zb in (("floor", 0.01, split), ("roof", split, top)):
        if keep and nm not in keep.split(","):
            continue
        sig = nb.math("MULTIPLY_ADD", between(Z, za, zb), h["extinction_per_m"][nm], sig)
    sig = nb.math("MULTIPLY", inside, sig)
    vs = nb.n("ShaderNodeVolumeScatter")
    vs.inputs["Color"].default_value = (*h["color_linear"], 1)
    nb.link(nb.math("MULTIPLY", sig, h["singleScatterAlbedo"]), vs.inputs["Density"])
    vs.inputs["Anisotropy"].default_value = h["anisotropy_g"]
    va = nb.n("ShaderNodeVolumeAbsorption")
    # light pass 39: Cycles' absorption coefficient is density x (1 - Color), and the node's default Color is 0.8, so
    # until now the haze absorbed 0.2 x what shop_se.json gives (extinction 0.575 sigma, effective albedo 0.83 instead
    # of sigma and 0.5; renders/dev/light/pass39/scripts/voltest.py). Black: absorption = density, as the runtime's
    # extinction (lit.ts hazeFogNode). No bake has haze (bakeSettings.hazeInBake), so only renders change.
    # HP_DIAG_HAZE_ABS_COLOUR (diagnosis only) restores the old colour, e.g. 0.8, to reproduce a pre-pass-39 reference.
    ac = float(os.environ.get("HP_DIAG_HAZE_ABS_COLOUR", "0"))
    va.inputs["Color"].default_value = (ac, ac, ac, 1.0)
    nb.link(nb.math("MULTIPLY", sig, 1 - h["singleScatterAlbedo"]), va.inputs["Density"])
    add = nb.n("ShaderNodeAddShader")
    nb.link(vs.outputs[0], add.inputs[0])
    nb.link(va.outputs[0], add.inputs[1])
    nb.link(add.outputs[0], out.inputs["Volume"])
    me.materials.append(m)
    coll.objects.link(o)
    return [o]


# ---- 4. floor mask (geometry-driven grime in plan) --------------------------------------------
def floor_mask(inst):
    """Plan mask of the floor grime (library.json grimeModel.floorMask): R oil and dirt, G worn
    traffic. Pass 5 (blind-pair tell 'empty, even floor'; critic round 06: 'a cloud-like dirt
    mask'): full floor-atlas resolution (8.9 cm, pass 4 had 17.8 cm), the broad value-noise
    modulation that made the clouds is weakened, and the grime is structured by what makes it:
    discrete oil drips and a narrow soaked strip under the line, tight pools and spray under the
    machine tools, swarf and grit in front of the benches, flat-topped traffic lanes with dirt
    packed along their edges, and the men's standing lane along the working side of the line."""
    fl = BS["atlases"]["floor"]
    sc_ = BS.get("floorMask", {}).get("scale", 1)
    W, H = fl["px"][0] // sc_, fl["px"][1] // sc_
    X0, X1 = fl["X_ft"]
    Y0, Y1 = fl["Y_ft"]
    s = (X1 - X0) / W
    X = X0 + (np.arange(W) + 0.5) * s
    Y = Y0 + (np.arange(H) + 0.5) * s
    XX, YY = np.meshgrid(X, Y)                       # row 0 = Y0 (south) = Blender bottom row
    oil = np.zeros((H, W), np.float32)
    wear = np.zeros((H, W), np.float32)
    # materials pass 1 (QA round 09 N11 item 2, 'clean, even floors'): B = litter density (chips,
    # swarf, dropped screws and washers, foundry sand); the runtime turns it into speckle at
    # centimetre scale (lit.ts fromSlot, grimeModel.floorMask.litter), so the mask itself stays
    # smooth and small. act = how much work goes on nearby; it scales the irregular stains.
    litter = np.zeros((H, W), np.float32)
    act = np.zeros((H, W), np.float32)
    rng = np.random.default_rng(1913)

    def win(px, py, r):
        i0, i1 = max(int((py - Y0 - r) / s), 0), min(int((py - Y0 + r) / s) + 1, H)
        j0, j1 = max(int((px - X0 - r) / s), 0), min(int((px - X0 + r) / s) + 1, W)
        return (slice(i0, i1), slice(j0, j1)) if i1 > i0 and j1 > j0 else None

    def splat(arr, pts, r, a):
        for (px, py) in pts:
            w_ = win(px, py, 3 * r)
            if w_ is None:
                continue
            d2 = (XX[w_] - px) ** 2 + (YY[w_] - py) ** 2
            arr[w_] = np.maximum(arr[w_], a * np.exp(-d2 / (r * r)))

    def spot(arr, px, py, r, a):
        """Flat-topped drip or pool with a soft edge (radius r ft), darker rim."""
        w_ = win(px, py, 1.3 * r)
        if w_ is None:
            return
        d = np.hypot(XX[w_] - px, YY[w_] - py) / r
        v = a * (1 - np.clip((d - 0.75) / 0.3, 0, 1)) * (0.8 + 0.2 * np.clip((d - 0.5) / 0.4, 0, 1))
        arr[w_] = np.maximum(arr[w_], v)

    def spray(arr, cx, cy, rad, n, rmin, rmax, a, g=None):
        g = rng if g is None else g
        for _ in range(n):
            ang, dist = g.random() * 2 * math.pi, rad * math.sqrt(g.random())
            spot(arr, cx + dist * math.cos(ang), cy + dist * math.sin(ang), rmin + (rmax - rmin) * g.random() ** 2, a * (0.5 + 0.5 * g.random()))

    def seg_dist(xa, ya, xb, yb):
        dx, dy = xb - xa, yb - ya
        L2 = max(dx * dx + dy * dy, 1e-9)
        tt = np.clip(((XX - xa) * dx + (YY - ya) * dy) / L2, 0, 1)
        return np.hypot(XX - (xa + tt * dx), YY - (ya + tt * dy)), dx, dy, L2

    # materials pass 3 (D060 item 3: the floor beside the line read almost clean after pass 2). Oil
    # placed by its cause, values in library.json grimeModel.floorMask.cause (estimates): soaked
    # boards under the parts troughs, dark rings and a dark band along the line's legs, the men's
    # standing places, and drips under the line-shaft bearings. Own generator so the draws of the
    # older terms (rng above) stay as they were.
    CZ = GRIME["floorMask"]["cause"]
    rng_c = np.random.default_rng(1915)
    mpar = {}
    for f_ in ("magneto_A.json", "magneto_B.json"):
        for p_ in json.load(open(os.path.join(ROOT, "sim/params", f_)))["params"]:
            mpar[p_["id"]] = p_

    def par_ft(pid):
        p_ = mpar[pid]
        u_ = (p_.get("unit") or "").split(" ")[0]
        return float(p_["value"]) / (12.0 if u_ in ("in", "inch", "inches") else 1.0)

    def num_ft(v):
        return v["ft"] if "ft" in v else (v["in"] / 12.0 if "in" in v else par_ft(v["param"]))

    def soft_box(arr, cx, cy, hx, hy, soft, a):
        """Flat-topped rectangle (half sizes hx, hy ft) with a soft edge `soft` ft wide."""
        w_ = win(cx, cy, max(hx, hy) + soft)
        if w_ is None:
            return
        dx_ = np.abs(XX[w_] - cx) - hx
        dy_ = np.abs(YY[w_] - cy) - hy
        d_ = np.maximum(dx_, dy_)
        arr[w_] = np.maximum(arr[w_], a * np.clip(1 - d_ / soft, 0, 1))

    def ellipse(arr, cx, cy, rx, ry, a):
        w_ = win(cx, cy, 1.4 * max(rx, ry))
        if w_ is None:
            return
        d_ = np.hypot((XX[w_] - cx) / rx, (YY[w_] - cy) / ry)
        arr[w_] = np.maximum(arr[w_], a * np.clip((1.35 - d_) / 0.6, 0, 1))

    def cause_grime(lay, st, oil, litter):
        """Oil by cause along one magneto line. Geometry from the line generator's rules
        (world/blender/build_magneto.py, read here from the same sim params, not copied values):
        State A: pipe legs at each bay's -X end (bay = 3 flywheel OD), |y| = 7 in x K (K = OD / 16
        in); troughs (bay - 3 in) long, 12 in x K wide at their layout position. State B: gray-iron
        standards 24 in across the foot at each bay's -X end (bay 60 in), the two pipe bays at the
        entry with legs at |y| 7 in; short troughs one work pitch long, 8.5 in wide, on the ledges."""
        od_ft = par_ft("magneto.A.flywheel.diameter")
        K = od_ft * 12.0 / 16.0
        axis = lay["transports"][0]["path"][0]["Y"]
        x_in = lay["transports"][0]["path"][0]["X"]
        tu, lf, lr, sp = CZ["troughUnder"], CZ["legFoot"], CZ["legRow"], CZ["standing"]
        legs = []
        for pr in lay["props"]:
            a_, X_ = pr["asset"], pr["at"]["X"]
            if a_ == "mach.magneto.slide_a.bay":
                legs += [(X_ - 1.5 * od_ft, axis + s_ * 7.0 * K / 12.0) for s_ in (-1, 1)]
            elif a_ == "mach.magneto.line_b.bay":
                legs += [(X_ - 2.5, axis + s_ * 1.0) for s_ in (-1, 1)]
            elif a_ == "mach.magneto.line_b.pipe_bay":
                legs += [(X_ - 1.5 * od_ft, axis + s_ * 7.0 / 12.0) for s_ in (-1, 1)]
            if a_ == "prop.bin.trough":
                L_, W_ = (3 * od_ft * 12.0 - 3.0) / 12.0, 12.0 * K / 12.0
            elif a_ == "prop.bin.trough.short":
                L_, W_ = par_ft("magneto.B.work.pitch"), 8.5 / 12.0
            else:
                continue
            # soaked boards under the trough: oily parts are scooped out over its lip and drip
            soft_box(oil, X_, pr["at"]["Y"], L_ / 2 + tu["margin_ft"], W_ / 2 + tu["margin_ft"], tu["soft_ft"], tu["oil"])
            spray(oil, X_, pr["at"]["Y"], max(L_, W_) / 2 + tu["margin_ft"], tu["drips"], 0.08, 0.3, tu["oil"], rng_c)
        for (lx, ly) in legs:
            spot(oil, lx, ly, lf["r_ft"], lf["oil"])
        # the band along each leg row, where the broom stops at the legs
        if legs:
            xs = [p_[0] for p_ in legs]
            for ly in sorted({round(p_[1], 3) for p_ in legs}):
                w_ = win((min(xs) + max(xs)) / 2, ly, (max(xs) - min(xs)) / 2 + 1.0)
                if w_ is None:
                    continue
                inx = ((XX[w_] > min(xs) - 0.5) & (XX[w_] < max(xs) + 0.5)).astype(np.float32)
                oil[w_] = np.maximum(oil[w_], lr["oil"] * np.exp(-((YY[w_] - ly) / lr["width_ft"]) ** 2) * inx)
        # the men's standing places: oil from boots and hands, trodden into the boards
        for s_ in lay["stations"]:
            if "along" not in s_ or "side" not in s_:
                continue
            al = s_["along"]
            X_ = x_in + num_ft(al["base"]) + num_ft(al["step"]) * al["index"]
            Y_ = axis + (1.0 if s_["side"] == "N" else -1.0) * num_ft(s_.get("standOff", {"ft": 1.5}))
            ellipse(oil, X_ + rng_c.normal(0, 0.15), Y_ + rng_c.normal(0, 0.1), sp["along_ft"], sp["across_ft"], sp["oil"] * (0.8 + 0.2 * rng_c.random()))

    PT = GRIME["floorMask"]["pattern"]
    M_FT = 1.0 / 0.3048

    def line_footprint(lay):
        """Light pass 20: the line's footprint on the floor, from the same rules as cause_grime
        (legs and troughs of the line generator): along-axis extent [x0, x1] and the offsets of its
        south and north edges from the axis (ft, north +). The pattern (grimeModel.floorMask.
        pattern) is laid relative to it."""
        od_ft = par_ft("magneto.A.flywheel.diameter")
        K = od_ft * 12.0 / 16.0
        axis = lay["transports"][0]["path"][0]["Y"]
        xs, ys = [], []
        for pr in lay["props"]:
            a_, X_, Y_ = pr["asset"], pr["at"]["X"], pr["at"]["Y"]
            if a_ == "mach.magneto.slide_a.bay":
                xs += [X_ - 1.5 * od_ft, X_ + 1.5 * od_ft]
                ys += [axis + s_ * 7.0 * K / 12.0 for s_ in (-1, 1)]
            elif a_ == "mach.magneto.line_b.bay":
                xs += [X_ - 2.5, X_ + 2.5]
                ys += [axis - 1.0, axis + 1.0]
            elif a_ == "mach.magneto.line_b.pipe_bay":
                xs += [X_ - 1.5 * od_ft, X_ + 1.5 * od_ft]
                ys += [axis + s_ * 7.0 / 12.0 for s_ in (-1, 1)]
            elif a_ in ("mach.magneto.slide_a.end", "mach.magneto.line_b.tail", "mach.magneto.line_b.drive"):
                xs += [X_ - 1.0, X_ + 1.0]          # end stands and the drive: their axis position +-1 ft (estimate)
            elif a_ in ("prop.bin.trough", "prop.bin.trough.short"):
                L_, W_ = ((3 * od_ft * 12.0 - 3.0) / 12.0, 12.0 * K / 12.0) if a_ == "prop.bin.trough" else (par_ft("magneto.B.work.pitch"), 8.5 / 12.0)
                xs += [X_ - L_ / 2, X_ + L_ / 2]
                ys += [Y_ - W_ / 2, Y_ + W_ / 2]
        return min(xs), max(xs), min(ys) - axis, max(ys) - axis

    def line_pattern(lay, oil, wear):
        """Light pass 20 (D096, D097; hist_r18 sec. 3.2 and 3.4): a dark band along and under the
        line, out to beyondFootprint_m past its footprint on each side (oil channel, the pass-5
        strip value), and a worn aisle from aisle.from_m to aisle.to_m off the axis on both sides
        (wear channel, the pass-5 lane value), starting no nearer than the band's edge. Flat tops
        with soft edges; the drips, troughs, legs and standing places of cause_grime stay on top."""
        x0, x1, pS, pN = line_footprint(lay)
        pth = lay["transports"][0]["path"]
        xa, ya, xb, yb = pth[0]["X"], pth[0]["Y"], pth[-1]["X"], pth[-1]["Y"]
        Ls = math.hypot(xb - xa, yb - ya)
        ux, uy = (xb - xa) / Ls, (yb - ya) / Ls
        al = (XX - xa) * ux + (YY - ya) * uy            # along the line from its first path point
        pp = (XX - xa) * (-uy) + (YY - ya) * ux         # off the axis, + to the left (north here)
        a0, a1 = (x0 - xa) * ux, (x1 - xa) * ux         # footprint extent along (axis-aligned line)
        a0, a1 = min(a0, a1), max(a0, a1)
        bd, ai = PT["band"], PT["aisle"]
        ext, bs = bd["beyondFootprint_m"] * M_FT, bd["soft_m"] * M_FT
        out_a = np.maximum(a0 - al, al - a1)
        lo, hi = pS - ext, pN + ext
        out_b = np.maximum(out_a - ext, np.maximum(lo - pp, pp - hi))     # past the ends by ext too
        oil = np.maximum(oil, bd["oil"] * np.clip(0.5 - out_b / bs, 0, 1))
        f_, t_, as_ = ai["from_m"] * M_FT, ai["to_m"] * M_FT, ai["soft_m"] * M_FT
        for sg, edge in ((1.0, hi), (-1.0, -lo)):
            q = sg * pp
            start = max(f_, edge)
            out_w = np.maximum(out_a, np.maximum(start - q, q - t_))
            wear = np.maximum(wear, ai["wear"] * np.clip(0.5 - out_w / as_, 0, 1))
        log(f"line pattern: footprint X {x0:.1f}-{x1:.1f} ft, axis offsets S {pS:.2f} N {pN:.2f} ft; band {lo:.2f} to {hi:.2f} ft; aisle from {max(f_, hi):.2f}/{max(f_, -lo):.2f} to {t_:.2f} ft")
        return oil, wear

    def hanger_drip(bx, by, sd):
        """Light pass 40: strength factor of one bearing's drip, 0 (pan) or panFree .. 1, from a seeded hash of its
        plan position rounded to 0.1 ft (library.json grimeModel.floorMask.cause.shaftDrip.perHanger)."""
        ph = sd.get("perHanger")
        if not ph:
            return 1.0
        h = int(hashlib.sha256(f"{ph['seed']}:{round(bx, 1)}:{round(by, 1)}".encode()).hexdigest()[:8], 16) / 0xFFFFFFFF
        if h < ph["panShare"]:
            return 0.0
        u = (h - ph["panShare"]) / (1 - ph["panShare"])
        return ph["low"] + (1 - ph["low"]) * u

    def shafting_drips(inst, oil):
        """Drip lines under the line shafting: oil from the bearing boxes of the drop hangers (at 5
        and 15 ft of each 20-ft section, build_env.line_shaft) falls straight down (light pass 40: the line of drops along the shaft is gone, D189)."""
        sd = CZ["shaftDrip"]
        for t in inst["assets"].get("mach.shafting.line_shaft.20ft", []):
            a = math.radians(t.get("rotZ", 0))
            ux, uy = math.cos(a), math.sin(a)
            sx = t.get("sx", 1.0)
            for h_ in (5.0, 15.0):
                bx, by = t["X"] + ux * h_ * sx, t["Y"] + uy * h_ * sx
                # light pass 40 (D189 ruling c): each bearing drips by its own amount, a share of them not at all
                # (a drip pan under the hanger, or a well-kept oil cup); from a hash of the bearing's plan position,
                # so the shared generators' draws (rng_c below) stay as they were (spray still draws at strength 0)
                a_ = sd["bearingOil"] * hanger_drip(bx, by, sd)
                if a_ > 0:
                    spot(oil, bx, by, sd["bearingR_ft"], a_)
                spray(oil, bx, by, sd["dripSpread_ft"], sd["drips"], 0.06, 0.25, a_, rng_c)
            # light pass 40 (D189, lead's ruling 2): the thin oil line along the whole shaft (materials pass 3,
            # "oil thrown off the collars and couplings", lineOil) is removed: a continuous line under the shaft is
            # the same phantom footprint as the overhead stamping D169 removed; oil reaches the floor at the bearings.
            # It drew from no generator, so the other draws are unchanged.

    # columns: a small oil and dirt ring where brooms do not reach
    splat(oil, [(t["X"], t["Y"]) for t in inst["assets"]["env.shop.column"]], 1.1, 0.6)
    # materials pass 23 (QA round 12: floors read as clean planks with specks and blotches): grime
    # where things stand, placed from the layout (library.json grimeModel.floorMask.standing).
    SD = GRIME["floorMask"]["standing"]
    cl = SD["column"]
    for t in inst["assets"]["env.shop.column"]:
        spot(oil, t["X"], t["Y"], cl["ringR_ft"], cl["ringOil"])           # packed dirt and oil against the foot
        splat(litter, [(t["X"], t["Y"])], cl["litterR_ft"], cl["litter"])  # sweepings left against it
    MANI = json.load(open(os.path.join(ROOT, "assets/manifest.json")))["assets"]
    BBOX = {a_["id"]: a_["bbox_m"] for a_ in MANI if "bbox_m" in a_}
    # materials pass 24: where the operator of a machine tool stands (asset socket "operator", local
    # plant ft, operator's side towards local -Y; build_background.py)
    OPER = {a_["id"]: a_["sockets_ft"]["operator"] for a_ in MANI if "operator" in (a_.get("sockets_ft") or {})}

    # ragged edges: a soak spreads along the boards and stops at seams, so its outline is broken by
    # a jitter field of its own generator (the shared rng's draws stay as they were)
    JT = SD["edgeJitter"]
    rng_j = np.random.default_rng(2323)

    def vnj(cx_, cy_):
        g = rng_j.random((cy_ + 2, cx_ + 2)).astype(np.float32)
        yi, xi = np.linspace(0, cy_, H), np.linspace(0, cx_, W)
        y0, x0 = yi.astype(int), xi.astype(int)
        fy, fx = (yi - y0)[:, None], (xi - x0)[None, :]
        return (g[np.ix_(y0, x0)] * (1 - fx) + g[np.ix_(y0, x0 + 1)] * fx) * (1 - fy) + (g[np.ix_(y0 + 1, x0)] * (1 - fx) + g[np.ix_(y0 + 1, x0 + 1)] * fx) * fy
    # cells of about JT.cell_ft, stretched along plant X (the boards run east-west) by JT.alongBoards
    cft = JT["cell_ft"]
    jit = (vnj(int(W * s / (cft * JT["alongBoards"])), int(H * s / cft)) - 0.5) * 2 * JT["amp_ft"]

    def obox(arr, cx, cy, rot, hx, hy, ox, oy, soft, a, ragged=True):
        """Oriented flat-topped box (half sizes hx, hy ft about local centre ox, oy) with a soft,
        ragged edge (jit; ragged False: smooth, the runtime soak edge breaks it up)."""
        ca, sa = math.cos(rot), math.sin(rot)
        px_, py_ = cx + ox * ca - oy * sa, cy + ox * sa + oy * ca
        w_ = win(px_, py_, math.hypot(hx, hy) + soft)
        if w_ is None:
            return
        dx_, dy_ = XX[w_] - px_, YY[w_] - py_
        lx, ly = dx_ * ca + dy_ * sa, -dx_ * sa + dy_ * ca
        d_ = np.maximum(np.abs(lx) - hx, np.abs(ly) - hy) + (jit[w_] if ragged else 0.0)
        arr[w_] = np.maximum(arr[w_], a * np.clip(1 - d_ / soft, 0, 1))

    def standing(asset, X_, Y_, rotZ):
        """Oil, dirt and swarf at the foot of what stands on the floor. Footprint = the asset's
        glTF bounding box (manifest bbox_m; glTF x = local X, glTF -z = local Y), turned by rotZ."""
        bb = BBOX.get(asset)
        if asset.startswith("mach.magneto."):          # the line itself: cause_grime and line_pattern (pass 20)
            return
        if bb is None or bb["min"][1] > 0.05:          # overhead or unknown: nothing on the floor
            return
        x0_, x1_ = bb["min"][0] / FT, bb["max"][0] / FT
        y0_, y1_ = -bb["max"][2] / FT, -bb["min"][2] / FT
        hx, hy, ox, oy = (x1_ - x0_) / 2, (y1_ - y0_) / 2, (x1_ + x0_) / 2, (y1_ + y0_) / 2
        rot = math.radians(rotZ or 0)
        ca, sa = math.cos(rot), math.sin(rot)
        if asset.startswith("mach."):
            m_ = SD["machine"]
            obox(oil, X_, Y_, rot, hx + m_["margin_ft"], hy + m_["margin_ft"], ox, oy, m_["soft_ft"], m_["oil"])
            obox(litter, X_, Y_, rot, hx + m_["litterMargin_ft"], hy + m_["litterMargin_ft"], ox, oy, m_["litterSoft_ft"], m_["litter"])
            op_ = m_.get("operator")
            if op_ and asset in OPER:
                # materials pass 24: the operator's standing place in front of the machine, soaked
                # by the cutting oil dripping off the work and trodden in with the chips
                sx_, sy_ = OPER[asset][0], OPER[asset][1]
                # (smooth outline: the mask is lossless and loads before the first view, a ragged one
                # cost bytes; the runtime soak's edge noise breaks it up at board and chip scale)
                obox(oil, X_, Y_, rot, op_["halfAlong_ft"], op_["halfAcross_ft"], sx_, sy_, op_["soft_ft"], op_["oil"], ragged=False)
        elif "bench" in asset:
            b_ = SD["bench"]
            obox(oil, X_, Y_, rot, hx, hy, ox, oy, b_["soft_ft"], b_["underOil"])
            for sx_ in (-1, 1):
                for sy_ in (-1, 1):
                    lx_, ly_ = ox + sx_ * (hx - b_["inset_ft"]), oy + sy_ * (hy - b_["inset_ft"])
                    fx_, fy_ = X_ + lx_ * ca - ly_ * sa, Y_ + lx_ * sa + ly_ * ca
                    spot(oil, fx_, fy_, b_["footR_ft"], b_["footOil"])
                    splat(litter, [(fx_, fy_)], b_["footLitterR_ft"], b_["footLitter"])
        elif any(k_ in asset for k_ in ("crate", "barrel", "tote", "rack", "skid", "pile", "wip", "truck")):
            s_ = SD["stock"]            # "truck": a parked stock load (prop.truck.stock_load, D122)
            obox(oil, X_, Y_, rot, hx + s_["margin_ft"], hy + s_["margin_ft"], ox, oy, s_["soft_ft"], s_["oil"])

    for f_ in ("world/layout/background_se.json", "world/layout/dressing_se.json"):
        for pl in json.load(open(os.path.join(ROOT, f_)))["placements"]:
            if pl.get("state", "AB") == "AB" and pl["at"].get("Z", 0) < 0.3:
                standing(pl["asset"], pl["at"]["X"], pl["at"]["Y"], pl.get("rotZ", 0))
    for st_ in ("A", "B"):
        for pr in json.load(open(os.path.join(ROOT, f"world/layout/magneto_{st_}.json")))["props"]:
            if pr["at"].get("Z", 0) < 0.3:      # troughs sit on the line, not on the floor
                standing(pr["asset"], pr["at"]["X"], pr["at"]["Y"], pr.get("rotZ", 0))
    # belt drops: cutting-oil and belt-dressing spray thrown off the belt below each drop
    for t in inst["assets"]["mach.shafting.belt_drop"]:
        a = math.radians(t["rotZ"])
        cx, cy = t["X"] - 1.5 * math.sin(a), t["Y"] + 1.5 * math.cos(a)
        splat(oil, [(cx, cy)], 2.2, 0.55)
        spray(oil, cx, cy, 3.0, 10, 0.12, 0.45, 0.9)
    # the magneto lines (both states; the floor is shared): a narrow soaked strip under the
    # rail, discrete drips along it (oiled studs and screws, the men's oily hands), and the men's
    # standing lane on the working side
    for st in ("A", "B"):
        lay = json.load(open(os.path.join(ROOT, f"world/layout/magneto_{st}.json")))
        ws = 1.0 if lay["sides"]["workingSide"] == "N" else -1.0
        for tp in lay["transports"]:
            pth = tp["path"]
            for k in range(len(pth) - 1):
                xa, ya, xb, yb = pth[k]["X"], pth[k]["Y"], pth[k + 1]["X"], pth[k + 1]["Y"]
                d, dx, dy, L2 = seg_dist(xa, ya, xb, yb)
                # light pass 20: the soaked strip (pass 5: 0.55 x exp(-(d / 1 ft)^2)) is now the
                # flat band of line_pattern() below, same value, the evidence's width
                Ls = math.sqrt(L2)
                for _ in range(int(Ls * 1.2)):
                    t_ = rng.random()
                    off = rng.normal(0, 0.9)
                    nx_, ny_ = -dy / Ls, dx / Ls
                    spot(oil, xa + t_ * dx + off * nx_, ya + t_ * dy + off * ny_, 0.1 + 0.45 * rng.random() ** 2, 0.7 + 0.3 * rng.random())
                side = np.sign((XX - xa) * (-dy) + (YY - ya) * dx)
                tt = ((XX - xa) * dx + (YY - ya) * dy) / L2
                inside = (tt > -0.05) & (tt < 1.05)
                # light pass 20: the men's lane (pass 5: 3 ft off the axis, 0.9 on the working
                # side, 0.35 on the other) is now the worn aisle of line_pattern(), both sides
                # materials pass 1: dropped screws, washers and studs under and beside the line
                # (the men pick from open troughs over the rail; R001 shows no floor under the
                # bins, estimate) and the work zone for the stains
                lt_ = PT["litter"]
                litter = np.maximum(litter, lt_["line"] * np.exp(-(d / lt_["lineWidth_ft"]) ** 2) * inside)
                act = np.maximum(act, np.exp(-(d / 9.0) ** 2) * inside)
                # hand-truck tracks on the parts side (A: troughs on partsSide; B: each man's
                # side, both): two wheel lines 2 ft apart (hand truck gauge about 20-24 in,
                # estimate), centred 6.5 ft off the axis, polished by the iron wheels and edged
                # with the oil they carry (estimate: S001 describes parts trucked to the lines,
                # no track is visible on any plate at this resolution)
                tsides = (-ws,) if st == "A" else (1.0, -1.0)
                for sg in tsides:
                    on = (side == sg) & inside
                    tr =np.exp(-(((d - 5.5) / 0.22) ** 2)) + np.exp(-(((d - 7.5) / 0.22) ** 2))
                    wear = np.maximum(wear, 0.55 * np.clip(tr, 0, 1) * on)
                    oil = np.maximum(oil, PT["tracks"]["oilEdge"] * np.clip(np.exp(-(((d - 5.15) / 0.18) ** 2)) + np.exp(-(((d - 7.85) / 0.18) ** 2)), 0, 1) * on)
        for pr in lay["props"]:
            spray(oil, pr["at"]["X"], pr["at"]["Y"], 1.2, 3, 0.1, 0.35, 0.6)
            px_, py_ = pr["at"]["X"], pr["at"]["Y"]
            if "trough" in pr["asset"]:
                splat(litter, [(px_, py_)], PT["litter"]["troughR_ft"], PT["litter"]["trough"])     # spilled from the open troughs
            elif pr["asset"].startswith("prop."):
                splat(litter, [(px_, py_)], 1.4, 0.35)
        cause_grime(lay, st, oil, litter)
        oil, wear = line_pattern(lay, oil, wear)
    shafting_drips(inst, oil)
    # background layer (D014): tight pools and spray under the machine tools; swarf and grit
    # in front of the benches and a worn standing strip along their working edge
    bgl = json.load(open(os.path.join(ROOT, "world/layout/background_se.json")))
    for pl in bgl["placements"]:
        if pl["state"] != "AB":
            continue
        cx, cy = pl["at"]["X"], pl["at"]["Y"]
        if pl["asset"].startswith("mach."):
            # materials pass 23: the round pool (r 1.6-2.4 ft) is replaced by the footprint soak of
            # standing() above; the draw is kept so the rng sequence (and every later draw) is unchanged
            rng.random()
            # light pass 34 (D169 fault 2): only what stands on the floor gets machine-tool oil and
            # chips, by the rule of standing() (manifest bbox_m min height <= 0.05 m, placement below
            # 0.3 ft; unknown bbox: nothing). Overhead pipes and pulleys (bbox from 1.95 to 3.07 m up)
            # stained the floor under them (Y 128-161 ft). Their spray draws are still consumed
            # (18 spots x 4 draws each), so every later draw of the shared rng is unchanged.
            bb_ = BBOX.get(pl["asset"])
            if bb_ is None or bb_["min"][1] > 0.05 or pl["at"].get("Z", 0) >= 0.3:
                rng.random(18 * 4)
                continue
            spray(oil, cx, cy, 4.0, 18, 0.1, 0.5, 0.9)
            # materials pass 1: chips and turnings thrown round a machine tool (lathe, miller,
            # drill press; swept daily at best, estimate), and its work zone for the stains
            splat(litter, [(cx, cy)], 4.0, 0.95)
            splat(act, [(cx, cy)], 10.0, 1.0)
        elif "pile_castings" in pl["asset"] or "barrel" in pl["asset"] or "crate" in pl["asset"]:
            splat(litter, [(cx, cy)], 3.0, 0.6)     # foundry sand, scale and spilled small parts (estimate)
            splat(act, [(cx, cy)], 6.0, 0.6)
        elif "bench" in pl["asset"]:
            splat(act, [(cx, cy)], 9.0, 0.9)
            a = math.radians(pl.get("rotZ", 0))
            ux, uy = math.cos(a), math.sin(a)
            half = 7.0
            for sgn in (1, -1):
                fx_, fy_ = cx - uy * 3.2 * sgn, cy + ux * 3.2 * sgn       # strip 3.2 ft off the bench axis
                d, *_ = seg_dist(fx_ - ux * half, fy_ - uy * half, fx_ + ux * half, fy_ + uy * half)
                band = np.clip(1 - d / 1.6, 0, 1)
                w_ = win(cx, cy, half + 5)
                if w_ is None:
                    continue
                bd = band[w_]
                wear[w_] = np.maximum(wear[w_], 0.6 * bd)
                # swarf and grit: materials pass 1 moves the per-texel random speckle (pass 5,
                # 8.9 cm dots, which read as noise and cost most of the mask's bytes) to the
                # litter channel; the runtime draws it at centimetre scale
                oil[w_] = np.maximum(oil[w_], bd * 0.35)
                litter[w_] = np.maximum(litter[w_], bd * 0.8)
    # traffic aisles: flat-topped worn lanes with dirt packed along their edges (brooms push it
    # there); cross paths every other bay between the aisle and the line (estimate)
    for dpt in PLANT["departments"]:
        if "aisle" in dpt["id"]:
            fx, fy = dpt["footprint"]["X"], dpt["footprint"]["Y"]
            cy = (fy[0] + fy[1]) / 2
            hw = (fy[1] - fy[0]) / 2 * 0.7
            inx = ((XX > fx[0]) & (XX < fx[1])).astype(np.float32)
            dy_ = np.abs(YY - cy)
            wear = np.maximum(wear, 0.8 * np.clip((hw - dy_) / 2.0, 0, 1) * inx)
            oil = np.maximum(oil, 0.45 * np.exp(-((dy_ - hw - 0.8) / 0.9) ** 2) * inx)
            # materials pass 1: truck wheel tracks along the aisle, three pairs 2 ft gauge at
            # fixed offsets (estimate), polished and oil-edged as on the line's parts side
            # materials pass 23 (QA round 12: dark traffic lanes): the iron wheels grind oil and dirt
            # into the boards, so the wheel lines are dark (oil), not polished; the foot-scuffed lane
            # between and round them keeps its lighter wear (library.json floorMask.standing.truckTrack)
            TT = SD["truckTrack"]
            for off in (-0.45 * hw, 0.05 * hw, 0.5 * hw):
                for g_ in (-1.0, 1.0):
                    yy0 = cy + off + g_
                    tr_ = np.exp(-((YY - yy0) / TT["width_ft"]) ** 2) * inx
                    wear = wear * (1 - TT["wearCut"] * tr_)
                    oil = np.maximum(oil, TT["oil"] * tr_)
            # cross paths from the aisle into the bays, mid-bay between column lines, every other
            # bay (estimate: trucking and walking routes to the benches and the line)
            colx = sorted({round(t["X"], 1) for t in inst["assets"]["env.shop.column"] if fx[0] <= t["X"] <= fx[1]})
            for k in range(0, len(colx) - 1, 2):
                xm = (colx[k] + colx[k + 1]) / 2
                yfar = cy + (85.0 if cy < 140 else -50.0)
                yl, yh = min(cy, yfar), max(cy, yfar)
                iny = ((YY > yl) & (YY < yh)).astype(np.float32) * np.clip(1 - np.abs(YY - yfar) / 25.0, 0.25, 1)
                dx_ = np.abs(XX - xm)
                wear = np.maximum(wear, 0.55 * np.clip((2.2 - dx_) / 1.2, 0, 1) * iny)
                oil = np.maximum(oil, 0.25 * np.exp(-((dx_ - 2.6) / 0.7) ** 2) * iny)
    for b in PLANT["structure"]["bldg.shop"]["blocks"]:
        for edge in (b["Y"][0], b["Y"][1]):
            oil = np.maximum(oil, 0.35 * np.exp(-((YY - edge) / 2.5) ** 2) * ((XX > b["X"][0]) & (XX < b["X"][1])))
    # light pass 43 (D194 ruling 4): wear from foot traffic where the men stand and walk (floor_foot.py;
    # library.json grimeModel.floorMask.footTraffic). Positions only: the crowd's background men and the
    # magneto stations of both layouts (drawn in both states, as cause_grime does); the line aisles of
    # line_pattern for the walking term.
    # light pass 45 (D200 queue): the men of BOTH states, A, B and AB (footTraffic.states "union"). Pass 43
    # took only AB men; since D199/D200 every piston-bench crew is one state, so the wear round the benches had
    # gone. One floor atlas and one mask serve both states (the floor material is at the 16-texture limit), and
    # wear is a long-term mark: the benches stood in both states (D199), the old-style crews' wear of 1910-13 is
    # still in the boards in April 1914, as the mask already keeps both magneto layouts' oil and aisles.
    FTP = GRIME["floorMask"].get("footTraffic")
    if FTP:
        FF = runpy.run_path(os.path.join(ROOT, "world/blender/floor_foot.py"))
        bgm_ = [{"X": m_["at"]["X"], "Y": m_["at"]["Y"], "rotZ": m_.get("rotZ", 0), "state": m_.get("state", "AB"), "group": m_.get("group")}
                for m_ in json.load(open(os.path.join(ROOT, "world/layout/background_se.json")))["men"] if m_["at"].get("Z", 0) < 0.3]
        men_ = [m_ for m_ in bgm_ if m_["state"] == "AB"]
        # one-state men go last, so the generator's draws for the AB men and the stations do not move
        one_ = [m_ for m_ in bgm_ if m_["state"] != "AB"] if FTP.get("states", "AB") == "union" else []
        aisles_ = []
        for st in ("A", "B"):
            lay = json.load(open(os.path.join(ROOT, f"world/layout/magneto_{st}.json")))
            axis = lay["transports"][0]["path"][0]["Y"]
            x_in = lay["transports"][0]["path"][0]["X"]
            for s_ in lay["stations"]:
                if "along" not in s_ or "side" not in s_:
                    continue
                al = s_["along"]
                sg = 1.0 if s_["side"] == "N" else -1.0
                men_.append({"X": x_in + num_ft(al["base"]) + num_ft(al["step"]) * al["index"],
                             "Y": axis + sg * num_ft(s_.get("standOff", {"ft": 1.5})),
                             "rotZ": 0.0 if sg > 0 else 180.0, "state": st, "group": None})
            # the worn aisles of line_pattern (same rule: from max(aisle.from, band edge) to aisle.to off the axis)
            x0_, x1_, pS_, pN_ = line_footprint(lay)
            ai_, ext_ = PT["aisle"], PT["band"]["beyondFootprint_m"] * M_FT
            for sg, edge in ((1.0, pN_ + ext_), (-1.0, -(pS_ - ext_))):
                f_, t_ = max(ai_["from_m"] * M_FT, edge), ai_["to_m"] * M_FT
                aisles_.append(((x0_, axis + sg * (f_ + t_) / 2), (x1_, axis + sg * (f_ + t_) / 2), (t_ - f_) / 2))
        FF["foot_traffic"](XX, YY, s, oil, wear, litter, men_ + one_, aisles_, FTP, np.random.default_rng(FTP["seed"]), log)
        log(f"foot traffic: {len(one_)} one-state background men (A {sum(m_['state'] == 'A' for m_ in one_)}, B {sum(m_['state'] == 'B' for m_ in one_)}) in the union")
    FLOOR_MASK_META["px"] = [W, H]

    def vn(c, gen=None):
        g = (gen or rng).random((int(H / W * c) + 2, c + 2)).astype(np.float32)
        yi = np.linspace(0, g.shape[0] - 2, H)
        xi = np.linspace(0, g.shape[1] - 2, W)
        y0, x0 = yi.astype(int), xi.astype(int)
        fy, fx = (yi - y0)[:, None], (xi - x0)[None, :]
        a = g[np.ix_(y0, x0)]; bb = g[np.ix_(y0, x0 + 1)]; c_ = g[np.ix_(y0 + 1, x0)]; d = g[np.ix_(y0 + 1, x0 + 1)]
        return (a * (1 - fx) + bb * fx) * (1 - fy) + (c_ * (1 - fx) + d * fx) * fy
    # mild modulation only (pass 4: 0.45 + 1.1 n, the clouds); a faint general film of dirt
    n1 = 0.6 * vn(60) + 0.3 * vn(180) + 0.1 * vn(600)
    n2 = 0.6 * vn(40) + 0.4 * vn(240)
    # materials pass 23: the layout-free part of this modulation is cut (library.json
    # floorMask.standing.modulation; was 0.8 + 0.4 n, + 0.06 film, wear 0.75 + 0.5 n)
    MD = SD["modulation"]
    oil = np.clip(oil * (MD["oilLow"] + MD["oilAmp"] * n1) + MD["film"] * np.clip(n1 * 2 - 1.0, 0, 1), 0, 1)
    wear = np.clip(wear * (MD["wearLow"] + MD["wearAmp"] * n2), 0, 1)
    # materials pass 1 (QA round 09: 'clean, even plank floors and aisles' gave every blind pair
    # away). The mask carries only what the layout decides: litter (B) round troughs, machines,
    # benches and piles, the work zone (act) folded into the oil channel as a faint film, and
    # the truck tracks above. Everything that does not depend on the layout (the general film,
    # irregular stain shapes, strands along the boards, chip speckle) is drawn in the shader
    # from the shipped macro texture (lit.ts fromSlot, grimeModel.floorMask): fine noise in this
    # lossless plan mask cost 1.1 MB more in a first trial, and the mask loads before the first
    # view (QA round 09 N1: bytes before the first view already up 1.99 -> 2.84 MB).
    oil = 1 - (1 - oil) * (1 - 0.18 * act)
    # own generator (materials pass 23 follow-up): drawn from the shared rng, this field was
    # reshuffled whenever the number of line drips changed with the magneto layout (D122)
    n4 = vn(150, np.random.default_rng(2324))
    litter = np.clip(litter * (MD["litterLow"] + MD["litterAmp"] * n4), 0, 1)     # pass 23: was 0.6 + 0.8 n
    # 32 levels per channel: the mask only scales grime terms; the lossless file compresses
    # better than at 256 levels
    q = lambda a: np.round(a * 31) / 31
    oil, wear, litter = q(oil), q(wear), q(litter)
    img = np.zeros((H, W, 4), np.float32)
    img[..., 0], img[..., 1], img[..., 2], img[..., 3] = oil, wear, litter, 1.0
    os.makedirs(SRC_LIGHT, exist_ok=True)
    save_np(img, os.path.join(SRC_LIGHT, "shop_se.floor_mask.png"), "PNG", bottom_up=True)
    # pass 4: LOSSLESS webp (light_finalize.py re-encodes the PNG with Pillow, lossless, exact): the
    # pass-3 lossy webp (quality 85) leaked chroma between channels (B up to 52/255 where it is 0)
    save_np(img[..., :3], os.path.join(OUT_LIGHT, "shop_se.floor_mask.webp"), "WEBP", bottom_up=True, quality=100)
    log(f"floor mask {W}x{H}")
    return FLOOR_MASK_META


FLOOR_MASK_META = {"file": "assets/light/shop_se.floor_mask.webp", "px": None, "channels": "R oil/dirt, G worn paths, B litter density (materials pass 1; lossless webp)"}


# ---- 5. image io --------------------------------------------------------------------------------
def save_np(arr, path, fmt, bottom_up=False, quality=90):
    H, W, C = arr.shape
    rgba = np.ones((H, W, 4), np.float32)
    rgba[..., :C] = arr
    if not bottom_up:
        rgba = rgba[::-1]
    float_buf = fmt == "OPEN_EXR"
    img = bpy.data.images.new(os.path.basename(path), W, H, alpha=True, float_buffer=float_buf)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(np.ascontiguousarray(rgba).ravel())
    sc = bpy.context.scene
    st = sc.render.image_settings
    st.file_format = fmt
    st.color_mode = "RGBA" if C == 4 else "RGB"
    if fmt == "WEBP":
        st.quality = quality
    if fmt == "OPEN_EXR":
        st.color_depth = "16"
        st.exr_codec = "ZIP"
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = 0.0
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save_render(path, scene=sc)
    bpy.data.images.remove(img)
    return os.path.getsize(path)


def load_np(path, colorspace="Non-Color"):
    im = bpy.data.images.load(path, check_existing=False)
    im.colorspace_settings.name = colorspace
    w, h = im.size
    a = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    return a.reshape(h, w, 4)[::-1]          # row 0 = top


def gblur(a, sigma, axes=(0, 1)):
    if sigma <= 0.05:
        return a
    r = max(1, int(math.ceil(3 * sigma)))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    out = a
    for ax in axes:
        pad = [(0, 0)] * a.ndim
        pad[ax] = (r, r)
        p = np.pad(out, pad, mode="edge")
        acc = np.zeros_like(out)
        for i, w in enumerate(k):
            sl = [slice(None)] * a.ndim
            sl[ax] = slice(i, i + out.shape[ax])
            acc += w * p[tuple(sl)]
        out = acc
    return out


# Light pass 35c: the instance atlas's denoiser mixes only texels of the same surface. The facing-rule
# UV2 (35b) packs the islands of one facing cluster side by side (LM_GAP_SAME_PX 0), so a texel's
# neighbour in the atlas may be a surface far away in the world: the purlin under the glazing (0.26,
# E/pi) beside the shaded purlins (0.006 to 0.03), or a wall's outside face beside its inside face.
# The coverage-masked Gaussian (sigma 1.2, radius 4 texels) carried their light across: the purlins
# R004 sees read 3 to 5 times the path trace (docs/research/light_pass35c.md). With the world position
# and normal of every texel (baked as POSITION and NORMAL, one sample each), a neighbour counts only if
# it faces within ~25 deg (LM_BILATERAL_COS) and lies within LM_BILATERAL_REACH x its pixel distance x
# the texel's own size in metres (its nearest covered same-facing 4-neighbour) of the texel.
LM_BILATERAL_COS = 0.9
LM_BILATERAL_REACH = 1.5
LM_RANGE_FLOOR = 1e-6   # light pass 37: floor of the range guide (E/pi; the darkest lit faces bake about 1e-4)


def surface_weights_blur(vals, cov, pos, nrm, sigma=1.2, range_sigma=None, cos_min=None):
    """Masked Gaussian of each array in vals (H x W x C), over neighbours on the same surface only.
    cos_min (light pass 38): per-texel normal threshold (H x W) in place of LM_BILATERAL_COS, so the faceted round
    assets (bakeSettings.denoiseFilter.inst.normalCosByAsset) average across their 45-deg facets.
    range_sigma (light pass 37, ln units): also weight each neighbour by exp(-0.5 (ln G_j - ln G_i)^2 / range_sigma^2), G the
    luminance of vals[0] after the plain surface-aware pass (the guide). A light gradient steeper than the noise (the east
    pier under the sash: x5 to x8 per texel) then keeps its texels apart; a flat noisy face is averaged as before."""
    if range_sigma:
        gd = surface_weights_blur([vals[0]], cov, pos, nrm, sigma, cos_min=cos_min)[0] @ np.array([0.2126, 0.7152, 0.0722], np.float32)
        lng = np.log(np.maximum(gd, LM_RANGE_FLOOR)).astype(np.float32)
        kr = np.float32(-0.5 / (range_sigma * range_sigma))  # not k: the loop below reuses k
    H, W = cov.shape
    r = max(1, int(math.ceil(3 * sigma)))
    C = np.float32(LM_BILATERAL_COS) if cos_min is None else cos_min.astype(np.float32)
    n = nrm * 2.0 - 1.0
    n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-6)
    BIG = np.float32(1e9)
    s0 = np.full((H, W), BIG, np.float32)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ps = np.roll(np.roll(pos, dy, 0), dx, 1)
        ok = np.roll(np.roll(cov, dy, 0), dx, 1) & ((np.roll(np.roll(n, dy, 0), dx, 1) * n).sum(-1) > C)
        d = np.linalg.norm(ps - pos, axis=-1)
        s0 = np.where(ok & (d < s0), d, s0)
    s0 = np.where(s0 >= BIG, 0.0, s0).astype(np.float32)
    num = [np.zeros_like(v) for v in vals]
    den = np.zeros((H, W), np.float32)
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            g = math.exp(-0.5 * (dy * dy + dx * dx) / (sigma * sigma))
            if g < 1e-3:
                continue
            sh = lambda a: np.roll(np.roll(a, dy, 0), dx, 1)
            if dy == 0 and dx == 0:
                ok = cov
            else:
                reach = LM_BILATERAL_REACH * s0 * math.hypot(dy, dx) + 1e-4
                ok = sh(cov) & ((sh(n) * n).sum(-1) > C) & (np.linalg.norm(sh(pos) - pos, axis=-1) <= reach)
            w = ok.astype(np.float32) * np.float32(g)
            if range_sigma and not (dy == 0 and dx == 0):
                w = w * np.exp(kr * (sh(lng) - lng) ** 2)
            den += w
            for j, v in enumerate(vals):
                num[j] += sh(v) * w[..., None]
    return [np.where(cov[..., None], nu / np.maximum(den, 1e-6)[..., None], 0).astype(np.float32) for nu in num]


def denoise_and_dilate(rgb, cov, sigma=1.2, dilate=4, surf=None, isl=None, range_sigma=None, cos_min=None):
    """surf: (pos, nrm) of every texel (light pass 35c): the blur keeps to each texel's own surface.
    isl: (label, distance) of the nearest UV island per texel (light pass 35e, island_footprints): the gutter
    texels a bilinear read of an island reaches take that island's light only, before the generic dilation."""
    m = cov[..., None].astype(np.float32)
    if surf is not None:
        out = surface_weights_blur([rgb], cov, surf[0], surf[1], sigma, range_sigma=range_sigma, cos_min=cos_min)[0]
    else:
        num = gblur(rgb * m, sigma)
        den = gblur(m, sigma)
        out = np.where(m > 0, num / np.maximum(den, 1e-6), 0)
    filled = cov.copy()
    if isl is not None:
        filled = gutter_fill(out, filled, isl[0], isl[1])
    for _ in range(dilate):
        acc = np.zeros_like(out)
        cnt = np.zeros(cov.shape, np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            sh = np.roll(np.roll(out, dy, 0), dx, 1)
            fm = np.roll(np.roll(filled, dy, 0), dx, 1)
            acc += sh * fm[..., None]
            cnt += fm
        new = (~filled) & (cnt > 0)
        out[new] = acc[new] / cnt[new][:, None]
        filled = filled | new
    return out


# Light pass 35e (D180 ruling 3): the pier seam. Cycles bakes a texel only when its centre lies inside a triangle
# of the target (and its jittered samples stay inside that triangle), so every covered texel's sample is on its own
# face. The runtime's bilinear read near an island's edge also reads the texels just outside the island, which no
# triangle covers; denoise_and_dilate filled those from the average of every filled 4-neighbour. Where two islands
# lie less than about two texels apart (the wall bays: LM_GAP_SAME_INST_PX 2 layout texels, placed in a 126-texel
# rect of a 128-texel layout), a gutter texel touched both islands and took half its light from the other one:
# at the sash_walk pier seam the left bay's pier island (rows 2741-2743, 2e-4 to 3e-4 E/pi) has an uncovered row
# 2744 between it and an upper-storey sill strip of the same facing (row 2745, 0.3), so the gutter read 0.15 and the
# pier's last half texel ramped up to 20 times its own light (docs/research/light_pass35e.md). The gutter now takes
# the light of the island whose UV footprint is nearest to the texel centre, and only that island's.
LM_GUTTER_PX = 2.0      # gutter texels (centre within this many texels of an island's footprint) filled from it


def uv_islands(o):
    """Loop triangles of object o on its active UV layer (bottom-origin texel units are applied by the caller):
    per triangle the three UVs and an island label (triangles sharing an edge with the same UVs at both ends)."""
    me = o.data
    me.calc_loop_triangles()
    nt = len(me.loop_triangles)
    tl = np.empty(nt * 3, np.int64)
    me.loop_triangles.foreach_get("loops", tl)
    tl = tl.reshape(-1, 3)
    lv = np.empty(len(me.loops), np.int64)
    me.loops.foreach_get("vertex_index", lv)
    uv = np.empty(len(me.loops) * 2, np.float64)
    me.uv_layers.active.data.foreach_get("uv", uv)
    uv = uv.reshape(-1, 2)
    # a loop corner's key: its vertex and its UV (a UV seam splits the corners of one vertex)
    key = {}
    ck = np.empty(len(me.loops), np.int64)
    q = np.round(uv * 1e6).astype(np.int64)
    for i in range(len(lv)):
        k = (int(lv[i]), int(q[i, 0]), int(q[i, 1]))
        ck[i] = key.setdefault(k, len(key))
    parent = list(range(nt))

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    seen = {}
    for t in range(nt):
        c = ck[tl[t]]
        for a, b in ((c[0], c[1]), (c[1], c[2]), (c[2], c[0])):
            e = (a, b) if a < b else (b, a)
            u = seen.get(e)
            if u is None:
                seen[e] = t
            else:
                ra, rb = find(t), find(u)
                if ra != rb:
                    parent[ra] = rb
    lab = np.array([find(t) for t in range(nt)], np.int64)
    _, lab = np.unique(lab, return_inverse=True)
    return uv[tl], lab


def island_footprints(objs, W, H, gut=LM_GUTTER_PX):
    """Per texel (row 0 = bottom, as the bake arrays) the label of the UV island nearest to the texel centre and that
    distance in texels, for every texel within gut texels of some island (label -1 elsewhere; distance 0 inside)."""
    tris, labs, off = [], [], 0
    for o in objs:
        t, lab = uv_islands(o)
        tris.append(t * (W, H))           # texel units, bottom origin; texel (x, y) has its centre at (x + 0.5, y + 0.5)
        labs.append(lab + off)
        off += int(lab.max()) + 1 if lab.size else 0
    T = np.concatenate(tris) if tris else np.zeros((0, 3, 2))
    L = np.concatenate(labs) if labs else np.zeros(0, np.int64)
    best = np.full(H * W, np.float32(gut + 1), np.float32)
    lab_out = np.full(H * W, -1, np.int32)
    lo = np.floor(T.min(1) - 0.5 - gut).astype(np.int64)
    hi = np.ceil(T.max(1) - 0.5 + gut).astype(np.int64)
    lo = np.clip(lo, 0, [W - 1, H - 1]); hi = np.clip(hi, 0, [W - 1, H - 1])
    ext = hi - lo + 1
    # triangles in batches of equal (rounded-up) box size: one vectorised distance per batch
    kx = 2 ** np.ceil(np.log2(np.maximum(ext[:, 0], 1))).astype(np.int64)
    ky = 2 ** np.ceil(np.log2(np.maximum(ext[:, 1], 1))).astype(np.int64)
    for bx, by in sorted(set(zip(kx.tolist(), ky.tolist()))):
        idx = np.nonzero((kx == bx) & (ky == by))[0]
        step = max(1, int(4e6 // (bx * by)))
        for s0 in range(0, len(idx), step):
            ii = idx[s0:s0 + step]
            gx = lo[ii, 0][:, None, None] + np.arange(bx)[None, None, :]
            gy = lo[ii, 1][:, None, None] + np.arange(by)[None, :, None]
            px, py = gx + 0.5, gy + 0.5
            a, b, c = T[ii, 0], T[ii, 1], T[ii, 2]
            d = np.full((len(ii), by, bx), np.inf)
            for p0, p1 in ((a, b), (b, c), (c, a)):
                ex, ey = (p1 - p0)[:, 0][:, None, None], (p1 - p0)[:, 1][:, None, None]
                wx, wy = px - p0[:, 0][:, None, None], py - p0[:, 1][:, None, None]
                ll = ex * ex + ey * ey
                tt = np.clip((wx * ex + wy * ey) / np.where(ll > 1e-12, ll, 1), 0, 1)
                d = np.minimum(d, np.hypot(wx - tt * ex, wy - tt * ey))
            # inside: the three edge functions share the sign of the triangle's area
            ar = ((b - a)[:, 0] * (c - a)[:, 1] - (b - a)[:, 1] * (c - a)[:, 0])[:, None, None]
            e0 = (b - a)[:, 0][:, None, None] * (py - a[:, 1][:, None, None]) - (b - a)[:, 1][:, None, None] * (px - a[:, 0][:, None, None])
            e1 = (c - b)[:, 0][:, None, None] * (py - b[:, 1][:, None, None]) - (c - b)[:, 1][:, None, None] * (px - b[:, 0][:, None, None])
            e2 = (a - c)[:, 0][:, None, None] * (py - c[:, 1][:, None, None]) - (a - c)[:, 1][:, None, None] * (px - c[:, 0][:, None, None])
            inside = (np.abs(ar) > 1e-12) & (e0 * ar >= 0) & (e1 * ar >= 0) & (e2 * ar >= 0)
            d = np.where(inside, 0.0, d)
            ok = (d <= gut) & (gx <= hi[ii, 0][:, None, None]) & (gy <= hi[ii, 1][:, None, None])
            if not ok.any():
                continue
            flat = (gy * W + gx)[ok]
            dv = d[ok].astype(np.float32)
            lv_ = np.broadcast_to(L[ii][:, None, None], ok.shape)[ok].astype(np.int32)
            o_ = np.lexsort((dv, flat))
            flat, dv, lv_ = flat[o_], dv[o_], lv_[o_]
            first = np.ones(len(flat), bool)
            first[1:] = flat[1:] != flat[:-1]
            flat, dv, lv_ = flat[first], dv[first], lv_[first]
            better = dv < best[flat]
            best[flat[better]] = dv[better]
            lab_out[flat[better]] = lv_[better]
    log(f"island footprints: {len(T)} triangles, {int(L.max()) + 1 if L.size else 0} islands, {int((lab_out >= 0).sum())} texels within {gut} texels")
    return lab_out.reshape(H, W), best.reshape(H, W)


def gutter_fill(out, filled, lab, dist, gut=LM_GUTTER_PX, steps=3):
    """Fill the gutter texels (uncovered, within gut texels of an island's footprint) from covered or already filled
    4-neighbours of the SAME island (label), nearest first; in place. Returns the updated filled mask."""
    want = (~filled) & (lab >= 0) & (dist <= gut)
    for _ in range(steps):
        acc = np.zeros_like(out)
        cnt = np.zeros(filled.shape, np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            sh = np.roll(np.roll(out, dy, 0), dx, 1)
            ok = np.roll(np.roll(filled, dy, 0), dx, 1) & (np.roll(np.roll(lab, dy, 0), dx, 1) == lab)
            acc += sh * ok[..., None]
            cnt += ok
        new = want & ~filled & (cnt > 0)
        if not new.any():
            break
        out[new] = acc[new] / cnt[new][:, None]
        filled = filled | new
    return filled


# ---- 6. bake ------------------------------------------------------------------------------------
def set_bake_target(objs, img):
    for o in objs:
        for ms in o.material_slots:
            m = ms.material
            if m is None or not m.use_nodes:
                continue
            nt = m.node_tree
            node = nt.nodes.get("LM_TARGET") or nt.nodes.new("ShaderNodeTexImage")
            node.name = "LM_TARGET"
            node.image = img
            nt.nodes.active = node


def bake_group(name, objs, W, H, samples, surface=False):
    """surface (light pass 35c): also bake POSITION and NORMAL (object space, one sample; RGB only)
    for the surface-aware denoiser (surface_weights_blur)."""
    sc = bpy.context.scene
    out = {}
    for kind in ("DIFFUSE", "AO") + (("POSITION", "NORMAL") if surface else ()):
        img = bpy.data.images.new(f"lm.{name}.{kind}", W, H, alpha=True, float_buffer=True)
        img.generated_color = (0, 0, 0, 0)
        set_bake_target(objs, img)
        for o in bpy.context.view_layer.objects:
            o.select_set(False)
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        sc.cycles.samples = samples if kind == "DIFFUSE" else (1 if kind in ("POSITION", "NORMAL") else BS["samples"]["ao"])
        bk = sc.render.bake
        bk.normal_space = "OBJECT"
        bk.use_pass_direct = True
        bk.use_pass_indirect = True
        bk.use_pass_color = False
        bk.margin = 0
        bk.use_clear = False
        bk.target = "IMAGE_TEXTURES"
        t = time.time()
        bpy.ops.object.bake(type=kind)
        log_mem(f"after bake {name} {kind}")
        a = np.empty(W * H * 4, np.float32)
        img.pixels.foreach_get(a)
        out[kind] = a.reshape(H, W, 4)          # row 0 = bottom
        if kind in ("POSITION", "NORMAL"):
            out[kind] = np.ascontiguousarray(out[kind][..., :3])
        log(f"bake {name} {kind} {W}x{H} {sc.cycles.samples} spp: {time.time() - t:.0f}s")
        bpy.data.images.remove(img)
    if surface:
        t = time.time()
        out["ISLAND"], out["ISLDIST"] = island_footprints(objs, W, H)
        log(f"island footprints {name}: {time.time() - t:.0f}s")
    return out


def asset_cos_map(name, instances, W, H):
    """Light pass 38: per-texel normal threshold of the light filter (H x W, row 0 = bottom, as the bake arrays) from
    bakeSettings.denoiseFilter.<name>.normalCosByAsset over each listed asset's instance rects (lightmapST, glTF v:
    the Blender rect's y = (1 - sv - ST.w) H); LM_BILATERAL_COS elsewhere. None when the part lists no asset."""
    by = BS.get("denoiseFilter", {}).get(name, {}).get("normalCosByAsset", {})
    if not by or not instances:
        return None
    cm = np.full((H, W), LM_BILATERAL_COS, np.float32)
    for a, c in by.items():
        for su, sv, ou, ow in (instances.get(a) or {}).get("lightmapST", []):
            x0, s = int(round(ou * W)), int(round(su * W))
            y0 = int(round((1 - sv - ow) * H))
            # the rect plus its padding: the gutter texels never enter the filter (not covered), so this only
            # has to hold every covered texel of the instance
            cm[max(0, y0 - 1):y0 + s + 1, max(0, x0 - 1):x0 + s + 1] = c
    log(f"lightmap {name}: normal threshold per asset {by} on {int((cm != LM_BILATERAL_COS).sum())} texels (light pass 38)")
    return cm


def encode_lightmap(name, res, cov_from="DIFFUSE", instances=None):
    d, ao = res["DIFFUSE"], res["AO"]
    cov = d[..., 3] > 0.5
    surf = (res["POSITION"], res["NORMAL"]) if "POSITION" in res else None
    isl = (res["ISLAND"], res["ISLDIST"]) if "ISLAND" in res else None
    # light pass 37: per-part filter of the light (bakeSettings.denoiseFilter: Gaussian sigma in texels, range weight in ln
    # units, surface-aware parts only); the AO keeps the sigma 1.2 surface-aware filter of light pass 35c
    flt = BS.get("denoiseFilter", {}).get(name, {})
    rs = flt.get("rangeSigma_ln") if surf is not None else None
    cm = asset_cos_map(name, instances, cov.shape[1], cov.shape[0]) if surf is not None else None
    rgb = denoise_and_dilate(d[..., :3], cov, sigma=flt.get("sigma_texels", 1.2), surf=surf, isl=isl, range_sigma=rs, cos_min=cm)
    aoc = denoise_and_dilate(ao[..., :1], ao[..., 3] > 0.5, surf=surf, isl=isl)[..., 0]
    log(f"lightmap {name}: light filter sigma {flt.get('sigma_texels', 1.2)} texels, range {rs} (light pass 37)")
    if isl is not None:
        log("lightmap {}: island-aware gutter (light pass 35e)".format(name))
    if surf is not None:
        log("lightmap {}: surface-aware denoiser (light pass 35c)".format(name))
    vals = rgb[cov].max(axis=1) if cov.any() else np.array([1.0])
    rng_ = float(np.percentile(vals, 99.9) * 1.1) if vals.size else 1.0
    enc = np.clip(rgb / rng_, 0, 1) ** (1 / 2.2)
    img = np.concatenate([enc, np.clip(aoc, 0, 1)[..., None]], -1)
    img[~cov & ~(np.abs(rgb).sum(-1) > 0)] = 0
    save_np(np.concatenate([rgb, aoc[..., None]], -1), os.path.join(SRC_LIGHT, f"shop_se.{name}.lm.exr"), "OPEN_EXR", bottom_up=True)
    n = save_np(img, os.path.join(OUT_LIGHT, f"shop_se.{name}.lm.webp"), "WEBP", bottom_up=True, quality=90)
    save_np(img, os.path.join(SRC_LIGHT, f"shop_se.{name}.lm.png"), "PNG", bottom_up=True)
    stats = {"coverage": float(cov.mean()), "range": rng_, "meanEncoded": float(enc[cov].mean()) if cov.any() else 0, "bytes": n}
    log(f"lightmap {name}: {stats}")
    return rng_, stats


# Light pass 32: the coarse probes as radiance in SH L2. Each probe is baked on the 26 directions of
# Lebedev's 26-point rule (6 axes, 12 edge and 8 corner directions; exact for polynomials of degree
# 7 on the sphere). The first six are the ambient-cube faces, world order +x, -x, +y, -y, +z, -z.
# Weights normalised to 1 (sum 6/21 + 48/105 + 72/280 = 1).
def lebedev26():
    s2, s3 = 1 / math.sqrt(2), 1 / math.sqrt(3)
    d = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]
    w = [1 / 21] * 6
    for a, b in ((0, 1), (0, 2), (1, 2)):
        for sa in (1, -1):
            for sb in (1, -1):
                v = [0.0, 0.0, 0.0]
                v[a], v[b] = sa * s2, sb * s2
                d.append(tuple(v))
                w.append(4 / 105)
    for sx in (1, -1):
        for sy in (1, -1):
            for sz in (1, -1):
                d.append((sx * s3, sy * s3, sz * s3))
                w.append(9 / 280)
    return np.array(d), np.array(w)


def sh9(d):
    """Real SH basis to l = 2 in three.js's order and constants (SphericalHarmonics3.getBasisAt;
    world/src/lighting/probes.ts basis): (k, 3) unit directions -> (k, 9)."""
    x, y, z = d[:, 0], d[:, 1], d[:, 2]
    return np.stack([np.full_like(x, 0.282095), 0.488603 * y, 0.488603 * z, 0.488603 * x,
                     1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)], 1)


def make_probes(coll):
    P = BS["probes"]
    xs = np.arange(P["X_ft"][0], P["X_ft"][1] + 0.1, P["step_ft"])
    ys = np.arange(P["Y_ft"][0], P["Y_ft"][1] + 0.1, P["step_ft"])
    zs = P["Z_ft"]
    pts = [(x, y, z) for z in zs for y in ys for x in xs]
    o, geom = probe_mesh(coll, pts, dirs_world=lebedev26()[0])
    return o, pts, geom, (len(xs), len(ys), len(zs))


def probe_mesh(coll, pts, name="probes", dirs_world=None):
    """Tiny bake quads per probe point (plant ft), one per direction (default the six ambient-cube
    faces), one 4 x 4 texel cell each in the bake image."""
    if dirs_world is None:
        dirs_world = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]
    nf = len(pts) * len(dirs_world)
    cols = int(math.ceil(math.sqrt(nf)))
    rows = int(math.ceil(nf / cols))
    cell = 4
    W, H = cols * cell, rows * cell
    # world (glTF) direction (a, b, c) -> Blender (a, -c, b): world +x, +y, +z = Blender +X, +Z, -Y
    dirs = [Vector((float(a), -float(c), float(b))).normalized() for a, b, c in dirs_world]
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("LMAtlas")
    e = 0.03
    k = 0
    for (x, y, z) in pts:
        c = Vector((x * FT, y * FT, z * FT))
        for d in dirs:
            u = d.orthogonal().normalized()
            v = d.cross(u)
            q = [c + d * e + (u * su + v * sv) * e for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            f = bm.faces.new([bm.verts.new(p) for p in q])
            ci, ri = k % cols, k // cols
            for lp, (su, sv) in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
                lp[uvl].uv = ((ci * cell + 0.3 + su * (cell - 0.6)) / W, (ri * cell + 0.3 + sv * (cell - 0.6)) / H)
            k += 1
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    m = bpy.data.materials.new("mat.probe")
    nb = NB(m)
    o_ = nb.n("ShaderNodeOutputMaterial")
    df = nb.n("ShaderNodeBsdfDiffuse")
    nb.link(df.outputs[0], o_.inputs["Surface"])
    me.materials.append(m)
    o = bpy.data.objects.new(f"bake.{name}", me)
    for attr in ("visible_camera", "visible_diffuse", "visible_glossy", "visible_transmission", "visible_volume_scatter", "visible_shadow"):
        setattr(o, attr, False)
    coll.objects.link(o)
    return o, (W, H, cols, cell)


def probe_faces(d, n, geom, k_dirs=6):
    """Mean bake value per probe face (n probes): (n, k_dirs, 3), in probe_mesh's direction order
    (default the six faces, world order +x, -x, +y, -y, +z, -z)."""
    W, H, cols, cell = geom
    vals = []
    for k in range(n * k_dirs):
        ci, ri = k % cols, k // cols
        blk = d[ri * cell:(ri + 1) * cell, ci * cell:(ci + 1) * cell]
        m = blk[..., 3] > 0.5
        vals.append(blk[m][:, :3].mean(axis=0) if m.any() else np.zeros(3))
    return np.array(vals).reshape(n, k_dirs, 3)


def probe_sh(v26):
    """Light pass 32: radiance SH L2 per probe from the 26 baked directions (n, 26, 3) of E/pi.
    E/pi is projected on the basis with the Lebedev weights (exact while E/pi's content stays below
    band 6: the clamped cosine's band-6 coefficient is 1.6 % of band 0's), giving E/pi's own L2
    coefficients e_lm; the radiance is e_lm divided by the cosine lobe's band factor A_l / pi =
    1, 2/3, 1/4 (Ramamoorthi and Hanrahan 2001). Returns (n, 9, 3) radiance coefficients, unit E/pi
    (= radiance relative to overcast zenith radiance 1), and the projection e_lm."""
    d, w = lebedev26()
    Y = sh9(d)                                               # (26, 9)
    e = 4 * math.pi * np.einsum("k,kl,nkc->nlc", w, Y, v26)  # (n, 9, 3)
    band = np.array([1, 1.5, 1.5, 1.5, 4, 4, 4, 4, 4])
    return e * band[None, :, None], e


def read_probes(res, pts, geom, dims):
    v26 = probe_faces(res["DIFFUSE"], len(pts), geom, 26)
    v = v26[:, :6, :]
    sh, e = probe_sh(v26)
    os.makedirs(SRC_LIGHT, exist_ok=True)
    # the float32 record of the bake (light_finalize.py validates the shipped half floats against it)
    np.save(os.path.join(SRC_LIGHT, "probes_dirs26.npy"), v26.astype(np.float32))
    np.save(os.path.join(SRC_LIGHT, "probes_sh.npy"), sh.astype(np.float32))
    import base64
    sh_b64 = base64.b64encode(sh.astype("<f2").tobytes()).decode("ascii")
    P = BS["probes"]
    # Directional information (pass 2): L1 fit L(n) = c0 + c . n per channel (c0 = mean of the six
    # faces, c_axis = (f+ - f-) / 2), and the dominant light: direction d = c_lum / |c_lum|, a
    # clamped-cosine lobe of radiance Ld = 2 (c . d) per channel that the runtime can carry as a
    # shadowed directional light, subtracting Ld max(0, n . d) from the cube where it does.
    c0 = v.mean(axis=1)                                     # (N, 3)
    c = (v[:, 0::2, :] - v[:, 1::2, :]) / 2                 # (N, 3 axes, 3 ch)
    lumw = np.array([0.2126, 0.7152, 0.0722])
    cl = c @ lumw                                           # (N, 3 axes)
    nrm = np.linalg.norm(cl, axis=1, keepdims=True)
    d = np.where(nrm > 1e-9, cl / np.maximum(nrm, 1e-9), np.array([0.0, 1.0, 0.0]))
    Ld = np.clip(2 * np.einsum("na,nac->nc", d, c), 0, None)
    l1 = np.concatenate([c0[:, None, :], c.transpose(0, 1, 2)], axis=1)   # (N, 4, 3): c0, cx, cy, cz
    dom = np.concatenate([d, Ld], axis=1)
    return {
        "schema": "probes/0.1", "bake": LIGHT["bakes"][0]["id"],
        "frame": "world (glTF): x = X ft * 0.3048, y = Z ft * 0.3048, z = -Y ft * 0.3048",
        "unit": "outgoing radiance of a white Lambertian surface facing that direction (E/pi), relative to overcast zenith radiance 1.0; same unit as the decoded lightmaps",
        "layout": "ambient cube per probe, faces +x, -x, +y, -y, +z, -z (world); probes ordered x fastest, then plant Y (world -z), then height",
        "origin_ft": {"X": P["X_ft"][0], "Y": P["Y_ft"][0]}, "step_ft": P["step_ft"], "Z_ft": P["Z_ft"],
        "dims": list(dims),
        "data": [round(float(x), 5) for x in v.ravel()],
        "l1": {"layout": "per probe 12 floats: c0 rgb, cx rgb, cy rgb, cz rgb (world axes); L(n) = c0 + cx n.x + cy n.y + cz n.z, same unit as data; exact on the six axes' (f+ + f-)/2 and (f+ - f-)/2, not the orthonormal SH basis",
               "data": [round(float(x), 5) for x in l1.ravel()]},
        "dominantLobe": {"layout": "per probe 6 floats: direction TOWARDS the light dx, dy, dz (world, unit), then Ld rgb = the radiance a white Lambertian surface facing d receives from the lobe (E/pi); as a directional light: irradiance pi x Ld. Ambient remainder of a cube face f with normal n: f - Ld max(0, n . d)",
                     "data": [round(float(x), 5) for x in dom.ravel()]},
        "sh": {"encoding": "base64 of IEEE 754 half floats, little endian (16 bit), 27 per probe; in this file so it arrives with the first view's bundle (no fetch)",
               "layout": "per probe (order of data) 9 RGB coefficients in three.js SphericalHarmonics3 order and constants (world frame): L00, L1-1 (y), L10 (z), L11 (x), L2-2 (xy), L2-1 (yz), L20, L21 (xz), L22",
               "unit": "radiance L(w) = sum_lm L_lm Y_lm(w), same unit as data (E/pi relative to overcast zenith radiance 1)",
               "irradiance": "E(n) / pi = sum_lm (A_l / pi) L_lm Y_lm(n), A_l / pi = 1, 2/3, 1/4",
               "how": "light pass 32: E/pi baked (Cycles diffuse, as the faces) on the 26 directions of Lebedev's 26-point rule (degree 7), projected with its weights, divided by A_l / pi (light_pass.py probe_sh); the six faces of data are the first six of the 26",
               "directions": 26, "data": sh_b64},
    }


# ------------------------------------------------------------------ bake 17: per-state line probes

def render_visible_objects():
    """Mesh objects that take part in the render: not hide_render and in at least one collection
    whose chain up to the scene collection has no hide_render."""
    sc = bpy.context.scene
    hidden = set()

    def walk(c, h):
        h = h or c.hide_render
        if h:
            hidden.add(c.name)
        for ch in c.children:
            walk(ch, h)
    for c in sc.collection.children:
        walk(c, False)
    out = []
    for o in sc.objects:
        if o.type != "MESH" or o.hide_render:
            continue
        if any(c == sc.collection or c.name not in hidden for c in o.users_collection):
            out.append(o)
    return out


def probe_validity(pts, box_m):
    """Bake 17: a probe point inside closed geometry (the solid box of a bench, a rack, a stack)
    sees back faces in most directions and would bake dark. Rays in 26 directions (3 m) against
    the render-visible meshes near the probe box (+3 m); invalid when more than 15 of the 26 first
    hits are back faces (hit normal . ray > 0). Returns (valid bool array, back-face counts)."""
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get()
    (x0, y0, z0), (x1, y1, z1) = box_m
    verts, tris = [], []
    nobj, base = 0, 0
    for o in render_visible_objects():
        bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
        if max(v.x for v in bb) < x0 - 3 or min(v.x for v in bb) > x1 + 3 or max(v.y for v in bb) < y0 - 3 or min(v.y for v in bb) > y1 + 3 or min(v.z for v in bb) > z1 + 3:
            continue
        oe = o.evaluated_get(dg)
        me = oe.to_mesh()
        me.calc_loop_triangles()
        nv = len(me.vertices)
        if nv and len(me.loop_triangles):
            co = np.empty(nv * 3, np.float32)
            me.vertices.foreach_get("co", co)
            M = np.array(o.matrix_world, np.float64)
            co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
            t = np.empty(len(me.loop_triangles) * 3, np.int64)
            me.loop_triangles.foreach_get("vertices", t)
            verts.append(co)
            tris.append(t.reshape(-1, 3) + base)
            base += nv
            nobj += 1
        oe.to_mesh_clear()
    V = np.concatenate(verts) if verts else np.zeros((0, 3))
    T = np.concatenate(tris) if tris else np.zeros((0, 3), np.int64)
    log(f"probe validity: {nobj} objects, {len(T)} triangles")
    bvh = BVHTree.FromPolygons(V.tolist(), T.tolist(), all_triangles=True)
    dirs = [Vector((a, b, c)).normalized() for a in (-1, 0, 1) for b in (-1, 0, 1) for c in (-1, 0, 1) if (a, b, c) != (0, 0, 0)]
    back = np.zeros(len(pts), np.int32)
    for i, (x, y, z) in enumerate(pts):
        c = Vector((x * FT, y * FT, z * FT))
        for d in dirs:
            loc, nrm, idx, dist = bvh.ray_cast(c, d, 3.0)
            if loc is not None and nrm.dot(d) > 0:
                back[i] += 1
    return back <= 15, back


def proxy_man_material():
    """Mid-grey cloth (linear albedo 0.18) seen from outside; from inside (back faces) transparent,
    so a probe inside a proxy man sees past his own body (he does not shade himself: his own
    occlusion is the men's baked per-vertex AO) while his neighbours shade him."""
    m = bpy.data.materials.get("mat.proxy_man")
    if m:
        return m
    m = bpy.data.materials.new("mat.proxy_man")
    nb = NB(m)
    o_ = nb.n("ShaderNodeOutputMaterial")
    df = nb.n("ShaderNodeBsdfDiffuse")
    df.inputs["Color"].default_value = (0.18, 0.18, 0.18, 1.0)
    tr = nb.n("ShaderNodeBsdfTransparent")
    geo = nb.n("ShaderNodeNewGeometry")
    mx = nb.n("ShaderNodeMixShader")
    nb.link(geo.outputs["Backfacing"], mx.inputs[0])
    nb.link(df.outputs[0], mx.inputs[1])
    nb.link(tr.outputs[0], mx.inputs[2])
    nb.link(mx.outputs[0], o_.inputs["Surface"])
    return m


def add_proxy_men(state, coll):
    """Proxy men of world/lighting/probe_men.json for one state: closed elliptic capsules (bake
    settings lineProbes.proxyMan), feet at the man's root, the lateral axis across his facing."""
    pm = BS["lineProbes"]["proxyMan"]
    men = json.load(open(os.path.join(ROOT, "world/lighting/probe_men.json")))["states"][state]["men"]
    h, rl, rd = pm["height_m"], pm["radiusLateral_m"], pm["radiusDepth_m"]
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=12, radius=1.0)
    for v in bm.verts:            # unit sphere -> elliptic capsule: x lateral rl, y depth rd, caps rd high, total height h
        up = v.co.z > 0
        v.co.x *= rl
        v.co.y *= rd
        v.co.z = v.co.z * rd + (h - rd if up else rd)
    me = bpy.data.meshes.new("proxy_man")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(proxy_man_material())
    objs = []
    for k, w in enumerate(men):
        o = bpy.data.objects.new(f"proxy.man.{state}.{k}", me)
        o.location = (w["X"] * FT, w["Y"] * FT, w.get("Z", 0.0) * FT)
        # facing in Blender: the three yaw turns +Z (forward) about +Y -> (sin yaw, -cos yaw, 0);
        # local Y (depth, radius rd) along the facing, local X (lateral, radius rl) across it
        # (R(theta) (0, 1) = (-sin theta, cos theta) = facing  ->  theta = yaw + pi)
        o.rotation_euler = (0.0, 0.0, w["yaw"] + math.pi)
        coll.objects.link(o)
        objs.append(o)
    log(f"proxy men {state}: {len(objs)}")
    return objs


def rgb9e5(v):
    """Shared-exponent packing (9-bit mantissas, 5-bit exponent, bias 15) of rgb >= 0: uint32."""
    N, B = 9, 15
    maxv = (2 ** N - 1) / 2 ** N * 2.0 ** (31 - B)
    c = np.clip(np.nan_to_num(v.astype(np.float64)), 0, maxv)
    mc = np.maximum(c.max(axis=1), 1e-30)
    e = np.maximum(-B - 1, np.floor(np.log2(mc))) + 1 + B
    den = 2.0 ** (e - B - N)
    mm = np.floor(mc / den + 0.5)
    up = mm >= 2 ** N
    e = np.where(up, e + 1, e)
    den = np.where(up, den * 2, den)
    q = np.minimum(np.floor(c / den[:, None] + 0.5), 2 ** N - 1).astype(np.uint32)
    return (q[:, 0] | (q[:, 1] << 9) | (q[:, 2] << 18) | (e.astype(np.uint32) << 27)).astype("<u4")


def unrgb9e5(u):
    u = u.astype(np.uint64)
    e = (u >> 27).astype(np.int64)
    s = 2.0 ** (e - 15 - 9)
    return np.stack([(u & 511) * s, ((u >> 9) & 511) * s, ((u >> 18) & 511) * s], 1)


def bake_line_probes(state, lines, dress, tagged):
    """Bake 17 (D077 item 2): the dense probe grid of bakeSettings.lineProbes for one state, with the
    state's magneto line (render_line.py: hardware, benches, racks, bins, flywheel stacks), its
    state-tagged env instances and dressing, and proxy men at the default staffed stations
    (world/lighting/probe_men.json) present. Probes inside closed geometry are refilled from valid
    neighbours (probe_validity). Writes assets/light/shop_se.probes_line_<state>.bin (rgb9e5 per
    face) and returns its record for shop_se.lightmap.json lineProbes.<state>."""
    P = BS["lineProbes"]
    lines[state].hide_render = False
    if state in dress:
        dress[state].hide_render = False
    if state in tagged:
        tagged[state].hide_render = False
    xs = np.arange(P["X_ft"][0], P["X_ft"][1] + 1e-6, P["step_ft"])
    ys = np.arange(P["Y_ft"][0], P["Y_ft"][1] + 1e-6, P["step_ft"])
    zs = P["Z_ft"]
    pts = [(float(x), float(y), float(z)) for z in zs for y in ys for x in xs]
    nx, ny, nz = len(xs), len(ys), len(zs)
    box = ((xs[0] * FT, ys[0] * FT, zs[0] * FT), (xs[-1] * FT, ys[-1] * FT, zs[-1] * FT))
    t = time.time()
    valid, back = probe_validity(pts, box)
    log(f"line probes {state}: {int((~valid).sum())} of {len(pts)} inside closed geometry ({time.time() - t:.0f}s)")
    pcoll = bpy.data.collections.new(f"proxy_men_{state}")
    bpy.context.scene.collection.children.link(pcoll)
    men = add_proxy_men(state, pcoll) if "--no-proxy-men" not in ARGS else []
    po, geom = probe_mesh(bpy.context.scene.collection, pts, name=f"probes_line_{state}")
    W, H = geom[0], geom[1]
    sc = bpy.context.scene
    img = bpy.data.images.new(f"lm.probes_line_{state}", W, H, alpha=True, float_buffer=True)
    img.generated_color = (0, 0, 0, 0)
    set_bake_target([po], img)
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    po.select_set(True)
    bpy.context.view_layer.objects.active = po
    sc.cycles.samples = ARG_PROBE_SPP or P["samples"]
    bk = sc.render.bake
    bk.use_pass_direct = True
    bk.use_pass_indirect = True
    bk.use_pass_color = False
    bk.margin = 0
    bk.use_clear = False
    bk.target = "IMAGE_TEXTURES"
    t = time.time()
    bpy.ops.object.bake(type="DIFFUSE")
    log_mem(f"after bake probes_line_{state}")
    a = np.empty(W * H * 4, np.float32)
    img.pixels.foreach_get(a)
    bake_s = time.time() - t
    log(f"bake probes_line_{state} {W}x{H} {sc.cycles.samples} spp: {bake_s:.0f}s")
    bpy.data.images.remove(img)
    v = probe_faces(a.reshape(H, W, 4), len(pts), geom).reshape(nz, ny, nx, 6, 3)
    ok = valid.reshape(nz, ny, nx).copy()
    for _ in range(8):           # refill invalid probes from valid neighbours (3 x 3 x 3), repeated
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
    assert ok.all(), f"line probes {state}: {int((~ok).sum())} probes could not be refilled"
    flat = v.reshape(-1, 3)
    packed = rgb9e5(flat)
    out = ARGS[ARGS.index("--probe-out") + 1] if "--probe-out" in ARGS else os.path.join(ROOT, f"assets/light/shop_se.probes_line_{state}.bin")
    packed.tofile(out)
    err = np.abs(unrgb9e5(packed) - flat).max(axis=1) / np.maximum(flat.max(axis=1), 1e-9)
    lum = v @ np.array([0.2126, 0.7152, 0.0722])
    bpy.data.objects.remove(po)
    for o in men:
        bpy.data.objects.remove(o)
    f = f"assets/light/shop_se.probes_line_{state}.bin"
    return {
        "file": f, "bytes": os.path.getsize(out),
        "origin_ft": {"X": float(xs[0]), "Y": float(ys[0])}, "step_ft": P["step_ft"], "Z_ft": list(zs), "dims": [nx, ny, nz],
        "layout": "uint32 little-endian rgb9e5 (9-bit mantissas r, g, b in bits 0-26, shared exponent in bits 27-31, bias 15) per probe face; 6 faces per probe (+x, -x, +y, -y, +z, -z, world frame); probes x fastest, then plant Y, then height (Z_ft); same unit as shop_se.probes.json",
        "encodingMaxRelError": round(float(err.max()), 5),
        "bakedWith": f"state {state}: the magneto line (world/layout/magneto_{state}.json via render_line.py), the state's tagged env instances and dressing, every AB static of the probes part, and {len(men)} proxy men (world/lighting/probe_men.json; bakeSettings.lineProbes.proxyMan: closed capsules, albedo 0.18, back faces transparent)",
        "invalidRefilled": {"count": int((~valid).sum()), "rule": "more than 15 of 26 rays (3 m) hit a back face first: inside closed geometry; refilled with the mean of valid neighbours (3 x 3 x 3)"},
        "proxyMen": len(men), "samples": sc.cycles.samples, "bake_s": round(bake_s, 1),
        "levelMeanLum": [round(float(lum[k].mean()), 5) for k in range(nz)],
    }


def probe_line_stats(probes, z_ft=5.0):
    """Mean Rec.709 luminance per world face of the probes at the level nearest z_ft over the
    magneto line (the lineAO rect + 20 ft): the numbers of the bounce-convergence study (pass 5).
    World faces +x = plant east (towards the sawtooth glazing), -x = plant west, +y up, -y down,
    +z = plant south, -z = plant north."""
    la = BS["atlases"]["lineAO"]
    nx, ny, nz = probes["dims"]
    v = np.array(probes["data"]).reshape(nz, ny, nx, 6, 3) @ np.array([0.2126, 0.7152, 0.0722])
    k = int(np.argmin([abs(z - z_ft) for z in probes["Z_ft"]]))
    sel = []
    for j in range(ny):
        for i in range(nx):
            X = probes["origin_ft"]["X"] + i * probes["step_ft"]
            Y = probes["origin_ft"]["Y"] + j * probes["step_ft"]
            if la["X_ft"][0] - 20 <= X <= la["X_ft"][1] + 20 and la["Y_ft"][0] - 20 <= Y <= la["Y_ft"][1] + 20:
                sel.append(v[k, j, i])
    s = np.array(sel)
    names = ["east(+x)", "west(-x)", "up(+y)", "down(-y)", "south(+z)", "north(-z)"]
    return {"n": len(sel), "Z_ft": probes["Z_ft"][k], **{n: round(float(s[:, f].mean()), 6) for f, n in enumerate(names)},
            "minWest": round(float(s[:, 1].min()), 6)}


def probe_view(at_ft, px=160):
    """Diagnostic (pass 5, fill-light study): what a probe at plant (X, Y, Z) ft sees. Renders the
    six cube faces of the bake scene (same materials, sky, lamps and light paths as the probe bake)
    as 90-degree views and reports, per face, the cosine-weighted mean radiance (= the probe face
    value) and the share of it from each band of the view (upper half / lower half), so a dark
    face can be traced to what it sees. Writes build/light/probe_view_<X>_<Y>_<Z>.exr / .png."""
    sc = bpy.context.scene
    cd = bpy.data.cameras.new("probe_view")
    cd.type = "PERSP"
    cd.sensor_fit = "HORIZONTAL"
    cd.angle = math.radians(90)
    cam = bpy.data.objects.new("probe_view", cd)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = Vector(at_ft) * FT
    sc.render.resolution_x = sc.render.resolution_y = px
    sc.render.resolution_percentage = 100
    sc.cycles.samples = 256
    sc.cycles.use_denoising = False
    sc.render.film_transparent = False
    # Blender frame: +X plant east, +Y plant north, +Z up; camera looks down its -Z
    faces = {"east": (90, 0, -90), "west": (90, 0, 90), "north": (90, 0, 0), "south": (90, 0, 180), "up": (180, 0, 0), "down": (0, 0, 0)}
    # weights: cosine to the face normal (camera axis) x solid angle of the pixel, normalised so
    # a uniform radiance L gives L (the probe face value is E/pi of a Lambertian face)
    u = (np.arange(px) + 0.5) / px * 2 - 1
    xx, yy = np.meshgrid(u, u)
    w = 1.0 / (1 + xx ** 2 + yy ** 2) ** 2          # cos^4-type: cos(theta) x dOmega on a z=1 plane
    out, strips = {}, []
    tag = "_".join(f"{v:g}" for v in at_ft)
    for nm, rot in faces.items():
        cam.rotation_euler = [math.radians(a) for a in rot]
        exr = os.path.join(SRC_LIGHT, f"probe_view_{tag}_{nm}.exr")
        sc.render.image_settings.file_format = "OPEN_EXR"
        sc.render.image_settings.color_depth = "32"
        sc.view_settings.view_transform = "Standard"
        sc.render.filepath = exr
        bpy.ops.render.render(write_still=True)
        lin = load_np(exr)[..., :3]
        lum = lin @ np.array([0.2126, 0.7152, 0.0722], np.float32)
        # the 90-degree face covers the central cone only; the probe face integrates the whole
        # hemisphere, so this is the cos-weighted mean over the central 90-degree square
        tot = float((lum * w).sum() / w.sum())
        top = float((lum[: px // 2] * w[: px // 2]).sum() / w.sum())
        out[nm] = {"meanCos": round(tot, 6), "upperHalfShare": round(top / max(tot, 1e-9), 3), "p95": round(float(np.percentile(lum, 95)), 5), "median": round(float(np.median(lum)), 6)}
        strips.append(lin)
    log(f"probe view at {at_ft} ft:", json.dumps(out))
    strip = np.concatenate(strips, 1)
    k = 0.18 / max(float(np.median(strip @ np.array([0.2126, 0.7152, 0.0722]))), 1e-6)
    save_np(np.clip(srgb_enc(strip * k / (1 + strip * k)), 0, 1), os.path.join(SRC_LIGHT, f"probe_view_{tag}.png"), "PNG")
    return out


def key_light(probes):
    """Single shadow-casting key for the runtime (frontend change request): the mean dominant
    lobe of the probes at 4 ft over the magneto line, Ld-weighted."""
    la = BS["atlases"]["lineAO"]
    nx, ny, nz = probes["dims"]
    dom = np.array(probes["dominantLobe"]["data"]).reshape(-1, 6)
    acc, w, cols = np.zeros(3), 0.0, []
    k = int(np.argmin([abs(z - 4.0) for z in probes["Z_ft"]]))     # the level nearest chest height
    for j in range(ny):
        for i in range(nx):
            X = probes["origin_ft"]["X"] + i * probes["step_ft"]
            Y = probes["origin_ft"]["Y"] + j * probes["step_ft"]
            if la["X_ft"][0] - 20 <= X <= la["X_ft"][1] + 20 and la["Y_ft"][0] - 20 <= Y <= la["Y_ft"][1] + 20:
                r = dom[(k * ny + j) * nx + i]
                lw = float(r[3:] @ np.array([0.2126, 0.7152, 0.0722]))
                acc += r[:3] * lw
                w += lw
                cols.append(r[3:])
    d = acc / max(np.linalg.norm(acc), 1e-9)
    Ld = np.mean(cols, axis=0) if cols else np.zeros(3)
    return {"direction_world": [round(float(x), 4) for x in d],
            "radiance_rel": [round(float(x), 5) for x in Ld],
            "irradiance_rel": [round(float(x) * math.pi, 5) for x in Ld],
            "probesUsed": len(cols),
            "how": "Ld-weighted mean of probes.dominant at Z 4 ft within 20 ft of the lineAO rect; direction points TOWARDS the light (world frame); irradiance = pi x Ld in the bake's relative unit"}


def bake_line_ao(lines, dress, tagged):
    """Per-state floor AO of the magneto line (and the state's dressing) alone, on a planar
    rect (bakeSettings.atlases.lineAO). Everything else is hidden for the bake."""
    la = BS["atlases"]["lineAO"]
    W, H = la["px"]
    X0, X1 = la["X_ft"]
    Y0, Y1 = la["Y_ft"]
    me = bpy.data.meshes.new("lineao")
    bm = bmesh.new()
    nxs, nys = 48, 18
    verts = [[bm.verts.new((((X0 + (X1 - X0) * i / nxs)) * FT, (Y0 + (Y1 - Y0) * j / nys) * FT, 0.002)) for i in range(nxs + 1)] for j in range(nys + 1)]
    uvl = bm.loops.layers.uv.new("LMAtlas")
    for j in range(nys):
        for i in range(nxs):
            f = bm.faces.new([verts[j][i], verts[j][i + 1], verts[j + 1][i + 1], verts[j + 1][i]])
            for lp in f.loops:
                co = lp.vert.co
                lp[uvl].uv = ((co.x / FT - X0) / (X1 - X0), (co.y / FT - Y0) / (Y1 - Y0))
    bm.to_mesh(me)
    bm.free()
    m = bpy.data.materials.new("mat.lineao")
    nb = NB(m)
    o_ = nb.n("ShaderNodeOutputMaterial")
    df = nb.n("ShaderNodeBsdfDiffuse")
    nb.link(df.outputs[0], o_.inputs["Surface"])
    me.materials.append(m)
    plane = bpy.data.objects.new("bake.lineao", me)
    bpy.context.scene.collection.objects.link(plane)
    me.uv_layers.active = me.uv_layers["LMAtlas"]
    saved = {o.name: o.hide_render for o in bpy.data.objects}
    world_dist = bpy.context.scene.world.light_settings.distance
    bpy.context.scene.world.light_settings.distance = la["distance_m"]
    out = {}
    sc = bpy.context.scene
    for st in la["perState"]:
        # the state's dressing and its state-tagged env instances (state_coll), as the dressing
        keep = set(lines[st].all_objects) | (set(dress[st].all_objects) if st in dress else set()) | (set(tagged[st].all_objects) if st in tagged else set()) | {plane}
        for o in bpy.data.objects:
            o.hide_render = (o not in keep) or saved.get(o.name, False)
        lines[st].hide_render = False
        if st in dress:
            dress[st].hide_render = False
        if st in tagged:
            tagged[st].hide_render = False
        for c in list(lines.values()) + list(dress.values()) + list(tagged.values()):
            if c not in (lines[st], dress.get(st), tagged.get(st)):
                c.hide_render = True
        img = bpy.data.images.new(f"lineao.{st}", W, H, alpha=True, float_buffer=True)
        set_bake_target([plane], img)
        for o in bpy.context.view_layer.objects:
            o.select_set(False)
        plane.select_set(True)
        bpy.context.view_layer.objects.active = plane
        sc.cycles.samples = BS["samples"]["lineAO"]
        t = time.time()
        bpy.ops.object.bake(type="AO")
        a = np.empty(W * H * 4, np.float32)
        img.pixels.foreach_get(a)
        ao = gblur(a.reshape(H, W, 4)[..., 0], 0.8)
        bpy.data.images.remove(img)
        rgb = np.repeat(np.clip(ao, 0, 1)[..., None], 3, -1)
        f = f"assets/light/shop_se.lineAO_{st}.webp"
        n = save_np(rgb, os.path.join(ROOT, f), "WEBP", bottom_up=True, quality=90)
        save_np(rgb, os.path.join(SRC_LIGHT, f"shop_se.lineAO_{st}.png"), "PNG", bottom_up=True)
        out[st] = {"file": f, "bytes": n, "mean": round(float(ao.mean()), 4), "min": round(float(ao.min()), 4), "bake_s": round(time.time() - t, 1)}
        log(f"line AO {st}: {out[st]}")
    for o in bpy.data.objects:
        if o.name in saved:
            o.hide_render = saved[o.name]
    for c in list(lines.values()) + list(dress.values()) + list(tagged.values()):
        c.hide_render = True
    bpy.context.scene.world.light_settings.distance = world_dist
    bpy.data.objects.remove(plane)
    return {"px": [W, H], "planar": {"X0_ft": X0, "Y0_ft": Y0, "W_ft": X1 - X0, "H_ft": Y1 - Y0,
            "uv": "u = (X - X0) / W, v = (Y - Y0) / H; image rows north-up as the floor atlas (decode with a vertical flip)"},
            "encoding": "R = G = B = ambient occlusion from the state's line only (1 = open), linear, distance %.1f m" % la["distance_m"],
            "use": "floor fragments inside the rect: baked irradiance x lineAO and AO grime from min(bakedAO, lineAO); outside the rect 1",
            "states": out}


def bake_floor_line(st, scene_objs, lines, dress, tagged):
    """Light pass 35e (D180 ruling 2): the floor inside the line rect (bakeSettings.atlases.floorLine, planar like the
    floor atlas) baked with state st's line, its state-tagged env instances and its dressing present, everything else
    as in the floor part. The floor object itself is the bake target: a second UV layer (planar over the rect) is made
    active, so no duplicate surface sits in the scene. Same samples, AO distance and encoding as the floor atlas; the
    runtime draws it in place of the floor atlas x the line AO inside the rect (lit.ts floorLineTerm)."""
    fl = BS["atlases"]["floorLine"]
    W, H = int(fl["px"][0] * BAKE_SCALE), int(fl["px"][1] * BAKE_SCALE)
    X0, X1 = fl["X_ft"]
    Y0, Y1 = fl["Y_ft"]
    o = scene_objs["shell"]["floor"]
    me = o.data
    uvr = me.uv_layers.new(name="LMRect")
    for lp in me.loops:
        co = me.vertices[lp.vertex_index].co
        uvr.data[lp.index].uv = ((co.x / FT - X0) / (X1 - X0), (co.y / FT - Y0) / (Y1 - Y0))
    me.uv_layers.active = uvr
    lines[st].hide_render = False
    if st in dress:
        dress[st].hide_render = False
    if st in tagged:
        tagged[st].hide_render = False
    name = f"floorLine_{st}"
    spp = ARG_FLOOR_SPP or BS["samples"].get("floorLine", BS["samples"]["floor"])
    res = bake_group(name, [o], W, H, spp)
    if os.environ.get("HP_KEEP_RAW"):
        np.savez(os.path.join(SRC_LIGHT, f"raw_floorline@{st}.npz"), **{k: v for k, v in res.items() if k in ("DIFFUSE", "AO")})
    cov = res["DIFFUSE"][..., 3] > 0.5
    log(f"floor line {st}: {W}x{H}, coverage {cov.mean():.3f}")
    rng_, stats = encode_lightmap(name, res)
    del res
    a = {"file": f"assets/light/shop_se.{name}.lm.webp", "px": [W, H], "range": round(rng_, 6), "stats": stats, "samples": spp,
         "planar": {"X0_ft": X0, "Y0_ft": Y0, "W_ft": X1 - X0, "H_ft": Y1 - Y0,
                    "uv": "u = (X - X0) / W, v = (Y - Y0) / H with the texture's flipY = true, as the floor atlas"}}
    rec = {"states": {st: name},
           "use": "floor fragments inside the rect of floorLine_<state>: baked irradiance and AO of that state's atlas in place of the floor atlas; the per-state line AO is not applied there (the bake holds the line's occlusion)",
           "bakedWith": "the floor part's scene plus the state's magneto line, its state-tagged env instances and its state-tagged dressing (light pass 35e, D180 ruling 2)"}
    return {name: a}, rec


def floorvis_state_visible(st, lines, dress, tagged):
    """Light pass 44: the scene of floorline@<st> (bake_floor_line): the state's line, its dressing and its tagged env
    instances visible, every other state's hidden, every static as in the floor part."""
    for c in list(lines.values()) + list(dress.values()) + list(tagged.values()):
        c.hide_render = True
    for tg, c in dress.items():
        c.hide_render = tg not in ("AB", st)
    lines[st].hide_render = False
    if st in tagged:
        tagged[st].hide_render = False


def floorvis_occluders(st, lines, dress, tagged):
    """Light pass 44: the objects the floor's reflection visibility is traced against: the state's magneto line, its
    state-tagged env instances and its state-tagged dressing (design light_pass43.md 3.3). The statics (shell, columns,
    AB instances and dressing, background) are left out: the coarse probes, whose SH the floor's specular reads, were
    baked with them (they hold their occlusion at the probe scale); the state's own hardware is in no probe the floor
    reads."""
    objs = set(lines[st].all_objects)
    if st in dress:
        objs |= set(dress[st].all_objects)
    if st in tagged:
        objs |= set(tagged[st].all_objects)
    return objs


def floorvis_bvh(box_m, exclude=(), only=None):
    """Light pass 44: a mathutils BVH of every render-visible mesh triangle with a vertex inside box_m
    ((x0, y0, z0), (x1, y1, z1), world metres), only of the objects in `only` when given. Evaluated meshes (modifiers
    applied), world space; meshes shared by several objects are triangulated once. Returns (bvh, triangle count,
    per-triangle luminance albedo or nan)."""
    from mathutils.bvhtree import BVHTree
    (x0, y0, z0), (x1, y1, z1) = box_m
    dg = bpy.context.evaluated_depsgraph_get()
    cache = {}
    V, T, A = [], [], []
    nv = 0
    for o in render_visible_objects():
        if o in exclude or o.name.startswith("haze") or (only is not None and o not in only):
            continue
        bb = np.array([o.matrix_world @ Vector(c) for c in o.bound_box])
        if bb[:, 0].max() < x0 or bb[:, 0].min() > x1 or bb[:, 1].max() < y0 or bb[:, 1].min() > y1 or bb[:, 2].min() > z1 or bb[:, 2].max() < z0:
            continue
        key = o.data.name if not o.modifiers else None
        if key is None or key not in cache:
            oe = o.evaluated_get(dg)
            me = oe.to_mesh()
            me.calc_loop_triangles()
            co = np.empty(len(me.vertices) * 3, np.float32)
            me.vertices.foreach_get("co", co)
            tri = np.empty(len(me.loop_triangles) * 3, np.int32)
            me.loop_triangles.foreach_get("vertices", tri)
            mi = np.empty(len(me.loop_triangles), np.int32)
            me.loop_triangles.foreach_get("material_index", mi)
            alb = []
            for ms in oe.material_slots:
                m_ = ms.material
                sl = SLOTS.get(base_name(m_.name)) if m_ else None
                alb.append(float(sl["meanY"]) if sl and isinstance(sl.get("meanY"), (int, float)) else float("nan"))
            alb = np.array(alb or [float("nan")], np.float32)
            ent = (co.reshape(-1, 3), tri.reshape(-1, 3), alb[np.clip(mi, 0, len(alb) - 1)])
            oe.to_mesh_clear()
            if key is not None:
                cache[key] = ent
        else:
            ent = cache[key]
        co, tri, alb = ent
        if not len(tri):
            continue
        M = np.array(o.matrix_world, np.float64)
        w = co @ M[:3, :3].T + M[:3, 3]
        tw = w[tri]
        keep = ((tw[..., 0] >= x0) & (tw[..., 0] <= x1) & (tw[..., 1] >= y0) & (tw[..., 1] <= y1) & (tw[..., 2] >= z0) & (tw[..., 2] <= z1)).any(1)
        if not keep.any():
            continue
        used, inv = np.unique(tri[keep].ravel(), return_inverse=True)
        V.append(w[used])
        T.append(inv.reshape(-1, 3) + nv)
        A.append(alb[keep])
        nv += len(used)
    Vs = np.concatenate(V) if V else np.zeros((0, 3))
    Ts = np.concatenate(T) if T else np.zeros((0, 3), np.int64)
    bvh = BVHTree.FromPolygons([tuple(v) for v in Vs.tolist()], [tuple(t) for t in Ts.tolist()], all_triangles=True)
    return bvh, len(Ts), (np.concatenate(A) if A else np.zeros(0, np.float32))


def floorvis_lobe(nv, phi, alpha, u1, u2):
    """Light pass 44: reflected directions of the floor's GGX lobe (normal +Z) for a view of N.V nv whose mirror
    direction has plan azimuth phi (arrays, broadcast), by Heitz 2018 visible-normal sampling with uniforms u1, u2.
    Returns (L, weight): L (..., 3) and Smith G1(L) (the visible-normal estimator's weight, Fresnel left out; 0 where L
    goes below the floor)."""
    s = np.sqrt(np.maximum(1 - nv * nv, 0))
    Ve = np.stack(np.broadcast_arrays(-s * np.cos(phi), -s * np.sin(phi), nv + 0 * phi), -1)
    Vh = Ve * np.array([alpha, alpha, 1.0])
    Vh /= np.linalg.norm(Vh, axis=-1, keepdims=True)
    lsq = Vh[..., 0] ** 2 + Vh[..., 1] ** 2
    T1 = np.where(lsq[..., None] > 0, np.stack([-Vh[..., 1], Vh[..., 0], 0 * lsq], -1) / np.sqrt(np.maximum(lsq, 1e-30))[..., None], np.array([1.0, 0, 0]))
    T2 = np.cross(Vh, T1)
    r, ph = np.sqrt(u1), 2 * np.pi * u2
    t1, t2 = r * np.cos(ph), r * np.sin(ph)
    sv = 0.5 * (1 + Vh[..., 2])
    t2 = (1 - sv) * np.sqrt(np.maximum(1 - t1 * t1, 0)) + sv * t2
    Nh = t1[..., None] * T1 + t2[..., None] * T2 + np.sqrt(np.maximum(1 - t1 * t1 - t2 * t2, 0))[..., None] * Vh
    Ne = np.stack([alpha * Nh[..., 0], alpha * Nh[..., 1], np.maximum(Nh[..., 2], 0)], -1)
    Ne /= np.maximum(np.linalg.norm(Ne, axis=-1, keepdims=True), 1e-12)
    L = 2 * np.sum(Ve * Ne, -1, keepdims=True) * Ne - Ve
    nl = L[..., 2]
    a2 = alpha * alpha
    g1 = np.where(nl > 1e-4, 2 * nl / (nl + np.sqrt(a2 + (1 - a2) * nl * nl)), 0.0)
    return L, g1


def FLOORVIS_SETTINGS():
    """Light pass 44: world/lighting/floor_vis.json floorLineVis (offline only; the runtime does not read it)."""
    return json.load(open(os.path.join(ROOT, "world/lighting/floor_vis.json")))["floorLineVis"]


FLOORVIS_HITALB = [0.0, 0]     # light pass 44: sum and count of the luminance albedo of hit triangles (floorvis_cast)


def floorvis_cast(bvh, origins, dirs, reaches, alb=None):
    """Light pass 44: hit flags of rays origins[i] + t dirs[i, k] (t <= reach) for each reach in `reaches` (sorted
    ascending): bool (n, K, len(reaches)). Origins with no geometry within the largest reach skip their rays
    (BVH find_nearest). alb (per-triangle albedo) adds the hit triangles' albedo within the first reach to FLOORVIS_HITALB."""
    rmax = float(reaches[-1])
    n, K = dirs.shape[:2]
    hit = np.zeros((n, K, len(reaches)), bool)
    rr = np.asarray(reaches, np.float64)
    for i in range(n):
        o = Vector(origins[i])
        if bvh.find_nearest(o, rmax)[0] is None:
            continue
        di = dirs[i]
        for k in range(K):
            d = di[k]
            if d[2] <= 0:
                continue
            loc, _n, ix, dist = bvh.ray_cast(o, Vector(d), rmax)
            if loc is not None:
                hit[i, k] = dist <= rr
                if alb is not None and dist <= rr[0] and np.isfinite(alb[ix]):
                    FLOORVIS_HITALB[0] += float(alb[ix])
                    FLOORVIS_HITALB[1] += 1
    return hit


def floorvis_sets(fv, nsets=16, seed=44):
    """Light pass 44: the lobe sample sets of floor_vis.json floorLineVis: per set a rotation of the azimuths
    and a Cranley-Patterson shift of the lobe's uniforms. Returns {band: (L (S, A, n, k, 3), w (S, A, n, k), phi (S, A))}."""
    rng = np.random.default_rng(seed)
    A, K = fv["azimuths"], fv["lobeSamples"]
    alpha = fv["roughness"] ** 2
    base1 = (np.arange(K) + 0.5) / K
    base2 = ((np.arange(K) * 0.6180339887498949) % 1.0)
    rot = rng.random(nsets) * 2 * np.pi / A
    sh1, sh2 = rng.random(nsets), rng.random(nsets)
    out = {}
    for band, b in fv["bands"].items():
        nvs = np.array(b["nvSamples"], np.float64)
        phi = rot[:, None] + 2 * np.pi * np.arange(A)[None, :] / A                       # (S, A)
        u1 = (base1[None, :] + sh1[:, None]) % 1.0                                       # (S, K)
        u2 = (base2[None, :] + sh2[:, None]) % 1.0
        L, w = floorvis_lobe(nvs[None, None, :, None], phi[:, :, None, None], alpha, u1[:, None, None, :], u2[:, None, None, :])
        out[band] = (L, w, phi)
    return out


def floorvis_reduce(hit, w, phi):
    """Light pass 44: visible share per azimuth (hit (n, A, m, k) over lobe weights w (n, A, m, k)), then c0 and the
    first azimuthal harmonic: V(phi) ~ c0 + c1x cos phi + c1y sin phi. Returns (c0, c1x, c1y), each (n,)."""
    ws = np.maximum(w.sum((2, 3)), 1e-12)
    Va = ((~hit) * w).sum((2, 3)) / ws                                                    # (n, A)
    A = Va.shape[1]
    return Va.mean(1), 2 * (Va * np.cos(phi)).sum(1) / A, 2 * (Va * np.sin(phi)).sum(1) / A


def floorvis_grid(bvh, fv, reaches, log_every=20, alb=None):
    """Light pass 44: the channel over the rect's texel grid (rows from the rect's south edge, Y ascending).
    Returns {reach index: {"low": (c0, c1x, c1y), "mid": (c0,)}} as (H, W) arrays."""
    W, H = fv["px"]
    X0, X1 = fv["X_ft"]
    Y0, Y1 = fv["Y_ft"]
    zh = fv["originHeight_m"]
    sets = floorvis_sets(fv)
    S = len(next(iter(sets.values()))[2])
    res = {r: {"low": [np.zeros((H, W)) for _ in range(3)], "mid": [np.zeros((H, W)) for _ in range(3)]} for r in range(len(reaches))}
    t0 = time.time()
    for j in range(H):
        Y = (Y0 + (Y1 - Y0) * (j + 0.5) / H) * FT
        Xs = (X0 + (X1 - X0) * (np.arange(W) + 0.5) / W) * FT
        sid = (np.arange(W) * 7 + j * 13) % S                                             # set per texel
        org = np.stack([Xs, np.full(W, Y), np.full(W, zh)], -1)
        for band in ("low", "mid"):
            L, w, phi = sets[band]
            Lt, wt, pt = L[sid], w[sid], phi[sid]                                         # (W, A, m, k, 3)
            n, A, m, k = wt.shape
            hit = floorvis_cast(bvh, org, Lt.reshape(n, A * m * k, 3), reaches, alb).reshape(n, A, m, k, len(reaches))
            for r in range(len(reaches)):
                c = floorvis_reduce(hit[..., r], wt, pt)
                for q in range(3):
                    res[r][band][q][j] = c[q]
        if log_every and (j % log_every == 0 or j == H - 1):
            log(f"floor vis row {j + 1}/{H}, {time.time() - t0:.0f} s")
    return res


def floorvis_encode(c):
    """Light pass 44: RGBA8 tile from one reach's channel: R c0 low, G 0.5 + 0.5 c1x, B 0.5 + 0.5 c1y, A c0 mid."""
    lo, mid = c["low"], c["mid"]
    return np.stack([np.clip(lo[0], 0, 1), np.clip(0.5 + 0.5 * lo[1], 0, 1), np.clip(0.5 + 0.5 * lo[2], 0, 1), np.clip(mid[0], 0, 1)], -1)


def bake_floor_vis(scene_objs, lines, dress, tagged):
    """Light pass 44 (D195 c, D197; design light_pass43.md section 3): the floor's reflection-visibility channel per state
    (world/lighting/floor_vis.json floorLineVis), BVH ray casts against the state's line hardware, tagged instances
    and dressing (floorvis_occluders). Writes the lossless tile
    build/light/shop_se.floorLineVis_<state>.png (RGBA8, rows north-up as the floor atlas) and the raw floats
    build/light/floorvis_<state>.npz; light_finalize.py packs the tile under the floor-line atlas."""
    fv = FLOORVIS_SETTINGS()
    X0, X1 = fv["X_ft"]
    Y0, Y1 = fv["Y_ft"]
    R = fv["reach_m"]
    box = ((X0 * FT - R, Y0 * FT - R, -0.05), (X1 * FT + R, Y1 * FT + R, R + 0.05))
    out = {}
    os.makedirs(SRC_LIGHT, exist_ok=True)
    for st in fv["perState"]:
        t = time.time()
        floorvis_state_visible(st, lines, dress, tagged)
        bvh, ntri, alb = floorvis_bvh(box, exclude={scene_objs["shell"]["floor"]}, only=floorvis_occluders(st, lines, dress, tagged))
        log(f"floor vis {st}: BVH {ntri} triangles in {time.time() - t:.0f} s")
        FLOORVIS_HITALB[:] = [0.0, 0]
        res = floorvis_grid(bvh, fv, [R], alb=alb)
        c = res[0]
        np.savez(os.path.join(SRC_LIGHT, f"floorvis_{st}.npz"), c0_low=c["low"][0], c1x=c["low"][1], c1y=c["low"][2], c0_mid=c["mid"][0])
        rgba = floorvis_encode(c)
        q = np.round(rgba * 255) / 255
        png = os.path.join(SRC_LIGHT, f"shop_se.floorLineVis_{st}.png")
        save_np(q, png, "PNG", bottom_up=True)
        out[st] = {"png": os.path.relpath(png, ROOT), "triangles": ntri, "bake_s": round(time.time() - t, 1),
                   "meanLow": round(float(c["low"][0].mean()), 4), "meanMid": round(float(c["mid"][0].mean()), 4),
                   "minLow": round(float(c["low"][0].min()), 4),
                   "hitAlbedoMean": round(FLOORVIS_HITALB[0] / max(FLOORVIS_HITALB[1], 1), 4), "hitAlbedoRays": FLOORVIS_HITALB[1]}
        log(f"floor vis {st}: {out[st]}")
    for c in list(lines.values()) + list(dress.values()) + list(tagged.values()):
        c.hide_render = True
    for tg, c in dress.items():
        c.hide_render = tg != "AB"
    return {"px": fv["px"], "planar": {"X0_ft": X0, "Y0_ft": Y0, "W_ft": X1 - X0, "H_ft": Y1 - Y0}, "reach_m": R,
            "roughness": fv["roughness"], "states": out}


def meta_skeleton():
    return {"schema": "lightmap/0.1", "bake": LIGHT["bakes"][0], "generator": "world/blender/light_pass.py --bake-part <part> (one Blender process per part) + world/blender/light_finalize.py",
            "encoding": {"rgb": "stored = (L / range)^(1/2.2); L = outgoing radiance of a white Lambertian surface (E/pi) relative to overcast zenith radiance 1.0",
                         "alpha": "baked ambient occlusion, distance %.1f m (1 = open); the same distance drives the grime AO in the Blender reference (pass 4)" % BS["aoDistance_m"],
                         "three": "material.lightMap = texture (colorSpace NoColorSpace, flipY false for atlases); decode in the shader: L = pow(texel.rgb, 2.2) * range; with MeshStandardMaterial set lightMapIntensity = PI * range only after decoding the gamma (see world/src/lighting/lightmap.ts)"},
            "atlases": {}, "instances": {}, "timings_s": {}}


def bake_part(part, scene_objs, st_gltf, inst_px, bg=None, dress=None, lines=None, tagged=None):
    """Bake one part and write its fragment to build/light/part_<part>.json; light_finalize.py
    merges the fragments into assets/light/shop_se.lightmap.json."""
    os.makedirs(OUT_LIGHT, exist_ok=True)
    log_mem(f"part {part} scene built")
    setup_cycles(BS["samples"]["instances"])
    frag = {"atlases": {}, "timings_s": {}}
    fl = BS["atlases"]["floor"]
    t = time.time()
    if part in ("floor", "shell", "inst"):
        if part == "floor":
            objs, W, H, spp = [scene_objs["shell"]["floor"]], int(fl["px"][0] * BAKE_SCALE), int(fl["px"][1] * BAKE_SCALE), ARG_FLOOR_SPP or BS["samples"]["floor"]
        elif part == "shell":
            objs, W, H, spp = [scene_objs["shell"]["rest"]], int(BS["atlases"]["shell"]["px"][0] * BAKE_SCALE), int(BS["atlases"]["shell"]["px"][1] * BAKE_SCALE), BS["samples"]["shell"]
        else:
            objs, (W, H), spp = [o for k, o in scene_objs["baked"].items() if "@" not in k], inst_px, ARG_INST_SPP or BS["samples"]["instances"]
        res = bake_group(part, objs, W, H, spp, surface=part == "inst")
        if part == "inst":
            # bake 15 (D062 item 1): the per-state rects are baked by their own processes
            # (inst@<state>, before this one); this process writes the raw AB result and stops;
            # instenc adds the state crops in and encodes (bake 14 peaked at 7.93 GB doing all of it
            # in one process: per-state bakes while the AB result was held, then the encoding)
            states = sorted({t["state"] for a_ in BAKED_ASSETS for t in INST_LIST[a_] if t.get("state")})
            os.makedirs(SRC_LIGHT, exist_ok=True)
            for kind in res:
                np.save(os.path.join(SRC_LIGHT, f"inst_AB_{kind}.npy"), res[kind])
            del res
            log_mem(f"{part} AB result written")
            a = {"file": f"assets/light/shop_se.{part}.lm.webp", "px": [W, H], "encodedBy": "instenc"}
            a["uv"] = "per instance: uvAtlas = TEXCOORD_1 * lightmapST.xy + lightmapST.zw (glTF UV convention, flipY = false)"
            frag["atlases"][part] = a
            frag["instances"] = {k: {"atlas": "inst", "count": len(v), "lightmapST": v} for k, v in st_gltf.items()}
            frag["instanceOrder"] = "index i = i-th entry of expandEnvInstances(plant).assets[assetId] (world/src/instances.ts); counts are checked at load"
            sts = {a_: [t.get("state", "AB") for t in INST_LIST[a_]] for a_ in st_gltf if any(t.get("state") for t in INST_LIST[a_])}
            if sts:
                frag["instanceStates"] = {"perAsset": sts, "bakedWith": "instances tagged A or B (Instance.state) are hidden in the static bake of every atlas and the probes, as the state-tagged dressing; each tagged instance's own rect was baked with its state's tagged instances and dressing visible (bake 15: in its own process, part inst@<state>); the per-state line AO includes them"}
            frag["instStates"] = states
            frag["floorMaskInput"] = floor_mask_input()
            frag["layoutInput"] = layout_input()
            frag["timings_s"][part] = round(time.time() - t, 1)
            log_mem(f"part {part} end")
            json.dump(frag, open(os.path.join(SRC_LIGHT, f"part_{part}.json"), "w"), separators=(",", ":"))
            log(f"bake part {part} done in {frag['timings_s'][part]} s (AB rects; encoding by instenc)")
            return frag
        log_mem(f"{part} bakes done")
        if os.environ.get("HP_KEEP_RAW"):
            # light pass 35e: diagnosis only (texel-noise study): the raw bake before the denoiser
            np.savez(os.path.join(SRC_LIGHT, f"raw_{part}.npz"), **{k: v for k, v in res.items() if k in ("DIFFUSE", "AO")})
        rng_, stats = encode_lightmap(part, res)
        del res
        log_mem(f"{part} encoded")
        a = {"file": f"assets/light/shop_se.{part}.lm.webp", "px": [W, H], "range": round(rng_, 6), "stats": stats}
        if part == "floor":
            a["planar"] = {"X0_ft": fl["X_ft"][0], "Y0_ft": fl["Y_ft"][0], "W_ft": fl["X_ft"][1] - fl["X_ft"][0], "H_ft": fl["Y_ft"][1] - fl["Y_ft"][0],
                           "uv": "u = (X - X0) / W, v = (Y - Y0) / H with the texture's flipY = true (three.js TextureLoader default); applies to faces of mat.env.wood_block, mat.env.wood_plank and mat.env.concrete at floor level"}
            frag["floorMask"] = scene_objs["mask"]
        if part == "shell":
            a["asset"] = "env.bldg.shop_se.shell"
            a["uv"] = "TEXCOORD_1 of the shell, flipY = false; non-floor faces only"
        frag["atlases"][part] = a
    elif INST_STATE and part == f"inst@{INST_STATE}":
        # bake 15 (D062 item 1): one state's env-instance rects, in a process of their own, with that
        # state's tagged instances and dressing visible (light pass 7c); every other instance is a
        # linked occluder (realize_baked only_state). Only the bounding box of the non-zero texels
        # is kept (the rects are disjoint and the bake does not clear: zero elsewhere).
        s = INST_STATE
        W, H = inst_px
        tobj = [o for k, o in scene_objs["baked"].items() if k.endswith(f"@{s}")]
        assert tobj, f"no env instances tagged {s}"
        tagged[s].hide_render = False
        if s in (dress or {}):
            dress[s].hide_render = False
        r2 = bake_group(part, tobj, W, H, ARG_INST_SPP or BS["samples"].get("instancesState", BS["samples"]["instances"]), surface=True)
        nz = np.zeros((H, W), bool)
        for kind in r2:
            if kind in ("ISLAND", "ISLDIST"):
                continue
            nz |= np.any(r2[kind] != 0, axis=-1)
        assert nz.any(), f"state {s}: the bake wrote no texel"
        ys, xs = np.nonzero(nz)
        y0, y1, x0, x1 = int(ys.min()), int(ys.max()) + 1, int(xs.min()), int(xs.max()) + 1
        log(f"state {s}: non-zero texels in rows {y0}-{y1}, columns {x0}-{x1}")
        os.makedirs(SRC_LIGHT, exist_ok=True)
        np.savez(os.path.join(SRC_LIGHT, f"inst_state_{s}.npz"), box=np.array([y0, y1, x0, x1, W, H]),
                 timing_s=np.array([time.time() - t]), mask_sha=np.array(floor_mask_input()["pixelSha256"]),
                 layout_sha=np.array(layout_input()["sha256"]),
                 **{kind: r2[kind][y0:y1, x0:x1] for kind in r2})
        log_mem(f"part {part} end")
        log(f"bake part {part} done in {time.time() - t:.1f} s (crop written; added in by instenc)")
        return None
    elif part == "bg":
        # background atlas (D014 layer): its state-tagged placements are visible while their own
        # rects bake (the floor and instance atlases saw the AB placements only)
        tags = sorted({v["state"] for v in bg["placements"].values()} - {"AB"})
        W, H = bg["px"]
        # light pass 37: surface-aware (POSITION, NORMAL, island footprints) like the instance atlas, so the wider light
        # filter of bakeSettings.denoiseFilter.bg stays on each placement's own surfaces
        if len(tags) <= 1:
            for tg in tags:
                dress[tg].hide_render = False
            res = bake_group("bg", bg["targets"], W, H, BS["samples"]["bg"], surface=True)
        else:
            # environment pass env-pistonbench (D199): the layer holds placements of both state tags (the piston benches'
            # crews and vises). One bake per tag, that tag's dressing visible and the other's hidden; the AB placements
            # bake with the last tag (B), as before. bake margin is 0, so each run writes only its own targets' texels
            # and the results add; the island footprints merge as instenc does (nearer island wins, ids offset).
            res = None
            for i, tg in enumerate(tags):
                for t2 in tags:
                    dress[t2].hide_render = t2 != tg
                objs = [o for o, s_ in zip(bg["targets"], bg["targetState"]) if s_ == tg or (s_ == "AB" and tg == tags[-1])]
                log(f"bg: {tg}-tagged run, {len(objs)} bake objects")
                r = bake_group("bg", objs, W, H, BS["samples"]["bg"], surface=True)
                if res is None:
                    res = r
                    continue
                for kind in r:
                    if kind not in ("ISLAND", "ISLDIST"):
                        res[kind] = res[kind] + r[kind]
                if "ISLAND" in res and "ISLAND" in r:
                    zl = np.where(r["ISLAND"] >= 0, r["ISLAND"] + np.int32(100_000_000 * i), -1)
                    near = r["ISLDIST"] < res["ISLDIST"]
                    res["ISLAND"] = np.where(near, zl, res["ISLAND"])
                    res["ISLDIST"] = np.where(near, r["ISLDIST"], res["ISLDIST"])
                del r
        if os.environ.get("HP_KEEP_RAW"):
            np.savez(os.path.join(SRC_LIGHT, "raw_bg.npz"), **res)
        rng_, stats = encode_lightmap("bg", res)
        del res
        frag["atlases"]["bg"] = {"file": "assets/light/shop_se.bg.lm.webp", "px": [W, H], "range": round(rng_, 6), "stats": stats,
                                 "uv": "per placement: uvAtlas = TEXCOORD_1 * lightmapST.xy + lightmapST.zw (glTF UV convention, flipY = false)"}
        frag["background"] = {
            "atlas": "bg", "layer": "world/layout/background_se.json",
            "placements": bg["placements"],
            "bakedWith": f"AB placements in every atlas and the probes (occluders and reflectors); {', '.join(tags) or 'no'}-tagged placements visible only while the bg atlas baked (one run per tag, the other tag hidden, AB with the last) and in the per-state line AO",
            "use": "runtime: bind TEXCOORD_1 of each background placement whose id is listed here to the bg atlas with its lightmapST, decoded like the other atlases; placements not listed (no UV2) and the men take the probes. Verify assets[id].sha256 against the loaded .glb as for the env bake."}
    elif part == "probes":
        po, pts, geom, dims = make_probes(bpy.context.scene.collection)
        res = bake_group("probes", [po], geom[0], geom[1], ARG_PROBE_SPP or BS["samples"]["probes"])
        probes = read_probes(res, pts, geom, dims)
        log("probe faces over the line at 5 ft:", probe_line_stats(probes))
        if "--probe-out" in ARGS:
            # convergence study (pass 5): write elsewhere, leave the shipped probes untouched
            json.dump(probes, open(ARGS[ARGS.index("--probe-out") + 1], "w"))
            log("study run: probes written to", ARGS[ARGS.index("--probe-out") + 1])
            return frag
        json.dump(probes, open(os.path.join(OUT_LIGHT, "shop_se.probes.json"), "w"))
        bpy.data.objects.remove(po)
        frag["probes"] = "assets/light/shop_se.probes.json"
        frag["keyLight"] = key_light(probes)
    elif part == "lineao":
        frag["lineAO"] = bake_line_ao(lines, dress, tagged or {})
    elif part == "floorvis":
        frag["floorLineVis"] = bake_floor_vis(scene_objs, lines, dress or {}, tagged or {})
    elif FLOORLINE_STATE and part == f"floorline@{FLOORLINE_STATE}":
        frag["atlases"], frag["floorLine"] = bake_floor_line(FLOORLINE_STATE, scene_objs, lines, dress or {}, tagged or {})
    elif PROBE_STATE and part == f"probes@{PROBE_STATE}":
        frag["lineProbes"] = {PROBE_STATE: bake_line_probes(PROBE_STATE, lines, dress, tagged or {})}
    frag["timings_s"][part] = round(time.time() - t, 1)
    frag["floorMaskInput"] = floor_mask_input()
    frag["layoutInput"] = layout_input()
    frag["cyclesDevices"] = {part: CYCLES_DEVICES}    # light print 48: GPU only unless --hybrid (setup_cycles); merged per part by light_finalize.py
    log_mem(f"part {part} end")
    os.makedirs(SRC_LIGHT, exist_ok=True)
    json.dump(frag, open(os.path.join(SRC_LIGHT, f"part_{part}.json"), "w"), separators=(",", ":"))
    log(f"bake part {part} done in {frag['timings_s'][part]} s")
    return frag


def inst_encode():
    """bake 15 (D062 item 1), part instenc: no scene. Reads the raw AB result of part inst and the
    crop of every inst@<state> process, adds the crops in (same sums as bake 14's in-process
    passes), encodes the atlas and completes build/light/part_inst.json; then deletes the inputs."""
    t = time.time()
    fp = os.path.join(SRC_LIGHT, "part_inst.json")
    frag = json.load(open(fp))
    assert frag["atlases"]["inst"].get("encodedBy") == "instenc", "part_inst.json is not from an unencoded inst run"
    W, H = frag["atlases"]["inst"]["px"]
    res = {kind: np.load(os.path.join(SRC_LIGHT, f"inst_AB_{kind}.npy")) for kind in ("DIFFUSE", "AO", "POSITION", "NORMAL")}
    # light pass 35e: the island footprints (bake_group surface); absent in a bake made before 35e
    if os.path.exists(os.path.join(SRC_LIGHT, "inst_AB_ISLAND.npy")):
        for kind in ("ISLAND", "ISLDIST"):
            res[kind] = np.load(os.path.join(SRC_LIGHT, f"inst_AB_{kind}.npy"))
    log_mem("instenc AB result loaded")
    states = frag.pop("instStates", [])
    for s in states:
        f = os.path.join(SRC_LIGHT, f"inst_state_{s}.npz")
        assert os.path.exists(f), f"missing {f}: run bake part inst@{s} first"
        z = np.load(f)
        y0, y1, x0, x1, w, h = [int(v) for v in z["box"]]
        assert (w, h) == (W, H), f"{f}: atlas {w}x{h}, expected {W}x{H}"
        # light pass 45: every process of the inst part must have been baked with the same floor mask
        if "mask_sha" in z and "floorMaskInput" in frag:
            assert str(z["mask_sha"]) == frag["floorMaskInput"]["pixelSha256"], f"{f}: baked with another floor mask than part inst; re-run inst@{s}"
        # light pass 46: and with the same layout
        if "layout_sha" in z and "layoutInput" in frag:
            assert str(z["layout_sha"]) == frag["layoutInput"]["sha256"], f"{f}: baked with another layout than part inst; re-run inst@{s}"
        for kind in res:
            if kind in ("ISLAND", "ISLDIST"):
                continue
            res[kind][y0:y1, x0:x1] += z[kind]
        if "ISLAND" in res and "ISLAND" in z:
            # light pass 35e: the crop's footprint wins where its island is nearer (its labels made distinct per state)
            zl = np.where(z["ISLAND"] >= 0, z["ISLAND"] + np.int32(100_000_000 * (states.index(s) + 1)), -1)
            near = z["ISLDIST"] < res["ISLDIST"][y0:y1, x0:x1]
            res["ISLAND"][y0:y1, x0:x1] = np.where(near, zl, res["ISLAND"][y0:y1, x0:x1])
            res["ISLDIST"][y0:y1, x0:x1] = np.where(near, z["ISLDIST"], res["ISLDIST"][y0:y1, x0:x1])
        frag["timings_s"][f"inst@{s}"] = round(float(z["timing_s"][0]), 1)
        log(f"state {s}: crop rows {y0}-{y1}, columns {x0}-{x1} added")
    log_mem("instenc crops added")
    rng_, stats = encode_lightmap("inst", res, instances=frag.get("instances"))
    del res
    log_mem("instenc encoded")
    a = frag["atlases"]["inst"]
    a.pop("encodedBy")
    a.update({"range": round(rng_, 6), "stats": stats})
    frag["timings_s"]["instenc"] = round(time.time() - t, 1)
    json.dump(frag, open(fp, "w"), separators=(",", ":"))
    if os.environ.get("HP_KEEP_RAW"):
        log("instenc: inputs kept (HP_KEEP_RAW, diagnosis)")
        return
    for kind in ("DIFFUSE", "AO", "POSITION", "NORMAL", "ISLAND", "ISLDIST"):
        if os.path.exists(os.path.join(SRC_LIGHT, f"inst_AB_{kind}.npy")):
            os.remove(os.path.join(SRC_LIGHT, f"inst_AB_{kind}.npy"))
    for s in states:
        os.remove(os.path.join(SRC_LIGHT, f"inst_state_{s}.npz"))
    log(f"bake part instenc done in {frag['timings_s']['instenc']} s")


# ---- 7. renders, 1914-photo post, side-by-sides -------------------------------------------------
def srgb_enc(x):
    x = np.clip(x, 0, None)
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def print_medium(cid):
    """photo1914.params.json printStage: the medium of the matched camera's photograph (prefix of
    the photo file name), default photographic print (D017 item 2)."""
    ps = PHOTO["printStage"]
    name = ""
    if cid:
        f = os.path.join(ROOT, f"world/cameras/{cid}.json")
        if os.path.exists(f):
            name = os.path.basename(json.load(open(f)).get("photoFile", ""))
    for pre, med in ps["bySource"].items():
        if name.startswith(pre):
            return med
    return ps["default"]


def photo1914_chain(P):
    """Light pass 15 (D080): constants of the process chain (photo1914.params.json negative,
    paper; mirrors world/src/photo1914.constants.ts chainConstants)."""
    n, pa = P["negative"], P["paper"]
    thr = n["midIn"] / math.sqrt(n["straightLineRatio"])
    L = math.log10(n["straightLineRatio"])
    return dict(thr=thr, L=L, g=n["gamma"], tw=n["toeWidth_log"], sw=n["shoulderWidth_log"],
                tau=pa["toeFraction"], dpmax=math.log10(pa["printRange"]),
                vb=float(srgb_enc(np.array(1.0 / pa["printRange"]))), lp=tuple(pa["scaleBounds_log"]))


def photo1914_density(E, c):
    """Negative density above fog (negative.formula): D = gamma (sp_toe(x) - sp_shoulder(x - L))."""
    x = np.log10(np.maximum(E, 1e-9) / c["thr"])
    sp = lambda u, w: w * (np.maximum(u / w, 0) + np.log1p(np.exp(-np.abs(u / w))))
    return c["g"] * (sp(x, c["tw"]) - sp(x - c["L"], c["sw"]))


def photo1914_paper(D, d_hi, lp, c):
    """Printed display value (paper.formula): paper toe at the highlight end, abrupt black."""
    t = np.clip((d_hi - D) / lp, 0, 1)
    k = 1 / (1 - c["tau"] / 2)
    f = np.where(t < c["tau"], k * t * t / (2 * c["tau"]), k * (t - c["tau"] / 2))
    return srgb_enc(np.power(10.0, -c["dpmax"] * f))


def photo1914(lin, cid=None):
    """Reference implementation (numpy) of world/src/photo1914.params.json; mirrors
    world/src/photo1914.ts (light pass 15, D080: the process chain). lin: H x W x 3 scene-linear.
    Returns display RGB. Differences from the runtime, stated: percentiles are taken over every
    pixel (the runtime point-samples a 64 x 36 grid) and the grain is a blurred gaussian field."""
    P = PHOTO
    c = photo1914_chain(P)
    H, W = lin.shape[:2]
    w = np.array(P["orthochromaticResponse"]["weights_linearRGB"], np.float32)
    y = lin[..., :3] @ w
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    r = np.hypot((xx + 0.5) / W * 2 - 1, ((yy + 0.5) / H * 2 - 1) * H / W) / math.hypot(1, H / W)
    # light pass 29: no lens term here (the withdrawn lensSoftness); the copy's blur acts on the
    # print below (reproductionBlur). The time exposure was withdrawn (light pass 29).
    # light print 48 (mirrors photo1914ref.ts vignette): cos^4 law of a wide-angle lens
    t2 = math.tan(math.radians(P["vignette"]["halfDiagonal_deg"])) ** 2
    y = y / (1 + r * r * t2) ** 2
    ex = P["exposure"]
    med_name = print_medium(cid)
    fe = FLASH_SUBJECT_E.get(cid or "", 0.0)
    if fe > 0:
        f = ex["flash"]
        # light pass 18 (mirrors photo1914ref.ts flashPlacementLog10): white at the subject at the end of the straight line
        place = f.get("subjectWhite_x", math.log10(f["candleSecondsPerGrain"] * f["crabtreeDose_grPerFt2"] / 0.3048 ** 2 / (4 * f["fNumber"] ** 2) / f["inertia_cms"]))
        scale = c["thr"] * 10 ** place * math.pi / fe
        rule, key = "flashDoseChain", fe
    else:
        key = float(np.percentile(y, ex["shadowPercentile"]))
        scale = c["thr"] / max(key, 1e-9)
        rule = "shadowThreshold"
    q_lo, q_hi = P["paper"]["fitPercentiles"]
    d_lo = float(photo1914_density(np.array(scale * np.percentile(y, q_lo)), c))
    d_hi = float(photo1914_density(np.array(scale * np.percentile(y, q_hi)), c))
    # light pass 17 (paper.highlightKey, mirrors photo1914ref.ts printFit): the key highlight,
    # capped at the end of the straight line, prints at t_k = tKey_toeFraction x tau
    hk = P["paper"]["highlightKey"]
    if hk["capAtLatitude"]:
        d_hi = min(d_hi, float(photo1914_density(np.array(c["thr"] * 10 ** c["L"]), c)))
    tk = hk["tKey_toeFraction"] * c["tau"]
    lp = min(c["lp"][1], max(c["lp"][0], (d_hi - d_lo) / (1 - tk)))
    d_hi = d_hi + tk * lp
    EXPOSURE_LOG[cid or "?"] = {"medium": med_name, "rule": rule, "key": round(float(key), 6), "exposureScale": round(scale, 4), "fit": {"dHi": round(d_hi, 4), "lp": round(lp, 4)}}
    y = y * scale
    # light print 48 (mirrors photo1914ref.ts withFlare, photo1914Blur.ts flare passes): stray light of the uncoated
    # lens, energy-conserving: y + fraction x (blur(S) - S), S = min(y, cap); the runtime blurs an eighth-resolution
    # box-filtered copy, here the full image is blurred (stated difference, below a coarse texel)
    lf = P["lensFlare"]
    s_fl = np.minimum(np.maximum(y, 0), lf["sourceCap_rel"] * P["negative"]["midIn"]).astype(np.float32)
    y = y + lf["fraction"] * (gblur(s_fl, lf["sigma_w"] * W) - s_fl)
    ha = P["halation"]
    mid = P["negative"]["midIn"]
    hi = np.clip(y - ha["threshold_rel"] * mid, 0, ha.get("sourceCap_rel", 1e9) * mid)
    y = y + ha["strength"] * gblur(hi, ha["radius_w"] * W)
    v = photo1914_paper(photo1914_density(y, c), d_hi, lp, c)
    gr = P["grain"]
    rng = np.random.default_rng(gr["seed"])
    n = gblur(rng.standard_normal((H, W)).astype(np.float32), gr["size_w"] * W)
    n /= max(float(n.std()), 1e-6)
    wgt = (1 - gr["midtoneWeight"]) + gr["midtoneWeight"] * 4 * v * (1 - v)
    v = v + gr["sigma"] * wgt * n
    # light pass 29 (mirrors photo1914.ts photoChain): reproduction blur of the copy compared with,
    # on the printed display value after the grain: the page's entry, else the medium's; a view
    # with no photograph has no reproduction (reproductionBlur.freeCameras, zero)
    rb = P["reproductionBlur"]
    pn = ""
    if cid and os.path.exists(os.path.join(ROOT, f"world/cameras/{cid}.json")):
        pn = os.path.basename(json.load(open(os.path.join(ROOT, f"world/cameras/{cid}.json"))).get("photoFile", ""))
    sig = rb["byMedium"][med_name]["sigma_w"] if pn else rb["freeCameras"]["sigma_w"]
    for pre, e in rb.get("byPage", {}).items():
        if pn and pn.startswith(pre):
            sig = e["sigma_w"]
    v = np.clip(gblur(v.astype(np.float32), sig * W), 0, 1)
    # print stage (mirrors world/src/photo1914.ts): the print's range [paper black value, 1] onto
    # the reproduction's measured paper white and black (page black per printStage.paperBlackByPage)
    med = dict(PHOTO["printStage"]["media"][med_name])
    pname = ""
    if cid and os.path.exists(os.path.join(ROOT, f"world/cameras/{cid}.json")):
        pname = os.path.basename(json.load(open(os.path.join(ROOT, f"world/cameras/{cid}.json"))).get("photoFile", ""))
    for pre, bk in PHOTO["printStage"].get("paperBlackByPage", {}).items():
        if pname.startswith(pre):
            med["paperBlack"] = bk
    v = np.clip(med["paperBlack"] + (med["paperWhite"] - med["paperBlack"]) * (v - c["vb"]) / (1 - c["vb"]), 0, 1)
    return v[..., None] * np.array(P["printTone"]["rgb"], np.float32)[None, None, :]


FLASH_SUBJECT_E = {}  # light pass 15: per camera the flash illuminance at the main subject (camera_setup)


EXPOSURE_LOG = {}    # pass 5: per camera the medium, key, near-field median and exposure scale used
NEAR_FIELD = {"x": (0.15, 0.85), "y": (0.5, 0.95)}   # mirrors NEAR_FIELD, world/src/photo1914.constants.ts


def display_curve(c):
    """Light pass 22 (lead's item 4): gain and shoulder of m = gain x / (1 + x / shoulder) through
    the two anchors of photo1914.params.json colourPreview.displayCurve (mirrors
    photo1914.constants.ts displayCurveFromAnchors: 1/m is linear in 1/x)."""
    s = c["white"]["displaySrgb"]
    m2 = s / 12.92 if s <= 0.04045 else ((s + 0.055) / 1.055) ** 2.4
    mg = c["midGrey"]
    a = (1 / mg["displayLinear"] - 1 / m2) / (1 / mg["x"] - 1 / c["white"]["x"])
    b = 1 / mg["displayLinear"] - a / mg["x"]
    return {"gain": 1 / a, "shoulder": a / b}


COLOUR_MAP = display_curve(PHOTO["colourPreview"]["displayCurve"])  # mirrors COLOUR_MAP there; the key is photo1914.params.json colourPreview


def near_field(a):
    """Lower-centre region the runtime keys its exposure on (photo1914.params.json exposure.region)."""
    r = NEAR_FIELD
    H, W = a.shape[:2]
    return a[int(r["y"][0] * H):int(r["y"][1] * H), int(r["x"][0] * W):int(r["x"][1] * W)]


def incident_meter(pos_ft):
    """Light pass 22: the colour view's incident-light meter at a camera position (plant ft), as
    the runtime (world/src/lit/lit.ts Lighting.meterAt): the coarse probe grid sampled trilinearly
    (clamped, as lighting/probes.ts sampleAmbientCube), Rec. 709 luminance of the brightest of the
    six faces (the meter faces the source); outside the grid's plan box or above the shop's ridge it
    blends to the open overcast sky facing up (world/lighting/shop_se.json incidentMeter)."""
    pr = json.load(open(os.path.join(OUT_LIGHT, "shop_se.probes.json")))
    nx, ny, nz = pr["dims"]
    d = np.array(pr["data"], np.float64).reshape(nz, ny, nx, 6, 3)
    X, Y, Z = pos_ft

    def loc(v, n):
        c = min(max(v, 0.0), n - 1)
        i0 = min(int(np.floor(c)), max(n - 2, 0))
        return i0, min(i0 + 1, n - 1), (c - i0) if n > 1 else 0.0
    i0, i1, fx = loc((X - pr["origin_ft"]["X"]) / pr["step_ft"], nx)
    j0, j1, fy = loc((Y - pr["origin_ft"]["Y"]) / pr["step_ft"], ny)
    zs = pr["Z_ft"]
    kz = 0
    while kz < nz - 1 and zs[kz + 1] < Z:
        kz += 1
    k1 = min(kz + 1, nz - 1)
    fz = min(max((Z - zs[kz]) / (zs[k1] - zs[kz]), 0.0), 1.0) if zs[k1] > zs[kz] else 0.0
    cube = np.zeros((6, 3))
    for ii, wx in ((i0, 1 - fx), (i1, fx)):
        for jj, wy in ((j0, 1 - fy), (j1, fy)):
            for kk, wz in ((kz, 1 - fz), (k1, fz)):
                cube += wx * wy * wz * d[kk, jj, ii]
    inside = float((cube @ np.array([0.2126, 0.7152, 0.0722])).max())
    im = json.load(open(os.path.join(ROOT, "world/lighting/shop_se.json")))["incidentMeter"]
    x1 = pr["origin_ft"]["X"] + (nx - 1) * pr["step_ft"]
    y1 = pr["origin_ft"]["Y"] + (ny - 1) * pr["step_ft"]
    out_plan = max(pr["origin_ft"]["X"] - X, X - x1, pr["origin_ft"]["Y"] - Y, Y - y1, 0.0)
    ridge = json.load(open(os.path.join(ROOT, "world/layout/plant.json")))["structure"]["bldg.shop"]["roof"]["ridgeHeight"]["ft"]
    w = max(min(out_plan / im["outsideBlend_ft"], 1.0), min(max((Z - ridge) / im["aboveRidgeBlend_ft"], 0.0), 1.0))
    if w <= 0:
        return inside
    sky = LIGHT_META_SKY()
    col = np.array(sky["color_linear"])
    # open overcast sky on a plane facing up: E / pi = Lz (1 + 2 r) / 3 for the CIE form (horizonRatio r), times the colour's luminance
    r = sky["horizonRatio"]
    up = sky["zenithRadiance"] * (r + (1 - r) * 2 / 3) * float(col @ np.array([0.2126, 0.7152, 0.0722]))
    return inside + (up - inside) * w


def LIGHT_META_SKY():
    return json.load(open(os.path.join(OUT_LIGHT, "shop_se.lightmap.json")))["bake"]["sky"]


def display_color(lin, cid=None):
    """Colour preview (photo1914.params.json colourPreview): light pass 22, exposure keyed on the
    incident-light meter at the camera (incident_meter, as the runtime): a reference card of
    reflectance referenceReflectance at the meter maps to keyValue in scene-linear, then the simple
    filmic shoulder and sRGB. Without a camera (no position) the withdrawn near-field median key."""
    cp = {**COLOUR_MAP, **PHOTO["colourPreview"]}
    lum = lin[..., :3] @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    cfg_path = os.path.join(ROOT, f"world/cameras/{cid}.json") if cid else None
    if cfg_path and os.path.exists(cfg_path):
        p = json.load(open(cfg_path))["position"]
        m = incident_meter((p["X"], p["Y"], p["Z"]))
        k = cp["keyValue"] / max(cp["referenceReflectance"] * m, 1e-9)
        EXPOSURE_LOG.setdefault(f"colour_{cid}", {})["incident"] = {"meter": round(m, 6), "exposure": round(k, 4)}
    else:
        k = PHOTO["withdrawn"]["colourNearFieldKey"]["keyValue"] / max(float(np.percentile(near_field(lum), 50)), 1e-6)
    x = lin[..., :3] * k
    x = x / (1 + x / cp["shoulder"])
    return np.clip(srgb_enc(x * cp["gain"]), 0, 1)


def photo_panel(cfg, H):
    p = load_np(os.path.join(ROOT, cfg["photoFile"]), "Non-Color")[..., :3]
    if cfg.get("photoCrop"):
        x, y, w, h = cfg["photoCrop"]
        p = p[y:y + h, x:x + w]
    ph, pw = p.shape[:2]
    nw = int(round(pw * H / ph))
    ys = np.clip((np.arange(H) * ph / H).astype(int), 0, ph - 1)
    xs = np.clip((np.arange(nw) * pw / nw).astype(int), 0, pw - 1)
    return p[ys][:, xs]


def side_by_side(panels, path):
    H = panels[0].shape[0]
    gap = np.ones((H, 8, 3), np.float32)
    row = []
    for p in panels:
        row += [p, gap]
    save_np(np.concatenate(row[:-1], 1), path, "PNG")


def probe_cube_at(pos_m):
    """Trilinear ambient cube (6 x rgb, world faces) at a Blender-frame point (metres)."""
    pr = json.load(open(os.path.join(OUT_LIGHT, "shop_se.probes.json")))
    nx, ny, nz = pr["dims"]
    data = np.array(pr["data"]).reshape(nz, ny, nx, 6, 3)
    X, Y, Z = pos_m[0] / FT, pos_m[1] / FT, pos_m[2] / FT
    fx = np.clip((X - pr["origin_ft"]["X"]) / pr["step_ft"], 0, nx - 1)
    fy = np.clip((Y - pr["origin_ft"]["Y"]) / pr["step_ft"], 0, ny - 1)
    fz = float(np.clip(np.interp(Z, pr["Z_ft"], np.arange(nz)), 0, nz - 1))
    out = np.zeros((6, 3))
    for (i, wi) in ((int(fx), 1 - (fx - int(fx))), (min(int(fx) + 1, nx - 1), fx - int(fx))):
        for (j, wj) in ((int(fy), 1 - (fy - int(fy))), (min(int(fy) + 1, ny - 1), fy - int(fy))):
            for (k, wk) in ((int(fz), 1 - (fz - int(fz))), (min(int(fz) + 1, nz - 1), fz - int(fz))):
                out += wi * wj * wk * data[k, j, i]
    return out


# Light pass 35b: the runtime's flash shadow map starts at its camera's near plane (lit.ts flashShadow
# .shadow.camera.near = 0.3 m), so nothing within 0.3 m of the lamp shadows the runtime's flash. At R111 the
# pan (pan.height_m 2.438, side_m -0.6) puts the lamp 4-10 cm above a hung pipe (dressing
# env.shop.pipe_hung.20ft#AB2): the Cycles flash sphere (radius source_m / 2 = 0.15 m) passed through it
# and the pipe hid about a quarter of the source from everything below (path trace 0.735 of I cos / pi d^2
# on the proxy man, 0.99 with the scene hidden: light pass 35b flashdiag). The reference mirrors the runtime:
# an object with any surface within FLASH_SHADOW_NEAR_M of the lamp casts no flash shadow (the whole
# object: parts of it beyond 0.3 m then cast none either, unlike the runtime).
#
# fe-flash-clear (D178): the pan rule now keeps the lamp at least 0.30 m (flash_lamp.json rule.clearance_m)
# from the static scene, and camera_setup takes the runtime's placed lamp from flash_lamp.json. At the
# eight plates nothing is then within 0.3 m of the lamp (runtime: R111 0.316 m, R112 0.313 m), so this
# finds no object and changes nothing; it stays as the guard for a stale or missing flash_lamp.json entry.
FLASH_SHADOW_NEAR_M = 0.3
FLASH_NEAR_LOG = {}
FLASH_NEAR_OFF = []


def flash_near_unblock(flash_obj, near=FLASH_SHADOW_NEAR_M, active=True):
    lp = flash_obj.location.copy()
    dg = bpy.context.evaluated_depsgraph_get()
    near_objs = []
    for o in (bpy.context.scene.objects if active else []):
        if o.type != "MESH" or o.hide_render or o.name.startswith("haze."):
            continue
        if any(c.hide_render for c in o.users_collection):
            continue
        bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
        lo = Vector((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb)))
        hi = Vector((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb)))
        q = Vector((min(max(lp.x, lo.x), hi.x), min(max(lp.y, lo.y), hi.y), min(max(lp.z, lo.z), hi.z)))
        if (q - lp).length > near:
            continue
        oe = o.evaluated_get(dg)
        inv = oe.matrix_world.inverted()
        ok, loc, _n, _i = oe.closest_point_on_mesh(inv @ lp)
        if ok and (oe.matrix_world @ loc - lp).length <= near:
            near_objs.append((o, round((oe.matrix_world @ loc - lp).length, 3)))
    # Cycles shadow linking (light_linking.blocker_collection, with an exclude-only or an include-all-others
    # collection) left the R111 flash unchanged in Blender 5.3 on Metal (light pass 35b flashdiag fd3, fd5), so the
    # object's shadow ray visibility is switched off instead, for this view only. It then casts no shadow from the
    # sky either: the pipe at R111 is 6 in across under the roof (estimate of that error: not measured).
    for o in FLASH_NEAR_OFF:
        if o.name in bpy.data.objects:
            o.visible_shadow = True
    FLASH_NEAR_OFF.clear()
    for o, _d in near_objs:
        if o.visible_shadow:
            o.visible_shadow = False
            FLASH_NEAR_OFF.append(o)
    FLASH_NEAR_LOG[flash_obj.name] = [(o.name, d) for o, d in near_objs]
    log(f"flash near-plane mirror: {len(near_objs)} object(s) within {near} m of the lamp cast no flash shadow: {[(o.name, d) for o, d in near_objs]}")


def camera_setup(G, cfg, cid, flash_obj):
    """Matched camera and the photographer's flash, defined exactly as the runtime does
    (lit.ts setFlash): strength s lights a subject 3 m away with s x eDay, eDay = pi x mean
    luminance of the four horizontal probe faces at the camera; point intensity I = 9 s eDay,
    Cycles point power = 4 pi I (measured: E = P / (4 pi r^2) in Cycles)."""
    co = G["camera_from"](cfg, f"cam.{cid}")
    fl = LIGHT["flash"]
    # bake 16 (D067 item 3): one charge for every flash plate (rule.charge), 0 for the others
    # light pass 14 (D073 item 6, mirrors litConstants.ts flashStrengthOf): a flash plate's own dose
    # perCamera.charge (= rule.dose_k_perM2 x subject_m^2) when written, else the rule's charge
    pcam = fl["perCamera"].get(cid, {})
    s = float(pcam.get("charge", fl["rule"]["charge"])) if pcam.get("flash") else 0.0
    cube = probe_cube_at(co.location)
    lum = cube @ np.array([0.2126, 0.7152, 0.0722])
    e_day = math.pi * float(lum[0] + lum[1] + lum[4] + lum[5]) / 4
    flash_obj.data.energy = 4 * math.pi * 9 * s * e_day
    # light pass 15 (mirrors lit.ts flashSubjectE): flash illuminance at the main subject, which the
    # dose rule (charge = k d^2) puts at d = sqrt(s / k): E = 9 s e_day / d^2 = 9 k e_day
    # light-season54 (D236 r1, mirrors litConstants.ts seasonDose): a dated plate's k from its own date
    # (rule.season54.perCamera dose_k_perM2, written from world/src/lit/seasonFactor.ts and pinned by
    # world/test/seasonFactor.test.ts), else the D220 rule k
    k = fl["rule"].get("season54", {}).get("perCamera", {}).get(cid, {}).get("dose_k_perM2", fl["rule"].get("dose_k_perM2"))
    FLASH_SUBJECT_E[cid] = (9 * s * e_day / ((s / k) if k else (pcam.get("subject_m") or 3.0) ** 2)) if s > 0 else 0.0
    # light pass 9b: the pan per photograph (mirrors lit.ts setFlash): height above the lens,
    # offset to the camera's right, and the lower cutoff as a 180-degree spot whose plane is
    # tilted from vertical towards the horizontal forward by cutoff_deg (Cycles spot power is
    # that of the point light it masks). Light pass 10 (D043 item 1): one pan geometry for every
    # flash (flash.pan); only the charge (perCamera strength) belongs to the photograph.
    pc = fl.get("pan", {})
    off = Vector(fl["offset_m"])
    # light pass 18 (mirrors lit.ts setFlash): pan.height_m above the floor (z = 0) replaces up_m
    up = (pc["height_m"] - co.location.z) if pc.get("height_m") is not None else pc.get("up_m", off.z)
    side = pcam.get("side_m", pc.get("side_m", 0.0))   # light pass 14: per plate side (shadow reading)
    fore = pc.get("fore_m", 0.0)
    # light pass 25: from the object's own rotation, not matrix_world. camera_from creates the
    # camera object and sets location and rotation_euler; its matrix_world stays the identity until
    # the depsgraph is evaluated (nothing does that before this point), so col[2] was world +Z, fwd
    # normalised the zero vector to (0, 0, 0) and right was world +X. The lamp's side offset then
    # went along world X and the dose rule's subject point sat under the lens (d_L 1.20 m at R111
    # instead of the lamp-to-subject 6.0 m of lit.ts), so the reference flash charge was 25x low.
    m3 = co.rotation_euler.to_matrix()
    right = Vector((m3.col[0].x, m3.col[0].y, 0.0)).normalized()
    fwd = Vector((-m3.col[2].x, -m3.col[2].y, 0.0)).normalized()
    flash_obj.location = co.location + Vector((off.x, off.y, up)) + right * side + fwd * fore
    # fe-flash-clear (D178): the runtime keeps the lamp at least flash_lamp.json rule.clearance_m from
    # the static scene; where that moved it, use the runtime's position. The file's nominal must equal
    # the nominal computed here (1 cm); otherwise the file is stale (camera or pan changed since
    # tools/flash_lamp.ts --write): warn and keep the nominal, with flash_near_unblock as before.
    rec = FLASH_LAMP.get("perCamera", {}).get(cid) if s > 0 else None
    if rec:
        nom = Vector(rec["nominal_m"])
        if (nom - flash_obj.location).length <= 0.01:
            if rec.get("moved"):
                log(f"flash {cid}: lamp moved by the clearance rule from {tuple(round(v, 3) for v in flash_obj.location)} "
                    f"to {tuple(rec['lamp_m'])} (clearance {rec.get('clearanceNominal_m')} -> {rec.get('clearancePlaced_m')} m, runtime)")
            flash_obj.location = Vector(rec["lamp_m"])
        else:
            log(f"WARNING flash {cid}: world/lighting/flash_lamp.json is stale (its nominal {tuple(rec['nominal_m'])} vs "
                f"{tuple(round(v, 3) for v in flash_obj.location)} here); rerun `npx tsx tools/flash_lamp.ts --write`. Nominal kept.")
    elif s > 0:
        log(f"WARNING flash {cid}: no entry in world/lighting/flash_lamp.json; nominal pan position kept (no clearance rule).")
    # light pass 18 (mirrors lit.ts setFlash): charge = k d_L^2, d_L = lamp to the subject point
    # (subject_m along the horizontal forward line, rule.subjectHeight_m above the floor)
    if s > 0 and k and fl["rule"].get("distanceFrom") == "lamp" and pcam.get("subject_m"):
        sp = co.location + fwd * pcam["subject_m"]
        sp = Vector((sp.x, sp.y, fl["rule"].get("subjectHeight_m", 1.4)))
        d_l = (flash_obj.location - sp).length
        s = k * d_l * d_l
        flash_obj.data.energy = 4 * math.pi * 9 * s * e_day
        FLASH_SUBJECT_E[cid] = 9 * s * e_day / (d_l * d_l)
    cut = pc.get("cutoff_deg")
    if cut is not None:
        a = math.radians(cut)
        n = Vector((0.0, 0.0, math.cos(a))) + fwd * math.sin(a)
        flash_obj.data.type = "SPOT"
        flash_obj.data.spot_size = math.pi
        # light pass 10b: three's penumbra p fades over cos(theta) in [cos(90), cos(90 (1 - p))]
        # = [0, sin(soft)] (p = soft / 90); Cycles 5.3 fades over cos(theta) / blend in [0, 1]
        # (kernel/light/spot.h, spot_smooth = 1 / ((1 - cos half angle) x blend)). Same curve
        # when blend = sin(soft); the pass-10 value soft / 90 lit 0.77 against the runtime's 0.48
        # at 70 deg off the axis (measured, light pass 10b report).
        flash_obj.data.spot_blend = min(1.0, max(0.0, math.sin(math.radians(pc.get("cutoffSoft_deg", 0.0)))))
        flash_obj.rotation_mode = "QUATERNION"
        flash_obj.rotation_quaternion = n.to_track_quat("-Z", "Y")
    else:
        flash_obj.data.type = "POINT"
    flash_near_unblock(flash_obj, active=s > 0)   # light pass 35b: the runtime's 0.3 m flash shadow near plane
    if os.environ.get("HP_DIAG_FLASH_SCALE"):
        # light pass 25 diagnosis (render only): flash power multiplier, e.g. 0 for the no-flash term
        flash_obj.data.energy *= float(os.environ["HP_DIAG_FLASH_SCALE"])
    log(f"flash {cid}: strength {s}, eDay {e_day:.4f}, power {flash_obj.data.energy:.3f}, "
        f"lamp at {tuple(round(v, 3) for v in flash_obj.location)}, fwd {tuple(round(v, 3) for v in fwd)}")
    return co


def render_cameras(G, lines, flash, tag="", cams=None, dress=None, tagged=None):
    sc = bpy.context.scene
    sc.render.film_transparent = False
    # light pass 25 diagnosis: HP_DIAG_NO_DENOISE=1 renders without the denoiser
    sc.cycles.use_denoising = not PREVIEW_DEBUG and os.environ.get("HP_DIAG_NO_DENOISE", "") != "1"   # debug codes (7d) must not be denoised
    try:
        sc.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    os.makedirs(RENDER_DIR, exist_ok=True)
    out = {}
    for cid in cams or CAMERAS:
        if ONLY and cid not in ONLY:
            continue
        cf = os.path.join(ROOT, f"world/cameras/{cid}.json")
        if not os.path.exists(cf) and os.environ.get("HP_CAM_DIR"):
            # light pass 24 diagnosis: a view that is not a matched camera (e.g. a tour waypoint
            # written as a camera file under build/), never a shipped reference
            cf = os.path.join(ROOT, os.environ["HP_CAM_DIR"], f"{cid}.json")
        cfg = json.load(open(cf))
        for st, coll in lines.items():
            coll.hide_render = st != cfg["state"][0]
        for tg, coll in (tagged or {}).items():   # one-state env instances (state_coll)
            coll.hide_render = tg != cfg["state"][0]
        for tg, coll in (dress or {}).items():
            coll.hide_render = tg not in ("AB", cfg["state"][0])
        camera_setup(G, cfg, cid, flash)
        exr = os.path.join(SRC_LIGHT, f"render_{cid}{tag}.exr")
        sc.render.image_settings.file_format = "OPEN_EXR"
        sc.render.image_settings.color_depth = "32"
        sc.render.image_settings.color_management = "FOLLOW_SCENE"
        sc.view_settings.view_transform = "Standard"
        sc.render.filepath = exr
        t = time.time()
        bpy.ops.render.render(write_still=True)
        dt = time.time() - t
        lin = load_np(exr)[..., :3]
        if PREVIEW_DEBUG in ("texuv", "albedo", "light", "full") and tag == "_baked":
            np.save(os.path.join(SRC_LIGHT, f"debug_{cid}_{PREVIEW_DEBUG}.npy"), lin.astype(np.float32))   # linear, row 0 = top
            raw = np.clip(lin, 0, 1) if PREVIEW_DEBUG == "texuv" else np.clip(lin, 0, 1) ** (1 / 2.2)
            save_np(raw, os.path.join(SRC_LIGHT, f"debug_{cid}_{PREVIEW_DEBUG}.png"), "PNG")
            out[cid] = round(dt, 1)
            log(f"debug render {cid} {PREVIEW_DEBUG}: {dt:.0f}s")
            continue
        col = display_color(lin, cid)
        ph = photo1914(lin, cid)
        save_np(col, os.path.join(RENDER_DIR, f"{cid}{tag}_color.png"), "PNG")
        save_np(ph, os.path.join(RENDER_DIR, f"{cid}{tag}_photo1914.png"), "PNG")
        if not tag:
            side_by_side([photo_panel(cfg, col.shape[0]), col, ph], os.path.join(RENDER_DIR, f"{cid}_side_by_side.png"))
        out[cid] = round(dt, 1)
        log(f"render {cid}{tag}: {dt:.0f}s")
        log_mem(f"after render {cid}{tag}")
    return out


def preview_baked(G, scene_objs, meta, lines, flash, tagged=None):
    """Runtime-equivalent view: every baked surface emits albedo x decoded lightmap; nothing
    else is lit (machinery and haze hidden, flash and lamps off, sky visible through glass)."""
    for coll in lines.values():
        coll.hide_render = True
    for o in bpy.data.objects:
        if o.type == "LIGHT":
            o.hide_render = True
        if o.name.startswith("haze."):
            o.hide_render = True
    groups = {"floor": [scene_objs["shell"]["floor"]], "shell": [scene_objs["shell"]["rest"]], "inst": list(scene_objs["baked"].values())}
    for g, objs in groups.items():
        a = meta["atlases"][g]
        img = bpy.data.images.load(os.path.join(SRC_LIGHT, f"shop_se.{g}.lm.png"), check_existing=False)
        img.colorspace_settings.name = "Non-Color"
        img.alpha_mode = "CHANNEL_PACKED"      # alpha is baked AO (grime input), not coverage
        cache = {}
        for o in objs:
            for ms in o.material_slots:
                m = ms.material
                nm = base_name(m.name)
                if nm not in SLOTS or SLOTS[nm].get("recipe") == "glassWired":
                    continue
                if nm not in cache:
                    cache[nm] = build_slot_material(bpy.data.materials.new(f"{nm}#lm.{g}"), nm, lightmap=(img, a["range"]))
                ms.material = cache[nm]
    # non-baked env pieces (lamps, sash, shafting) get a flat probe-average ambient
    pr = json.load(open(os.path.join(OUT_LIGHT, "shop_se.probes.json")))
    amb = float(np.mean(pr["data"]))
    nb_img = bpy.data.images.new("amb", 1, 1)
    nb_img.pixels = [amb ** (1 / 2.2)] * 3 + [1.0]
    nb_img.colorspace_settings.name = "Non-Color"
    # Materials pass 2 (D057 item 4): until now only the eight names of the old list were turned
    # into albedo x ambient; every other non-baked library material kept its Principled BSDF and was
    # path-traced from the emitting surfaces around it, so the preview (and its albedo debug, which
    # emits `col` only on the lightmap path) showed a shaded value where the runtime shows albedo x
    # probe: mat.env.steel_dark on the sash frames (R003) and the factor-only mat.env.interior_dark
    # (sash infill, facade interior cards). Now every visible non-glass slot or alias material that
    # is not on a baked surface takes the same flat ambient, and factor-only colours emit
    # colour x ambient (albedo debug: the colour), as lit.ts fromFactor (no grime on factor colours).
    seen = set()
    for m in list(bpy.data.materials):
        nm = base_name(m.name)
        if "#lm" in m.name or m.name in seen:
            continue
        seen.add(m.name)
        slot = ALIAS.get(nm, {}).get("slot", nm)
        if slot in SLOTS and SLOTS[slot].get("recipe") != "glassWired":
            a = ALIAS.get(nm, {})
            build_slot_material(m, slot, tint=a.get("tint"), rough_add=a.get("roughnessAdd", 0.0), box=nm.startswith("mat.mach") or nm in ALIAS,
                                lightmap=(nb_img, 1.0), tile_m=a.get("tile_m"), variation=a.get("variation"))
        elif nm in FACTOR and not FACTOR[nm].get("hidden") and "emissive" not in FACTOR[nm]:
            nb = NB(m)
            out = nb.n("ShaderNodeOutputMaterial")
            em = nb.n("ShaderNodeEmission")
            c = srgb_to_lin(FACTOR[nm]["color"])
            if PREVIEW_DEBUG == "albedo":
                em.inputs["Color"].default_value = (*c, 1)
            else:
                em.inputs["Color"].default_value = (*(v * amb for v in c), 1)
            em.inputs["Strength"].default_value = 1.0
            nb.link(em.outputs[0], out.inputs["Surface"])
    sc = bpy.context.scene
    sc.cycles.samples = 16
    log_mem("preview materials bound")
    return render_cameras(G, {}, flash, tag="_baked", tagged=tagged)


def post_only():
    """Re-apply the colour and 1914 mappings to the saved linear renders (build/light/
    render_<cam>[_baked].exr) after a change of photo1914.params.json; no scene, no Cycles."""
    for cid in CAMERAS:
        if ONLY and cid not in ONLY:
            continue
        cfg = json.load(open(os.path.join(ROOT, f"world/cameras/{cid}.json")))
        for tag in ("", "_baked"):
            exr = os.path.join(SRC_LIGHT, f"render_{cid}{tag}.exr")
            if not os.path.exists(exr):
                continue
            lin = load_np(exr)[..., :3]
            col, ph = display_color(lin, cid), photo1914(lin, cid)
            save_np(col, os.path.join(RENDER_DIR, f"{cid}{tag}_color.png"), "PNG")
            save_np(ph, os.path.join(RENDER_DIR, f"{cid}{tag}_photo1914.png"), "PNG")
            if not tag:
                side_by_side([photo_panel(cfg, col.shape[0]), col, ph], os.path.join(RENDER_DIR, f"{cid}_side_by_side.png"))
        log(f"post {cid}")


# ---- main -------------------------------------------------------------------------------------------
def main():
    if "--post-only" in ARGS:
        return post_only()
    if PART == "instenc":
        return inst_encode()
    assert not (DIAG_FLOOR_GLOSS and PART), "HP_DIAG_FLOOR_GLOSS is a render diagnosis, not for a bake"
    G = run_build_env()
    log("build_env done")
    log_mem("build_env done")
    inst = json.load(open(os.path.join(ROOT, G["BP"].ENV_INSTANCES)))
    INST_LIST.update(inst["assets"])
    tagged = {}   # light pass 7c: one-state env instances, one collection per state (state_coll)
    if "--mask-only" in ARGS:      # pass 5: write the floor mask alone (review)
        floor_mask(inst)
        return
    coll = bpy.data.collections.new("light_scene")
    bpy.context.scene.collection.children.link(coll)
    # pass 4 (memory): only the part being baked is real per-instance geometry with its own atlas
    # UV; every other instance is linked to the shared lod0 mesh (Cycles instancing)
    if PART_BASE == "inst" or DO_PREVIEW:
        baked, st_gltf, inst_px = realize_baked(inst, coll, tagged, only_state=(INST_STATE or "AB") if PART_BASE == "inst" else None)
    else:
        baked, st_gltf, inst_px = {}, {}, None
        link_instances(inst, coll, BAKED_ASSETS, tagged=tagged)
        log("baked env assets linked as occluders")
    log_mem("baked env instances placed")
    shell = split_shell(coll)
    link_instances(inst, coll, tagged=tagged)
    # dressing of the environment builder (pass 2): one collection per state tag (AB, A, B)
    lod_meshes = {(o.name[:-5], 0): o for o in bpy.data.objects if o.name.endswith("_lod0")}
    dress = G["place_dressing"](lod_meshes)
    bg = place_background(dress, own_mesh=(PART == "bg"))
    log_mem("background placed")
    mask = floor_mask(inst) if PART == "floor" else FLOOR_MASK_META
    if PART is None or PART in ("lineao", "floorvis"):
        lines = {"A": G["place_line"]("A"), "B": G["place_line"]("B")}
        lines["A"].hide_render = True
        lines["B"].hide_render = True
    elif PROBE_STATE or FLOORLINE_STATE:
        s_ = PROBE_STATE or FLOORLINE_STATE
        lines = {s_: G["place_line"](s_)}
        lines[s_].hide_render = True
    else:
        lines = {}               # the magneto lines are not in the static bake
    unbound = bind_materials()
    setup_cycles(SAMPLES)
    setup_sky()
    lamp_coll = bpy.data.collections.new("lamps")
    bpy.context.scene.collection.children.link(lamp_coll)
    add_lamps(inst, lamp_coll)
    fd = bpy.data.lights.new("flash", "POINT")
    fd.shadow_soft_size = LIGHT["flash"].get("source_m", 0.16) / 2   # light pass 14 (D073 item 7): tray flame 0.3 m across
    # light pass 35b: white, as the runtime's flash (lit.ts SpotLight 0xffffff). The warm tint was unsourced
    # (first light pass); no source gives a colour for the flash (S320 p.257: "high actinic power", qualitative)
    fd.color = (1.0, 1.0, 1.0)
    flash = bpy.data.objects.new("light.flash", fd)
    flash.visible_camera = False
    fd.volume_factor = 0.0     # pass 2: the flash must not light the haze (the photographs show no near-field fog)
    # light pass 34: Cycles ignores Light.volume_factor (an EEVEE setting); the R111 path trace showed
    # flash in-scatter (Volume Direct 0 -> 1.6e-4 on the far floor band, 17 % of its flash term). The
    # Cycles switch is the object's volume-scatter ray visibility.
    flash.visible_volume_scatter = False
    bpy.context.scene.collection.objects.link(flash)
    fd.energy = 0.0
    scene_objs = {"baked": baked, "shell": shell, "mask": mask}
    meta = None
    if PART:
        USE_AO_NODE[0] = False
        bind_materials()
        # memory (pass 3: the half-scale trial peaked at 13 GB with every slot texture at full
        # size on the GPU): the bake needs the surrounding albedo only for the bounce, so the
        # slot textures are limited to 512 px while baking (BAKE_TEXTURE_LIMIT)
        sc_ = bpy.context.scene
        sc_.render.use_simplify = True
        sc_.cycles.texture_limit_render = BS.get("bakeTextureLimit", "512")
        for tag, c in dress.items():
            c.hide_render = tag != "AB"     # state-tagged dressing is not static
        if PART_BASE in BS.get("hazeInBake", []) and "--no-haze" not in ARGS:
            # pass 4: the shop's haze is in the bake of these parts, so the light it scatters
            # (the milky air the photographs show) reaches the probes' shadow sides as fill
            add_haze(coll)
            log("haze volumes in the bake")
        if "--probe-view" in ARGS:
            probe_view([float(v) for v in ARGS[ARGS.index("--probe-view") + 1].split(",")])
            return
        bake_part(PART, scene_objs, st_gltf, inst_px, bg=bg, dress=dress, lines=lines, tagged=tagged)
        log("done (bake part)")
        return
    elif os.path.exists(os.path.join(OUT_LIGHT, "shop_se.lightmap.json")):
        meta = json.load(open(os.path.join(OUT_LIGHT, "shop_se.lightmap.json")))
    report = {"unboundMaterials": unbound}
    if DO_RENDER:
        # light pass 24 diagnosis: HP_DIAG_NO_HAZE=1 renders without the haze volumes
        haze = add_haze(coll) if os.environ.get("HP_DIAG_NO_HAZE", "") != "1" else []
        setup_cycles(SAMPLES)
        # light pass 24 diagnosis: HP_RENDER_TAG suffixes the outputs (e.g. _gloss), so a
        # diagnostic render never overwrites a reference
        report["render_s"] = render_cameras(G, lines, flash, tag=os.environ.get("HP_RENDER_TAG", ""), dress=dress, tagged=tagged)
        for h in haze:
            h.hide_render = True
    if DO_PREVIEW and meta:
        for c in dress.values():
            c.hide_render = True        # the preview shows baked surfaces only
        report["preview_s"] = preview_baked(G, scene_objs, meta, lines, flash, tagged=tagged)
    report["photo1914Exposure"] = EXPOSURE_LOG
    json.dump(report, open(os.path.join(SRC_LIGHT, "last_run.json"), "w"), indent=1)
    if EXPOSURE_LOG:
        # bake 16: the references run as several processes (world/blender/preview_all.sh, --only):
        # each adds its cameras to the file instead of replacing the others'
        ef = os.path.join(RENDER_DIR, "photo1914_exposure.json")
        merged = json.load(open(ef)) if ONLY and os.path.exists(ef) else {}
        merged.update(EXPOSURE_LOG)
        json.dump(merged, open(ef, "w"), indent=1)
    log("done", report)


main()
