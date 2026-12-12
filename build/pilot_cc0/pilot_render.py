"""CC0 garment pilot beside the present man: same body (b1), same pose, same light (Eevee: an
overcast sky and a high window sun, as world/blender/trial_render.py), colour and the 1914 photo
mode (light_pass.photo1914, the numpy reference of world/src/photo1914.ts).

Present man: char_mh_build.body_arrays(b1, lod 0) as build_workers.py builds it, pieces of the
nearest shipped outfit to the pilot's dress (rolled shirt, trousers, waistcoat, long bib apron,
flat cap), vertex colours of the shipped palette times the shipped wear (as trial_render.py; the
runtime's triplanar cloth detail is not reproduced here). Pilot: build/pilot_cc0/out/pilot_b1.npz
(pilot_build.py) with the same palette entries as base colours, times procedural fabric
textures (pilot_textures.py), the CC0 normal maps of the suit (waistcoat) and boots and the CC0
bump map of the tee (shirt), read in place from the pack folders.

Distances: R001 = 2.66 m (horizontal distance from the R001 lens, world/cameras/R001.json, to
the nearest State A work position, magneto_A.json st01: X 530 + 4 + 0.5 x 21.2 in, Y 151.5 + 1.5
ft), lens height 1.245 m and hfov 40.48 deg as R001, 1920 px wide; and 2 m with the same lens.
Views: front, three-quarter (45 deg to his left), back. Poses: wait.h27 (middle frame) and
place.small_part.magnet.h27 (the frame the apron was simulated in).
Close-ups ("crops"): face, collar, sleeve, apron, hands, boots, rendered from 2 m with a long lens.

  HP_MAKEHUMAN_DIR=... blender -b --factory-startup -P build/pilot_cc0/pilot_render.py -- [--preview]
Writes renders/dev/crowd/pilot_cc0/*.png
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(REPO, "world", "blender"))
sys.path.insert(0, HERE)

import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_render as rnd  # noqa: E402
import char_rig as cr  # noqa: E402
import char_style as cs  # noqa: E402
import pilot_lib as pl  # noqa: E402
import pilot_textures as ptx  # noqa: E402

OUT = os.path.join(REPO, "renders", "dev", "crowd", "pilot_cc0")
TEX = os.path.join(HERE, "out", "tex")
os.makedirs(OUT, exist_ok=True)
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
HFOV = 40.48
RES = (1920, 1385)
CAM_Z = 1.245
D_R001 = 2.66
MATS = ["skin", "shirt", "waistcoat", "trousers", "boots", "apron", "cap", "button", "strap", "body_shipped"]

COL = dict(shirt="#c2c5c8", trousers=cs.TROUSERS[0][0], waistcoat=cs.WAISTCOAT[0][0], apron=cs.APRON[0][0],
           cap=cs.CAP[0][0], skin=cs.SKIN[1][0], hair=cs.HAIR[1][0], boots=cs.BOOTS)


def present_style():
    st = cs.default_style()
    c = dict(st["colours"])
    c.update(torso_upper=COL["shirt"], sleeve_upper=COL["shirt"], trousers=COL["trousers"], waistcoat=COL["waistcoat"],
             apron=COL["apron"], cap=COL["cap"], cap_band=COL["cap"], skin_head=COL["skin"], skin_hands=COL["skin"],
             neck=COL["skin"], forearm_lower=COL["skin"], hair=COL["hair"], boots=COL["boots"])
    return dict(st, outfit="pilot_like", headwear="cap_flat", moustache=False,
                pieces=["body", "face_detail", "shirt_rolled", "trousers", "waistcoat", "apron_long", "cap_flat"], colours=c)


def load_pilot(lod=0):
    z = np.load(os.path.join(HERE, "out", "pilot_b1.npz"))
    pre = "lod%d_" % lod
    return {k[len(pre):]: z[k] for k in z.files if k.startswith(pre)}


def setup_scene(res=RES):
    rnd.reset()
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.view_settings.view_transform = "Standard"
    sc.render.image_settings.file_format = "OPEN_EXR"
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.32, 0.32, 0.30, 1)
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.6
    sc.world = w
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy = 2.2
    sun.data.angle = math.radians(12)
    sun.rotation_euler = (math.radians(50), 0, math.radians(-35))
    sc.collection.objects.link(sun)
    fl = bpy.data.objects.new("floor", bpy.data.meshes.new("floor"))
    fl.data.from_pydata([(-20, -20, 0), (20, -20, 0), (20, 20, 0), (-20, 20, 0)], [], [(0, 1, 2, 3)])
    sc.collection.objects.link(fl)
    return sc


def vc_material(name="vcol", rough=0.85):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes["Principled BSDF"]
    ca = nt.nodes.new("ShaderNodeVertexColor")
    ca.layer_name = "Col"
    nt.links.new(ca.outputs["Color"], bs.inputs["Base Color"])
    bs.inputs["Roughness"].default_value = rough
    return m


def _img(path, noncolor=True):
    im = bpy.data.images.load(path, check_existing=True)
    if noncolor:
        im.colorspace_settings.name = "Non-Color"
    return im


def fabric_material(name, hexcol, fab, cc0_normal=None, cc0_bump=None, repeat=10.0, rough=0.9, sheen=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = False
    nt = m.node_tree
    bs = nt.nodes["Principled BSDF"]
    bs.inputs["Roughness"].default_value = rough
    uvn = nt.nodes.new("ShaderNodeUVMap")
    uvn.uv_map = "UVMap"
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (repeat, repeat, 1)
    nt.links.new(uvn.outputs["UV"], mp.inputs["Vector"])
    base = nt.nodes.new("ShaderNodeRGB")
    base.outputs[0].default_value = cs.hex_to_linear(hexcol) + (1.0,)
    nrm_out = None
    if fab is not None:
        ta = nt.nodes.new("ShaderNodeTexImage")
        ta.image = _img(fab[0])
        nt.links.new(mp.outputs["Vector"], ta.inputs["Vector"])
        mul = nt.nodes.new("ShaderNodeMix")
        mul.data_type = "RGBA"
        mul.blend_type = "MULTIPLY"
        mul.inputs["Factor"].default_value = 1.0
        nt.links.new(base.outputs[0], mul.inputs[6])
        sc2 = nt.nodes.new("ShaderNodeMath")
        sc2.operation = "MULTIPLY"
        sc2.inputs[1].default_value = 2.0
        nt.links.new(ta.outputs["Color"], sc2.inputs[0])
        nt.links.new(sc2.outputs[0], mul.inputs[7])
        nt.links.new(mul.outputs[2], bs.inputs["Base Color"])
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = _img(fab[1])
        nt.links.new(mp.outputs["Vector"], tn.inputs["Vector"])
        nmw = nt.nodes.new("ShaderNodeNormalMap")
        nmw.inputs["Strength"].default_value = 0.6
        nt.links.new(tn.outputs["Color"], nmw.inputs["Color"])
        nrm_out = nmw.outputs["Normal"]
    else:
        nt.links.new(base.outputs[0], bs.inputs["Base Color"])
    if cc0_normal:
        t2 = nt.nodes.new("ShaderNodeTexImage")
        t2.image = _img(cc0_normal)
        nt.links.new(uvn.outputs["UV"], t2.inputs["Vector"])
        nm2 = nt.nodes.new("ShaderNodeNormalMap")
        nm2.inputs["Strength"].default_value = 1.0
        nt.links.new(t2.outputs["Color"], nm2.inputs["Color"])
        if nrm_out is not None:
            # weave on top of the garment's own normal map: average of the two perturbed normals
            add = nt.nodes.new("ShaderNodeVectorMath")
            add.operation = "ADD"
            nt.links.new(nm2.outputs["Normal"], add.inputs[0])
            nt.links.new(nrm_out, add.inputs[1])
            nz = nt.nodes.new("ShaderNodeVectorMath")
            nz.operation = "NORMALIZE"
            nt.links.new(add.outputs[0], nz.inputs[0])
            nrm_out = nz.outputs[0]
        else:
            nrm_out = nm2.outputs["Normal"]
    if cc0_bump:
        t3 = nt.nodes.new("ShaderNodeTexImage")
        t3.image = _img(cc0_bump)
        nt.links.new(uvn.outputs["UV"], t3.inputs["Vector"])
        bp = nt.nodes.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = 0.5
        bp.inputs["Distance"].default_value = 0.004
        nt.links.new(t3.outputs["Color"], bp.inputs["Height"])
        if nrm_out is not None:
            nt.links.new(nrm_out, bp.inputs["Normal"])
        nrm_out = bp.outputs["Normal"]
    if nrm_out is not None:
        nt.links.new(nrm_out, bs.inputs["Normal"])
    if sheen:
        try:
            bs.inputs["Sheen Weight"].default_value = sheen
        except KeyError:
            pass
    return m


def pilot_materials(fabs):
    it = {k: pl.item_dir(*pl.ITEMS[k][:2]) for k in pl.ITEMS}
    suit_n = os.path.join(it["suit"], "NewSuit3-norm.png")
    boot_n = os.path.join(it["boots"], "BootsAnkle-norm.png")
    tee_b = os.path.join(it["shirt"], "T-shirt_basic-bump.png")
    return {
        "shirt": fabric_material("p_shirt", COL["shirt"], fabs["shirt"], cc0_bump=tee_b, repeat=6, rough=0.9, sheen=0.2),
        "waistcoat": fabric_material("p_waistcoat", COL["waistcoat"], fabs["waistcoat"], cc0_normal=suit_n, repeat=5, rough=0.75),
        "trousers": fabric_material("p_trousers", COL["trousers"], fabs["trousers"], repeat=6, rough=0.85, sheen=0.2),
        "boots": fabric_material("p_boots", COL["boots"], None, cc0_normal=boot_n, rough=0.55),
        "apron": fabric_material("p_apron", COL["apron"], fabs["apron"], repeat=2.2, rough=0.95),
        "strap": fabric_material("p_strap", COL["apron"], fabs["apron"], repeat=1.0, rough=0.95),
        "cap": fabric_material("p_cap", COL["cap"], fabs["cap"], repeat=3, rough=0.9),
        "button": fabric_material("p_button", "#2a2622", None, rough=0.4),
        "skin": fabric_material("p_skin", COL["skin"], None, rough=0.6),
    }


def add_pilot(arr, X, mats, vmat_vc, style_cols):
    """One object per material; shipped-skin parts keep their region vertex colours."""
    F = arr["F"]
    fm = arr["MAT"][F[:, 0]]
    obs = []
    for mid in np.unique(fm):
        name = MATS[mid]
        Fm = F[fm == mid]
        used = np.unique(Fm)
        remap = -np.ones(len(X), dtype=np.int64)
        remap[used] = np.arange(len(used))
        me = bpy.data.meshes.new("p_" + name)
        me.from_pydata(X[used].tolist(), [], remap[Fm].tolist())
        uv = me.uv_layers.new(name="UVMap")
        uvs = arr["UV2"][used][remap[Fm]].reshape(-1, 2)
        uv.data.foreach_set("uv", uvs.astype(np.float32).ravel())
        ca = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
        cols = style_cols[used]
        ca.data.foreach_set("color", np.concatenate([cols, np.ones((len(cols), 1))], axis=1).astype(np.float32).ravel())
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        me.update()
        ob = bpy.data.objects.new("pilot_" + name, me)
        bpy.context.scene.collection.objects.link(ob)
        ob.data.materials.append(vmat_vc if name == "body_shipped" else mats[name])
        obs.append(ob)
    return obs


def region_colours(arr, style):
    lin = {k: cs.hex_to_linear(v) for k, v in style["colours"].items()}
    c = np.array([lin[cr.REGIONS[r]] for r in arr["REG"]])
    return c * arr["WEAR"][:, None] if "WEAR" in arr else c


class _LP:
    """light_pass.py runs its pass at import (module-level main()); only its definitions are taken."""

    def __init__(self):
        p = os.path.join(REPO, "world", "blender", "light_pass.py")
        src = open(p).read()
        src = src[:src.rfind("\nmain()")]
        self.ns = {"__name__": "light_pass_defs", "__file__": p}
        exec(compile(src, p, "exec"), self.ns)

    def photo1914(self, lin):
        # keyed as the R001 camera (the distance these sheets match); the grade is not changed
        return self.ns["photo1914"](lin, "R001")


def srgb(lin):
    x = np.clip(lin, 0, 1)
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * x ** (1 / 2.4) - 0.055)


def render_cam(sc, loc, tgt, hfov, tag):
    lens = 36.0 / (2 * math.tan(math.radians(hfov / 2)))
    cam = rnd.camera(sc, loc, tgt, lens=lens, sensor=36.0, name="cam_" + tag)
    path = os.path.join(OUT, "_tmp_%s.exr" % tag)
    rnd.render(sc, path)
    img = bpy.data.images.load(path)
    w, h = img.size
    lin = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1, :, :3]
    bpy.data.images.remove(img)
    os.remove(path)
    bpy.data.objects.remove(cam)
    return lin


def crop_man(img, dist):
    h, w = img.shape[:2]
    vfov = 2 * math.atan(math.tan(math.radians(HFOV / 2)) * h / w)
    ppm = h / (2 * dist * math.tan(vfov / 2))
    half_w = int(0.50 * ppm)
    cx = w // 2
    # camera aimed at 1.0 m on the man; frame from the floor to 1.9 m
    ctr = h // 2
    y0 = max(0, ctr - int(ppm * (0.95 + 0.05)) - int(ppm * (CAM_Z - 1.0) * 0))
    y1 = min(h, ctr + int(ppm * 1.0))
    return img[y0:y1, max(0, cx - half_w):cx + half_w]


def clear_men():
    for o in [o for o in bpy.data.objects if o.type == "MESH" and o.name != "floor"]:
        me = o.data
        bpy.data.objects.remove(o)
        bpy.data.meshes.remove(me)


def pose_S(P):
    """Skinning matrices with the hips' yaw and horizontal offset taken out: the clips turn and walk the
    man (magnet clip: about 180 degrees about Z); the comparison views want him facing -Y at the origin."""
    S = cr.skin_matrices(SK, P)
    M = S[cr.BONE_ORDER.index("hips")]
    f = M[:3, :3] @ np.array([0.0, -1.0, 0.0])
    yaw = math.atan2(f[0], -f[1])
    cy, sy = math.cos(yaw), math.sin(yaw)
    T = np.eye(4)
    T[:3, :3] = [[cy, -sy, 0], [sy, cy, 0], [0, 0, 1]]
    T[0, 3], T[1, 3] = M[0, 3], M[1, 3]
    return np.linalg.inv(T)[None] @ S


def posed_point(P, bone, p):
    S = pose_S(P)[cr.BONE_ORDER.index(bone)]
    return (S @ np.append(np.asarray(p, dtype=float), 1.0))[:3]


def place(sc, who, P, arr0, style, pil, mats, vmat):
    clear_men()
    S = pose_S(P)
    if who == "present":
        X, _ = cr.lbs(arr0, S)
        ob = rnd.mesh_object("present", X, rnd.visible_faces(arr0, style), rnd.style_colours(arr0, style))
        ob.data.materials.append(vmat)
    else:
        X, _ = cr.lbs(pil, S)
        add_pilot(pil, X, mats, vmat, region_colours(pil, style))


SK = None


def pad_sheet(tiles, cols):
    hmax = max(x.shape[0] for x in tiles)
    wmax = max(x.shape[1] for x in tiles)
    t = [np.pad(x, ((0, hmax - x.shape[0]), (0, wmax - x.shape[1]), (0, 0)), constant_values=0.15) for x in tiles]
    return rnd.sheet(t, cols).astype(np.float32)


def main():
    global SK
    lp = _LP()
    SK = cr.Skeleton(cr.BODY_TYPES["b1"])
    sol = cr.Solver(SK)
    ctx = cc.build_context()
    clips = {c.name: c for c in cc.make_clips(SK, ctx)}
    import char_mh_build as mb
    arr0 = mb.body_arrays(SK, 0)
    style = present_style()
    pil = load_pilot(0)
    info = json.load(open(os.path.join(HERE, "out", "pilot_build.json")))
    poses = {}
    ts, ps, _, _ = cb.sample(SK, sol, clips["wait.h27"], 15)
    poses["wait"] = ps[len(ps) // 2]
    ts, ps, _, _ = cb.sample(SK, sol, clips["place.small_part.magnet.h27"], 15)
    k = min(range(len(ts)), key=lambda i: abs(ts[i] - info["apron_pose"]["t"]))
    poses["magnet"] = ps[k]
    sc = setup_scene()
    os.makedirs(TEX, exist_ok=True)
    fabs = ptx.make_all(TEX)
    mats = pilot_materials(fabs)
    vmat = vc_material()
    if "--diag" in argv:
        sc.render.resolution_x, sc.render.resolution_y = 900, 900
        rest = {n: SK.rest[n] for n in cr.BONE_ORDER}
        for pname, P in (("rest", rest), ("magnet", poses["magnet"]), ("wait", poses["wait"])):
            place(sc, "pilot", P, arr0, style, pil, mats, vmat)
            for o in bpy.data.objects:
                if o.type == "MESH" and o.name != "floor":
                    o.hide_render = not o.name.startswith(("pilot_apron", "pilot_strap"))
            for v, ang in (("front", 0), ("side", 90)):
                a = math.radians(ang)
                lin = render_cam(sc, (math.sin(a) * 2.6, -math.cos(a) * 2.6, 1.0), (0, 0, 0.8), 45, "dg")
                rnd.save_rgb(srgb(lin), os.path.join(HERE, "out", "diag_apron_%s_%s.png" % (pname, v)))
        place(sc, "pilot", rest, arr0, style, pil, mats, vmat)
        J = mb._base(SK)["J"]
        t_ = np.array(J["neck"]) + np.array([0, -0.03, -0.02])
        for v, ang in (("front", 0), ("34", 40)):
            a = math.radians(ang)
            lin = render_cam(sc, (t_[0] + math.sin(a) * 0.8, t_[1] - math.cos(a) * 0.8, t_[2] + 0.1), tuple(t_), 25, "dn")
            rnd.save_rgb(srgb(lin), os.path.join(HERE, "out", "diag_neck_%s.png" % v))
        for o in bpy.data.objects:
            if o.name.startswith(("pilot_skin", "pilot_body_shipped", "pilot_apron", "pilot_strap", "pilot_waistcoat")):
                o.hide_render = True
        lin = render_cam(sc, (t_[0] + math.sin(0.7) * 0.8, t_[1] - math.cos(0.7) * 0.8, t_[2] + 0.1), tuple(t_), 25, "dn2")
        rnd.save_rgb(srgb(lin), os.path.join(HERE, "out", "diag_neck_noskin.png"))
        return
    if "--preview" in argv:
        sc.render.resolution_x, sc.render.resolution_y = 1000, 1000
        for who in ("present", "pilot"):
            place(sc, who, poses["wait"], arr0, style, pil, mats, vmat)
            for v, ang in (("front", 0), ("34", 45), ("back", 180)):
                a = math.radians(ang)
                lin = render_cam(sc, (math.sin(a) * 2.6, -math.cos(a) * 2.6, 1.2), (0, 0, 0.95), 45, "pv")
                rnd.save_rgb(srgb(lin), os.path.join(OUT, "preview_%s_%s.png" % (who, v)))
        return
    views = (("front", 0), ("threequarter", 45), ("back", 180))
    for pose_name in ("wait", "magnet"):
        for dist, dtag in ((D_R001, "R001dist_2.66m"), (2.0, "2m")):
            tiles = {"colour": [], "photo1914": []}
            for vname, ang in views:
                for who in ("present", "pilot"):
                    place(sc, who, poses[pose_name], arr0, style, pil, mats, vmat)
                    a = math.radians(ang)
                    loc = (math.sin(a) * dist, -math.cos(a) * dist, CAM_Z)
                    lin = render_cam(sc, loc, (0, 0, 1.0), HFOV, "%s_%s_%s" % (pose_name, who, vname))
                    lab = "%s %s %s" % (who.upper(), vname.upper()[:5], dtag.split("_")[-1].upper())
                    tiles["colour"].append(rnd.label(crop_man(srgb(lin), dist).copy(), lab))
                    tiles["photo1914"].append(rnd.label(crop_man(lp.photo1914(lin), dist).copy(), lab))
            for mode, t in tiles.items():
                rnd.save_rgb(pad_sheet(t, 6), os.path.join(OUT, "compare_%s_%s_%s.png" % (pose_name, dtag, mode)))
    # close-ups from 2 m with a long lens, three-quarter view, wait pose (hands: magnet pose)
    J = mb._base(SK)["J"]
    # targets are rest-pose points carried by their bone into the (normalised) pose
    tg = {"face": (("head", np.array(J["head"]) + np.array([0, -0.03, 0.05])), 0.30, 30, "wait"),
          "collar": (("neck", np.array(J["neck"]) + np.array([0, -0.05, -0.02])), 0.30, 30, "wait"),
          "sleeve": (("upperarm_L", np.array(J["l-elbow"]) + np.array([0.0, 0.0, 0.03])), 0.34, 60, "wait"),
          "apron": (("hips", np.array([0.0, -0.12, 0.85])), 0.75, 20, "wait"),
          "hands": (None, 0.45, 20, "magnet"),
          "boots": (("feet", None), 0.45, 30, "wait")}
    for name, (tgt, span, ang, pose_name) in tg.items():
        tiles = {"colour": [], "photo1914": []}
        for who in ("present", "pilot"):
            place(sc, who, poses[pose_name], arr0, style, pil, mats, vmat)
            ph = poses[pose_name]
            bh = lambda b: np.array(SK.bones[b][0])  # noqa: E731  rest bone head
            if tgt is None:
                t_ = 0.5 * (posed_point(ph, "hand_R", bh("hand_R")) + posed_point(ph, "hand_L", bh("hand_L")))
            elif tgt[0] == "feet":     # between the posed feet, 10 cm up
                t_ = 0.5 * (posed_point(ph, "foot_R", bh("foot_R")) + posed_point(ph, "foot_L", bh("foot_L")))
                t_[2] = 0.10
            else:
                t_ = posed_point(ph, tgt[0], tgt[1])
            a = math.radians(ang)
            d = 2.0
            loc = Vector((t_[0] + math.sin(a) * d, t_[1] - math.cos(a) * d, t_[2] + 0.15))
            hf = math.degrees(2 * math.atan(span / 2 / d))
            sc.render.resolution_x, sc.render.resolution_y = 900, 900
            lin = render_cam(sc, loc, tuple(t_), hf, "crop_%s_%s" % (name, who))
            tiles["colour"].append(rnd.label(srgb(lin).copy(), "%s %s" % (who.upper(), name.upper())))
            tiles["photo1914"].append(rnd.label(lp.photo1914(lin).copy(), "%s %s" % (who.upper(), name.upper())))
        sc.render.resolution_x, sc.render.resolution_y = RES
        for mode, t in tiles.items():
            rnd.save_rgb(pad_sheet(t, 2), os.path.join(OUT, "crop_%s_%s.png" % (name, mode)))
    print("RENDERS DONE")


if __name__ == "__main__":
    main()
