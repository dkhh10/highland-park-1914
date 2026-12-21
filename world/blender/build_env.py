"""
Headless Blender build of the slice-1 environment (machine shop, south-east sawtooth block and
surroundings) and of the line shafting (mach.shafting.*). Reproducible: geometry is generated
from numbers read from world/layout/plant.json (structure.bldg.shop etc.) and placed from
build/assets/env/env_instances.json (written by world/tools/expand_instances.ts; intermediate
paths in world/blender/build_paths.py).

Run from the repository root:
    npx tsx world/tools/expand_instances.ts
    blender -b --factory-startup -P world/blender/build_env.py -- [--no-render] [--engine eevee|cycles] [--samples N] [--only R001,R004]
    npx tsx world/tools/pack_env.ts

Outputs:
    build/assets/env/<assetId>.glb, build/assets/mach/<assetId>.glb   raw exports (git-ignored; packed by pack_env.ts)
    renders/dev/env/*.png          verification renders and side-by-sides with the photos; the
                                   matched-camera views load the magneto line from
                                   world/layout/magneto_<state>.json and the shipped
                                   assets/mach, assets/part, assets/prop files (render_line.py)

Units: geometry is written in plant feet (local asset frame: +X east, +Y north, +Z up) and
converted to metres here; the glTF exporter turns Blender Z-up into glTF Y-up, which gives
exactly world_scene.md §2 (x = X, y = Z, z = -Y).
"""
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_paths as BP  # noqa: E402  (intermediate paths, under build/)

FT = 0.3048
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ROOT = os.getcwd()
RENDER_DIR = os.path.join(ROOT, "renders/dev/env")
DO_RENDER = "--no-render" not in ARGS
ENGINE = ARGS[ARGS.index("--engine") + 1] if "--engine" in ARGS else "cycles"
SAMPLES = int(ARGS[ARGS.index("--samples") + 1]) if "--samples" in ARGS else 24
ONLY = ARGS[ARGS.index("--only") + 1].split(",") if "--only" in ARGS else None

PLANT = json.load(open(os.path.join(ROOT, "world/layout/plant.json")))
SHOP = PLANT["structure"]["bldg.shop"]
DRESS = json.load(open(os.path.join(ROOT, "world/layout/dressing_se.json")))
DIM = DRESS["dimensions"]
LIGHTING = json.load(open(os.path.join(ROOT, "world/lighting/shop_se.json")))
# lightmap texels per instance (inst atlas) and the shell atlas size, from the lighting definition
LM_TEXELS = dict(LIGHTING["bakeSettings"]["atlases"]["inst"]["texelsPerInstance"])
LM_SHELL_PX = LIGHTING["bakeSettings"]["atlases"]["shell"]["px"][0]
LM_FLOOR = LIGHTING["bakeSettings"]["atlases"]["floor"]
LM_PAD_PX = 2  # free texels required around every island at the bake resolution (world_scene.md §6: 2 texels)
# Geometric spacing used by the packer: a triangle edge can reach about 1.2 texels into a texel
# row it touches (conservative coverage, as the baker dilates), so the packer keeps islands
# 2 x LM_PAD_PX + 4 texels apart and LM_PAD_PX + 2 from the border; lightmap_check() verifies
# the free texels on the rasterised result.
LM_GAP_PX = 2 * LM_PAD_PX + 4
LM_EDGE_PX = LM_PAD_PX + 2
# A small part may share the lightmap texels of the nearest packed surface only if it lies
# within this distance of it (about two texels at the instance atlas densities); farther parts
# get their own island.
LM_BORROW_M = 0.25
# Environment pass dado-uv2 (D169 fault 1): a borrowing face shares texels with ONE packed island,
# and there only with the triangles that face the same way (normals within LM_BORROW_DEG): each
# corner reads its nearest point on them (all shifted together in-plane by up to LM_BORROW_SHIFT_M
# when the spot right behind the face is hidden), every corner within LM_BORROW_M of where it
# reads, and nothing in between (a ray between the two, lifted LM_BORROW_EPS_M off each, hits
# nothing: same side of any wall). Each read point is pulled up to LM_BORROW_INSET_PX texels towards
# the UV centroid of its triangle, and every texel the face can then read (any triangulation) must
# have its centre on a packed face facing within LM_BORROW_DEG. A face with no such island makes
# its own island get texels of its own.
# 14.5, not 15 (environment pass dado-uv2, resume): two borrowers on either side of an owner may
# read one texel; at 15 deg each they are 30 deg apart, the check's limit, and with quantised
# positions mach.chassis.side_press measured 30.2 deg (faces of a 24-sided ring at +-15 deg)
LM_BORROW_DEG = 14.5
LM_BORROW_EPS_M = 0.002
LM_BORROW_INSET_PX = 1.0
LM_BORROW_SHIFT_M = (0.05, 0.1, 0.15, 0.2)   # in-plane shifts tried when the spot behind a face is hidden
# Environment pass dado-uv2, part 2 (density recovery): faces are grouped by facing (greedy clusters,
# every face within LM_CLUSTER_DEG of its cluster's axis, so any two faces of a cluster are within
# 2 x LM_CLUSTER_DEG = 30 deg, the facing rule's limit). An island whose faces all lie in one cluster
# carries that cluster as its tag; the islands of one tag are packed together in one block,
# LM_GAP_SAME_PX (0) apart, ordered by their position in the world (_pack_grouped): within the block
# light of the same facing mixes across piece borders through bilinear filtering and the bake's
# denoiser (up to 4 texels), as it does inside any island. Blocks, and islands spanning several
# clusters, stay LM_GAP_PX (8) apart: the lowest resolution any tier samples is the half-size atlas (lit.ts
# lmScale 0.5 on the low tier, and the .low.webp first stage), where a bilinear read at an island's
# edge reaches 3 full-size texels beyond it (one half-size texel = a 2 x 2 block, read up to one
# half-size texel away); the bake's masked Gaussian (sigma 1.2, radius 4 texels, light_pass.py
# denoise_and_dilate) mixes covered texels up to 4 apart, and its 4-texel gutter dilation meets
# midway. 8 geometric texels leave 6 or more free texels, which keeps all three inside each
# island's own half of the gap; 7 would leave 5 (marginal for the half-size read), so 8 stays.
# Per welded part the packer tries three cuts and keeps the densest: 'none' (one chart per part,
# as before), 'box' (parts spanning at most LM_SPLIT_MAX_CLUSTERS clusters cut along cluster
# borders), 'all' (every part cut along cluster borders).
LM_CLUSTER_DEG = 15.0
LM_GAP_SAME_PX = 0
# Light pass 35c: same facing is not the same light. The 10 purlins of env.shop.sawtooth_tile face one way
# (one cluster), but a single-instance bake (no atlas, no blur) gives the one under the glazing 0.26
# (E/pi) and the shaded ones 0.006 to 0.035, which close-up renders confirm (0.018 and 0.023 where the
# bake gives 0.016 and 0.025). Packed as strips 0.4 to 0.7 texels tall, most owned no texel centre of
# their own and read the texels of their neighbours in the block; the bake's Gaussian then mixed the
# rest (light_pass.py surface_weights_blur). The purlins R004 sees read 3 to 5 times the path trace.
# An island of the shop instance atlas is now at least LM_MIN_THICK_PX baked texels across its short
# side: it is stretched across that side only (anisotropic texel density there), so it owns a row of
# texel centres. Only the shop instance atlas (where it was measured): the shell, background and John R
# layouts are unchanged. Cost in packed density (px/m, lod0): sawtooth_tile 3.28 -> 2.05, girder 3.84
# -> 2.05, craneway.bay 3.66 -> 3.05, bay_2storey 3.72 -> 3.65, bay_4storey unchanged (3.71).
LM_MIN_THICK_PX = 1.0
# Light pass 35d: islands of one facing cluster in the shop instance atlas are LM_GAP_SAME_INST_PX baked texels
# apart (were LM_GAP_SAME_PX 0, abutting). Abutting islands of one facing are not one surface: at the east-wall
# walk-distance view the pier's island (env.wall.bay_4storey, 1 to 2 texel rows) shares texel row 2694 with a
# neighbour island whose baked texels lie on other surfaces up to 8 m away and read 0.16 (E/pi), where the pier
# reads 2e-4 and the path trace 3e-4: the runtime's bilinear read and partial texels put a strip 50 to 140 times
# the path trace down the middle of the pier (docs/research/light_pass35d.md). Two texels leave one dilated
# texel of each island's own light on each side, so a full-resolution bilinear read at an island's edge
# stays on its own surface (the half-size read of the low tier may still reach half a texel across).
# Only the wall bays, where one facing cluster holds the inside faces of every storey and of the pier, the dado
# and the reveals: with the gap their density falls 3.65 -> 3.04 (bay_2storey) and 3.71 -> 3.11 px/m
# (bay_4storey). The same gap on every asset of the atlas would cut env.shop.sawtooth_tile 2.05 -> 0.76 px/m and
# env.craneway.bay 3.05 -> 1.79 (its 46 and 300 islands are mostly strips one texel thick); not done.
# HP_LM_GAP_SAME_INST overrides the gap for a layout study only.
LM_GAP_SAME_INST_PX = float(os.environ.get("HP_LM_GAP_SAME_INST", "2"))
LM_GAP_SAME_INST_ASSETS = {"env.wall.bay_2storey", "env.wall.bay_4storey"}
LM_SPLIT_MAX_CLUSTERS = 8
LM_SPLIT_MODES = ("none", "box", "all", "none+refine", "box+refine", "all+refine")
LM_SQUEEZE_MIN = 0.25   # an island longer than the atlas keeps at least this share of its length
LM_FILL_MIN = 0.35      # a one-cluster island filling less of its bounding box is cut in two (rings)
# Environment pass dado-uv2, part 2 (lead's order, D172): a smaller gap for small islands. A packed
# block (a facing cluster's islands, or one island spanning clusters) whose shorter side is under
# LM_GAP_SMALL_SIDE_PX baked texels (narrower than the full gap) keeps only the gap lightmap_check
# requires, 2 x ceil(LM_PAD_PX / bake scale) + 3 layout texels (7 at bake scale 1, 11 at 0.5),
# instead of LM_GAP_PX; each block carries half its gap on every side, so two large blocks stay
# LM_GAP_PX apart, a small one and a large one the mean of the two. The cost is the half-size read
# of the low tier (5 instead of 6 free texels between two small blocks, see above), accepted for
# texels whose island is all edge anyway.
LM_GAP_SMALL_SIDE_PX = 8
# LM_GAP_PX and LM_EDGE_PX are texels of the BAKE. An asset's layout (px) is baked at another size in
# some atlases: the background atlas at bakeSettings.atlases.bg.texelScale (1.5) x px, the John R
# instance atlas at its own texelsPerInstance (half the layout size for four assets). The packer
# scales both by the smallest of these ratios (lm_bake_scale), so the gap holds in every bake.
LIGHTING_JOHNR = json.load(open(os.path.join(ROOT, "world/lighting/johnr_fa.json")))
LM_JOHNR_TEXELS = dict(LIGHTING_JOHNR["bakeSettings"]["atlases"]["inst"]["texelsPerInstance"])
LM_BG_SCALE = float(LIGHTING["bakeSettings"]["atlases"]["bg"].get("texelScale", 1.0))
LM_BG_ASSETS = {a["id"] for a in json.load(open(os.path.join(ROOT, "world/layout/background_se.json")))["assets"]}


_LM_SCALE = {}   # object name -> layout scale used when an asset no bake uses could not fit (lightmap_check)
LM_SHELLS = {"env.bldg.shop_se.shell", "env.bldg.johnR_fa.shell"}   # assetUV shell atlases


def lm_baked(aid):
    """Whether any bake gives asset aid texels (shop instance or shell atlas, background atlas, John R)."""
    return aid in LM_TEXELS or aid in LM_BG_ASSETS or aid in LM_JOHNR_TEXELS or aid in LM_SHELLS


def lm_bake_scale(aid, px):
    """Baked texels per layout texel of asset aid laid out at px: the smallest over the bakes that
    give it texels (shop instance atlas, background atlas, John R instance atlas); 1 otherwise."""
    sc = []
    if aid in LM_TEXELS:
        sc.append(LM_TEXELS[aid] / px)
    if aid in LM_BG_ASSETS:
        sc.append(LM_BG_SCALE)
    if aid in LM_JOHNR_TEXELS:
        sc.append(LM_JOHNR_TEXELS[aid] / px)
    return min(sc) if sc else 1.0
FLOOR_MATS = {"mat.env.wood_block", "mat.env.wood_plank", "mat.env.concrete"}  # = light_pass.py


def ft(v):
    if isinstance(v, (int, float)):
        return float(v)
    return float(v.get("ft", 0)) + float(v.get("in", 0)) / 12.0


# ---- structural numbers (from plant.json; see provenance there) -------------------------
ROOF = SHOP["roof"]
PITCH = ft(ROOF["toothPitch"])                       # 20 ft
VALLEY = ft(ROOF["valleyHeight"])                    # 13 ft (gutter line)
RIDGE_Z = ft(ROOF["ridgeHeight"])                    # 20 ft
RISE = RIDGE_Z - VALLEY                              # 7 ft
GLAZE_DEG = ROOF["glazingSlope"]["deg"]              # 70 deg
PANE_W = ft(ROOF["glazing"]["paneWidth"])            # 20 in
PANE_H = ft(ROOF["glazing"]["paneHeight"])           # 24 in
COL_D = ft(SHOP["column"]["diameter"])               # 8 in
BRACE_LEG = ft(SHOP["column"]["kneeBrace"]["leg"])   # 3 ft
BRACE_SEC = ft(SHOP["column"]["kneeBrace"]["section"])  # 3 in
G_UNDER = ft(SHOP["girder"]["underside"])            # 10 ft
G_DEPTH = ft(SHOP["girder"]["depth"])                # 18 in
G_FLANGE = ft(SHOP["girder"]["flangeWidth"])         # 7 in
G_TOP = G_UNDER + G_DEPTH                            # 11.5 ft
VB_DEPTH = ft(SHOP["valleyBeam"]["depth"])           # 10 in
SH = SHOP["lineShafting"]["layout"]
SHAFT_Z = ft(SH["shaftHeight"])                      # 9 ft
SHAFT_R = ft(SH["shaftDiameter"]) / 2                # 2 7/16 in shaft
HANGER_STEP = ft(SH["hangerSpacing"])                # 10 ft
BELT_W = ft(SH["beltWidth"])                         # 3 in
LAMP_D = ft(SHOP["lighting"]["diameter"])            # 18 in
LAMP_BOTTOM = ft(SHOP["lighting"]["bottomHeight"])   # 8 ft
TARP_BOTTOM = ft(SHOP["tarpaulins"]["bottomHeight"])  # 5.75 ft (pass 6, R001/R003)
TARP_TOP = ft(SHOP["tarpaulins"]["topHeight"])        # 8.5 ft (pass 6, R001/R003)
TARP_W = ft(SHOP["tarpaulins"]["width"])             # 20 ft
# env.shop.tarpaulin_deep (pass 10's deep State A sheet, lower edge 4.8 ft) was retired in pass 11
# and is no longer built since bake 17 (world/src/instances.ts RETIRED_ASSETS).
# Pass 11 (D067 item 2, R001): the State A band, shallow sheets of their own size (plant.json
# tarpaulins.extents.A.band), in local X from the band's placement point extents.A.X[0].
TARP_BAND_X0 = float(SHOP["tarpaulins"]["extents"]["A"]["X"][0])
TARP_BAND = [(float(s["X"][0]) - TARP_BAND_X0, float(s["X"][1]) - TARP_BAND_X0, ft(s["bottomHeight"]), ft(s["topHeight"]))
             for s in SHOP["tarpaulins"]["extents"]["A"]["band"]["sheets"]]
MARK = SHOP["markings"]["band"]
MARK_Z0 = ft(MARK["bottom"])                         # 6 ft
MARK_H = ft(MARK["height"])                          # 1.5 ft
CW = PLANT["structure"]["bldg.craneway1"]
CW_RAIL = ft(CW["craneRailHeight"])                  # 30 ft
CW_EAVES = ft(CW["eavesHeight"])                     # 42 ft
CW_RIDGE = ft(CW["ridgeHeight"])                     # 52 ft
CW_WIDTH = 56.0                                      # = CRANEWAY_WIDTH_FT in instances.ts
RIDGE_Y = PITCH - RISE / math.tan(math.radians(GLAZE_DEG))
BLOCKS = {b["id"]: b for b in SHOP["blocks"]}

# ---- dressing and roof-frame numbers (world/layout/dressing_se.json "dimensions") ---------
SF = DIM["sawtoothFrame"]
FR_RAFTER_D, FR_RAFTER_F = ft(SF["rafterDepth"]), ft(SF["rafterFlange"])
FR_POST_D, FR_POST_F = ft(SF["postDepth"]), ft(SF["postFlange"])
FR_CHORD, FR_WEB = ft(SF["bottomChord"]), ft(SF["web"])
FR_PURLIN_D, FR_PURLIN_F = ft(SF["purlinDepth"]), ft(SF["purlinFlange"])
FR_PURLINS = int(SF["purlinCount"])
FRAME_STEP = ft(SF["frameSpacing"])
PR = DIM["pipeRun"]
PIPE_STEAM_R, PIPE_AIR_R = ft(PR["steamDiameter"]) / 2, ft(PR["airDiameter"]) / 2
PIPE_CLIP = ft(PR["clipSpacing"])
PS = DIM["pulleySmall"]
P14_R, P14_FACE = ft(PS["diameter"]) / 2, ft(PS["face"])
BS_ = DIM["beltSmall"]
B14_W, B14_MR, B14_MZ, B14_OFF = ft(BS_["width"]), ft(BS_["machinePulley"]) / 2, ft(BS_["machinePulleyHeight"]), ft(BS_["offset"])
CS = DIM["countershaft"]
CS_Z, CS_R, CS_L = ft(CS["height"]), ft(CS["shaftDiameter"]) / 2, ft(CS["length"])
CS_TL_R, CS_TL_F = ft(CS["tightLoose"]) / 2, ft(CS["tightLooseFace"])
CS_CONE = [d / 24.0 for d in CS["cone"]["in"]]
CS_CONE_F = ft(CS["coneFace"])
CS_TOP, CS_DIST, CS_SHIFT = ft(CS["hangerTop"]), ft(CS["lineShaftDistance"]), ft(CS["shifterBottom"])
DC = DIM["dropCord"]
DC_TOP, DC_BOT = ft(DC["top"]), ft(DC["bottom"])
PB = DIM["pipeBench"]
PB_H, PB_R, PB_LEG = ft(PB["railHeight"]), ft(PB["railDiameter"]) / 2, ft(PB["legSpacing"])
PB_W, PB_TW, PB_TD, PB_TT = ft(PB["width"]), ft(PB["troughWidth"]), ft(PB["troughDepth"]), ft(PB["troughTop"])
BR = DIM["barrel"]
BR_H, BR_HEAD, BR_BILGE = ft(BR["height"]), ft(BR["headDiameter"]) / 2, ft(BR["bilgeDiameter"]) / 2
CR_SIZE = [v / 12.0 for v in DIM["crate"]["size"]["in"]]
CT = DIM["coats"]
CT_HOOK, CT_LEN, CT_W = ft(CT["hookHeight"]), ft(CT["length"]), ft(CT["width"])
TARP_OFF = 1.75  # sheet hung 1.75 ft off the girder line, clear of the 36-in pulleys (R 1.5 ft) on the shaft below
HD = DIM["hangingDark"]   # environment pass 6: dark hanging behind the working row (R108, finding F1)
HD_W, HD_TOP, HD_BOT, HD_OFF = ft(HD["width"]), ft(HD["top"]), ft(HD["bottom"]), ft(HD["offset"])
PH = DIM["pipeHung"]      # environment pass 6: pipe runs hung below the girders (R004)
PH_Z, PH_OFF, PH_STEP = ft(PH["height"]), ft(PH["offset"]), ft(PH["hangerSpacing"])
PH_R = [d / 24.0 for d in PH["diameters"]["in"]]
PH_GAP = ft(PH["spacing"])


def bld(i):
    return next(b for b in PLANT["buildings"] if b["id"] == i)["footprint"]


# ---- materials (first pass; the lighting and materials agent refines) -------------------
# name: (base colour linear RGB, roughness, metallic, alpha, double-sided)
# Double-sided only for open sheet surfaces (glass, cloth): world_scene.md §12.
MATS = {
    "mat.env.wood_plank": ((0.20, 0.135, 0.08), 0.75, 0.0, 1.0, False),
    "mat.env.wood_block": ((0.16, 0.11, 0.07), 0.85, 0.0, 1.0, False),
    "mat.env.steel_dark": ((0.075, 0.075, 0.07), 0.55, 0.0, 1.0, False),
    # Materials pass 4 (D076 item 2): roof steel (girders, valley beams, ridge, curb, tooth frames,
    # purlins, craneway trusses and eave beams) split from steel_dark onto its own light-paint slot;
    # columns, sash bars, hangers and brackets stay on steel_dark (world/materials/library.json)
    "mat.env.steel_roof_light": ((0.46, 0.44, 0.37), 0.8, 0.0, 1.0, False),
    "mat.env.deck_paint": ((0.58, 0.57, 0.53), 0.85, 0.0, 1.0, False),
    "mat.env.roofing": ((0.04, 0.04, 0.04), 0.95, 0.0, 1.0, False),
    "mat.env.glass_wired": ((0.80, 0.83, 0.80), 0.35, 0.0, 0.45, True),
    "mat.env.glass_window": ((0.70, 0.75, 0.75), 0.10, 0.0, 0.25, True),
    "mat.env.brick": ((0.30, 0.13, 0.085), 0.85, 0.0, 1.0, False),
    "mat.env.concrete": ((0.48, 0.46, 0.42), 0.90, 0.0, 1.0, False),
    "mat.env.interior_dark": ((0.02, 0.02, 0.02), 1.0, 0.0, 1.0, False),
    "mat.env.steel_rail": ((0.18, 0.17, 0.16), 0.45, 0.6, 1.0, False),
    "mat.env.paint_white": ((0.70, 0.69, 0.64), 0.8, 0.0, 1.0, False),
    "mat.env.enamel_dome": ((0.62, 0.62, 0.58), 0.3, 0.0, 1.0, False),
    "mat.env.lamp_glass": ((0.85, 0.82, 0.70), 0.2, 0.0, 1.0, False),
    "mat.env.cord": ((0.03, 0.03, 0.03), 0.8, 0.0, 1.0, False),
    "mat.env.canvas": ((0.42, 0.40, 0.34), 0.95, 0.0, 1.0, True),
    "mat.env.canvas_dark": ((0.022, 0.020, 0.018), 0.95, 0.0, 1.0, True),
    "mat.mach.steel_shaft": ((0.25, 0.24, 0.22), 0.4, 0.8, 1.0, False),
    "mat.mach.iron_cast": ((0.09, 0.09, 0.085), 0.6, 0.2, 1.0, False),
    "mat.mach.belt_leather": ((0.12, 0.07, 0.04), 0.7, 0.0, 1.0, False),
    "mat.mach.painted_pipe": ((0.45, 0.44, 0.40), 0.7, 0.0, 1.0, False),
    "mat.mach.sheet_steel": ((0.10, 0.10, 0.095), 0.6, 0.3, 1.0, False),
    "mat.mach.oiled_wood": ((0.16, 0.10, 0.055), 0.7, 0.0, 1.0, False),
    "mat.mach.brass": ((0.55, 0.42, 0.18), 0.35, 1.0, 1.0, False),
    "mat.wood_raw": ((0.32, 0.24, 0.15), 0.85, 0.0, 1.0, False),
    "mat.parts_bulk": ((0.12, 0.12, 0.115), 0.55, 0.6, 1.0, False),
}


def make_materials():
    out = {}
    for name, (col, rough, metal, alpha, double) in MATS.items():
        m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
        try:
            m.use_nodes = True
        except Exception:
            pass
        bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        bsdf.inputs["Base Color"].default_value = (*col, 1.0)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        bsdf.inputs["Alpha"].default_value = alpha
        m.diffuse_color = (*col, alpha)
        # glTF doubleSided follows use_backface_culling
        m.use_backface_culling = not double
        if alpha < 1.0:
            try:
                m.surface_render_method = "BLENDED"
            except Exception:
                m.blend_method = "BLEND"
        out[name] = m
    return out


# ---- mesh builder (feet) ----------------------------------------------------------------
class MB:
    def __init__(self):
        self.v = []
        self.f = []  # (indices, material name)

    def face(self, pts, mat, uv=None):
        """uv (optional, mach-detail): one (u, v) per point in metres, written to UV0 in place of the box
        projection (to_object); e.g. a cylindrical unwrap of a rim, which the box projection seams at 45 deg."""
        i0 = len(self.v)
        self.v.extend(Vector(p) for p in pts)
        if uv is not None:
            if not hasattr(self, "fuv"):
                self.fuv = {}
            self.fuv[len(self.f)] = [tuple(t) for t in uv]
        self.f.append((list(range(i0, i0 + len(pts))), mat))

    def box(self, x0, x1, y0, y1, z0, z1, mat, top=None, skip=()):
        x0, x1 = min(x0, x1), max(x0, x1)
        y0, y1 = min(y0, y1), max(y0, y1)
        z0, z1 = min(z0, z1), max(z0, z1)
        P = lambda a, b, c: (a, b, c)
        faces = {
            "-z": [P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), P(x1, y0, z0)],
            "+z": [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)],
            "-y": [P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1)],
            "+y": [P(x1, y1, z0), P(x0, y1, z0), P(x0, y1, z1), P(x1, y1, z1)],
            "-x": [P(x0, y1, z0), P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1)],
            "+x": [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)],
        }
        for k, pts in faces.items():
            if k in skip:
                continue
            self.face(pts, top if (k == "+z" and top) else mat)

    def beam(self, p0, p1, w, h, mat, up=(0, 0, 1), caps=True):
        """Box of cross-section w (side) x h (up) from p0 to p1; caps=False leaves out the two end
        faces (members whose ends are buried in another member, e.g. sash bars at curb and ridge)."""
        a = Vector(p1) - Vector(p0)
        L = a.length
        a.normalize()
        upv = Vector(up)
        if abs(a.dot(upv)) > 0.99:
            upv = Vector((0, 1, 0)) if abs(a.y) < 0.9 else Vector((1, 0, 0))
        s = a.cross(upv).normalized()
        u = s.cross(a).normalized()
        c = []
        for t in (0, L):
            base = Vector(p0) + a * t
            c.append([base + s * sx * w / 2 + u * sy * h / 2 for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        b, e = c
        # (s, u, a) is left-handed, so these windings face outward (fixed 2026-12-09: before,
        # every beam was wound inward; winding_selftest() guards it)
        if caps:
            self.face([b[0], b[1], b[2], b[3]], mat)
            self.face([e[3], e[2], e[1], e[0]], mat)
        for i in range(4):
            j = (i + 1) % 4
            self.face([e[i], e[j], b[j], b[i]], mat)
        self.nbeam = getattr(self, "nbeam", 0) + 1

    def cyl(self, cx, cy, z0, z1, r, n, mat):
        ring = lambda z: [(cx + r * math.cos(2 * math.pi * k / n), cy + r * math.sin(2 * math.pi * k / n), z) for k in range(n)]
        lo, hi = ring(z0), ring(z1)
        for k in range(n):
            j = (k + 1) % n
            self.face([lo[k], lo[j], hi[j], hi[k]], mat)
        self.face(list(reversed(lo)), mat)
        self.face(hi, mat)

    def prism_x(self, prof, x0, x1, mats):
        """Extrude a closed YZ profile (counter-clockwise seen from +X) from x0 to x1.
        mats: one material per profile edge, plus caps use mats[0]."""
        n = len(prof)
        for i in range(n):
            j = (i + 1) % n
            (y0, z0), (y1, z1) = prof[i], prof[j]
            # (pass one wound these inward; reversed so the closed prism faces outward)
            self.face([(x0, y1, z1), (x1, y1, z1), (x1, y0, z0), (x0, y0, z0)], mats[i])
        self.face([(x0, y, z) for (y, z) in reversed(prof)], mats[-1])
        self.face([(x1, y, z) for (y, z) in prof], mats[-1])

    def prism_y(self, prof, y0, y1, mats):
        """Extrude a closed XZ profile (counter-clockwise seen from -Y) from y0 to y1."""
        n = len(prof)
        for i in range(n):
            j = (i + 1) % n
            (xa, za), (xb, zb) = prof[i], prof[j]
            self.face([(xa, y0, za), (xb, y0, zb), (xb, y1, zb), (xa, y1, za)][::-1], mats[i])
        self.face([(x, y0, z) for (x, z) in prof], mats[-1])
        self.face([(x, y1, z) for (x, z) in reversed(prof)], mats[-1])

    def tris(self):
        return sum(len(ix) - 2 for ix, _ in self.f)


def to_object(mb, name, mats):
    """Mesh object from a builder, in metres. Coincident vertices are welded (the builder emits
    one vertex set per face) so that lightmap islands are connected surfaces, not single faces;
    flat shading keeps hard edges (the glTF exporter splits normals where needed). TEXCOORD_1
    ('Lightmap') is created empty here and filled by lightmap_pack() / lightmap_transfer()."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    verts = [bm.verts.new(v * FT) for v in mb.v]
    names = list(dict.fromkeys(m for _, m in mb.f))
    for nm in names:
        me.materials.append(mats[nm])
    fuv = getattr(mb, "fuv", None) or {}
    fuv_faces = []   # (bmesh face, uv per loop) for faces built with explicit UV0 (MB.face uv=)
    for fi, (ix, m) in enumerate(mb.f):
        try:
            f = bm.faces.new([verts[i] for i in ix])
        except ValueError:
            continue
        f.material_index = names.index(m)
        if fi in fuv:
            fuv_faces.append((f, fuv[fi]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    # welding can leave zero-area faces where two builder faces collapsed onto each other
    bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges)
    bm.normal_update()
    # UV0: box projection in metres (tiling materials, 1 UV unit = 1 m)
    uv0 = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for lp in f.loops:
            co = lp.vert.co
            if ax == 0:
                lp[uv0].uv = (co.y * (1 if n.x > 0 else -1), co.z)
            elif ax == 1:
                lp[uv0].uv = (co.x * (-1 if n.y > 0 else 1), co.z)
            else:
                lp[uv0].uv = (co.x, co.y * (1 if n.z > 0 else -1))
    for f, uvs in fuv_faces:   # mach-detail: explicit UV0 (welding keeps each face's loop order)
        if f.is_valid and len(f.loops) == len(uvs):
            for lp, t in zip(f.loops, uvs):
                lp[uv0].uv = t
    bm.loops.layers.uv.new("Lightmap")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = False
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


# ---- lightmap UVs (TEXCOORD_1) ------------------------------------------------------------
def is_floor_face(ob, poly):
    """Floor faces of the shell are baked into the planar floor atlas (light_pass.py split_shell
    uses the same test): floor material, facing up, at floor level."""
    nm = ob.data.materials[poly.material_index].name if ob.data.materials else ""
    return nm in FLOOR_MATS and poly.normal.z > 0.99 and abs(poly.center.z) < 0.01


def _select_only(ob):
    for o in bpy.context.selected_objects:
        o.select_set(False)
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob


def _rasterize(tris, res):
    """Centre-sampled coverage counts of 2D triangles (lists of three (u, v) in [0, res])."""
    import numpy as np
    cnt = np.zeros((res, res), np.int16)
    for (ax, ay), (bx, by), (cx, cy) in tris:
        x0, x1 = max(int(min(ax, bx, cx)), 0), min(int(max(ax, bx, cx)) + 1, res)
        y0, y1 = max(int(min(ay, by, cy)), 0), min(int(max(ay, by, cy)) + 1, res)
        if x1 <= x0 or y1 <= y0:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
        d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
        if abs(d) < 1e-12:
            continue
        w1 = ((gx - ax) * (cy - ay) - (cx - ax) * (gy - ay)) / d
        w2 = ((bx - ax) * (gy - ay) - (gx - ax) * (by - ay)) / d
        m = (w1 > 1e-6) & (w2 > 1e-6) & (w1 + w2 < 1 - 1e-6)
        cnt[y0:y1, x0:x1] += m
    return cnt


def _uv_islands(me, faces, uv):
    """Islands = faces connected through edges whose two corners have equal UVs."""
    parent = {i: i for i in faces}
    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    owner = {}
    for i in faces:
        p = me.polygons[i]
        lis = list(p.loop_indices)
        for k, li in enumerate(lis):
            lj = lis[(k + 1) % len(lis)]
            va, vb = me.loops[li].vertex_index, me.loops[lj].vertex_index
            key = (min(va, vb), max(va, vb))
            ua = (round(float(uv[li][0]), 6), round(float(uv[li][1]), 6))
            ub = (round(float(uv[lj][0]), 6), round(float(uv[lj][1]), 6))
            uvk = (ua, ub) if va < vb else (ub, ua)
            if key in owner:
                q, quv = owner[key]
                if quv == uvk:
                    parent[find(i)] = find(q)
            else:
                owner[key] = (i, uvk)
    groups = {}
    for i in faces:
        groups.setdefault(find(i), []).append(i)
    return list(groups.values())


def _min_bbox_rotation(pts):
    """Angle that puts a 2D point set into its minimum-area bounding box (hull edge directions)."""
    import numpy as np
    from mathutils.geometry import convex_hull_2d
    if len(pts) < 3:
        return 0.0
    hull = [pts[i] for i in convex_hull_2d([tuple(p) for p in pts])]
    best, ang = None, 0.0
    for k in range(len(hull)):
        d = hull[(k + 1) % len(hull)] - hull[k]
        if math.hypot(d[0], d[1]) < 1e-12:
            continue
        a = -math.atan2(d[1], d[0])
        c, s_ = math.cos(a), math.sin(a)
        r = pts @ np.array([[c, s_], [-s_, c]])
        area = np.ptp(r[:, 0]) * np.ptp(r[:, 1])
        if best is None or area < best:
            best, ang = area, a
    return ang


def _shelf_pack(sizes, W):
    """Shelf packing of (w, h) items (gaps included) into a W x W square; returns positions or
    None. Items are laid flat (w >= h) and sorted by height."""
    order = sorted(range(len(sizes)), key=lambda i: -sizes[i][1])
    pos = [None] * len(sizes)
    x = y = shelf = 0.0
    for i in order:
        w, h = sizes[i]
        if x + w > W:
            x, y, shelf = 0.0, y + shelf, 0.0
        if w > W or y + h > W:
            return None
        pos[i] = (x, y)
        x += w
        shelf = max(shelf, h)
    return pos


def _maxrects(sizes, W):
    """MaxRects (best short side fit) of (w, h) items (gaps included) into W x W, largest area
    first; positions or None."""
    free = [(0.0, 0.0, W, W)]
    pos = [None] * len(sizes)
    for i in sorted(range(len(sizes)), key=lambda i: (-sizes[i][0] * sizes[i][1], i)):
        w, h = sizes[i]
        best = None
        for fx, fy, fw, fh in free:
            if w <= fw + 1e-9 and h <= fh + 1e-9:
                sc = (min(fw - w, fh - h), max(fw - w, fh - h), fy, fx)
                if best is None or sc < best[0]:
                    best = (sc, fx, fy)
        if best is None:
            return None
        x, y = best[1], best[2]
        pos[i] = (x, y)
        nf = []
        for fx, fy, fw, fh in free:
            if x >= fx + fw or x + w <= fx or y >= fy + fh or y + h <= fy:
                nf.append((fx, fy, fw, fh))
                continue
            if x > fx:
                nf.append((fx, fy, x - fx, fh))
            if x + w < fx + fw:
                nf.append((x + w, fy, fx + fw - x - w, fh))
            if y > fy:
                nf.append((fx, fy, fw, y - fy))
            if y + h < fy + fh:
                nf.append((fx, y + h, fw, fy + fh - y - h))
        free = [a for a in nf if a[2] > 1e-9 and a[3] > 1e-9 and not any(
            b is not a and b[0] <= a[0] + 1e-9 and b[1] <= a[1] + 1e-9 and b[0] + b[2] >= a[0] + a[2] - 1e-9 and b[1] + b[3] >= a[1] + a[3] - 1e-9
            and (b != a or nf.index(b) < nf.index(a)) for b in nf)]
    return pos


LM_PACK_VARIANTS = (("square", False), ("square", True), ("full", True), ("column", True))   # (block shape, small-block gap)


def _pack_grouped(sizes, tags, keys, U, g_in, g_out, g_small=None, small_side=0.0, strategy="square", legacy=True):
    """Two-level shelf packing into a U x U square (environment pass dado-uv2, part 2). Items of one
    tag (>= 0, a facing cluster) are packed into a block g_in apart, in rows, taller items first
    and, among items of the same whole-texel height, in the order of keys (their position in the
    world along the cluster's plane, so neighbours in the block are mostly neighbours in the
    world); the blocks are shaped by strategy: 'square' (as square as they can be, part 2),
    'full' (bands of the full width) or 'column' (as narrow as fits in U). Blocks and items without a tag are then shelf-packed g_out apart; a block
    whose shorter side is under small_side carries g_small instead (LM_GAP_SMALL_SIDE_PX), half on
    each side, so any two blocks are at least g_small apart and two large ones g_out.
    sizes: (w, h) without gaps. Returns positions (x, y) or None."""
    if g_small is None or g_small >= g_out:
        g_small = g_out
    groups = {}
    for i, t_ in enumerate(tags):
        groups.setdefault(t_ if t_ >= 0 else ("m", i), []).append(i)
    glist = []   # in the order of groups (part 2's block order)
    for g_, js in groups.items():
        if len(js) > 1:
            js = sorted(js, key=lambda i: (-math.floor(sizes[i][1]), keys[i], i))
            if max(sizes[i][0] for i in js) > U:
                return None
        glist.append(js)

    def rows(js, Wg):
        x = y = rh = bw = 0.0
        pl = []
        for i in js:
            w, h = sizes[i]
            if x > 0 and x + g_in + w > Wg + 1e-9:
                y += rh + g_in
                x = rh = 0.0
            elif x > 0:
                x += g_in
            pl.append((i, x, y))
            x += w
            bw = max(bw, x)
            rh = max(rh, h)
        return bw, y + rh, pl

    def block_square(js):
        """The width candidate with the smallest padded area that keeps the block no taller than wide."""
        mw = max(sizes[i][0] for i in js)
        ar = sum((sizes[i][0] + g_in) * (sizes[i][1] + g_in) for i in js)
        best = None
        for Wg in sorted({min(U, max(mw, c)) for c in [mw * f for f in (1, 1.5, 2, 3, 4, 6, 8, 12)] + [math.sqrt(ar) * f for f in (1, 1.25, 1.5, 2)]}):
            bw, bh, pl = rows(js, Wg)
            cost = (bw + g_out) * (bh + g_out)
            flat = bh <= bw + 1e-9
            if best is None or (flat, -cost) > (best[0], -best[1]):
                best = (flat, cost, bw, bh, pl)
        return best[2], best[3], best[4]

    def block_column(js):
        """The narrowest width (12 steps of bisection) at which the block is no taller than U: blocks
        become columns side by side, which suits many short pieces."""
        mw = max(sizes[i][0] for i in js)
        full = rows(js, U)
        if full[1] > U + 1e-9:
            return full
        lo, hi, best = mw, U, full
        b0 = rows(js, mw)
        if b0[1] <= U + 1e-9:
            return b0
        for _ in range(12):
            mid = (lo + hi) / 2
            b = rows(js, mid)
            if b[1] <= U + 1e-9:
                hi, best = mid, b
            else:
                lo = mid
        return best

    # environment pass dado-uv2, resume: 'full' suits long strips, 'column' many short pieces;
    # legacy (part 2's layout exactly): maxrects after a failed shelf whatever the block count
    for strat in (strategy,):
        shape_fn = {"square": block_square, "full": lambda js: rows(js, U), "column": block_column}[strat]
        blocks = [shape_fn(js) if len(js) > 1 else (sizes[js[0]][0], sizes[js[0]][1], [(js[0], 0.0, 0.0)]) for js in glist]
        if any(bw > U + 1e-9 or bh > U + 1e-9 for bw, bh, _ in blocks):
            continue
        # block footprint = block + its gap (half on each side) in a container [-g_small / 2, U + g_small / 2]:
        # a block's content then starts (g_b - g_small) / 2 into its footprint and stays inside [0, U];
        # tried with the small-block gap first, then with LM_GAP_PX for all (its container is wider)
        for gs in dict.fromkeys((g_small, g_out)):
            gb = [gs if min(bw, bh) < small_side else g_out for bw, bh, _ in blocks]
            bsz = [(bw + g, bh + g) for (bw, bh, _), g in zip(blocks, gb)]
            bpos = _shelf_pack(bsz, U + gs)
            if bpos is None and (legacy or len(bsz) <= 200):
                bpos = _maxrects(bsz, U + gs)   # costly with many blocks: as in part 2, plus small sets
            if bpos is None:
                continue
            pos = [None] * len(sizes)
            for (bw, bh, pl), (X, Y), g in zip(blocks, bpos, gb):
                o = (g - gs) / 2
                for i, x, y in pl:
                    pos[i] = (X + o + x, Y + o + y)
            return pos
    return None


def _region_uv(bvh, recs, co):
    """Lightmap UV a borrowing corner at co reads (environment pass dado-uv2): the nearest point on
    the region (bvh over recs' triangles), pulled towards that triangle's UV centroid by its s_in."""
    import numpy as np
    from mathutils.interpolate import poly_3d_calc
    loc, _n, k, _d = bvh.find_nearest(co)
    tri, T, s_in = recs[k]
    w = poly_3d_calc(list(tri), loc)
    cen = T.mean(0)
    return cen + (w[0] * T[0] + w[1] * T[1] + w[2] * T[2] - cen) * s_in


_LM_TAGS = {}   # object name -> {polygon index: facing-group tag of its island} (lightmap_check)
_LM_BOUND = {}  # object name -> (smallest own area under the rule in m2, faces that can never borrow)
LM_FOLD_STRICT_DEG = 28.0   # unfold overlaps between faces farther apart than this are not tolerated (check: 30)
LM_MODE_TIE = 0.03          # lightmap_pack: cuts within 3 % of the densest count as equal (fewest islands wins)
LM_BOUND_MAX_FACES = 3000   # the bound's extra borrowing search is skipped on larger meshes (parts heaps)


def lightmap_pack(ob, px, exclude_floor=False, strict_overlap=True):
    """TEXCOORD_1 by _lightmap_pack_mode for each cut of LM_SPLIT_MODES; keeps the densest
    (packDensity_px_per_m), or of the cuts within LM_MODE_TIE of it the one with the fewest packed
    islands (then the denser, then the earlier mode), and leaves the mesh, _LM_BORROWING and
    _LM_TAGS as that mode made them."""
    aid = ob.name.rsplit("_lod", 1)[0]
    _LM_SCALE.pop(ob.name, None)
    # nothing fits at the gap the bake needs: a baked asset whose bake rect is smaller than its
    # layout is laid out with the gap of bake scale 1 and lightmap_check still measures against the
    # bake (pass false: reported); an asset no bake uses is laid out with smaller gaps (2 and 4 x)
    # and checked against the gap used
    tries = [None] + ([1.0] if lm_baked(aid) and lm_bake_scale(aid, px) < 1 else []) + ([] if lm_baked(aid) else [2.0, 4.0])
    for scale in tries:
        res = []
        for mode in LM_SPLIT_MODES:
            info, minor = _lightmap_pack_mode(ob, px, exclude_floor, strict_overlap, mode, scale)
            res.append((info["packDensity_px_per_m"], mode, info, minor))
        best = max(res, key=lambda r: (r[0], -LM_SPLIT_MODES.index(r[1])))
        # environment pass dado-uv2, resume: among the cuts within LM_MODE_TIE of the densest, the one
        # with the fewest packed islands (fewer UV seams: fewer split vertices, i.e. bytes, and larger
        # islands for the lower LODs to map onto; screen_canvas lod2 was a line in UV over 'box')
        if best[0] > 0:
            best = min((r for r in res if r[0] >= (1 - LM_MODE_TIE) * best[0]),
                       key=lambda r: (r[2]["packedIslands"], -r[0], LM_SPLIT_MODES.index(r[1])))
        # the next (smaller-gap) scale is tried, as in part 2, when part 2's layout fits nowhere at
        # this one (environment pass dado-uv2, resume: the layout variants may fit where it did not,
        # at a lower density than the smaller gap gives; the choice of scale stays part 2's)
        # (a baked asset keeps the first scale that fits: its fallback, scale 1, fails the bake's gap)
        if best[0] > 0 and (lm_baked(aid) or any(r[2].get("legacyFits") for r in res) or scale == tries[-1]):
            break
    if best[1] != LM_SPLIT_MODES[-1]:
        info, minor = _lightmap_pack_mode(ob, px, exclude_floor, strict_overlap, best[1], scale)
    else:
        info, minor = best[2], best[3]
    info = dict(info)
    info["splitMode"] = best[1]
    info["densityByMode"] = {r[1]: r[0] for r in res}
    if scale is not None and lm_baked(aid):
        info["gapBelowBakeNeed"] = True
    elif scale is not None:
        info["unbakedLayoutScale"] = scale
        _LM_SCALE[ob.name] = scale
    print(f"[lm] {ob.name}: px {px} density {info['packDensity_px_per_m']} bound {info.get('densityBound_px_per_m')} "
          f"gapsEst {info.get('densityEstimateWithGaps_px_per_m')} clusters {info.get('ownClusters')} ownAreaMin {info.get('ownAreaMin_m2')} islands {info['packedIslands']} borrowing {info['borrowingFaces']} gap {info['gapPx']} mode {best[1]}")
    return info, minor


def _lightmap_pack_mode(ob, px, exclude_floor=False, strict_overlap=True, split="none", scale=None):
    """TEXCOORD_1 for a baked lightmap of px x px texels, built for few, connected islands:
      1. every welded connected part is cut into one disc along the edges that are NOT in a
         minimum spanning tree of its faces (weights = dihedral angle, so flat neighbours stay
         joined; folds above 91 deg are always cut), then unfolded (angle-based); a part whose
         unfolding overlaps itself falls back to smart projection (66 deg);
      2. islands are scaled to one common texel density (true metres), turned into their
         minimum bounding box and shelf-packed at the largest density that fits, with
         LM_GAP_PX texels between islands and LM_EDGE_PX to the border;
      3. islands too small for about 3 x 3 texels of their own at this resolution, or beyond the
         number the padding allows, are not packed: each of their faces shares the texels of ONE
         packed island, and there only of the triangles facing the same way (LM_BORROW_DEG),
         within LM_BORROW_M of all its corners and on the same side of any surface (see the
         LM_BORROW_* constants); every texel it can then read must have its centre on a packed
         face of the same facing. An island with a face that has no such island is packed after
         all, and the choice is re-run.
         Up to environment pass dado-uv2 each corner took the UV of the nearest point on ANY
         packed face, so one borrowing face could span islands of other facings in UV (D169:
         the east-wall dado shared 681 texels with sky-facing window heads).
    Environment pass dado-uv2, part 2: faces are clustered by facing (LM_CLUSTER_DEG); with
    split 'box' or 'all' a part is also cut along the borders between clusters, and islands of one
    cluster are packed LM_GAP_SAME_PX apart, others LM_GAP_PX (see the constants).
    With exclude_floor the shell's floor faces are left out and get the planar floor-atlas
    coordinates. scale: baked texels per layout texel (None: lm_bake_scale). Returns (info, set of
    polygon indices that borrow texels)."""
    refine = split.endswith("+refine")
    split = split.split("+")[0]
    import numpy as np
    from mathutils.bvhtree import BVHTree
    from mathutils.interpolate import poly_3d_calc
    me = ob.data
    floor = {p.index for p in me.polygons if exclude_floor and is_floor_face(ob, p)}
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    comp_of = {}
    comps = []
    for f in bm.faces:
        if f.index in floor or f.index in comp_of:
            continue
        cid = len(comps)
        stack, members = [f], []
        comp_of[f.index] = cid
        while stack:
            g = stack.pop()
            members.append(g.index)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in floor and h.index not in comp_of:
                        comp_of[h.index] = cid
                        stack.append(h)
        comps.append(members)
    # facing clusters (largest faces seed them; a degenerate face joins a neighbour's cluster)
    cos_c = math.cos(math.radians(LM_CLUSTER_DEG))
    axes, clus = [], {}
    for f in sorted((f for f in bm.faces if f.index not in floor), key=lambda f: (-f.calc_area(), f.index)):
        n_ = f.normal
        if n_.length < 0.5:
            continue
        bi, bd = None, cos_c
        for ci, a_ in enumerate(axes):
            d_ = a_.dot(n_)
            if d_ >= bd:
                bi, bd = ci, d_
        if bi is None:
            axes.append(n_.copy())
            bi = len(axes) - 1
        clus[f.index] = bi
    for _ in range(len(bm.faces)):
        left = [f for f in bm.faces if f.index not in floor and f.index not in clus]
        if not left:
            break
        for f in left:
            nb = [h.index for e in f.edges for h in e.link_faces if h.index in clus]
            if nb:
                clus[f.index] = clus[min(nb)]
    for f in bm.faces:
        if f.index not in floor and f.index not in clus:
            axes.append(Vector((0.0, 0.0, 0.0)))
            clus[f.index] = len(axes) - 1
    split_part = {}
    for c in comps:
        cut = split == "all" or (split == "box" and len({clus[i] for i in c}) <= LM_SPLIT_MAX_CLUSTERS)
        for i in c:
            split_part[i] = cut
    parent = {f.index: f.index for f in bm.faces}
    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    edges = []
    for e in bm.edges:
        e.seam = False
        lf = [f for f in e.link_faces if f.index not in floor]
        if len(lf) != 2:
            e.seam = True
            continue
        if split_part.get(lf[0].index) and clus[lf[0].index] != clus[lf[1].index]:
            e.seam = True
            continue
        edges.append((e.calc_face_angle(math.pi), e, lf[0].index, lf[1].index))
    edges.sort(key=lambda t: t[0])
    for ang, e, a, b in edges:
        ra, rb = find(a), find(b)
        if ra == rb or ang > math.radians(91):
            e.seam = True
        else:
            parent[ra] = rb
    area3 = np.array([f.calc_area() for f in bm.faces])
    bm.to_mesh(me)
    bm.free()
    _select_only(ob)
    me.uv_layers.active = me.uv_layers["Lightmap"]
    def run(op, faces):
        for p in me.polygons:
            p.select = p.index in faces
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_mode(type="FACE")
        op()
        bpy.ops.object.mode_set(mode="OBJECT")
    body = {i for c in comps for i in c}
    run(lambda: bpy.ops.uv.unwrap(method="ANGLE_BASED", fill_holes=True, correct_aspect=True, margin=0.0), body)
    def read_uv():
        a = np.zeros(len(me.loops) * 2)
        me.uv_layers["Lightmap"].data.foreach_get("uv", a)
        return a.reshape(-1, 2)
    uv = read_uv()
    bad = set()
    fold_bad = set()
    for c in comps:
        tris, tri_face = [], []
        for i in c:
            lis = list(me.polygons[i].loop_indices)
            for j in range(1, len(lis) - 1):
                tris.append((uv[lis[0]], uv[lis[j]], uv[lis[j + 1]]))
                tri_face.append(i)
        if not tris:
            continue
        allp = np.array([q for t in tris for q in t])
        lo = allp.min(0)
        sz = max(np.ptp(allp[:, 0]), np.ptp(allp[:, 1])) or 1.0
        res = 160
        cnt = _rasterize([tuple(tuple((q - lo) / sz * (res - 1)) for q in t) for t in tris], res)
        if (cnt > 1).sum() > 0.01 * max((cnt > 0).sum(), 1):
            bad.update(c)
            continue
        # environment pass dado-uv2: the tolerated overlap (up to 1 % of the part's samples) must not
        # be between faces more than 30 deg apart (on the canvas folds faces 37 deg apart shared texels)
        if strict_overlap and (cnt > 1).any():
            own = np.full((res, res), -1, np.int64)
            for t_, fi in zip(tris, tri_face):
                m = _rasterize([tuple(tuple((q - lo) / sz * (res - 1)) for q in t_)], res) > 0
                prev = np.unique(own[m & (own >= 0)])
                # (LM_FOLD_STRICT_DEG, 28: polygon normals here, triangle normals in the check, whose
                # limit is 30; mach.chassis.side_press shared a texel between faces 30.2 deg apart)
                if any(me.polygons[int(f)].normal.dot(me.polygons[fi].normal) < math.cos(math.radians(LM_FOLD_STRICT_DEG)) for f in prev):
                    bad.update(c)
                    fold_bad.update(c)
                    break
                own[m & (own < 0)] = fi
    if bad:
        run(lambda: bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0, area_weight=0.0, correct_aspect=True, scale_to_bounds=False), bad)
        uv = read_uv()
    islands = _uv_islands(me, sorted(body), uv)

    def cut_sparse(isl):
        """A one-cluster island that fills less than LM_FILL_MIN of its minimum bounding box (a ring,
        an L) is cut in two across its length at the median face, recursively (environment pass
        dado-uv2, part 2: the pieces are packed next to each other in the cluster's block)."""
        if len(isl) < 2 or len({clus[i] for i in isl}) != 1:
            return [isl]
        lis_ = [li for i in isl for li in me.polygons[i].loop_indices]
        pts = uv[lis_] - uv[lis_].mean(0)
        a_uv = 0.0
        for i in isl:
            l = list(me.polygons[i].loop_indices)
            for j in range(1, len(l) - 1):
                p0, p1, p2 = uv[l[0]], uv[l[j]], uv[l[j + 1]]
                a_uv += abs((p1[0] - p0[0]) * (p2[1] - p0[1]) - (p2[0] - p0[0]) * (p1[1] - p0[1])) / 2
        ang = _min_bbox_rotation(pts)
        R = np.array([[math.cos(ang), math.sin(ang)], [-math.sin(ang), math.cos(ang)]])
        q = pts @ R
        w, h = np.ptp(q[:, 0]), np.ptp(q[:, 1])
        if w * h <= 1e-18 or a_uv >= LM_FILL_MIN * w * h:
            return [isl]
        ax = 0 if w >= h else 1
        cen = {i: float(np.mean([(uv[li] - uv[lis_].mean(0)) @ R[:, ax] for li in me.polygons[i].loop_indices])) for i in isl}
        srt = sorted(isl, key=lambda i: (cen[i], i))
        m = len(srt) // 2
        return cut_sparse(srt[:m]) + cut_sparse(srt[m:])

    islands = [p_ for isl in islands for p_ in cut_sparse(isl)]

    def derive(islands):
        """Per island: facing-group tag, world key (rows of _pack_grouped), area; the area order."""
        tag_of, key_of = [], []
        for k, isl in enumerate(islands):
            cs = {clus[i] for i in isl}
            tag_of.append(next(iter(cs)) if len(cs) == 1 else -(k + 1))
            a_ = axes[tag_of[k]] if tag_of[k] >= 0 else Vector((0.0, 0.0, 1.0))
            u_ = a_.orthogonal().normalized() if a_.length > 0.5 else Vector((1.0, 0.0, 0.0))
            v_ = a_.cross(u_).normalized() if a_.length > 0.5 else Vector((0.0, 1.0, 0.0))
            ar_ = sum(area3[i] for i in isl) or 1.0
            c_ = sum((me.polygons[i].center * area3[i] for i in isl), Vector()) / ar_
            key_of.append((round(c_.dot(v_), 1), round(c_.dot(u_), 3)))
        ia3 = [float(sum(area3[i] for i in isl)) for isl in islands]
        return tag_of, key_of, ia3, sorted(range(len(islands)), key=lambda k: -ia3[k])

    tag_of, key_of, ia3, order = derive(islands)
    uv0 = uv.copy()   # unfolded UVs (metres up to scale); shape() reads these, never the packed ones
    total = sum(ia3) or 1.0
    bake_scale = lm_bake_scale(ob.name.rsplit("_lod", 1)[0], px) if scale is None else scale
    # LM_GAP_PX baked texels, and never less than what lightmap_check requires in layout texels
    # (LM_PAD_PX baked texels free around every island: 2 x that + 3 geometric, as 8 = 2 x 2 + 4
    # at bake scale 1 minus the one texel lightmap_check's conservative raster adds on each side)
    gap = max(math.ceil(LM_GAP_PX / bake_scale - 1e-9), 2 * math.ceil(LM_PAD_PX / bake_scale - 1e-9) + 3)
    edge = max(math.ceil(LM_EDGE_PX / bake_scale - 1e-9), math.ceil(LM_PAD_PX / bake_scale - 1e-9) + 2)
    gap_small = 2 * math.ceil(LM_PAD_PX / bake_scale - 1e-9) + 3   # what lightmap_check requires (LM_GAP_SMALL_SIDE_PX)
    inst_atlas = ob.name.rsplit("_lod", 1)[0] in LM_TEXELS and scale is None
    shape_of = {}

    def shape(k):
        """Island k in metres, turned into its minimum bounding box, lying flat (w >= h)."""
        if k in shape_of:
            return shape_of[k]
        lis = np.array([li for i in islands[k] for li in me.polygons[i].loop_indices])
        pts = uv0[lis]
        a_uv = 0.0
        for i in islands[k]:
            l = list(me.polygons[i].loop_indices)
            for j in range(1, len(l) - 1):
                p0, p1, p2 = uv0[l[0]], uv0[l[j]], uv0[l[j + 1]]
                a_uv += abs((p1[0] - p0[0]) * (p2[1] - p0[1]) - (p2[0] - p0[0]) * (p1[1] - p0[1])) / 2
        sc = math.sqrt(ia3[k] / a_uv) if a_uv > 1e-14 else 1.0
        q = (pts - pts.mean(0)) * sc
        ang = _min_bbox_rotation(q)
        c, s_ = math.cos(ang), math.sin(ang)
        q = q @ np.array([[c, s_], [-s_, c]])
        q -= q.min(0)
        w, h = np.ptp(q[:, 0]), np.ptp(q[:, 1])
        if h > w:
            q = q[:, ::-1].copy()
            w, h = h, w
        shape_of[k] = (lis, q, max(w, 1e-6), max(h, 1e-6))
        return shape_of[k]

    U = px - 2 * edge
    # light pass 35c: the least short side of an island of the shop instance atlas (layout texels)
    min_thick = LM_MIN_THICK_PX / bake_scale if inst_atlas else 0.0
    gap_same = LM_GAP_SAME_INST_PX / bake_scale if inst_atlas and ob.name.rsplit("_lod", 1)[0] in LM_GAP_SAME_INST_ASSETS else LM_GAP_SAME_PX   # light pass 35d
    sq = []   # length factor per kept island of the last pack() (1 = true metres)
    legacy_fit = [False]   # whether part 2's layout alone fitted at any density in the last pack()

    def pack(keep):
        shapes = [shape(k) for k in keep]
        tg = [tag_of[k] for k in keep]
        ky = [key_of[k] for k in keep]
        # an island longer than the atlas at density t is laid out shorter along its length (down to
        # LM_SQUEEZE_MIN of its length; environment pass dado-uv2, part 2): a single 125 m strip of
        # the shell would otherwise cap the density of the whole atlas at U / 125 m
        hi0 = U / max(max(s_[2] for s_ in shapes) * LM_SQUEEZE_MIN, 1e-6)
        # environment pass dado-uv2, resume: the density is searched (bisection) once per layout
        # variant and the densest kept: first part 2's layout exactly (square blocks, LM_GAP_PX), then
        # the small-block gap with square blocks, full-width bands and narrow columns, each searched
        # only above the best density so far (feasibility is not monotone in t, so one search over
        # all variants together can end lower than part 2's)
        lo_best, best = 0.0, None
        for vi, var in enumerate(LM_PACK_VARIANTS):
            lo_t, hi_t, found = lo_best, hi0, None
            for _ in range(30 if vi == 0 else 16):
                t = (lo_t + hi_t) / 2
                pos = _pack_grouped([(min(s_[2] * t, U), max(s_[3] * t, min_thick)) for s_ in shapes], tg, ky, U, gap_same, gap,
                                    gap_small if var[1] else None, LM_GAP_SMALL_SIDE_PX / bake_scale, strategy=var[0], legacy=vi == 0)
                if pos is None:
                    hi_t = t
                else:
                    lo_t, found = t, pos
            if found is not None and lo_t > lo_best:
                lo_best, best = lo_t, found
            if vi == 0:
                legacy_fit[:] = [lo_best > 0]
        lo_t = lo_best
        # environment pass dado-uv2, resume: a shop instance-atlas layout spans [edge, px - edge] on its
        # longer side (world/test/uv2Layout.test.ts, D036 item 5a, checks this to 0.5 texel). With the
        # small-block gap a large block at the border starts (gap - gap_small) / 2 inside it, so the
        # layout is moved to 0 and scaled up uniformly (positions and density; gaps grow, never shrink)
        # to fill U. Not when an island is squeezed (it already spans U).
        if best is not None and inst_atlas and all(s_[2] * lo_t <= U for s_ in shapes):
            ext = [(x, y, x + s_[2] * lo_t, y + max(s_[3] * lo_t, min_thick)) for (x, y), s_ in zip(best, shapes)]
            ax, ay = min(e[0] for e in ext), min(e[1] for e in ext)
            span = max(max(e[2] for e in ext) - ax, max(e[3] for e in ext) - ay)
            f_ = U / span if span > 1e-9 else 1.0
            if f_ > 1.0:
                best = [((x - ax) * f_, (y - ay) * f_) for x, y in best]
                lo_t *= f_
        sq[:] = [min(1.0, U / max(s_[2] * lo_t, 1e-12)) for s_ in shapes]
        return lo_t, best

    # borrowing candidates (environment pass dado-uv2): for every face, the OTHER islands it may
    # share texels with. In each, the face reads only the triangles facing within LM_BORROW_DEG of
    # it (its 'region' there); every corner must lie within LM_BORROW_M of the point it reads, and
    # nothing may lie in between (same side of any wall). Sorted by distance, then region area.
    me.calc_loop_triangles()
    isl_of = {i: k for k, isl in enumerate(islands) for i in isl}
    ltris = [(lt.polygon_index, tuple(lt.vertices), tuple(lt.loops)) for lt in me.loop_triangles]
    vco = [v.co.copy() for v in me.vertices]
    bvh_geo = BVHTree.FromPolygons(vco, [list(t[1]) for t in ltris], epsilon=0.0)
    tri_n = []
    for pi, vs, _ in ltris:
        nn = (vco[vs[1]] - vco[vs[0]]).cross(vco[vs[2]] - vco[vs[0]])
        tri_n.append(nn.normalized() if nn.length > 1e-12 else me.polygons[pi].normal.copy())
    tris_of_isl = {}
    for ti, (pi, _, _) in enumerate(ltris):
        if pi in body:
            tris_of_isl.setdefault(isl_of[pi], []).append(ti)
    cos_b = math.cos(math.radians(LM_BORROW_DEG))
    stats = {"facingNear": set(), "inReach": set(), "visible": set()}
    region_cache = {}

    def region(k, n):
        """Triangles of island k facing within LM_BORROW_DEG of n, with a BVH over them."""
        tl = tuple(ti for ti in tris_of_isl.get(k, ()) if tri_n[ti].dot(n) >= cos_b)
        if tl not in region_cache:
            region_cache[tl] = (BVHTree.FromPolygons(vco, [list(ltris[ti][1]) for ti in tl], epsilon=0.0) if tl else None,
                                sum(((vco[ltris[ti][1][1]] - vco[ltris[ti][1][0]]).cross(vco[ltris[ti][1][2]] - vco[ltris[ti][1][0]])).length / 2 for ti in tl))
        return tl, region_cache[tl][0], region_cache[tl][1]

    def shifts(c0, n):
        """In-plane shifts of the read point c0 (plane normal n), nearest first: none, then 8
        directions x LM_BORROW_SHIFT_M steps."""
        u = n.orthogonal().normalized()
        v = n.cross(u).normalized()
        out = [Vector((0.0, 0.0, 0.0))]
        for s_ in LM_BORROW_SHIFT_M:
            for k_ in range(8):
                ang = k_ * math.pi / 4
                out.append((u * math.cos(ang) + v * math.sin(ang)) * s_)
        return out

    def compute_cand():
        cand = {}
        for i in body:
            p = me.polygons[i]
            corners = [vco[v] for v in p.vertices]
            ctr = p.center.copy()
            rad = max((c - ctr).length for c in corners) + LM_BORROW_M
            near = set()
            for loc, nrm, ti, dist in bvh_geo.find_nearest_range(ctr, rad):
                if ti is None:
                    continue
                pj = ltris[ti][0]
                if pj in body and isl_of[pj] != isl_of[i] and tri_n[ti].dot(p.normal) >= cos_b:
                    near.add(isl_of[pj])
            found = []
            for k in sorted(near):
                tl, bvh_r, area_r = region(k, p.normal)
                if bvh_r is None:
                    continue
                stats["facingNear"].add(i)
                # the face reads the region at its corners' nearest points, all shifted by dv when the
                # spot right behind/beside it is hidden (a strip on a wall reads the wall beside it, not
                # the wall under it); every corner stays within LM_BORROW_M of where it reads
                c0, n0, _, _ = bvh_r.find_nearest(ctr)
                for dv in shifts(c0, n0):
                    hit0 = bvh_r.find_nearest(c0 + dv)
                    q0 = hit0[0]
                    dv = q0 - c0
                    mp = [bvh_r.find_nearest(q + dv)[0] for q in corners]
                    dmax = max((q - m).length for q, m in zip(corners, mp))
                    if dmax > LM_BORROW_M:
                        continue
                    stats["inReach"].add(i)
                    o = ctr + p.normal * LM_BORROW_EPS_M
                    ray = q0 + tri_n[tl[hit0[2]]] * LM_BORROW_EPS_M - o
                    if ray.length > 1e-6 and bvh_geo.ray_cast(o, ray.normalized(), ray.length - 1e-6)[2] is not None:
                        continue
                    found.append((round(dmax, 6), -area_r, k, dv.copy()))
                    break
            cand[i] = sorted(found, key=lambda e: e[:3])
            if cand[i]:
                stats["visible"].add(i)
        return cand

    cand = compute_cand()
    # upper bound of the density under the rule (environment pass dado-uv2, resume; reported only,
    # never used to choose). compute_cand is run once more with every face its own island, so for
    # each face it lists the OTHER faces it may borrow from under the rule, whatever the cut (the
    # final texel test is left out, which only allows more). In every connected group of that
    # relation at least one face has texels of its own, so the own area is at least the sum of each
    # group's smallest face, and no layout of U x U texels gets more than U / sqrt(that) per metre
    # (gaps, edges and packing waste only lower it). Cached per object (geometry is the same for
    # every cut).
    if ob.name not in _LM_BOUND and len(body) > LM_BOUND_MAX_FACES:
        _LM_BOUND[ob.name] = (0.0, None, [])   # not computed (cost): bound reported as None
    if ob.name not in _LM_BOUND:
        saved = (isl_of, tris_of_isl, {k_: set(v_) for k_, v_ in stats.items()})
        isl_of = {i: i for i in body}
        tris_of_isl = {}
        for ti, (pi, _, _) in enumerate(ltris):
            if pi in body:
                tris_of_isl.setdefault(pi, []).append(ti)
        region_cache.clear()
        fcand = compute_cand()
        isl_of, tris_of_isl = saved[0], saved[1]
        for k_, v_ in saved[2].items():
            stats[k_].clear()
            stats[k_].update(v_)
        region_cache.clear()
        ub_parent = {i: i for i in body}
        def ub_find(a):
            while ub_parent[a] != a:
                ub_parent[a] = ub_parent[ub_parent[a]]
                a = ub_parent[a]
            return a
        for i in body:
            for _, _, j, _ in fcand[i]:
                ub_parent[ub_find(i)] = ub_find(j)
        ub_min = {}
        for i in body:
            r_ = ub_find(i)
            ub_min[r_] = min(ub_min.get(r_, float("inf")), float(area3[i]))
        # the same with borrowing kept inside one facing cluster: own area per cluster (an estimate,
        # not a strict bound: a face may borrow from a face of a neighbouring cluster within 15 deg)
        cl_parent = {i: i for i in body}
        def cl_find(a):
            while cl_parent[a] != a:
                cl_parent[a] = cl_parent[cl_parent[a]]
                a = cl_parent[a]
            return a
        for i in body:
            for _, _, j, _ in fcand[i]:
                if clus.get(i) == clus.get(j):
                    cl_parent[cl_find(i)] = cl_find(j)
        cl_min = {}
        for i in body:
            r_ = cl_find(i)
            cl_min[r_] = min(cl_min.get(r_, float("inf")), float(area3[i]))
        per_cl = {}
        for r_, a_ in cl_min.items():
            per_cl[clus.get(r_)] = per_cl.get(clus.get(r_), 0.0) + a_
        _LM_BOUND[ob.name] = (sum(ub_min.values()), sum(1 for i in body if not fcand[i]), sorted(per_cl.values(), reverse=True))
    own_area_min, faces_never_borrow, own_per_cluster = _LM_BOUND[ob.name]
    # density at which one square block per cluster (own area per cluster), each with the full gap
    # around it, just fills the (U + gap)^2 container: sum (sqrt(a_c) t + gap)^2 = (U + gap)^2
    lo_b, hi_b = 0.0, U / math.sqrt(max(own_area_min, 1e-9))
    for _ in range(40):
        mid = (lo_b + hi_b) / 2
        if sum((math.sqrt(a_) * mid + gap) ** 2 for a_ in own_per_cluster) <= (U + gap) ** 2:
            lo_b = mid
        else:
            hi_b = mid
    bound_gaps = round(lo_b, 2) if own_per_cluster else None
    if refine:
        # environment pass dado-uv2, part 2: an island is gated by its worst face (one face that
        # cannot borrow kept the whole island); cut it into the faces that cannot borrow and those
        # that may (connected pieces of its unfolding, which stays valid), and search again
        new = []
        for isl in islands:
            fb = [i for i in isl if cand[i]]
            fn = [i for i in isl if not cand[i]]
            new += (_uv_islands(me, fn, uv0) + _uv_islands(me, fb, uv0)) if fb and fn else [isl]
        if len(new) != len(islands):
            islands = new
            tag_of, key_of, ia3, order = derive(islands)
            shape_of.clear()
            region_cache.clear()
            isl_of = {i: k for k, isl in enumerate(islands) for i in isl}
            tris_of_isl = {}
            for ti, (pi, _, _) in enumerate(ltris):
                if pi in body:
                    tris_of_isl.setdefault(isl_of[pi], []).append(ti)
            for v_ in stats.values():
                v_.clear()
            cand = compute_cand()

    def can_borrow(k, ks):
        """Every face of island k has a candidate on a kept island."""
        return all(any(kk in ks for _, _, kk, _ in cand[i]) for i in islands[k])

    def close_keep(keep):
        """Adds, largest first, every island that has a face with no candidate triangle on the kept
        islands (it may not borrow: its light would come from somewhere else)."""
        keep = list(dict.fromkeys(keep))
        while True:
            ks = set(keep)
            far = next((k for k in order if k not in ks and not can_borrow(k, ks)), None)
            if far is None:
                return keep
            keep.append(far)


    def inset_px(ti):
        """Distance in texels from the UV centroid of triangle ti to its nearest edge."""
        P = [uv[li] * px for li in ltris[ti][2]]
        cen = (P[0] + P[1] + P[2]) / 3
        dd = []
        for j in range(3):
            e = P[(j + 1) % 3] - P[j]
            ln = math.hypot(e[0], e[1])
            dd.append(abs(e[0] * (cen[1] - P[j][1]) - e[1] * (cen[0] - P[j][0])) / ln if ln > 1e-12 else 0.0)
        return min(dd)

    def owners():
        """Texel owner (loop triangle index, -1 none, -2 two owners facing apart) of the packed faces,
        centre-sampled at px x px as world/tools/uv2_facing.ts samples."""
        own = np.full(px * px, -1, np.int64)
        for ti, (pi, vs, ls) in enumerate(ltris):
            if pi not in kept_set:
                continue
            P = np.array([uv[li] for li in ls]) * px
            x0, x1 = max(int(math.floor(P[:, 0].min())), 0), min(int(math.ceil(P[:, 0].max())), px - 1)
            y0, y1 = max(int(math.floor(P[:, 1].min())), 0), min(int(math.ceil(P[:, 1].max())), px - 1)
            if x1 < x0 or y1 < y0:
                continue
            d = (P[1, 0] - P[0, 0]) * (P[2, 1] - P[0, 1]) - (P[2, 0] - P[0, 0]) * (P[1, 1] - P[0, 1])
            if abs(d) < 1e-12:
                continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            w1 = ((gx - P[0, 0]) * (P[2, 1] - P[0, 1]) - (P[2, 0] - P[0, 0]) * (gy - P[0, 1])) / d
            w2 = ((P[1, 0] - P[0, 0]) * (gy - P[0, 1]) - (gx - P[0, 0]) * (P[1, 1] - P[0, 1])) / d
            m = (w1 >= 0) & (w2 >= 0) & (w1 + w2 <= 1)
            idx = ((gy[m] - 0.5).astype(np.int64) * px + (gx[m] - 0.5).astype(np.int64))
            for k in idx:
                o = own[k]
                if o == -1:
                    own[k] = ti
                elif o >= 0 and tri_n[o].dot(tri_n[ti]) < 0.9999:
                    own[k] = -2
        return own

    def map_onto(i, k, dv):
        """UV of face i's corners on its region in island k: each corner's nearest point (after the
        shift dv), pulled up to LM_BORROW_INSET_PX texels towards the UV centroid of the triangle
        it lands on (to the centroid if that triangle is thinner). Returns the UVs and the record
        lightmap_transfer needs to map a lower-LOD face the same way."""
        tl, bvh_r, _ = region(k, me.polygons[i].normal)
        recs = []
        for ti in tl:
            T = np.array([uv[li] for li in ltris[ti][2]])
            r = inset_px(ti) / px
            recs.append((tuple(vco[v].copy() for v in ltris[ti][1]), T, max(0.0, 1.0 - (LM_BORROW_INSET_PX / px) / r) if r > 1e-12 else 0.0))
        out = []
        for li in me.polygons[i].loop_indices:
            out.append(_region_uv(bvh_r, recs, vco[me.loops[li].vertex_index] + dv))
        return out, (recs, dv.copy())
    def read_texels(q):
        """Every texel face i can read through corner UVs q (any triangulation): centres inside
        their convex hull, the texel under each corner and under the centroid of every corner triple."""
        Q = np.array(q) * px
        out = set()
        for p_ in Q:
            out.add(min(max(int(p_[1]), 0), px - 1) * px + min(max(int(p_[0]), 0), px - 1))
        n_ = len(Q)
        trip = [(0, j, j + 1) for j in range(1, n_ - 1)]
        if n_ <= 6:
            trip = [(a_, b_, c_) for a_ in range(n_) for b_ in range(a_ + 1, n_) for c_ in range(b_ + 1, n_)]
        for a_, b_, c_ in trip:
            cen = (Q[a_] + Q[b_] + Q[c_]) / 3
            out.add(min(max(int(cen[1]), 0), px - 1) * px + min(max(int(cen[0]), 0), px - 1))
            P = Q[[a_, b_, c_]]
            d = (P[1, 0] - P[0, 0]) * (P[2, 1] - P[0, 1]) - (P[2, 0] - P[0, 0]) * (P[1, 1] - P[0, 1])
            if abs(d) < 1e-12:
                continue
            x0, x1 = max(int(math.floor(P[:, 0].min())), 0), min(int(math.ceil(P[:, 0].max())), px - 1)
            y0, y1 = max(int(math.floor(P[:, 1].min())), 0), min(int(math.ceil(P[:, 1].max())), px - 1)
            for ty in range(y0, y1 + 1):
                for tx in range(x0, x1 + 1):
                    cx, cy = tx + 0.5, ty + 0.5
                    w1 = ((cx - P[0, 0]) * (P[2, 1] - P[0, 1]) - (P[2, 0] - P[0, 0]) * (cy - P[0, 1])) / d
                    w2 = ((P[1, 0] - P[0, 0]) * (cy - P[0, 1]) - (cx - P[0, 0]) * (P[1, 1] - P[0, 1])) / d
                    if w1 >= 0 and w2 >= 0 and w1 + w2 <= 1:
                        out.add(ty * px + tx)
        return out

    forced = []
    for _round in range(13):
        # how many islands get their own texels: the count that maximises density x share of the
        # surface lit by its own texels, after adding every island that cannot borrow
        choice = None
        any_legacy = False
        tried = set()
        for n in sorted({1, 2, 3, 4, 6, 8, 12, 16, 24, 32, len(islands)}):
            if n > len(islands):
                continue
            keep = close_keep(list(order[:n]) + forced)
            key = tuple(sorted(keep))
            if key in tried:
                continue
            tried.add(key)
            t, best = pack(keep)
            if best is None:
                continue
            score = t * sum(ia3[k] for k in keep) / total
            any_legacy = any_legacy or legacy_fit[0]
            if choice is None or score > choice[0] * 1.0001:
                choice = (score, t, best, keep, list(sq))
        if choice is None:
            keep = close_keep(list(order[:1]) + forced)
            t, best, sqs = 1e-6, [(0.0, 0.0)] * len(keep), [1.0] * len(keep)
        else:
            _, t, best, keep, sqs = choice
        uv = uv0.copy()
        for k, (x, y), f_ in zip(keep, best, sqs):
            lis, q, w, h = shape(k)
            # light pass 35c: a thin island is stretched across its short side to min_thick (layout texels)
            uv[lis] = (np.array([edge + x, edge + y]) + q * np.array([t * f_, max(t, min_thick / max(h, 1e-9))])) / px
        ks = set(keep)
        kept_faces = sorted(i for k in keep for i in islands[k])
        kept_set = set(kept_faces)
        minor = body - kept_set
        own = owners() if minor else None
        mapped = {}
        new_forced = []
        for i in sorted(minor):
            if isl_of[i] in new_forced:
                continue
            nf = me.polygons[i].normal
            hit = None
            for _, _, kk, dv in cand[i]:
                if kk not in ks:
                    continue
                q, rec = map_onto(i, kk, dv)
                if all(own[k] >= 0 and tri_n[own[k]].dot(nf) >= cos_b for k in read_texels(q)):
                    hit = (q, rec)
                    break
            if hit is None:
                new_forced.append(isl_of[i])
            else:
                mapped[i] = hit
        if not new_forced:
            break
        forced += new_forced
        if _round == 11:
            # not settled in 12 rounds: every island that still has a borrowing face gets texels
            # of its own, and the last round packs them without borrowing
            forced += sorted({isl_of[i] for i in minor})
    else:
        raise RuntimeError(f"{ob.name}: borrowing did not settle in 13 rounds")
    if strict_overlap and fold_bad and t <= 1e-6:
        # the parts re-projected for a fold overlap leave too many islands for px (env.shop.column_mark,
        # a 12-segment ring at 12 texels): keep their unfolding, as before environment pass dado-uv2
        return _lightmap_pack_mode(ob, px, exclude_floor, False, split + ("+refine" if refine else ""), scale)
    tri_uv = {}
    for i in sorted(minor):
        q, rec = mapped[i]
        for li, v in zip(me.polygons[i].loop_indices, q):
            uv[li] = v
        tri_uv[i] = rec
    if floor:
        X0, Y0 = LM_FLOOR["X_ft"][0], LM_FLOOR["Y_ft"][0]
        Wf, Hf = LM_FLOOR["X_ft"][1] - X0, LM_FLOOR["Y_ft"][1] - Y0
        for pi in floor:
            for li in me.polygons[pi].loop_indices:
                co = me.vertices[me.loops[li].vertex_index].co
                uv[li] = ((co.x / FT - X0) / Wf, (co.y / FT - Y0) / Hf)
    me.uv_layers["Lightmap"].data.foreach_set("uv", uv.ravel())
    me.uv_layers.active = me.uv_layers["UVMap"]
    me.uv_layers["UVMap"].active_render = True
    for p in me.polygons:
        p.select = False
    for e in me.edges:
        e.use_seam = False
    ob.select_set(False)
    _LM_BORROWING[ob.name] = tri_uv
    _LM_TAGS[ob.name] = {i: tag_of[k] for k in keep for i in islands[k]}
    return {"parts": len(comps), "unfoldIslands": len(islands), "packedIslands": len(keep), "borrowingFaces": len(minor),
            "facingClusters": len(axes), "taggedIslands": sum(1 for k in keep if tag_of[k] >= 0),
            "bakeScale": round(bake_scale, 3), "gapPx": gap, "edgePx": edge,
            "forcedIslands": len(forced), "facesNoSameFacingNear": len(body) - len(stats["facingNear"]), "facesNoSameFacingInReach": len(body) - len(stats["inReach"]), "facesNoVisibleSameFacing": len(body) - len(stats["visible"]), "smartFallbackFaces": len(bad), "packDensity_px_per_m": round(t, 2),
            "ownAreaMin_m2": round(own_area_min, 4), "facesNeverBorrow": faces_never_borrow, "densityBound_px_per_m": round(U / math.sqrt(own_area_min), 2) if own_area_min > 0 else None,
            "densityEstimateWithGaps_px_per_m": bound_gaps, "ownClusters": len(own_per_cluster),
            "legacyFits": bool(any_legacy)}, minor


# lod0 faces that borrow texels (lightmap_pack 'minor'), by object name, for lightmap_transfer;
# kept here rather than as a custom property so the exported .glb (export_extras) is unchanged
_LM_BORROWING = {}
LM_TRANSFER_NORMAL_DOT = 0.9     # a lower-LOD face follows lod0 faces facing within ~25 deg of it
LM_TRANSFER_MIN_DENSITY = 0.1    # without the borrowing list: under 10 % of the median UV density = borrowing


def lightmap_transfer(src, dst):
    """TEXCOORD_1 of a lower LOD from lod0, so one lightmapST rect serves every LOD of an
    instance (the atlas is baked through lod0's UV).

    Environment pass 10 (D062 item 3): up to pass 9 each face took the lod0 face nearest its
    centre whatever its facing, and mapped its corners through that face's plane. On
    env.wall.bay_4storey the centre of the lod1 pier front (Z 29.5 ft) lies on the back face of
    the lod0 floor band at 29 ft: coplanar with the pier, facing the other way, a borrowing face
    whose UV is a line; the 11 m pier front read one texel. Now:
      - the counterpart is the lod0 face nearest the lower-LOD face's centre among the faces
        whose normal is within LM_TRANSFER_NORMAL_DOT of its normal (any facing only if no face
        faces that way); at equal distance a face with texels of its own wins over a borrowing
        one, then the denser UV;
      - counterpart with texels of its own: each corner takes the UV at the nearest point on the
        faces of the counterpart's UV island that face the same way (a corner beyond the island
        is held at its edge, not extrapolated across the atlas);
      - borrowing counterpart (lightmap_pack 'minor'; by UV density when the list is not known):
        each corner borrows as lightmap_pack does on lod0, the UV at the nearest point on the
        faces with texels of their own.
    Clamped to [0, 1]. World-checked by world/tools/check_lod_uv2.ts (and world/test/lodUV2.test.ts)."""
    import numpy as np
    from mathutils.bvhtree import BVHTree
    from mathutils.interpolate import poly_3d_calc
    s = src.data
    suv = s.uv_layers["Lightmap"].data
    verts = [v.co.copy() for v in s.vertices]
    npoly = len(s.polygons)
    area3 = np.array([p.area for p in s.polygons])
    uva = np.zeros(npoly)
    for p in s.polygons:
        l = list(p.loop_indices)
        a = 0.0
        for j in range(1, len(l) - 1):
            p0, p1, p2 = suv[l[0]].uv, suv[l[j]].uv, suv[l[j + 1]].uv
            a += abs((p1.x - p0.x) * (p2.y - p0.y) - (p2.x - p0.x) * (p1.y - p0.y)) / 2
        uva[p.index] = a
    dens = np.where(area3 > 1e-12, uva / np.maximum(area3, 1e-12), 0.0)
    tri_uv = {}
    region_bvh = {}
    tags = _LM_TAGS.get(src.name, {})   # lod0 facing groups (lightmap_pack)
    if src.name in _LM_BORROWING:
        tri_uv = _LM_BORROWING[src.name]
        borrowing = set(tri_uv)
    else:
        o = sorted(range(npoly), key=lambda i: dens[i])
        cum = np.cumsum([area3[i] for i in o])
        med = dens[o[int(np.searchsorted(cum, cum[-1] / 2))]] if npoly and cum[-1] > 0 else 0.0
        borrowing = {i for i in range(npoly) if dens[i] < LM_TRANSFER_MIN_DENSITY * med}
    own = [i for i in range(npoly) if i not in borrowing]
    if not own:
        own, borrowing = list(range(npoly)), set()
    # UV islands of the faces with texels of their own: sharing an edge with equal UVs on both corners
    parent = {i: i for i in own}

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    edge_owner = {}
    for i in own:
        lis = list(s.polygons[i].loop_indices)
        for k, li in enumerate(lis):
            lj = lis[(k + 1) % len(lis)]
            a, b = s.loops[li].vertex_index, s.loops[lj].vertex_index
            ua, ub = tuple(round(c, 6) for c in suv[li].uv), tuple(round(c, 6) for c in suv[lj].uv)
            key = (min(a, b), max(a, b))
            uvk = (ua, ub) if a < b else (ub, ua)
            if key in edge_owner:
                q, quv = edge_owner[key]
                if quv == uvk:
                    parent[find(i)] = find(q)
            else:
                edge_owner[key] = (i, uvk)
    members = {}
    for i in own:
        members.setdefault(find(i), []).append(i)
    tree_of = lambda fs: BVHTree.FromPolygons(verts, [list(s.polygons[i].vertices) for i in fs], epsilon=0.0)
    all_faces = list(range(npoly))
    bvh_all = tree_of(all_faces)
    bvh_own = (tree_of(own), own)
    cache = {}

    def island_tree(root, n):
        key = (root, tuple(round(c, 3) for c in n))
        if key not in cache:
            fs = [i for i in members[root] if s.polygons[i].normal.dot(n) >= LM_TRANSFER_NORMAL_DOT] or members[root]
            cache[key] = (tree_of(fs), fs)
        return cache[key]

    def counterpart(q, n):
        """The lod0 face for point q of a face with normal n (see the docstring), or None."""
        for r in (0.02, 0.1, 0.5, 2.0, 10.0, 1e4):
            hits = [h for h in bvh_all.find_nearest_range(q, r) if h[2] is not None]
            facing = [h for h in hits if s.polygons[h[2]].normal.dot(n) >= LM_TRANSFER_NORMAL_DOT]
            if facing:
                return min(facing, key=lambda h: (round(h[3], 5), h[2] in borrowing, -dens[h[2]]))[2]
        return bvh_all.find_nearest(q)[2]

    d = dst.data
    duv = d.uv_layers["Lightmap"].data
    for p in d.polygons:
        n = p.normal
        # the counterpart's UV island by a vote of the centre and points three quarters of the way
        # to each corner, so a large lower-LOD face over several lod0 parts follows the part
        # under most of it (ties: the centre's)
        c = p.center
        pts = [c] + [c.lerp(d.vertices[v].co, 0.75) for v in p.vertices]
        votes = {}
        first = None
        lender = None
        for q in pts:
            fi = counterpart(q, n)
            if fi is None:
                continue
            key = "borrow" if fi in borrowing else find(fi)
            if key == "borrow" and lender is None:
                lender = fi
            votes[key] = votes.get(key, 0) + 1
            if first is None:
                first = key
        if first is None:
            continue
        best = max(votes.values())
        if votes[first] == best:
            key = first
        else:
            key = min((k for k, v in votes.items() if v == best and k != "borrow"), default="borrow")
        if key == "borrow" and lender in tri_uv:
            # environment pass dado-uv2: the lod0 borrower's one target triangle, same inset
            recs, dv = tri_uv[lender]
            if lender not in region_bvh:
                region_bvh[lender] = BVHTree.FromPolygons([q for r in recs for q in r[0]], [[3 * j, 3 * j + 1, 3 * j + 2] for j in range(len(recs))], epsilon=0.0)
            for li in p.loop_indices:
                q2 = _region_uv(region_bvh[lender], recs, d.vertices[d.loops[li].vertex_index].co + dv)
                duv[li].uv = (min(max(float(q2[0]), 0.0), 1.0), min(max(float(q2[1]), 0.0), 1.0))
            continue
        tree, fs = bvh_own if key == "borrow" else island_tree(key, n)

        def map_corners(tree, fs):
            out = []
            for li in p.loop_indices:
                co = d.vertices[d.loops[li].vertex_index].co
                loc, nrm, k, dist = tree.find_nearest(co)
                if k is None:
                    out.append(None)
                    continue
                sp = s.polygons[fs[k]]
                w = poly_3d_calc([verts[v] for v in sp.vertices], loc)
                u = sum(wi * suv[lj].uv.x for wi, lj in zip(w, sp.loop_indices))
                v = sum(wi * suv[lj].uv.y for wi, lj in zip(w, sp.loop_indices))
                out.append((min(max(u, 0.0), 1.0), min(max(v, 0.0), 1.0)))
            return out

        q = map_corners(tree, fs)
        # environment pass dado-uv2, part 2: with islands cut per facing cluster a large lower-LOD face
        # over several lod0 pieces is held at the edges of one piece (a line in UV); then its corners
        # take the nearest point on every lod0 face of the same facing group (one block of the atlas)
        # (in that block: same facing); if a triangle of the face is still a sliver in UV, the face is
        # mapped affinely through the island's largest face and shrunk into the island's UV box
        pco = [d.vertices[v].co for v in p.vertices]

        def thin(q):
            if any(c_ is None for c_ in q):
                return False
            for j in range(1, len(q) - 1):
                a3 = (pco[j] - pco[0]).cross(pco[j + 1] - pco[0]).length / 2
                a2 = abs((q[j][0] - q[0][0]) * (q[j + 1][1] - q[0][1]) - (q[j + 1][0] - q[0][0]) * (q[j][1] - q[0][1])) / 2
                if a3 > 1e-12 and a2 < LM_TRANSFER_MIN_DENSITY * dmax * a3:
                    return True
            return False

        # the facing-group search only for a single-facing island (tag >= 0): its UV box lies inside
        # its own facing block. Environment pass dado-uv2, resume: the affine fallback also for an
        # island spanning several clusters (a sagging canvas: the lod2 sheet over its lod0 facets was a
        # line in UV, check_lod_uv2 failed); its box may then hold faces of a neighbouring cluster, the
        # older lower-LOD class (a 'note' of check_uv2_facing), not a degenerate face
        if key != "borrow":
            k0 = max(members[key], key=lambda i: area3[i])
            dmax = max(dens[i] for i in members[key])
            single = bool(tags) and all(tags.get(i, -1) >= 0 and tags.get(i) == tags.get(members[key][0]) for i in members[key])
            if single and thin(q) and tags.get(k0, -1) >= 0:
                grp_fs = [i for i in own if tags.get(i) == tags[k0] and s.polygons[i].normal.dot(n) >= LM_TRANSFER_NORMAL_DOT]
                if grp_fs:
                    q2 = map_corners(tree_of(grp_fs), grp_fs)
                    if all(c_ is not None for c_ in q2):
                        q = q2
            if thin(q):
                # environment pass dado-uv2, resume: the face over several lod0 islands takes the island
                # (of the lod0 faces facing its way within its reach) whose mapping gives it the largest
                # UV area; only if that is still thin, the affine fallback below, in that island's box
                rad_ = max((co - p.center).length for co in pco)
                cands_ = {find(h[2]) for h in bvh_all.find_nearest_range(p.center, rad_ + 0.01)
                          if h[2] is not None and h[2] not in borrowing and s.polygons[h[2]].normal.dot(n) >= LM_TRANSFER_NORMAL_DOT}
                def uv_area(qq):
                    if any(c_ is None for c_ in qq):
                        return -1.0
                    return sum(abs((qq[j][0] - qq[0][0]) * (qq[j + 1][1] - qq[0][1]) - (qq[j + 1][0] - qq[0][0]) * (qq[j][1] - qq[0][1])) / 2 for j in range(1, len(qq) - 1))
                best_ = (uv_area(q), key, q)
                for r_ in sorted(cands_ - {key}):
                    q_ = map_corners(*island_tree(r_, n))
                    a_ = uv_area(q_)
                    if a_ > best_[0]:
                        best_ = (a_, r_, q_)
                if best_[1] != key:
                    key, q = best_[1], best_[2]
                    k0 = max(members[key], key=lambda i: area3[i])
                    dmax = max(dens[i] for i in members[key])
            if thin(q):
                sp = s.polygons[k0]
                A_, B_, C_ = (verts[sp.vertices[j]] for j in range(3))
                ua_, ub_, uc_ = (np.array(suv[sp.loop_indices[j]].uv) for j in range(3))
                e1, e2 = B_ - A_, C_ - A_
                g11, g12, g22 = e1.dot(e1), e1.dot(e2), e2.dot(e2)
                det = g11 * g22 - g12 * g12
                if det > 1e-18:
                    q3 = []
                    for co in pco:
                        r_ = co - A_
                        b1, b2 = r_.dot(e1), r_.dot(e2)
                        x_, y_ = (g22 * b1 - g12 * b2) / det, (g11 * b2 - g12 * b1) / det
                        q3.append(ua_ + x_ * (ub_ - ua_) + y_ * (uc_ - ua_))
                    q3 = np.array(q3)
                    # the box it is shrunk into: the island's, or (environment pass dado-uv2, resume) when
                    # the largest face carries a facing group, the UV box of that group's faces facing this
                    # way (one block of the atlas, same facing): a lod2 flywheel disc over many small lod0
                    # spoke islands was shrunk into one spoke's box (degenerate, check_lod_uv2 failed)
                    box_fs = members[key]
                    if tags.get(k0, -1) >= 0:
                        box_fs = [i for i in own if tags.get(i) == tags[k0] and s.polygons[i].normal.dot(n) >= LM_TRANSFER_NORMAL_DOT] or box_fs
                    iu = np.array([suv[li].uv for i in box_fs for li in s.polygons[i].loop_indices])
                    lo_, hi_ = iu.min(0), iu.max(0)
                    c0_ = (lo_ + hi_) / 2
                    ext = np.abs(q3 - c0_).max(0)
                    f_ = min([1.0] + [((hi_ - lo_) / 2)[a] / ext[a] for a in (0, 1) if ext[a] > 1e-12])
                    q = [tuple(np.clip(c0_ + (v_ - c0_) * f_, 0.0, 1.0)) for v_ in q3]
        for li, c_ in zip(p.loop_indices, q):
            if c_ is not None:
                duv[li].uv = c_


def lightmap_check(ob, px, exclude_floor=False, skip=frozenset()):
    """Measures TEXCOORD_1 at px x px: islands (connected in UV), the smallest padding to another
    island or the border (rasterised; >= LM_PAD_PX required), UV coverage and texel density.
    Floor faces of the shell (planar atlas) are left out."""
    import numpy as np
    me = ob.data
    lm = me.uv_layers["Lightmap"].data
    polys = [p for p in me.polygons if not (exclude_floor and is_floor_face(ob, p)) and p.index not in skip]
    # islands: union-find over faces sharing an edge with equal UVs on both corners
    parent = {p.index: p.index for p in polys}
    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    edge_owner = {}
    for p in polys:
        lis = list(p.loop_indices)
        for k, li in enumerate(lis):
            lj = lis[(k + 1) % len(lis)]
            a, b = me.loops[li].vertex_index, me.loops[lj].vertex_index
            ua, ub = tuple(round(c, 6) for c in lm[li].uv), tuple(round(c, 6) for c in lm[lj].uv)
            key = (min(a, b), max(a, b))
            uvk = (ua, ub) if a < b else (ub, ua)
            if key in edge_owner:
                q, quv = edge_owner[key]
                if quv == uvk:
                    parent[find(p.index)] = find(q)
            else:
                edge_owner[key] = (p.index, uvk)
    isl = {p.index: find(p.index) for p in polys}
    ids = {r: i + 1 for i, r in enumerate(sorted(set(isl.values())))}
    # environment pass dado-uv2, part 2: the UV islands of one packed group (lightmap_pack tag: a
    # facing cluster, >= 0, or one packed island spanning several clusters, < 0, which may fall
    # apart into several UV islands here) are one group; padding and overlap are measured between
    # groups (LM_GAP_SAME_PX within one)
    tags = _LM_TAGS.get(ob.name, {})
    # LM_PAD_PX free texels of every bake that uses this layout (lm_bake_scale)
    need = math.ceil(LM_PAD_PX / _LM_SCALE.get(ob.name, lm_bake_scale(ob.name.rsplit("_lod", 1)[0], px)) - 1e-9)
    gid = {}
    grp = {}
    for r in ids:
        ts = {tags.get(p.index) for p in polys if isl[p.index] == r}
        t1 = next(iter(ts))
        grp[r] = gid.setdefault(t1, 2 * len(ids) + 1 + len(gid)) if len(ts) == 1 and t1 is not None else ids[r]
    grid = np.zeros((px, px), np.int32)
    clash = 0
    area_uv = 0.0
    area_3d = 0.0
    for p in polys:
        tag = grp[isl[p.index]]
        uv = [lm[li].uv.copy() for li in p.loop_indices]
        co = [me.vertices[v].co for v in p.vertices]
        for k in range(1, len(uv) - 1):
            a, b, c = uv[0], uv[k], uv[k + 1]
            area_uv += abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2
            area_3d += (co[k] - co[0]).cross(co[k + 1] - co[0]).length / 2
            xs = [a.x * px, b.x * px, c.x * px]
            ys = [a.y * px, b.y * px, c.y * px]
            x0, x1 = max(int(min(xs)) - 1, 0), min(int(max(xs)) + 2, px)
            y0, y1 = max(int(min(ys)) - 1, 0), min(int(max(ys)) + 2, px)
            if x1 <= x0 or y1 <= y0:
                continue
            gx, gy = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
            # conservative: texel centre within 0.71 texel of the triangle
            def side(p0x, p0y, p1x, p1y):
                ex, ey = p1x - p0x, p1y - p0y
                ln = math.hypot(ex, ey) or 1e-9
                return ((gx - p0x) * ey - (gy - p0y) * ex) / ln
            s0 = side(xs[0], ys[0], xs[1], ys[1])
            s1 = side(xs[1], ys[1], xs[2], ys[2])
            s2 = side(xs[2], ys[2], xs[0], ys[0])
            # side() is negative inside a counter-clockwise triangle; flip for clockwise ones
            if (xs[1] - xs[0]) * (ys[2] - ys[0]) - (xs[2] - xs[0]) * (ys[1] - ys[0]) < 0:
                s0, s1, s2 = -s0, -s1, -s2
            m = (s0 <= 0.71) & (s1 <= 0.71) & (s2 <= 0.71)
            sub = grid[y0:y1, x0:x1]
            other = (sub != 0) & (sub != tag) & m
            clash += int(other.sum())
            sub[m] = tag
    # padding: distance from each island's texels to texels of any other island / the border
    from collections import deque
    min_pad = px
    occ = grid != 0
    if occ.any():
        # multi-source BFS per island is costly; use dilation steps up to 2*pad+2
        lim = 2 * need + 2
        cur = grid.copy()
        for step in range(1, lim + 1):
            nxt = cur.copy()
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                sh = np.zeros_like(cur)
                ys = slice(max(dy, 0), px + min(dy, 0))
                yd = slice(max(-dy, 0), px + min(-dy, 0))
                xs_ = slice(max(dx, 0), px + min(dx, 0))
                xd = slice(max(-dx, 0), px + min(-dx, 0))
                sh[ys, xs_] = cur[yd, xd]
                meet = (nxt != 0) & (sh != 0) & (nxt != sh)
                if meet.any() and min_pad == px:
                    min_pad = step - 1   # two fronts of `step` texels met: gap = 2*step-1 texels
                fill = (nxt == 0) & (sh != 0)
                nxt[fill] = sh[fill]
            cur = nxt
            if min_pad != px:
                break
        ysx, xsx = np.nonzero(occ)
        border = int(min(ysx.min(), xsx.min(), px - 1 - ysx.max(), px - 1 - xsx.max()))
    else:
        border = px
    gap_ok = min_pad >= need or min_pad == px
    density = px * math.sqrt(area_uv / area_3d) if area_3d > 0 else 0.0
    return {"islands": len(ids), "faces": len(polys), "uvCoverage": round(area_uv, 4),
            "texelsPerMetre": round(density, 2), "area_m2": round(area_3d, 2),
            "minPadPx": (None if min_pad == px else int(min_pad)), "borderPx": border,
            "overlapTexels": clash, "padRequiredPx": need, "pass": bool(gap_ok and border >= need and clash == 0)}


# ---- extra primitives -------------------------------------------------------------------
def _frame(p0, p1):
    a = Vector(p1) - Vector(p0)
    L = a.length
    a.normalize()
    ref = Vector((0, 0, 1)) if abs(a.z) < 0.9 else Vector((1, 0, 0))
    s = a.cross(ref).normalized()
    u = s.cross(a).normalized()
    return a, s, u, L


def cyl_axis(mb, p0, p1, r, n, mat, caps=True):
    """Closed cylinder of radius r from p0 to p1 (outward normals)."""
    a, s, u, L = _frame(p0, p1)
    P0, P1 = Vector(p0), Vector(p1)
    ring = lambda c: [c + (s * math.cos(2 * math.pi * k / n) + u * math.sin(2 * math.pi * k / n)) * r for k in range(n)]
    lo, hi = ring(P0), ring(P1)
    for k in range(n):
        j = (k + 1) % n
        mb.face([lo[k], lo[j], hi[j], hi[k]][::-1] if _cw(a, s, u) else [lo[k], lo[j], hi[j], hi[k]], mat)
    if caps:
        mb.face(lo if _cw(a, s, u) else list(reversed(lo)), mat)
        mb.face(list(reversed(hi)) if _cw(a, s, u) else hi, mat)


def _cw(a, s, u):
    # ring runs s -> u; outward normal of side faces is (t x a) with t the ring tangent; for
    # a right-handed (s, u, a) frame the face order lo k, lo j, hi j is outward.
    return s.cross(u).dot(a) < 0


def tube(mb, p0, p1, ro, ri, n, mat, cyl_uv=False):
    """Closed annular tube (pulley rim, band): outer and inner walls and two annulus ends.
    cyl_uv (mach-detail): the two walls get a cylindrical UV0 (u = arc length, v = along the axis, metres) in
    place of the box projection, which seams the walls where their normals pass 45 deg."""
    a, s, u, L = _frame(p0, p1)
    P0, P1 = Vector(p0), Vector(p1)
    flip = _cw(a, s, u)
    ring = lambda c, r: [c + (s * math.cos(2 * math.pi * k / n) + u * math.sin(2 * math.pi * k / n)) * r for k in range(n)]
    o0, o1, i0, i1 = ring(P0, ro), ring(P1, ro), ring(P0, ri), ring(P1, ri)
    for k in range(n):
        j = (k + 1) % n
        uo = ui = None
        if cyl_uv:
            t0, t1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
            uo = [(t0 * ro * FT, 0.0), (t1 * ro * FT, 0.0), (t1 * ro * FT, L * FT), (t0 * ro * FT, L * FT)]
            ui = [(t0 * ri * FT, 0.0), (t1 * ri * FT, 0.0), (t1 * ri * FT, L * FT), (t0 * ri * FT, L * FT)]
        q = [o0[k], o0[j], o1[j], o1[k]]
        mb.face(q[::-1] if flip else q, mat, uv=(uo[::-1] if flip else uo) if uo else None)   # outer wall
        q = [i0[k], i0[j], i1[j], i1[k]]
        mb.face(q if flip else q[::-1], mat, uv=(ui if flip else ui[::-1]) if ui else None)    # inner wall (faces the axis)
        q = [o0[k], i0[k], i0[j], o0[j]]
        mb.face(q[::-1] if flip else q, mat)                       # end at p0
        q = [o1[k], o1[j], i1[j], i1[k]]
        mb.face(q[::-1] if flip else q, mat)                       # end at p1


# ---- asset geometry (local frames documented per asset) ---------------------------------
def column(lod):
    """env.shop.column: origin at the base centre on the floor. Slender round pipe column to
    the girder top, base and cap plates, knee braces to the girder underside on both sides
    along local X (the instance turns X onto the girder direction)."""
    mb = MB()
    r = COL_D / 2
    n = {0: 12, 1: 8, 2: 4}[lod]
    # light cleanse 52 (D224 ruling 3, re-rules D076 K1 from unmatched views only: S147 p.11, S001
    # p.419 lower): light paint, soiled; was mat.env.steel_dark (dark, read on R108 and R112)
    S = "mat.env.steel_roof_light"
    if lod < 2:
        mb.box(-0.6, 0.6, -0.6, 0.6, 0, 0.06, S, skip=("-z",))
        mb.box(-0.45, 0.45, -0.45, 0.45, G_UNDER - 0.06, G_UNDER, S)
        mb.cyl(0, 0, 0.06, G_UNDER - 0.06, r, n, S)
    else:
        mb.box(-r, r, -r, r, 0, G_UNDER, S, skip=("-z",))
    # knee braces: from the column face at G_UNDER - leg to the girder underside at leg
    if lod < 2:
        w = BRACE_SEC
        for sg in (-1, 1):
            p0 = (sg * r, 0, G_UNDER - BRACE_LEG)
            p1 = (sg * BRACE_LEG, 0, G_UNDER - 0.02)
            mb.beam(p0, p1, w, w * (1.0 if lod == 0 else 0.8), S, up=(0, 1, 0))
    return mb


def column_mark(lod):
    """env.shop.column_mark: white painted band on a column at eye level; closed thin ring
    just outside the column. The sectional label is per instance (Instance.label); glyphs are
    for the materials agent (UV0 wraps U around the column, V up the band)."""
    mb = MB()
    n = {0: 12, 1: 8, 2: 4}[lod]
    tube(mb, (0, 0, MARK_Z0), (0, 0, MARK_Z0 + MARK_H), COL_D / 2 + 0.03, COL_D / 2 + 0.005, n, "mat.env.paint_white")
    return mb


def girder(lod):
    """env.shop.girder.20ft: 20-ft girder segment between two columns, I-section, centred on
    local Y = 0, local X along the girder, underside at G_UNDER. Sockets for line-shaft drop
    hangers at 5 and 15 ft."""
    mb = MB()
    L = PITCH
    S = "mat.env.steel_roof_light"   # materials pass 4: girders are roof steel (light paint, D076)
    tf = 0.06
    hf = G_FLANGE / 2
    if lod == 2:
        mb.box(0, L, -hf, hf, G_UNDER, G_TOP, S)
        return mb
    mb.box(0, L, -hf, hf, G_UNDER, G_UNDER + tf, S)                 # bottom flange
    mb.box(0, L, -hf, hf, G_TOP - tf, G_TOP, S)                     # top flange
    mb.box(0, L, -0.03, 0.03, G_UNDER + tf, G_TOP - tf, S)          # web
    if lod == 0:
        for x in (0.4, L / 2, L - 0.4):                             # stiffeners
            for sg in (-1, 1):
                mb.box(x - 0.03, x + 0.03, sg * 0.03, sg * (hf - 0.01), G_UNDER + tf, G_TOP - tf, S)
    return mb


def girder_sockets():
    return [("hanger_a", (5.0, 0, G_UNDER)), ("hanger_b", (15.0, 0, G_UNDER))]


def glazing_line(z):
    """Y of the glazed face at height z (tile frame)."""
    return RIDGE_Y + (RIDGE_Z - z) / math.tan(math.radians(GLAZE_DEG))


def sawtooth_tile(lod):
    """env.shop.sawtooth_tile: one tooth, 20 ft along the ridge (local X) by 20 ft across
    (local Y). Origin at the corner on the floor (Z = 0); valley beam and gutter on Y = 0,
    ridge at Y = RIDGE_Y, glazed face falling to the next valley at Y = 20. Glazing faces
    local +Y: plant north with rotZ 0, plant east with rotZ -90 (south-east block)."""
    mb = MB()
    W = PITCH
    deck_t = 0.3
    D = "mat.env.deck_paint"
    # materials pass 4 (D076 item 2): valley beam, gutter, ridge, curb, tooth frames and purlins are
    # roof steel (light paint, S); the glazing sash bars and transoms stay dark paint (K)
    S = "mat.env.steel_roof_light"
    K = "mat.env.steel_dark"
    # valley beam (bears on the girders at the columns) and gutter
    vb0 = G_TOP
    vb1 = VALLEY - 0.45
    mb.box(0, W, -0.25, 0.25, vb0, vb1, S)
    mb.box(0, W, -0.7, 0.7, vb1, VALLEY + 0.05, S, top="mat.env.roofing")
    # opaque back slope: plank deck + roofing
    y0, z0 = 0.7, VALLEY
    y1, z1 = RIDGE_Y, RIDGE_Z
    prof = [(y0, z0), (y1, z1), (y1, z1 + deck_t), (y0, z0 + deck_t)]
    mb.prism_x(prof, 0, W, [D, D, "mat.env.roofing", D])
    # ridge member, glazing curb and glass
    mb.box(0, W, RIDGE_Y - 0.2, RIDGE_Y + 0.2, RIDGE_Z - 0.4, RIDGE_Z + deck_t, S, top="mat.env.roofing")
    zt, zb = RIDGE_Z - 0.4, VALLEY + 0.6
    gt, gb = glazing_line(zt), glazing_line(zb)
    mb.box(0, W, gb - 0.12, PITCH - 0.7, VALLEY + 0.05, zb, S, top="mat.env.roofing")  # curb
    mb.face([(0, gb, zb), (W, gb, zb), (W, gt, zt), (0, gt, zt)], "mat.env.glass_wired")
    nrm = Vector((0, math.sin(math.radians(GLAZE_DEG)), math.cos(math.radians(GLAZE_DEG))))
    off = -nrm * 0.1
    top = Vector((0, gt, zt)) + off
    bot = Vector((0, gb, zb)) + off
    if lod > 0:
        sawtooth_tile_far(mb, lod, W, nrm, gb, zb, gt, zt, S, K)
    else:
        # lod0: sash bars (T-bars at the pane width) and transoms (lod1 and lod2: sawtooth_tile_far)
        nm = int(round(W / PANE_W))
        for k in range(nm):
            x = k * W / nm
            mb.beam(bot + Vector((x, 0, 0)), top + Vector((x, 0, 0)), 0.1, 0.15, K, up=tuple(nrm))
        slope = (top - bot).length
        nt = max(1, int(round(slope / PANE_H)))
        for k in range(1, nt):
            p = bot + (top - bot) * (k / nt)
            mb.beam(p, p + Vector((W, 0, 0)), 0.08, 0.12, K, up=tuple(nrm))
        # tooth frames (dressing_se.json dimensions.sawtoothFrame): 6-in I rafter under the deck,
        # 5-in I glazing post, double-angle bottom chord at the valley line and a Warren web of
        # light angles between chord and rafter (the lattice of R108); every FRAME_STEP along the
        # ridge
        xs = [k * FRAME_STEP for k in range(int(round(W / FRAME_STEP)))]
        zc = VALLEY - 0.15                                   # bottom chord centre line
        yr0, yr1 = 0.3, RIDGE_Y                              # rafter ends
        zr = lambda y: VALLEY - 0.1 + (RIDGE_Z - 0.2 - (VALLEY - 0.1)) * (y - yr0) / (yr1 - yr0) - FR_RAFTER_D / 2
        for x in xs:
            ibeam(mb, (x, yr0, VALLEY - 0.1 - FR_RAFTER_D / 2), (x, yr1, RIDGE_Z - 0.2 - FR_RAFTER_D / 2), FR_RAFTER_F, FR_RAFTER_D, S, lod)
            ibeam(mb, Vector((x, gb, zb)) - nrm * 0.25, Vector((x, gt, zt)) - nrm * 0.25, FR_POST_F, FR_POST_D, S, lod, up=tuple(nrm))
            mb.beam((x, 0.6, zc), (x, gb - 0.2, zc), FR_CHORD, FR_CHORD, S)
            if lod == 0:
                # Warren web: panel points on the chord and on the rafter underside
                n = 4
                ya = [0.6 + (gb - 0.8) * k / n for k in range(n + 1)]
                for k in range(n):
                    lo_y = ya[k] if k % 2 == 0 else ya[k + 1]
                    hi_y = ya[k + 1] if k % 2 == 0 else ya[k]
                    hy = min(max(hi_y, yr0 + 0.5), yr1 - 0.5)
                    mb.beam((x, lo_y, zc + FR_CHORD / 2), (x, hy, zr(hy) - FR_RAFTER_D / 2), FR_WEB, FR_WEB, S)
        # purlins: channels under the deck, evenly between the eave and the ridge
        if lod == 0:
            np_ = FR_PURLINS
            for k in range(1, np_ + 1):
                t = k / (np_ + 1)
                y = y0 + (y1 - y0) * t
                z = z0 + (z1 - z0) * t
                mb.box(0, W, y - FR_PURLIN_F / 2, y + FR_PURLIN_F / 2, z - FR_PURLIN_D, z - 0.01, S)
    return mb


# Sash and frame of the sawtooth tile at lod1 and lod2 (environment pass sawtooth-lod,
# docs/research/env_sawtooth_lod.md). Seen along the ridge, the glazing is a grazing strip, and
# lod0's 12 sash bars per tile (fins 0.15 ft deep every 20 in), its transoms and the posts and
# bottom chords of its two frames hide it. Up to this pass lod1 kept every 4th bar and one frame
# and lod2 no member at all, so both drew glazing where lod0 is opaque (light pass 37: 332 px at
# R004). Now lod1 has lod0's members at lod0's positions and sections (bars, transoms, both frames'
# rafter, post, bottom chord and Warren web; the purlins, which hide only deck, are left out), and
# lod2 thins sash and frame by 2 with every section doubled in both directions (no rafter; it
# hides only deck): a comb of fins of
# depth d every s hides min(1, d/s * cot(grazing angle)) + w/s of the glass, which depends only on
# d/s and w/s, so the open fraction at every view angle stays lod0's (1 / 2 of the members, 2x the
# section). Sash members have no end faces at either LOD (their ends sit in the curb and the ridge
# member); lod0 is unchanged.
FAR_THIN = {1: 1, 2: 2}


def sawtooth_tile_far(mb, lod, W, nrm, gb, zb, gt, zt, S, K):
    kk = FAR_THIN[lod]
    # sash bars: lod0's 0.1 x 0.15 ft section with its inner face 0.025 ft behind the glass
    nm = int(round(W / PANE_W))
    bw, bd, gap = 0.1 * kk, 0.15 * kk, 0.1 - 0.15 / 2
    off = -nrm * (gap + bd / 2)
    top = Vector((0, gt, zt)) + off
    bot = Vector((0, gb, zb)) + off
    for k in range(0, nm, kk):
        x = k * W / nm
        mb.beam(bot + Vector((x, 0, 0)), top + Vector((x, 0, 0)), bw, bd, K, up=tuple(nrm), caps=False)
    # transoms: lod0's 0.08 x 0.12 ft section, same 0.04 ft gap behind the glass, on lod0's
    # transom lines (every kk-th), so build_env.lightmap_transfer maps each onto a lod0 transom
    # (a lod2 transom between two lod0 ones took a line in UV: check_lod_uv2 failed)
    nt0 = max(1, int(round((Vector((0, gt, zt)) - Vector((0, gb, zb))).length / PANE_H)))
    tw, td = 0.08 * kk, 0.12 * kk
    offt = -nrm * ((0.1 - 0.12 / 2) + td / 2)
    tb, tt = Vector((0, gb, zb)) + offt, Vector((0, gt, zt)) + offt
    for k in range(kk, nt0, kk):
        p = tb + (tt - tb) * (k / nt0)
        mb.beam(p, p + Vector((W, 0, 0)), tw, td, K, up=tuple(nrm), caps=False)
    # frames: lod1 at lod0's positions (every FRAME_STEP), plain boxes of the I-section envelope;
    # lod2 one frame per tile, post, bottom chord and web at twice the section, no rafter
    nf = int(round(W / FRAME_STEP))
    xs = [k * FRAME_STEP for k in range(0, nf, kk)]
    zc = VALLEY - 0.15
    yr0, yr1 = 0.3, RIDGE_Y
    zr = lambda y: VALLEY - 0.1 + (RIDGE_Z - 0.2 - (VALLEY - 0.1)) * (y - yr0) / (yr1 - yr0) - FR_RAFTER_D / 2
    for x in xs:
        if lod == 1:
            mb.beam((x, yr0, VALLEY - 0.1 - FR_RAFTER_D / 2), (x, yr1, RIDGE_Z - 0.2 - FR_RAFTER_D / 2), FR_RAFTER_F, FR_RAFTER_D, S)
        # the post's glass-side face and the chord's top face stay where lod0 has them
        po = 0.25 - FR_POST_D / 2 + kk * FR_POST_D / 2
        mb.beam(Vector((x, gb, zb)) - nrm * po, Vector((x, gt, zt)) - nrm * po, kk * FR_POST_F, kk * FR_POST_D, S, up=tuple(nrm))
        zck = zc + FR_CHORD / 2 - kk * FR_CHORD / 2
        mb.beam((x, 0.6, zck), (x, gb - 0.2, zck), kk * FR_CHORD, kk * FR_CHORD, S)
        # Warren web at lod0's panel points (its last diagonal rises from the chord end just inside
        # the glazing foot, so it is in the sight line of the glazing strip seen along the ridge)
        n = 4
        ya = [0.6 + (gb - 0.8) * k / n for k in range(n + 1)]
        for k in range(n):
            lo_y = ya[k] if k % 2 == 0 else ya[k + 1]
            hi_y = ya[k + 1] if k % 2 == 0 else ya[k]
            hy = min(max(hi_y, yr0 + 0.5), yr1 - 0.5)
            mb.beam((x, lo_y, zc + FR_CHORD / 2), (x, hy, zr(hy) - FR_RAFTER_D / 2), kk * FR_WEB, kk * FR_WEB, S, caps=lod == 1)


def ibeam(mb, p0, p1, flange, depth, mat, lod, up=(0, 0, 1)):
    """I-section member from p0 to p1 (flanges across `up`); a plain box at lod1."""
    if lod > 0:
        mb.beam(p0, p1, flange, depth, mat, up=up)
        return
    a, s, u, L = _frame(p0, p1)
    upv = Vector(up)
    if abs(a.dot(upv)) > 0.99:
        upv = u
    s = a.cross(upv).normalized()
    u = s.cross(a).normalized()
    tf = max(depth * 0.09, 0.03)
    P0 = Vector(p0)
    P1 = Vector(p1)
    for sg in (-1, 1):  # flanges
        off = u * sg * (depth / 2 - tf / 2)
        mb.beam(P0 + off, P1 + off, flange, tf, mat, up=tuple(u))
    mb.beam(P0, P1, 0.03, depth - 2 * tf, mat, up=tuple(u))  # web


def lamp_pendant(lod):
    """env.shop.lamp_pendant: enamelled dome reflector on a drop cord. Origin on the floor
    below the lamp; dome bottom (rim) at LAMP_BOTTOM; cord up to a short hanger bar at
    VALLEY - 0.5 (clipped to the roof steel)."""
    mb = MB()
    n = {0: 16, 1: 8, 2: 4}[lod]
    R = LAMP_D / 2
    zr = LAMP_BOTTOM
    h = 0.45
    if lod == 2:
        # beyond the lod2 distance (45 m on high) the 1/2-in cord is sub-pixel: closed dome
        # silhouette only (square pyramid frustum, 4 sides), no cord or hanger
        E = "mat.env.enamel_dome"
        lo = [(R * math.cos(math.pi / 4 + k * math.pi / 2), R * math.sin(math.pi / 4 + k * math.pi / 2), zr) for k in range(4)]
        hi = [(0.12 * math.cos(math.pi / 4 + k * math.pi / 2), 0.12 * math.sin(math.pi / 4 + k * math.pi / 2), zr + h) for k in range(4)]
        for k in range(4):
            j = (k + 1) % 4
            mb.face([lo[k], lo[j], hi[j], hi[k]], E)
        mb.face(list(reversed(lo)), E)
        mb.face(hi, E)
        return mb
    # dome: closed shell (outer cone-ish cap + inner surface + rim)
    prof = [(R, 0.0), (R * 0.75, h * 0.55), (R * 0.3, h * 0.9), (0.08, h)] if lod < 2 else [(R, 0.0), (0.08, h)]
    th = 0.03
    rings_o = [[(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), zr + z) for k in range(n)] for r, z in prof]
    rings_i = [[(max(r - th, 0.04) * math.cos(2 * math.pi * k / n), max(r - th, 0.04) * math.sin(2 * math.pi * k / n), zr + z - th) for k in range(n)] for r, z in prof]
    E = "mat.env.enamel_dome"
    for a in range(len(prof) - 1):
        for k in range(n):
            j = (k + 1) % n
            mb.face([rings_o[a][k], rings_o[a][j], rings_o[a + 1][j], rings_o[a + 1][k]], E)
            mb.face([rings_i[a][k], rings_i[a + 1][k], rings_i[a + 1][j], rings_i[a][j]], E)
    for k in range(n):  # rim and top closure
        j = (k + 1) % n
        mb.face([rings_o[0][k], rings_i[0][k], rings_i[0][j], rings_o[0][j]], E)
    mb.face(list(reversed(rings_i[-1])), E)
    mb.face(rings_o[-1], E)
    if lod < 2:
        mb.cyl(0, 0, zr + 0.05, zr + 0.3, 0.12, 6 if lod == 0 else 4, "mat.env.lamp_glass")  # lamp
    ztop = VALLEY - 0.5
    mb.box(-0.02, 0.02, -0.02, 0.02, zr + h, ztop, "mat.env.cord")
    if lod < 2:
        mb.box(-1.0, 1.0, -0.05, 0.05, ztop, ztop + 0.1, "mat.env.steel_dark")
    return mb


def hung_sheet(mb, lod, w, z0, z1, yo, mat, seed, inset=0.0, back=False, strap_top=None):
    """Canvas sheet in the plane local Y = yo from x = inset to w - inset, straight top edge
    at z1 on a batten, lower edge about z0 with vertical folds that grow towards the hem and an
    uneven hem (pass 6: R003 shows vertical folds and a sagging lower edge, R001 a straight top
    edge). Batten on bent straps from the girder bottom flange (local Y 0, G_UNDER), or, with
    strap_top (env pass 8: sheets hung across the bay under a N-S valley beam), on straps up to
    that height."""
    top = G_UNDER if strap_top is None else strap_top
    nx, nz = {0: (max(8, int(w)), 5), 1: (max(4, int(w / 2.5)), 2), 2: (1, 1)}[lod]
    x0, x1 = inset, w - inset
    rnd = lambda k: math.sin(seed * 12.9898 + k * 78.233) * 0.5 + 0.5    # deterministic 0..1
    def pt(i, j):
        t = j / nz
        x = x0 + (x1 - x0) * i / nx
        if lod == 2:
            return (x, yo, z1 - (z1 - z0) * t)
        fold = 0.22 * math.sin(i * math.pi * 0.9 + seed) * t ** 0.7 * (0.6 + 0.4 * rnd(i))
        hem = (0.25 * rnd(i + 31) - 0.12) * t if 0 < i < nx else 0.0     # uneven hem
        sag = 0.12 * math.sin(math.pi * i / nx) * t
        return (x, yo + fold, z1 - (z1 - z0) * t + sag - hem)
    for i in range(nx):
        for j in range(nz):
            q = [pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), pt(i, j)]
            mb.face(q, mat)    # normal towards local -Y (the line side); single-sided slots show it from there
            if back:           # single-sided stand-in slot: a back face 0.02 ft behind, facing +Y
                mb.face([(p[0], p[1] + 0.02, p[2]) for p in q[::-1]], mat)
    if lod < 2:
        S = "mat.env.steel_dark"
        mb.box(x0, x1, yo - 0.04, yo + 0.04, z1 - 0.05, z1 + 0.05, S)  # batten
        for x in (x0 + 1.0, (x0 + x1) / 2, x1 - 1.0):   # bent-strap brackets from the girder flange
            ya, yb = (0.0, yo + 0.04) if yo >= 0 else (yo - 0.04, 0.0)
            mb.box(x - 0.05, x + 0.05, ya, yb, top - 0.05, top, S)
            mb.box(x - 0.05, x + 0.05, yo - 0.04, yo + 0.04, z1 + 0.05, top - 0.05, S)
    return mb


def tarpaulin(lod):
    """env.shop.tarpaulin: canvas sheet hung from a girder on a batten, 20 ft along local X,
    1.75 ft towards local +Y. Pass 6 (R001, R003; plant.json tarpaulins): straight top edge at
    TARP_TOP 8.5 ft, lower edge about TARP_BOTTOM 5.75 ft, a gap of about 0.6 ft at each end so
    neighbouring sheets meet at the column with a joint (R003: gap on the column). Open sheet:
    double-sided material (world_scene.md §12)."""
    return hung_sheet(MB(), lod, TARP_W, TARP_BOTTOM, TARP_TOP, TARP_OFF, "mat.env.canvas", 1.0, inset=0.3)


def tarpaulin_band(lod):
    """env.shop.tarpaulin_band (environment pass 11, D067 item 2): R001's upper-left hanging as the
    plate shows it, a shallow pale band rather than a tall sheet. Two sheets side by side in the
    sheet plane local Y TARP_OFF (1.75 ft north of the girder line), each with its own straight top
    edge on a batten (straps up to the girder flange) and its own lower edge: plant.json
    tarpaulins.extents.A.band.sheets (sheet 1 lower 4.85 / top 6.3 ft, sheet 2 lower 5.8 / top
    6.7 ft), local X from the band's placement point extents.A.X[0] (the column line X 542.538).
    Same canvas, fold and hem model as the other sheets (hung_sheet); a separate fold seed each."""
    mb = MB()
    for k, (x0, x1, z0, z1) in enumerate(TARP_BAND):
        hung_sheet(mb, lod, x1 + x0, z0, z1, TARP_OFF, "mat.env.canvas", 4.0 + k, inset=x0)  # spans x0..x1
    return mb


def hanging_dark(lod):
    """env.shop.hanging_dark (pass 6, finding F1; dressing_se.json hangingDark): dark canvas
    sheet HD_W ft along local X hung 1.75 ft towards local -Y (south of the girder line) from
    HD_TOP 8.5 ft down to about HD_BOT 4 ft, on a batten and straps from the girder flange.
    Placed by dressing placements on the north girder row of the magneto line, X 553 east (R108).
    Pass 7: on mat.env.canvas_dark (light pass 6 added the slot; double-sided, so the back face
    of the single-sided stand-in is gone)."""
    return hung_sheet(MB(), lod, HD_W, HD_BOT, HD_TOP, -HD_OFF, "mat.env.canvas_dark", 2.0, inset=0.05)


VALLEY_Z = 13.0   # valley beam underside, ft (plant.json shop: valley 13 ft)


def screen_canvas(lod):
    """env.shop.screen_canvas.20ft (environment pass 8 as env.shop.screen_dark.20ft; pass 9 in
    canvas): canvas screen 20 ft along local X in the plane local Y 0, straight top edge at 9.75 ft,
    lower edge about 6.5 ft (above the heads of the men at the line), on straps up to the N-S valley
    beam (13 ft). Hung across the line bay (rotZ 90) under the valley line X 542.38. Heights from the
    R108 plate: the dark field's top edge and the bright dashed line on it run to the N-S vanishing
    point, so they lie in a N-S plane; with the camera solve (matched_cameras_slice1.md 7.2) a plane
    at X 543 puts the top edge at 9.7 ft. Lower edge: estimate (low). Pass 9 (D031 item 3): material
    mat.env.canvas (the tarpaulins' canvas) instead of mat.env.canvas_dark: measured against R108,
    roof zone 0.65 -> 1.05 (plate 1.14) and the field under it (y 0.16-0.30) 0.55 -> 0.81 (plate
    0.94); R001 does not see the screen (0.04 % of its pixels, top 1.6 % of rows).
    Light cleanse 50 (D223, audit B7): that R108 measurement is withdrawn as a basis. The material
    stays mat.env.canvas because it is the only canvas slot whose tone is now plate-free (meanY from
    S329/S330, rebake_queue/light-cleanse50_materials.patch); mat.env.canvas_dark carries an R108
    tone (audit T12) and is not used. The screen's presence and height remain low-confidence G
    evidence (D067 r2) for the environment builder."""
    return hung_sheet(MB(), lod, 20.0, 6.5, 9.75, 0.0, "mat.env.canvas", 3.0, inset=0.6, strap_top=VALLEY_Z)


def panel_pale(lod):
    """env.shop.panel_pale.7ft (environment pass 8, R004 dress.panel01): pale canvas panel 6.8 ft
    along local X in the plane local Y 0, top 8.5 ft, lower edge about 5.75 ft (the pale sheets of
    plant.json tarpaulins), on straps up to the N-S valley beam (13 ft). Width from the plate's
    extent, 2-10 deg south of the R004 axis at the valley line X 562.38 (estimate, low; it may be a
    board)."""
    return hung_sheet(MB(), lod, 6.8, TARP_BOTTOM, TARP_TOP, 0.0, "mat.env.canvas", 4.0, inset=0.0, strap_top=VALLEY_Z)


def pipe_hung(lod):
    """env.shop.pipe_hung.20ft (pass 6; dressing_se.json pipeHung, R004): three parallel runs
    (2, 1, 1 in) at PH_Z 7.75 ft, 1.75 ft towards local -Y off the girder line (clear of the 36-in
    pulleys on the girder row's shaft), on rod hangers every PH_STEP from the girder bottom flange
    with a cross bar under the runs; coupling collars every 10 ft. Painted light (R004)."""
    mb = MB()
    P = "mat.mach.painted_pipe"
    L = PITCH
    n = {0: 8, 1: 6, 2: 4}[lod]
    ys = [-PH_OFF + (k - (len(PH_R) - 1) / 2) * PH_GAP for k in range(len(PH_R))]
    for y, r in zip(ys, PH_R):
        cyl_axis(mb, (0, y, PH_Z), (L, y, PH_Z), r, n, P, caps=lod < 2)
        if lod == 0:
            for x in (PH_STEP / 2, PH_STEP * 1.5):
                cyl_axis(mb, (x - 0.1, y, PH_Z), (x + 0.1, y, PH_Z), r + 0.025, n, P)
    if lod < 2:
        S = "mat.env.steel_dark"
        y0, y1 = min(ys) - 0.12, max(ys) + 0.12
        zb = PH_Z - max(PH_R) - 0.03
        for x in [PH_STEP * (k + 0.25) for k in range(int(L / PH_STEP))]:
            mb.box(x - 0.04, x + 0.04, y0, y1, zb - 0.05, zb, S)                  # cross bar
            for yr in (y0 + 0.03, y1 - 0.03):
                mb.box(x - 0.02, x + 0.02, yr - 0.02, yr + 0.02, zb, G_UNDER, S)  # rods
            mb.box(x - 0.05, x + 0.05, y0, 0.0, G_UNDER - 0.04, G_UNDER, S)       # strap on the flange
    return mb


# ---- line shafting (class mach) -----------------------------------------------------------
def line_shaft(lod):
    """mach.shafting.line_shaft.20ft: 20-ft line-shaft segment along local X at SHAFT_Z,
    centred on local Y = 0, with two drop hangers (at 5 and 15 ft) from the girder underside
    and a flange coupling at its west end. Origin on the floor below the west end."""
    mb = MB()
    L = PITCH
    n = {0: 8, 1: 6, 2: 4}[lod]
    cyl_axis(mb, (0, 0, SHAFT_Z), (L, 0, SHAFT_Z), SHAFT_R, n, "mat.mach.steel_shaft", caps=lod < 2)
    if lod < 2:
        I = "mat.mach.iron_cast"
        for x in (L * 0.25, L * 0.75):
            mb.box(x - 0.35, x + 0.35, -0.25, 0.25, G_UNDER - 0.08, G_UNDER, I)      # base plate
            for sg in (-1, 1):                                                    # yoke legs
                mb.beam((x, sg * 0.18, G_UNDER - 0.08), (x, sg * 0.12, SHAFT_Z + 0.25), 0.12, 0.08, I, up=(1, 0, 0))
            mb.box(x - 0.25, x + 0.25, -0.17, 0.17, SHAFT_Z - 0.22, SHAFT_Z + 0.25, I)  # bearing box
        if lod == 0:
            cyl_axis(mb, (-0.12, 0, SHAFT_Z), (0.12, 0, SHAFT_Z), 0.35, 10, I)          # coupling
    return mb


def pulley(lod, d_in):
    """mach.shafting.pulley.d<NN>: split cast-iron spoked pulley, axis along local X at
    SHAFT_Z; origin on the floor below the pulley centre."""
    mb = MB()
    R = d_in / 24.0
    face = 0.35 if d_in <= 24 else 0.45
    # mach-detail (QA round 19: "overhead belt pulleys read as polygons", W04, W06, W10, R004): rim sides 20 / 12 -> 32 /
    # 20 at lod0 / lod1 (env sets draw lod0 to 18 m and lod1 to 45 m on the high tier, the background layer lod1 up),
    # shaded smooth (SMOOTH_PULLEY_ASSETS), cylindrical UV0 on the rim. lod2 (beyond 45 m) unchanged.
    n = {0: 32, 1: 20, 2: 8}[lod]
    I = "mat.mach.iron_cast"
    c = Vector((0, 0, SHAFT_Z))
    if lod == 2:
        cyl_axis(mb, c - Vector((face / 2, 0, 0)), c + Vector((face / 2, 0, 0)), R, n, I)
        return mb
    tube(mb, c - Vector((face / 2, 0, 0)), c + Vector((face / 2, 0, 0)), R, R - 0.06, n, I, cyl_uv=True)  # rim
    cyl_axis(mb, c - Vector((0.2, 0, 0)), c + Vector((0.2, 0, 0)), 0.2, 8 if lod == 0 else 6, I)  # hub
    ns = 6 if lod == 0 else 4
    for k in range(ns):
        a = 2 * math.pi * k / ns + 0.3
        dvec = Vector((0, math.cos(a), math.sin(a)))
        mb.beam(c + dvec * 0.18, c + dvec * (R - 0.05), 0.12, 0.07, I, up=(1, 0, 0))
    return mb


def belt_drop(lod):
    """mach.shafting.belt_drop: open flat leather belt from a 24-in line-shaft pulley (at the
    origin's axis, SHAFT_Z) down to a 12-in machine pulley 3.5 ft above the floor, offset
    1.5 ft towards local +Y. Placeholder for the machine drive (machinery builder)."""
    mb = MB()
    R1, R2 = 1.0, 0.5
    zb = 3.5
    yb = 1.5
    t = 0.02
    B = "mat.mach.belt_leather"
    top_c = Vector((0, 0, SHAFT_Z))
    bot_c = Vector((0, yb, zb))
    for sg in (-1, 1):  # the two strands, tangent left and right
        p0 = top_c + Vector((0, sg * R1, 0))
        p1 = bot_c + Vector((0, sg * R2, 0))
        mb.beam(p0, p1, BELT_W, t, B, up=(0, 1, 0))
    if lod < 2:
        # wrap over the top pulley (half ring of flat segments)
        n = 6 if lod == 0 else 3
        for k in range(n):
            a0, a1 = math.pi * k / n, math.pi * (k + 1) / n
            q0 = top_c + Vector((0, math.cos(a0) * (R1 + t), math.sin(a0) * (R1 + t)))
            q1 = top_c + Vector((0, math.cos(a1) * (R1 + t), math.sin(a1) * (R1 + t)))
            mb.beam(q0, q1, BELT_W, t, B, up=(0, 0, 1))
        cyl_axis(mb, bot_c - Vector((0.15, 0, 0)), bot_c + Vector((0.15, 0, 0)), R2, 10 if lod == 0 else 6, "mat.mach.iron_cast")
    return mb


def spoked_pulley(mb, c, R, face, lod, n0=14, spokes=4, mat="mat.mach.iron_cast"):
    """Spoked pulley with axis along local X centred at c (closed parts)."""
    # mach-detail: lod0 / lod1 sides max(24, n0) / max(12, n0 // 2) (were n0 / max(8, n0 // 2): 14 / 8 for the 14-in
    # line-shaft pulleys and the countershafts' tight-and-loose pair), shaded smooth, cylindrical UV0 on the rim
    n = {0: max(24, n0), 1: max(12, n0 // 2), 2: 6}[lod]
    if lod == 2:
        cyl_axis(mb, c - Vector((face / 2, 0, 0)), c + Vector((face / 2, 0, 0)), R, n, mat)
        return
    tube(mb, c - Vector((face / 2, 0, 0)), c + Vector((face / 2, 0, 0)), R, R - 0.04, n, mat, cyl_uv=True)
    hub = min(0.15, R * 0.35)
    cyl_axis(mb, c - Vector((0.12, 0, 0)), c + Vector((0.12, 0, 0)), hub, 6, mat)
    if lod == 0:
        for k in range(spokes):
            a = 2 * math.pi * k / spokes + 0.4
            d = Vector((0, math.cos(a), math.sin(a)))
            mb.beam(c + d * (hub - 0.02), c + d * (R - 0.03), 0.07, 0.05, mat, up=(1, 0, 0))


def belt_strands(mb, top_c, r_top, bot_c, r_bot, width, lod, wrap=True):
    """Open flat belt (two strands) between two pulleys with axes along local X; half wrap over
    the upper pulley at lod0/1. Leather, closed thin boxes."""
    B = "mat.mach.belt_leather"
    t = 0.02
    d = bot_c - top_c
    for sg in (-1, 1):
        # tangent points of an open belt, approximately the horizontal extremes of both pulleys
        p0 = top_c + Vector((0, sg * r_top, 0))
        p1 = bot_c + Vector((0, sg * r_bot, 0))
        mb.beam(p0, p1, width, t, B, up=(0, 1, 0) if abs(d.y) < abs(d.z) else (0, 0, 1))
    if wrap and lod < 2:
        n = 5 if lod == 0 else 3
        for k in range(n):
            a0, a1 = math.pi * k / n, math.pi * (k + 1) / n
            q0 = top_c + Vector((0, math.cos(a0) * (r_top + t), math.sin(a0) * (r_top + t)))
            q1 = top_c + Vector((0, math.cos(a1) * (r_top + t), math.sin(a1) * (r_top + t)))
            mb.beam(q0, q1, width, t, B, up=(0, 0, 1))


def pulley_small(lod):
    """mach.shafting.pulley.d14: 14-in spoked pulley on the line shaft (R001's rows of small
    pulleys); axis along local X at SHAFT_Z, origin on the floor below the centre."""
    mb = MB()
    spoked_pulley(mb, Vector((0, 0, SHAFT_Z)), P14_R, P14_FACE, lod, n0=14, spokes=4)
    return mb


def belt_drop_small(lod):
    """mach.shafting.belt_drop.d14: belt from a 14-in line-shaft pulley (origin axis, SHAFT_Z)
    down to an 8-in machine/bench pulley at B14_MZ, B14_OFF towards local +Y (placeholder for the
    driven machine)."""
    mb = MB()
    top_c = Vector((0, 0, SHAFT_Z))
    bot_c = Vector((0, B14_OFF, B14_MZ))
    belt_strands(mb, top_c, P14_R, bot_c, B14_MR, B14_W, lod)
    if lod < 2:
        cyl_axis(mb, bot_c - Vector((0.12, 0, 0)), bot_c + Vector((0.12, 0, 0)), B14_MR, 10 if lod == 0 else 6, "mat.mach.iron_cast")
    return mb


def countershaft(lod):
    """mach.shafting.countershaft: overhead countershaft for one machine tool. Origin on the floor
    below the shaft centre; shaft along local X at CS_Z, hung on two drop hangers from the roof
    framing (CS_TOP); tight-and-loose pulley pair at -X driven by a belt from the line shaft
    CS_DIST towards local -Y (at SHAFT_Z); three-step cone pulley at +X with a belt down to the
    machine (placeholder pulley 1.5 ft above the floor); belt-shifter rod hanging to CS_SHIFT."""
    mb = MB()
    I = "mat.mach.iron_cast"
    S = "mat.mach.steel_shaft"
    D = "mat.env.steel_dark"
    hl = CS_L / 2
    n = {0: 8, 1: 6, 2: 4}[lod]
    cyl_axis(mb, (-hl, 0, CS_Z), (hl, 0, CS_Z), max(CS_R, 0.06), n, S, caps=lod < 2)
    if lod < 2:
        for x in (-hl + 0.4, hl - 0.4):          # drop hangers: rod pair + bearing box
            for sg in (-1, 1):
                mb.beam((x, sg * 0.12, CS_TOP), (x, sg * 0.08, CS_Z + 0.15), 0.07, 0.05, D, up=(1, 0, 0))
            mb.box(x - 0.15, x + 0.15, -0.1, 0.1, CS_Z - 0.12, CS_Z + 0.15, I)
            mb.box(x - 0.3, x + 0.3, -0.18, 0.18, CS_TOP - 0.06, CS_TOP, D)
            # stringer across to the roof frames' bottom chords (frames every ~10 ft along the
            # ridge, so a chord lies within 5.5 ft either side)
            mb.box(x - 0.1, x + 0.1, -5.5, 5.5, CS_TOP, VALLEY - 0.15 - FR_CHORD / 2, D)
    else:
        mb.box(-hl + 0.35, -hl + 0.45, -0.05, 0.05, CS_Z, CS_TOP, D)
        mb.box(hl - 0.45, hl - 0.35, -0.05, 0.05, CS_Z, CS_TOP, D)
    # tight and loose pulleys
    xt = -hl + 1.0
    xc = hl - 1.1
    if lod < 2:
        for dx in (-CS_TL_F / 2 - 0.01, CS_TL_F / 2 + 0.01):
            spoked_pulley(mb, Vector((xt + dx, 0, CS_Z)), CS_TL_R, CS_TL_F, lod, n0=14, spokes=4)
        # cone pulley (three steps)
        for k, r in enumerate(CS_CONE):
            a = xc + (k - 1) * CS_CONE_F
            cyl_axis(mb, (a - CS_CONE_F / 2, 0, CS_Z), (a + CS_CONE_F / 2, 0, CS_Z), r, {0: 12, 1: 8}[lod], I)
    else:   # far: the pulley pair and the cone as one open drum each
        cyl_axis(mb, (xt - CS_TL_F - 0.01, 0, CS_Z), (xt + CS_TL_F + 0.01, 0, CS_Z), CS_TL_R, 5, I, caps=False)
        cyl_axis(mb, (xc - 1.5 * CS_CONE_F, 0, CS_Z), (xc + 1.5 * CS_CONE_F, 0, CS_Z), CS_CONE[1], 5, I, caps=False)
    # belt up to the line shaft (open belt, CS_DIST towards -Y, at the shaft height)
    belt_strands(mb, Vector((xt, -CS_DIST, SHAFT_Z)), 0.5, Vector((xt, 0, CS_Z)), CS_TL_R, 0.25, lod, wrap=False)
    # belt down to the machine (placeholder 8-in pulley at 1.5 ft above the floor, 1 ft towards +Y)
    mz = 4.0
    belt_strands(mb, Vector((xc, 0, CS_Z)), CS_CONE[1], Vector((xc, 1.0, mz)), 0.33, 0.2, lod, wrap=lod == 0)
    if lod < 2:
        cyl_axis(mb, (xc - 0.12, 1.0, mz), (xc + 0.12, 1.0, mz), 0.33, 8, I)
        # belt shifter: fork bar along the shaft and a hanging rod with a handle
        mb.beam((xt - 0.6, 0.45, CS_Z + 0.2), (xt + 0.6, 0.45, CS_Z + 0.2), 0.05, 0.05, D)
        mb.beam((xt + 0.6, 0.45, CS_Z + 0.2), (xt + 0.6, 0.45, CS_SHIFT), 0.04, 0.04, D)
        if lod == 0:
            mb.box(xt + 0.45, xt + 0.75, 0.42, 0.48, CS_SHIFT - 0.04, CS_SHIFT, D)
    return mb


def pipe_run(lod):
    """env.shop.pipe_run.20ft: two pipe runs (3-in and 1 1/4-in, dressing_se.json pipeRun) on the
    girder bottom flange, one each side of the web, 20 ft along local X (same transform as
    env.shop.girder.20ft), with coupling collars and clips every PIPE_CLIP. Painted light (R004)."""
    mb = MB()
    P = "mat.mach.painted_pipe"
    L = PITCH
    hf = G_FLANGE / 2
    runs = [(hf - 0.02 + PIPE_STEAM_R, PIPE_STEAM_R), (-(hf - 0.02 + PIPE_AIR_R), PIPE_AIR_R)]
    n = {0: 8, 1: 6, 2: 4}[lod]
    for y, r in runs:
        z = G_UNDER + 0.06 + r
        cyl_axis(mb, (0, y, z), (L, y, z), r, n, P, caps=lod < 2)
        if lod == 0:
            for x in (PIPE_CLIP / 2, PIPE_CLIP / 2 + PIPE_CLIP):   # couplings
                cyl_axis(mb, (x - 0.12, y, z), (x + 0.12, y, z), r + 0.03, n, P)
            for x in [k * PIPE_CLIP + 1.0 for k in range(int(L / PIPE_CLIP))]:  # clips on the flange
                mb.box(x - 0.05, x + 0.05, min(y, 0) - (r if y < 0 else 0) - 0.02, max(y, 0) + (r if y > 0 else 0) + 0.02, G_UNDER + 0.06 + 2 * r, G_UNDER + 0.08 + 2 * r, "mat.env.steel_dark")
    return mb


def drop_cord(lod):
    """env.shop.drop_cord: electric drop cord from the roof framing (DC_TOP) to DC_BOT with a
    brass key socket and a wire lamp guard (R001, R003). Origin on the floor below the cord."""
    mb = MB()
    C = "mat.env.cord"
    if lod == 2:
        mb.box(-0.02, 0.02, -0.02, 0.02, DC_BOT, DC_TOP, C)
        return mb
    cyl_axis(mb, (0, 0, DC_BOT + 0.3), (0, 0, DC_TOP), 0.02, 4, C)
    cyl_axis(mb, (0, 0, DC_BOT + 0.15), (0, 0, DC_BOT + 0.3), 0.06, 6, "mat.mach.brass")
    cyl_axis(mb, (0, 0, DC_BOT - 0.15), (0, 0, DC_BOT + 0.15), 0.12, 6 if lod == 0 else 4, "mat.env.lamp_glass")
    if lod == 0:
        for k in range(4):  # lamp-guard wires
            a = math.pi * k / 2
            p = (0.15 * math.cos(a), 0.15 * math.sin(a))
            mb.beam((p[0], p[1], DC_BOT - 0.2), (p[0], p[1], DC_BOT + 0.15), 0.02, 0.02, "mat.env.steel_dark")
    mb.box(-0.15, 0.15, -0.05, 0.05, DC_TOP - 0.05, DC_TOP, "mat.env.steel_dark")
    return mb


def pipe_bench(lod):
    """prop.line.pipe_bench_20ft: 20 ft of a pipe-frame line like the 1913 magneto line (R001's
    second line, R002's 'old pipe construction'): two pipe rails at PB_H on pipe legs every
    PB_LEG, cross pipes, and a sheet-steel parts trough on the near side (local -Y) heaped with
    small parts. Origin on the floor at the west end of the line axis; line along local X."""
    mb = MB()
    P = "mat.mach.painted_pipe"
    T = "mat.mach.sheet_steel"
    L = PITCH
    hw = PB_W / 2
    n = {0: 8, 1: 6, 2: 4}[lod]
    if lod == 2:
        mb.box(0, L, -hw, hw, PB_H - 0.15, PB_H + 0.15, P)
        mb.box(0, L, -hw - PB_TW, -hw, PB_TT - PB_TD, PB_TT, T)
        return mb
    for y in (-hw, hw):
        cyl_axis(mb, (0, y, PB_H), (L, y, PB_H), PB_R, n, P)
    nl = int(round(L / PB_LEG))
    for k in range(nl):
        x = k * PB_LEG + PB_LEG / 2
        for y in (-hw, hw):
            cyl_axis(mb, (x, y, 0.02), (x, y, PB_H), PB_R * 0.9, n, P)
            if lod == 0:
                cyl_axis(mb, (x, y, 0.0), (x, y, 0.05), 0.25, 6, P)      # floor flange
        cyl_axis(mb, (x, -hw - PB_TW, PB_TT - PB_TD - 0.05), (x, hw, PB_TT - PB_TD - 0.05), PB_R * 0.8, n, P)  # trough bearer
        if lod == 0:
            cyl_axis(mb, (x, -hw, PB_H - 0.1), (x, hw, PB_H - 0.1), PB_R * 0.8, n, P)  # cross pipe
    # trough: open box (closed thin walls) on the near side
    y0, y1 = -hw - PB_TW, -hw
    zb, zt = PB_TT - PB_TD, PB_TT
    t = 0.04
    mb.box(0, L, y0, y1, zb, zb + t, T)
    mb.box(0, L, y0, y0 + t, zb, zt, T)
    mb.box(0, L, y1 - t, y1, zb, zt, T)
    for x in (0, L - t):
        mb.box(x, x + t, y0, y1, zb, zt, T)
    # heaped parts: an undulating closed slab of bulk parts inside the trough
    nx = 16 if lod == 0 else 6
    hz = lambda i: zt - 0.22 + 0.08 * math.sin(i * 1.7) + 0.05 * math.sin(i * 0.6 + 1.0)
    for i in range(nx):
        xa, xb = L * i / nx + 0.05, L * (i + 1) / nx - 0.05
        mb.box(xa, xb, y0 + t, y1 - t, zb + t, hz(i), "mat.parts_bulk")
    return mb


def coats_on_hook(lod):
    """prop.clothing.coats_on_hook: an iron hook strap around a column with two work coats
    hanging on the local +Y side (R108). Origin = column base centre; the coats hang at CT_HOOK."""
    mb = MB()
    D = "mat.env.steel_dark"
    C = "mat.env.canvas"
    r = COL_D / 2 + 0.03
    if lod < 2:
        tube(mb, (0, 0, CT_HOOK - 0.05), (0, 0, CT_HOOK + 0.05), r + 0.03, r, 8, D)
        mb.box(-0.03, 0.03, r, r + 0.25, CT_HOOK - 0.03, CT_HOOK + 0.03, D)
    # two coats: draped closed bodies (shoulders at the hook, widening to the hem), one in front
    # of the other, slightly turned
    nseg = {0: 6, 1: 3, 2: 1}[lod]
    for k, (dx, dy, rot, s) in enumerate(((0.0, 0.0, 0.0, 1.0), (0.12, 0.18, 0.25, 0.92))):
        top = CT_HOOK - 0.05
        rings = []
        for j in range(nseg + 1):
            t = j / nseg
            z = top - CT_LEN * s * t
            w = CT_W * s * (0.35 + 0.65 * min(1.0, t * 2.5)) / 2
            d = 0.12 + 0.18 * min(1.0, t * 2.0)
            yc = r + 0.25 + d / 2 + dy
            ca, sa = math.cos(rot), math.sin(rot)
            pts = [(-w, -d / 2), (w, -d / 2), (w * 0.9, d / 2), (-w * 0.9, d / 2)]
            rings.append([(dx + px * ca - py * sa, yc + px * sa + py * ca, z) for px, py in pts])
        for j in range(nseg):
            a, b = rings[j], rings[j + 1]
            for i in range(4):
                q = (i + 1) % 4
                mb.face([b[i], b[q], a[q], a[i]], C)
        mb.face(rings[0], C)
        mb.face(list(reversed(rings[-1])), C)
    return mb


def barrel(lod):
    """prop.barrel.parts: wooden stave barrel (dressing_se.json barrel) with iron hoops, open
    top heaped with parts. Origin at the bottom centre."""
    mb = MB()
    W = "mat.mach.oiled_wood"
    n = {0: 14, 1: 8, 2: 6}[lod]
    prof = [(BR_HEAD, 0.0), (BR_BILGE, BR_H / 2), (BR_HEAD, BR_H)] if lod < 2 else [(BR_BILGE * 0.95, 0.0), (BR_BILGE * 0.95, BR_H)]
    if lod == 0:
        prof = [(BR_HEAD, 0.0), ((BR_HEAD + BR_BILGE) / 2 + 0.03, BR_H * 0.22), (BR_BILGE, BR_H / 2), ((BR_HEAD + BR_BILGE) / 2 + 0.03, BR_H * 0.78), (BR_HEAD, BR_H)]
    rings = [[(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z) for k in range(n)] for r, z in prof]
    for a in range(len(rings) - 1):
        for k in range(n):
            j = (k + 1) % n
            mb.face([rings[a][k], rings[a][j], rings[a + 1][j], rings[a + 1][k]], W)
    mb.face(list(reversed(rings[0])), W)
    # contents: a low cone of parts just below the rim
    top = [(BR_HEAD * 0.97 * math.cos(2 * math.pi * k / n), BR_HEAD * 0.97 * math.sin(2 * math.pi * k / n), BR_H - 0.12) for k in range(n)]
    if lod == 2:
        mb.face(rings[-1], W)
    else:
        apex = (0.05, -0.03, BR_H - 0.02)
        for k in range(n):
            j = (k + 1) % n
            mb.face([top[k], top[j], apex], "mat.parts_bulk")
        for k in range(n):   # rim band between the staves and the parts
            j = (k + 1) % n
            mb.face([rings[-1][k], rings[-1][j], top[j], top[k]], W)
    if lod == 0:  # hoops
        for z in (0.12, BR_H * 0.3, BR_H * 0.7, BR_H - 0.12):
            rr = BR_HEAD + (BR_BILGE - BR_HEAD) * math.sin(math.pi * z / BR_H) + 0.015
            tube(mb, (0, 0, z - 0.04), (0, 0, z + 0.04), rr + 0.01, rr - 0.03, n, "mat.env.steel_dark")
    return mb


def crate(lod):
    """prop.crate.parts: nailed board box with cleats (dressing_se.json crate), lid off and parts
    inside. Origin at the bottom centre; long side along local X."""
    mb = MB()
    W = "mat.wood_raw"
    lx, ly, lz = CR_SIZE[0] / 2, CR_SIZE[1] / 2, CR_SIZE[2]
    t = 0.07
    if lod == 2:
        mb.box(-lx, lx, -ly, ly, 0, lz, W)
        return mb
    mb.box(-lx, lx, -ly, ly, 0, t, W)
    mb.box(-lx, lx, -ly, -ly + t, t, lz, W)
    mb.box(-lx, lx, ly - t, ly, t, lz, W)
    mb.box(-lx, -lx + t, -ly + t, ly - t, t, lz, W)
    mb.box(lx - t, lx, -ly + t, ly - t, t, lz, W)
    mb.box(-lx + t, lx - t, -ly + t, ly - t, t, lz - 0.25, "mat.parts_bulk")
    if lod == 0:
        for x in (-lx + 0.25, lx - 0.25):  # cleats
            for y in (-ly - 0.04, ly):
                mb.box(x - 0.15, x + 0.15, y, y + 0.04, 0.05, lz - 0.05, W)
    return mb


def craneway_bay(lod):
    """env.craneway.bay: 20-ft bay of Craneway No. 1. Origin on the floor on the craneway
    axis at the bay's south end; local X across (columns at X = ±28), local Y along [0, 20].
    Roof truss on Y = 0; gable roof with a glazed ridge zone; clerestory sash both sides."""
    mb = MB()
    hw = CW_WIDTH / 2
    L = PITCH
    S = "mat.env.steel_dark"
    for sgn in (-1, 1):
        xc = sgn * hw
        mb.box(xc - 0.6, xc + 0.6, -0.8, 0.8, 0, CW_EAVES, S, skip=("-z",))  # built-up column
        gi = sgn * (hw - 1.4)
        mb.box(min(xc, gi), max(xc, gi), 0, L, CW_RAIL - 2.3, CW_RAIL - 0.3, S)  # runway girder
        if lod < 2:
            mb.box(gi - 0.12 + sgn * 0.6, gi + 0.12 + sgn * 0.6, 0, L, CW_RAIL - 0.3, CW_RAIL, "mat.env.steel_rail")
        # side wall: solid band above the shop roofs, clerestory sash, eave beam
        band_top = CW_RAIL + 1.0
        mb.box(xc - 0.25, xc + 0.25, 0, L, RIDGE_Z, band_top, "mat.env.deck_paint")
        mb.box(xc - 0.4, xc + 0.4, 0, L, CW_EAVES - 1.0, CW_EAVES, "mat.env.steel_roof_light")  # eave beam (pass 4: roof steel)
        gx = xc + sgn * 0.1
        mb.face([(gx, 0.8, band_top), (gx, L - 0.8, band_top), (gx, L - 0.8, CW_EAVES - 1.0), (gx, 0.8, CW_EAVES - 1.0)], "mat.env.glass_window")
        if lod == 0:
            for k in range(1, 9):
                y = 0.8 + k * (L - 1.6) / 9
                mb.box(gx - 0.08, gx + 0.08, y - 0.06, y + 0.06, band_top, CW_EAVES - 1.0, S)
            for k in range(1, 4):
                z = band_top + k * (CW_EAVES - 1.0 - band_top) / 4
                mb.box(gx - 0.08, gx + 0.08, 0.8, L - 0.8, z - 0.06, z + 0.06, S)
    # roof: purlins, ridge member and truss are roof steel (materials pass 4, D076 item 2: light
    # paint); the built-up columns, runway girders and clerestory sash bars above stay steel_dark
    S = "mat.env.steel_roof_light"
    rz = lambda x: CW_EAVES + (CW_RIDGE - CW_EAVES) * (1 - abs(x) / hw)
    xg = hw / 3.0  # glazed zone half-width (R039: about the middle third)
    for sgn in (-1, 1):
        a, b = sgn * hw, sgn * xg
        mb.prism_y([(a, rz(a)), (b, rz(b)), (b, rz(b) + 0.35), (a, rz(a) + 0.35)][:: (1 if sgn < 0 else -1)], 0, L,
                   ["mat.env.deck_paint", "mat.env.deck_paint", "mat.env.roofing", "mat.env.deck_paint"])
        mb.face([(b, 0, rz(b) + 0.2), (b, L, rz(b) + 0.2), (0, L, CW_RIDGE + 0.2), (0, 0, CW_RIDGE + 0.2)][:: (1 if sgn > 0 else -1)], "mat.env.glass_wired")
        if lod == 0:
            for t in (0.33, 0.66):
                x = b * (1 - t)
                mb.box(x - 0.1, x + 0.1, 0, L, rz(x), rz(x) + 0.18, S)
    mb.box(-0.3, 0.3, 0, L, CW_RIDGE - 0.2, CW_RIDGE + 0.5, S)
    # roof truss on Y = 0
    tw = 0.25
    mb.box(-hw, hw, -tw, tw, CW_EAVES - 0.5, CW_EAVES, S)
    for sgn in (-1, 1):
        mb.beam((sgn * hw, 0, CW_EAVES), (0, 0, CW_RIDGE), 0.5, 0.5, S, up=(0, 1, 0))
        if lod < 2:
            for k in (1, 2):
                x = sgn * hw * k / 3
                mb.box(x - 0.12, x + 0.12, -0.15, 0.15, CW_EAVES, rz(x), S)
        if lod == 0:
            for k in (0, 1, 2):
                xa, xb = sgn * hw * k / 3, sgn * hw * (k + 1) / 3
                mb.beam((xa, 0, rz(xa) - 0.3 if k else CW_RIDGE - 0.3), (xb, 0, CW_EAVES), 0.25, 0.25, S, up=(0, 1, 0))
    return mb


def wall_bay(lod, storeys, parapet, pier, sill, sash, depth, pier_mat):
    """Wall bay, 20 ft wide. Local X [0, 20] along the wall, facade plane at Y = 0 facing +Y,
    wall body Y [-1, 0]; building mass behind (interior card and roof slab) for closure.
    Openings centred, one per storey; sash are separate instanced assets."""
    mb = MB()
    W = PITCH
    H = sum(storeys) + parapet
    B = "mat.env.brick"
    ws = [sash] * len(storeys) if isinstance(sash, tuple) else sash
    xo0 = (W - ws[0][0]) / 2
    xo1 = W - xo0
    mb.box(0, xo0, -1.0, 0, 0, H, pier_mat, skip=("-z",))
    mb.box(xo1, W, -1.0, 0, 0, H, pier_mat, skip=("-z",))
    z = 0.0
    prev_top = 0.0
    for h, (sw, sh) in zip(storeys, ws):
        zo0, zo1 = z + sill, z + sill + sh
        mb.box(xo0, xo1, -1.0, 0, prev_top, zo0, B, skip=("-z",) if prev_top == 0 else ())
        if lod == 0:
            mb.box(xo0 - 0.2, xo1 + 0.2, 0, 0.25, zo0 - 0.35, zo0, "mat.env.concrete")  # sill
        prev_top = zo1
        z += h
    mb.box(xo0, xo1, -1.0, 0, prev_top, H, B)
    if lod == 0:
        z = 0.0
        for h in storeys[:-1]:
            z += h
            mb.box(0, W, 0, 0.15, z - 0.6, z + 0.6, "mat.env.concrete")  # floor band
    # mass behind: interior card and roof slab
    mb.face([(0, -depth * 0.4, 0), (W, -depth * 0.4, 0), (W, -depth * 0.4, H), (0, -depth * 0.4, H)], "mat.env.interior_dark")
    mb.box(0, W, -depth, 0, H, H + 0.6, "mat.env.concrete", top="mat.env.roofing")
    return mb


WALL2 = dict(storeys=[16, 14], parapet=3, pier=3, sill=3.5, sash=(14, 10), depth=25, pier_mat="mat.env.brick")
WALL4 = dict(storeys=[16, 13, 13, 13], parapet=4, pier=2, sill=3, sash=[(16, 11.5), (16, 8.5), (16, 8.5), (16, 8.5)], depth=40, pier_mat="mat.env.concrete")


def sash(lod, w, h, cols, rows, glass="mat.env.glass_window"):
    """Steel sash unit w x h ft. Origin at the bottom-left corner of the opening on the facade
    plane; the unit sits 0.4 ft inside (Y = -0.4), glass facing +Y.
    Environment pass 7 (D025 item 3, docs/research/far_hall_evidence.md section 3): `glass` is
    mat.env.interior_dark for the sash units that are only ever placed in faces of OTHER buildings
    seen from the shop (instances.ts: 16x11.5 = ground storey of the John R and Building A faces,
    14x10 = Manchester wing north face and the shop's north walls towards Power House No. 2): by
    the 20 Feb 1914 plan none of them looks outdoors from the shop, so their panes show the dim
    interior behind them, not sky (estimate, confidence low: no photograph shows these faces)."""
    mb = MB()
    S = "mat.env.steel_dark"
    y = -0.4
    fr = 0.2
    mb.face([(0, y, 0), (w, y, 0), (w, y, h), (0, y, h)], glass)
    if glass != "mat.env.glass_window":
        # the dark panes are an opaque single-sided factor material at runtime: give them a back
        # face, because the same unit is placed facing into the shop on some faces and out of it on others
        yb = y - 0.02
        mb.face([(0, yb, h), (w, yb, h), (w, yb, 0), (0, yb, 0)], glass)
    mb.box(0, w, y - 0.08, y + 0.08, 0, fr, S)
    mb.box(0, w, y - 0.08, y + 0.08, h - fr, h, S)
    mb.box(0, fr, y - 0.08, y + 0.08, fr, h - fr, S)
    mb.box(w - fr, w, y - 0.08, y + 0.08, fr, h - fr, S)
    if lod == 0:
        for k in range(1, cols):
            x = k * w / cols
            mb.box(x - 0.04, x + 0.04, y - 0.06, y + 0.06, fr, h - fr, S)
        for k in range(1, rows):
            z = k * h / rows
            mb.box(fr, w - fr, y - 0.06, y + 0.06, z - 0.04, z + 0.04, S)
    else:
        # Environment pass 10 (D062 item 5): lod1 kept every 3rd mullion and every 2nd bar and
        # lod2 none, so seen from R001, R003 and R108 (every sash 63 m or more away: lod2) the
        # panes read without their bars, darker than the lod0 the Blender reference draws
        # (interior_dark blocks 0.41 to 0.57 of Blender's, bake 14 summary item 4). Every bar is
        # kept here as two flat strips, one in front of each pane face (4 triangles a bar instead
        # of 12; no added material, so no added draw call).
        def strip(x0, x1, z0, z1):
            yf, yb = y - 0.06, y + 0.06
            mb.face([(x0, yf, z0), (x1, yf, z0), (x1, yf, z1), (x0, yf, z1)], S)
            mb.face([(x0, yb, z1), (x1, yb, z1), (x1, yb, z0), (x0, yb, z0)], S)
        for k in range(1, cols):
            x = k * w / cols
            strip(x - 0.04, x + 0.04, fr, h - fr)
        for k in range(1, rows):
            z = k * h / rows
            strip(fr, w - fr, z - 0.04, z + 0.04)
    return mb


ASSETS = {
    "env.shop.column": column,
    "env.shop.column_mark": column_mark,
    "env.shop.sawtooth_tile": sawtooth_tile,
    "env.shop.girder.20ft": girder,
    "env.shop.lamp_pendant": lamp_pendant,
    "env.shop.tarpaulin": tarpaulin,
    "env.shop.tarpaulin_band": tarpaulin_band,
    "env.craneway.bay": craneway_bay,
    "env.wall.bay_2storey": lambda lod: wall_bay(lod, **WALL2),
    "env.wall.bay_4storey": lambda lod: wall_bay(lod, **WALL4),
    # pane grids: 14x10 estimate (1.4 x 1.25 ft panes); 16x8.5 = 15 x 5 = 75 panes per S004; 16x11.5 estimate
    # pass 7: party faces seen from the shop (see sash()): panes into the dim interior behind
    "env.wall.sash.14x10": lambda lod: sash(lod, 14, 10, 10, 8, glass="mat.env.interior_dark"),
    "env.wall.sash.16x11_5": lambda lod: sash(lod, 16, 11.5, 15, 7, glass="mat.env.interior_dark"),
    "env.wall.sash.16x8_5": lambda lod: sash(lod, 16, 8.5, 15, 5),
    "mach.shafting.line_shaft.20ft": line_shaft,
    "mach.shafting.pulley.d24": lambda lod: pulley(lod, 24),
    "mach.shafting.pulley.d36": lambda lod: pulley(lod, 36),
    "mach.shafting.belt_drop": belt_drop,
    # dressing (world/layout/dressing_se.json, placed by world/tools/dressing.ts)
    "env.shop.pipe_run.20ft": pipe_run,
    "env.shop.drop_cord": drop_cord,
    "mach.shafting.pulley.d14": pulley_small,
    "mach.shafting.belt_drop.d14": belt_drop_small,
    "mach.shafting.countershaft": countershaft,
    "prop.line.pipe_bench_20ft": pipe_bench,
    "prop.clothing.coats_on_hook": coats_on_hook,
    "prop.barrel.parts": barrel,
    "prop.crate.parts": crate,
    # environment pass 6 (dressing_se.json hangingDark, pipeHung)
    "env.shop.hanging_dark": hanging_dark,
    "env.shop.screen_canvas.20ft": screen_canvas,
    "env.shop.panel_pale.7ft": panel_pale,
    "env.shop.pipe_hung.20ft": pipe_hung,
}
SOCKETS = {"env.shop.girder.20ft": girder_sockets}
# Lightmap resolution per instance for assets the lighting definition does not bake yet: a
# nominal size so their TEXCOORD_1 is valid if they are added to a bake later.
LM_NOMINAL_PX = 64


def shell():
    """env.bldg.shop_se.shell: unique (non-repeating) geometry, plant-frame coordinates in feet
    with the origin at the plant origin: floors (wood block, planks in the transmission bay,
    concrete in the craneways), craneway end walls, the strip east of Craneway No. 2, wing
    end walls."""
    mb = MB()
    west, se, ne = BLOCKS["west"], BLOCKS["se"], BLOCKS["ne"]
    cw1, cw2 = bld("bldg.craneway1"), bld("bldg.craneway2")
    lf = SHOP["floor"]["lineFinish"]["area"]

    def floor(xa, xb, ya, yb, mat_of, step=20.0):
        xs = sorted({xa, xb, *[v for v in lf["X"] if xa < v < xb]})
        ys = sorted({ya, yb, *[v for v in lf["Y"] if ya < v < yb]})
        def sub(a, b):
            n = max(1, int(round((b - a) / step)))
            return [a + (b - a) * i / n for i in range(n + 1)]
        gx = sorted({v for i in range(len(xs) - 1) for v in sub(xs[i], xs[i + 1])})
        gy = sorted({v for i in range(len(ys) - 1) for v in sub(ys[i], ys[i + 1])})
        for i in range(len(gx) - 1):
            for j in range(len(gy) - 1):
                a, b, c, d = gx[i], gx[i + 1], gy[j], gy[j + 1]
                mb.face([(a, c, 0), (b, c, 0), (b, d, 0), (a, d, 0)], mat_of((a + b) / 2, (c + d) / 2))

    # pass 6: one floor type per room (plant.json floor.finishByBlock): planks over the whole
    # south-east block (R001), wood block in the west half (Factory Facts p.11) and the north-east block
    fin = SHOP["floor"]["finishByBlock"]
    conc = lambda x, y: "mat.env.concrete"
    for b in (west, se, ne):
        m = "mat.env." + fin[b["id"]]
        floor(b["X"][0], b["X"][1], b["Y"][0], b["Y"][1], lambda x, y, m=m: m)
    xw1, xe0 = cw1["X"][0], cw1["X"][1]
    cwy0 = se["Y"][0] - PITCH
    y1 = max(b["Y"][1] for b in (west, se, ne))
    floor(xw1, xe0, cwy0, y1, conc)
    floor(xe0, se["X"][1], se["Y"][1], ne["Y"][0], conc)          # Craneway No. 2 and the strip east of it
    # railway siding on the craneway axis, flush rails (gauge 4 ft 8.5 in)
    xs = PLANT["structure"]["bldg.craneway1"]["siding"]["X"]
    g = 56.5 / 12 / 2
    for sx in (-1, 1):
        x = xs + sx * g
        mb.box(x - 0.1, x + 0.1, cwy0, y1, 0, 0.12, "mat.env.steel_rail", skip=("-z",))
    # Craneway No. 1 end walls (south at cwy0, north at y1): brick to the rail, sash band, gable
    for yw, sgn in ((cwy0, -1), (y1, 1)):
        ya, yb = (yw - 1.0, yw) if sgn < 0 else (yw, yw + 1.0)
        mb.box(xw1, xe0, ya, yb, 0, CW_RAIL + 1.0, "mat.env.brick", skip=("-z",))
        mb.box(xw1, xe0, ya, yb, CW_EAVES - 1.0, CW_EAVES, "mat.env.brick")
        gy = yw + sgn * 0.5
        q = [(xw1 + 1, gy, CW_RAIL + 1.0), (xe0 - 1, gy, CW_RAIL + 1.0), (xe0 - 1, gy, CW_EAVES - 1.0), (xw1 + 1, gy, CW_EAVES - 1.0)]
        mb.face(q if sgn > 0 else q[::-1], "mat.env.glass_window")
        xc = (xw1 + xe0) / 2
        tri = [(xw1, yw, CW_EAVES), (xe0, yw, CW_EAVES), (xc, yw, CW_RIDGE)]
        mb.face(tri if sgn > 0 else tri[::-1], "mat.env.brick")
        mb.face([(p[0], yw + sgn * 1.0, p[2]) for p in (tri[::-1] if sgn > 0 else tri)], "mat.env.brick")
    # Craneway No. 2 east end wall at its plan end (X = cw2 X max), gable to the craneway roof
    xe = cw2["X"][1]
    c2y0, c2y1 = cw2["Y"]
    mb.box(xe, xe + 1.0, c2y0, c2y1, 0, CW_EAVES, "mat.env.brick", skip=("-z",))
    yc = (c2y0 + c2y1) / 2
    tri = [(xe, c2y0, CW_EAVES), (xe, yc, CW_RIDGE), (xe, c2y1, CW_EAVES)]
    mb.face(tri, "mat.env.brick")
    mb.face([(xe + 1.0, p[1], p[2]) for p in tri[::-1]], "mat.env.brick")
    # strip between Craneway No. 2 and the John R building: flat roof at the shop ridge height
    mb.box(xe + 1.0, se["X"][1], c2y0, c2y1, RIDGE_Z - 0.6, RIDGE_Z, "mat.env.steel_dark", top="mat.env.roofing")
    # Manchester wing end walls where Craneway No. 1 crosses it (X 427 and 483, Y cwy0..y0)
    for x in (xw1, xe0):
        mb.box(x - 0.5, x + 0.5, cwy0, se["Y"][0], 0, 33.0, "mat.env.brick", skip=("-z",))
    return mb


# ---- build, export ----------------------------------------------------------------------
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def export_selection(root, path):
    for o in bpy.context.selected_objects:
        o.select_set(False)
    root.select_set(True)
    for c in root.children_recursive:
        c.select_set(True)
    bpy.context.view_layer.objects.active = root
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_extras=True,
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_cameras=False,
        export_lights=False,
    )


def raw_path(aid):
    return BP.raw_glb(ROOT, aid)


def signed_volume(mb):
    """Sum of signed tetra volumes (ft^3) of the closed parts: > 0 when faces point outward."""
    v = 0.0
    for ix, m in mb.f:
        if MATS[m][4]:  # open double-sided sheets (glass, cloth) are not closed parts
            continue
        p0 = mb.v[ix[0]]
        for k in range(1, len(ix) - 1):
            v += p0.dot(mb.v[ix[k]].cross(mb.v[ix[k + 1]])) / 6.0
    return v


def winding_selftest():
    """Every closed primitive of the builder must face outward: positive signed volume for a
    unit box, beam (several directions), vertical and axial cylinders, tube and prism. Raises
    on failure, so no asset is exported with inward faces."""
    m = "mat.mach.iron_cast"
    tests = {
        "box": lambda mb: mb.box(0, 1, 0, 1, 0, 1, m),
        "beam_x": lambda mb: mb.beam((0, 0, 0), (1, 0, 0), 0.5, 0.5, m),
        "beam_tilt": lambda mb: mb.beam((0, 0, 0), (0.3, -1, 0.7), 0.5, 0.2, m, up=(0, 1, 1)),
        "beam_z": lambda mb: mb.beam((0, 0, 0), (0, 0, 1), 0.5, 0.5, m),
        "cyl": lambda mb: mb.cyl(0, 0, 0, 1, 0.5, 12, m),
        "cyl_axis": lambda mb: cyl_axis(mb, (0, 2, 0), (0, -1, 0.4), 0.5, 12, m),
        "tube": lambda mb: tube(mb, Vector((1, 0, 0)), Vector((0, 0, 0)), 0.5, 0.4, 12, m),
        "prism_x": lambda mb: mb.prism_x([(0, 0), (1, 0), (1, 1), (0, 1)], 0, 1, [m] * 4),
    }
    out = {}
    for k, f in tests.items():
        mb = MB()
        f(mb)
        out[k] = round(signed_volume(mb), 4)
    bad = {k: v for k, v in out.items() if v <= 0}
    print(f"[env] winding self-test: {out}")
    if bad:
        raise RuntimeError(f"inward-wound primitives: {bad}")
    return out


# Light pass 35d (D179): the tarpaulin band is canvas, a draped cloth; its facets (hung_sheet's fold
# and hem model) are a polygon approximation, not creases. Its canvas faces carry smooth shading
# normals (vertex normals of the welded sheet), so the runtime shades and the bake (light_pass.py,
# same objects) integrates one continuous normal field instead of each facet's own cosine. Set after
# the UV2 layout (lightmap_pack / lightmap_transfer read geometric face normals only); positions, UV0,
# UV2, triangles and bounds are unchanged (compare_glb_geometry: only the normal hash moves). Batten
# and straps (steel) stay flat. 35c tried this at bake time only with a 40 deg sharp-edge limit: 44 of
# the band's 179 interior canvas edges at lod0 are folded by more than 40 deg (up to 125), so they
# stayed hard and the runtime kept flat normals.
SMOOTH_CANVAS_ASSETS = {"env.shop.tarpaulin_band"}
# mach-detail (QA round 19, D194: the overhead belt pulleys read as polygons): the line-shaft pulleys and the
# countershafts (their tight-and-loose pair and cone) shade smooth across edges under 50 deg (rims of 32 / 20 / 8 and
# 24 / 12 sides, hubs of 8 / 6, cones of 12 / 8); the 90 deg rim ends, spokes, hangers and belts stay hard. Set after
# the UV2 layout, as smooth_canvas (lightmap_pack reads geometric face normals only).
SMOOTH_PULLEY_ASSETS = {"mach.shafting.pulley.d14", "mach.shafting.pulley.d24", "mach.shafting.pulley.d36",
                        "mach.shafting.countershaft"}
SMOOTH_PULLEY_DEG = 50.0


def smooth_canvas(ob):
    me = ob.data
    ids = [i for i, m in enumerate(me.materials) if m is not None and m.name == "mat.env.canvas"]
    n = 0
    for p in me.polygons:
        if p.material_index in ids:
            p.use_smooth = True
            n += 1
    me.update()
    print(f"[env] {ob.name}: {n} canvas faces smooth-shaded (light pass 35d)")


def build_assets(mats):
    winding_selftest()
    report = {}
    uv2 = {}
    lod_meshes = {}
    for aid, fn in ASSETS.items():
        root = bpy.data.objects.new(aid, None)
        bpy.context.scene.collection.objects.link(root)
        root["state"] = "A" if aid == "prop.line.pipe_bench_20ft" else "AB"
        tris = []
        px = LM_TEXELS.get(aid, LM_NOMINAL_PX)
        for lod in (0, 1, 2):
            mb = fn(lod)
            ob = to_object(mb, f"{aid}_lod{lod}", mats)
            ob.parent = root
            ob["lod"] = lod
            tris.append(sum(len(p.vertices) - 2 for p in ob.data.polygons))
            lod_meshes[(aid, lod)] = ob
            if lod == 0:
                vol = signed_volume(mb)
                print(f"[env] {aid}: signed volume lod0 = {vol:.3f} ft3, beams {getattr(mb, 'nbeam', 0)}")
                info, minor = lightmap_pack(ob, px)
                # environment pass dado-uv2: an asset no bake uses yet whose islands do not fit the
                # nominal size (faces that may not borrow across facings get islands of their own)
                # is laid out at the next power of two; a baked asset keeps the bake's size
                while aid not in LM_TEXELS and not info["packDensity_px_per_m"] and px < 256:
                    px *= 2
                    info, minor = lightmap_pack(ob, px)
                uv2[aid] = {"px": px, "baked": aid in LM_TEXELS, **info, **lightmap_check(ob, px, skip=minor),
                            "signedVolume_ft3": round(vol, 3), "beams": getattr(mb, "nbeam", 0)}
                if vol < 0:
                    uv2[aid]["pass"] = False
            else:
                lightmap_transfer(lod_meshes[(aid, 0)], ob)
            if aid in SMOOTH_CANVAS_ASSETS:
                smooth_canvas(ob)
            if aid in SMOOTH_PULLEY_ASSETS:
                ob.data.shade_smooth()
                ob.data.set_sharp_from_angle(angle=math.radians(SMOOTH_PULLEY_DEG))
        for nm, p in SOCKETS.get(aid, lambda: [])():
            e = bpy.data.objects.new(f"{aid}_socket_{nm}", None)
            e.location = Vector(p) * FT
            bpy.context.scene.collection.objects.link(e)
            e.parent = root
        export_selection(root, raw_path(aid))
        report[aid] = tris
        print(f"[env] {aid}: tris lod0/1/2 = {tris}; UV2 {uv2[aid]}")
    # shell (unique, plant coordinates): non-floor faces packed alone into the shell atlas,
    # floor faces carry the planar floor-atlas coordinates (baked separately)
    aid = "env.bldg.shop_se.shell"
    root = bpy.data.objects.new(aid, None)
    bpy.context.scene.collection.objects.link(root)
    root["state"] = "AB"
    mb = shell()
    ob = to_object(mb, f"{aid}_lod0", mats)
    ob.parent = root
    ob["lod"] = 0
    info, minor = lightmap_pack(ob, LM_SHELL_PX, exclude_floor=True)
    uv2[aid] = {"px": LM_SHELL_PX, "baked": True, **info, **lightmap_check(ob, LM_SHELL_PX, exclude_floor=True, skip=minor),
                "floorFaces": sum(1 for p in ob.data.polygons if is_floor_face(ob, p)),
                "floorUV": "planar: TEXCOORD_1 = ((X_ft - %g) / %g, (Y_ft - %g) / %g) in Blender UV (glTF v = 1 - that)" % (
                    LM_FLOOR["X_ft"][0], LM_FLOOR["X_ft"][1] - LM_FLOOR["X_ft"][0], LM_FLOOR["Y_ft"][0], LM_FLOOR["Y_ft"][1] - LM_FLOOR["Y_ft"][0])}
    lod_meshes[(aid, 0)] = ob
    export_selection(root, raw_path(aid))
    report[aid] = [sum(len(p.vertices) - 2 for p in ob.data.polygons)]
    print(f"[env] {aid}: tris lod0 = {report[aid][0]}; UV2 {uv2[aid]}")
    os.makedirs(os.path.dirname(os.path.join(ROOT, BP.ENV_TRIS)), exist_ok=True)
    json.dump(report, open(os.path.join(ROOT, BP.ENV_TRIS), "w"), indent=1)
    json.dump(uv2, open(os.path.join(ROOT, BP.ENV_UV2_REPORT), "w"), indent=1)
    bad = [a for a, r in uv2.items() if not r["pass"]]
    print(f"[env] UV2 check: {len(uv2) - len(bad)} of {len(uv2)} pass" + (f"; FAIL: {bad}" if bad else ""))
    return lod_meshes


# ---- preview scene and verification renders ---------------------------------------------
def place_instances(lod_meshes):
    inst = json.load(open(os.path.join(ROOT, BP.ENV_INSTANCES)))
    coll = bpy.data.collections.new("preview")
    bpy.context.scene.collection.children.link(coll)
    n = 0
    for aid, lst in inst["assets"].items():
        src = lod_meshes[(aid, 0)]
        for i, t in enumerate(lst):
            o = bpy.data.objects.new(f"{aid}#{i}", src.data)
            o.location = (t["X"] * FT, t["Y"] * FT, t["Z"] * FT)
            o.rotation_euler = (0, 0, math.radians(t["rotZ"]))
            o.scale = (t["sx"], t["sy"], t["sz"])
            coll.objects.link(o)
            n += 1
    sh = lod_meshes[("env.bldg.shop_se.shell", 0)]
    o = bpy.data.objects.new("shell", sh.data)
    coll.objects.link(o)
    for (aid, lod), ob in lod_meshes.items():
        ob.hide_render = True
    print(f"[env] preview: {n} instances")


def place_dressing(lod_meshes):
    """Dressing instances (build/assets/env/dressing_instances.json) in one collection per state
    tag; assets not built here (machinery props such as prop.box.tote) come from their shipped
    files through render_line.py."""
    sys.path.insert(0, os.path.join(ROOT, "world/blender"))
    import render_line as RL
    d = json.load(open(os.path.join(ROOT, BP.DRESSING_INSTANCES)))
    colls = {}
    n = 0
    for tag, assets in d["byState"].items():
        coll = bpy.data.collections.new(f"dress_{tag}")
        bpy.context.scene.collection.children.link(coll)
        colls[tag] = coll
        for aid, lst in assets.items():
            for i, t in enumerate(lst):
                loc = Vector((t["X"], t["Y"], t["Z"])) * FT
                if (aid, 0) in lod_meshes:
                    o = bpy.data.objects.new(f"{aid}#{tag}{i}", lod_meshes[(aid, 0)].data)
                    o.location = loc
                    o.rotation_euler = (0, 0, math.radians(t["rotZ"]))
                    o.scale = (t["sx"], t["sy"], t["sz"])
                    coll.objects.link(o)
                else:
                    before = set(bpy.data.objects)
                    RL.place(aid, loc, t["rotZ"])
                    for ob in bpy.data.objects:
                        if ob not in before and not ob.hide_render:
                            for c in list(ob.users_collection):
                                c.objects.unlink(ob)
                            coll.objects.link(ob)
                n += 1
    print(f"[env] dressing: {n} instances")
    return colls


def setup_render():
    sc = bpy.context.scene
    if ENGINE == "eevee":
        for e in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
            try:
                sc.render.engine = e
                break
            except TypeError:
                continue
    else:
        sc.render.engine = "CYCLES"
        sc.cycles.samples = SAMPLES
        sc.cycles.use_denoising = True
        try:
            prefs = bpy.context.preferences.addons["cycles"].preferences
            prefs.compute_device_type = "METAL"
            prefs.get_devices()
            # light print 48: GPU only, as light_pass.setup_cycles; HP_CYCLES_HYBRID=1 turns the CPU device on too
            for d in prefs.devices:
                d.use = os.environ.get("HP_CYCLES_HYBRID", "") == "1" or d.type != "CPU"
            sc.cycles.device = "GPU"
        except Exception as ex:
            print("[env] cycles GPU not available:", ex)
        sc.cycles.max_bounces = 6
    sc.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in sc.view_settings.bl_rna.properties["view_transform"].enum_items] else "Filmic"
    sc.view_settings.exposure = 2.5  # interior check renders, exposed so the structure reads; the lighting agent owns exposure
    w = bpy.data.worlds.new("sky")
    sc.world = w
    try:
        w.use_nodes = True
    except Exception:
        pass
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (0.55, 0.62, 0.75, 1)
    bg.inputs["Strength"].default_value = 1.5
    # sun: 9 April 1914 about 10:00 local solar time, 42.4 N: altitude ~44 deg, true azimuth ~131 deg
    # (rough, for the check render only; the lighting agent owns the sun model)
    alt, az_true = 44.0, 131.0
    az = math.radians(az_true + 15.0)  # plant-frame azimuth (plant north is 15 deg west of true north)
    d = Vector((math.sin(az) * math.cos(math.radians(alt)), math.cos(az) * math.cos(math.radians(alt)), math.sin(math.radians(alt))))
    sun = bpy.data.lights.new("sun", "SUN")
    # Default: overcast (no direct sun). The reference photographs show diffuse roof light and
    # no sun patches; with east glazing a 10:00 sun would throw hard patches on the floor.
    sun.energy = 4.0 if "--sun" in ARGS else 0.0
    sun.angle = math.radians(0.53)
    so = bpy.data.objects.new("sun", sun)
    so.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    sc.collection.objects.link(so)


def camera_from(cfg, name):
    sc = bpy.context.scene
    cam = bpy.data.cameras.new(name)
    cam.sensor_fit = "HORIZONTAL"
    cam.sensor_width = 36
    # light pass 21: the horizontal field of view comes from hfov_deg when the file has it, as in the
    # runtime (world/src/cameras.ts toMatched) and render_mach_views.py; focalLength_mm_35eq is that
    # angle rounded to 0.1 mm (R003: 34.6 mm = 54.97 deg against hfov 55), which put the Blender
    # references up to 0.3 px off the runtime at the frame edges (docs/research/light_pass21.md)
    if cfg.get("hfov_deg"):
        cam.angle = math.radians(cfg["hfov_deg"])
    else:
        cam.lens = cfg["focalLength_mm_35eq"]
    cam.clip_start = 0.05
    cam.clip_end = 600
    co = bpy.data.objects.new(name, cam)
    sc.collection.objects.link(co)
    p, t = cfg["position"], cfg["target"]
    pos = Vector((p["X"], p["Y"], p["Z"])) * FT
    tgt = Vector((t["X"], t["Y"], t["Z"])) * FT
    co.location = pos
    co.rotation_euler = (tgt - pos).to_track_quat("-Z", "Y").to_euler()
    sc.camera = co
    W = cfg.get("renderWidth", 1200)
    sc.render.resolution_x = W
    sc.render.resolution_y = int(round(W / cfg["sensorAspect"]))
    sc.render.resolution_percentage = 100
    return co


def render_to(path):
    bpy.context.scene.render.filepath = path
    bpy.context.scene.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True)


def side_by_side(render_path, photo_path, out_path, crop=None):
    """Photo (left, cropped to crop = [x, y, w, h] in top-left pixel coordinates) and the render
    converted to luminance (right), same height."""
    import numpy as np
    r = bpy.data.images.load(render_path)
    p = bpy.data.images.load(photo_path)
    rw, rh = r.size
    pw, ph = p.size
    rp = np.array(r.pixels[:]).reshape(rh, rw, 4)
    pp = np.array(p.pixels[:]).reshape(ph, pw, 4)   # rows bottom-up
    if crop:
        x, y, w, h = crop
        pp = pp[ph - (y + h): ph - y, x: x + w]
        ph, pw = pp.shape[0], pp.shape[1]
    sy = np.clip((np.arange(rh) * ph / rh).astype(int), 0, ph - 1)
    nw = int(round(pw * rh / ph))
    sx = np.clip((np.arange(nw) * pw / nw).astype(int), 0, pw - 1)
    pr = pp[sy][:, sx]
    lum = (0.2126 * rp[..., 0] + 0.7152 * rp[..., 1] + 0.0722 * rp[..., 2])[..., None]
    rg = np.concatenate([lum, lum, lum, np.ones_like(lum)], axis=2)
    gap = np.ones((rh, 8, 4))
    out = np.concatenate([pr, gap, rg], axis=1)
    img = bpy.data.images.new("sbs", out.shape[1], out.shape[0])
    img.pixels = out.ravel().tolist()
    img.filepath_raw = out_path
    img.file_format = "PNG"
    img.save()


def place_line(state):
    """Load the magneto line of a state (layout + shipped mach/part/prop assets) into its own
    collection, via render_line.py; returns the collection."""
    sys.path.insert(0, os.path.join(ROOT, "world/blender"))
    import render_line as RL
    before = set(bpy.data.objects)
    layout = json.load(open(os.path.join(ROOT, f"world/layout/magneto_{state}.json")))
    RL.build(layout)
    coll = bpy.data.collections.new(f"line_{state}")
    bpy.context.scene.collection.children.link(coll)
    for o in bpy.data.objects:
        if o in before or o.hide_render:
            continue
        for c in list(o.users_collection):
            c.objects.unlink(o)
        coll.objects.link(o)
    print(f"[env] line {state}: {len(coll.objects)} objects")
    return coll


CAMERAS = ["R001", "R003", "R004", "R006", "R108"]


def main():
    reset()
    mats = make_materials()
    lod_meshes = build_assets(mats)
    if not DO_RENDER:
        return
    place_instances(lod_meshes)
    dress = place_dressing(lod_meshes)
    lines = {"A": place_line("A"), "B": place_line("B")}
    setup_render()
    os.makedirs(RENDER_DIR, exist_ok=True)
    for cid in CAMERAS:
        if ONLY and cid not in ONLY:
            continue
        cfg = json.load(open(os.path.join(ROOT, f"world/cameras/{cid}.json")))
        for st, coll in lines.items():
            coll.hide_render = st != cfg["state"][0]
        for tag, coll in dress.items():
            coll.hide_render = tag not in ("AB", cfg["state"][0])
        camera_from(cfg, f"cam.{cid}")
        out = os.path.join(RENDER_DIR, f"{cid}_shell.png")
        render_to(out)
        ph = cfg.get("photoFile")
        if ph:
            side_by_side(out, os.path.join(ROOT, ph), os.path.join(RENDER_DIR, f"{cid}_side_by_side.png"), cfg.get("photoCrop"))
    if ONLY and "overview" not in ONLY:
        return
    lines["A"].hide_render = True
    lines["B"].hide_render = False
    for tag, coll in dress.items():
        coll.hide_render = tag == "A"
    # overview from the south-west, above the Manchester wing, for proportions
    ov = {"position": {"X": 400, "Y": -60, "Z": 140}, "target": {"X": 560, "Y": 220, "Z": 10},
          "focalLength_mm_35eq": 28, "sensorAspect": 1.6}
    camera_from(ov, "cam.overview")
    render_to(os.path.join(RENDER_DIR, "overview_sw.png"))
    # interior general view across the transmission bay looking north-east (roof proportions)
    iv = {"position": {"X": 510, "Y": 120, "Z": 5.5}, "target": {"X": 640, "Y": 200, "Z": 14},
          "focalLength_mm_35eq": 20, "sensorAspect": 1.6}
    camera_from(iv, "cam.interior")
    render_to(os.path.join(RENDER_DIR, "interior_ne.png"))


# Guarded so world/blender/build_background.py can import the mesh builder, materials and
# lightmap packer without building the environment.
if __name__ == "__main__":
    main()
