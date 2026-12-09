"""Dev contact sheets of the slice 1 workers (Workbench only, one Blender process, no Cycles).

    blender -b --factory-startup -P world/blender/render_workers.py -- [--only bodies,outfits,lods,clips,pair,cameras]

Writes into renders/dev/char/:
  bodies.png        the five body types, default outfit, idle pose (front three-quarter, same scale)
  outfits.png       every outfit x headwear combination, as decoded from real worker ids
  lods.png          lod0 / lod1 / lod2 of b1
  clips_common.png  idle, walk, carry (3 key poses each)
  clips_h27.png     every 27 in line clip, 3 key poses each, at the State A slide
  clips_h35.png     every 35 in line clip, 3 key poses each, at the State B line
  pair_r003.png     two workers at the 35 in line, camera roughly as R003, next to the R003 crop
                    (Arnold & Faurote 1915, p.110 upper; public domain, reference only)
Poses are computed with the same solver and skinning as the shipped assets (char_rig.lbs).
"""

import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_render as rr  # noqa: E402
import char_rig as cr  # noqa: E402
import char_style as cs  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(REPO, "renders", "dev", "char")
TMP = os.path.join(OUT, "_tile.png")
PHOTO = os.path.join(REPO, "docs", "reference", "photos", "S001_leaf133_magneto-line-middle-and-east-end.jpg")
R003_CROP = (140, 210, 830, 578)  # x0, y0, x1, y1 in photo pixels (upper photo on the leaf)
BAY = {"h27": "mach.magneto.slide_a.bay", "h35": "mach.magneto.line_b.bay"}

ctx = cc.build_context()
_bodies = {}


def body(bid, lod=0):
    key = (bid, lod)
    if key not in _bodies:
        sk = _bodies.get((bid, "sk")) or cr.Skeleton(cr.BODY_TYPES[bid])
        _bodies[(bid, "sk")] = sk
        _bodies[(bid, "sol")] = _bodies.get((bid, "sol")) or cr.Solver(sk)
        _bodies[key] = cr.body_arrays(sk, lod)
    return _bodies[(bid, "sk")], _bodies[(bid, "sol")], _bodies[key]


def tile(res, cam, target, lens=35):
    sc = bpy.context.scene
    rr.material_colours_workbench()
    rr.workbench(sc, res)
    rr.camera(sc, cam, target, lens=lens)
    rr.render(sc, TMP)
    return rr.load_rgb(TMP)


def styled(style, bid):
    s = dict(style)
    s["body"] = bid
    return s


def sheet_bodies():
    tiles = []
    st = cs.default_style()
    for bid in cs.BODY_IDS:
        sk, sol, arr = body(bid)
        c = next(c for c in cc.make_clips(sk, ctx) if c.name == "idle.stand")
        rr.reset()
        rr.add_worker("w", arr, sk, sol.solve(c.fn(0.0), 0.0), st)
        img = tile((360, 600), (1.3, -3.4, 1.15), (0, 0, 0.88), lens=50)
        tiles.append(rr.label(img, "%s %s %.2fM" % (bid, cr.BODY_TYPES[bid]["label"], cr.BODY_TYPES[bid]["H"])))
    rr.save_rgb(rr.sheet(tiles, 5), os.path.join(OUT, "bodies.png"))


def sheet_outfits():
    want = [(o["id"], h) for o in cs.OUTFITS for h, _ in cs.HEADWEAR]
    found = {}
    i = 0
    while len(found) < len(want) and i < 20000:
        d = cs.decode("magneto.w%d" % i)
        found.setdefault((d["outfit"], d["headwear"]), d)
        i += 1
    tiles = []
    for k in want:
        d = found.get(k)
        if d is None:
            continue
        sk, sol, arr = body(d["body"])
        c = next(c for c in cc.make_clips(sk, ctx) if c.name == "idle.stand")
        rr.reset()
        rr.add_worker("w", arr, sk, sol.solve(c.fn(1.0), 0.0), d)
        img = tile((300, 470), (1.1, -3.0, 1.15), (0, 0, 0.9), lens=50)
        tiles.append(rr.label(img, "%s %s" % (d["outfit"], d["headwear"]), scale=1))
    rr.save_rgb(rr.sheet(tiles, len(cs.HEADWEAR)), os.path.join(OUT, "outfits.png"))


def sheet_heads(fname="heads.png", ids=None):
    """Head close-ups (front three-quarter and back three-quarter) of one decoded worker per body,
    bareheaded and capped, for faces, eyes, brows, hair edge and cap fit; then full backs and
    feet (decals, cuffs, boots)."""
    ids = ids or ["magneto.w%d" % i for i in (3, 11, 27, 40, 5, 8, 14, 19)]
    tiles = []
    for wid in ids:
        d = cs.decode(wid)
        sk, sol, arr = body(d["body"])
        c = next(c for c in cc.make_clips(sk, ctx) if c.name == "idle.stand")
        P = sol.solve(c.fn(1.0), 0.0)
        hd = P["head"].translation + Vector((0, 0, 0.06))
        for cam, lab in (((0.35, -0.55, 0.05), "FRONT"), ((-0.40, 0.50, 0.08), "BACK")):
            rr.reset()
            rr.add_worker("w", arr, sk, P, d)
            img = tile((300, 300), tuple(hd + Vector(cam)), tuple(hd), lens=60)
            tiles.append(rr.label(img, "%s %s %s %s" % (d["body"], d["headwear"], d["outfit"][:10], lab), scale=1))
        rr.reset()
        rr.add_worker("w", arr, sk, P, d)
        img = tile((300, 300), (-1.0, 2.2, 1.0), (0, 0, 0.75), lens=40)
        tiles.append(rr.label(img, "BACK", scale=1))
        img = tile((300, 300), (0.5, -0.9, 0.35), (0, 0, 0.08), lens=40)
        tiles.append(rr.label(img, "FEET", scale=1))
    rr.save_rgb(rr.sheet(tiles, 8), os.path.join(OUT, fname))


def sheet_lods():
    tiles = []
    st = cs.default_style()
    for lod in (0, 1, 2):
        sk, sol, arr = body("b1", lod)
        c = next(c for c in cc.make_clips(sk, ctx) if c.name == "idle.stand")
        rr.reset()
        rr.add_worker("w", arr, sk, sol.solve(c.fn(0.0), 0.0), st)
        img = tile((360, 600), (1.3, -3.4, 1.15), (0, 0, 0.88), lens=50)
        tiles.append(rr.label(img, "LOD%d %d TRIS" % (lod, int(rr.visible_faces(arr, st).shape[0]))))
    rr.save_rgb(rr.sheet(tiles, 3), os.path.join(OUT, "lods.png"))


PREVIEW_STATION = {("h27", "magnet"): "magneto.A.st02", ("h27", None): "magneto.A.st13",
                   ("h35", "magnet"): "magneto.B.s01", ("h35", None): "magneto.B.s07"}


def layout_props(hk, station, radius=2.2, place=Matrix.Identity(4)):
    """Import the layout props (bays, troughs, boards, bench) round one station, in the character
    frame of a man standing at that station (plant X -> x, plant Y north -> +y behind him)."""
    scn = ctx["heights"][hk]["scn"]
    so = ctx["heights"][hk]["so"]
    st, yc, lay = cc.station_frames(scn)
    xs = st[station]
    for p in lay["props"]:
        X, Y, Z = p["at"]["X"], p["at"].get("Y"), p["at"].get("Z", 0.0)
        if abs(X - xs) * cc.FT > radius or abs(Y - yc) * cc.FT > 2.5:
            continue
        if not p["asset"].startswith(("mach.magneto", "prop.bin", "prop.board", "prop.bench")):
            continue
        M = place @ Matrix.Translation(((X - xs) * cc.FT, (Y - yc) * cc.FT - so, Z * cc.FT)) @ \
            Matrix.Rotation(math.radians(p.get("rotZ", 0.0)), 4, "Z")
        rr.import_asset(p["asset"], M, name=p["id"])


def scene_props(c, P, vis_i, so_h=None):
    if c.line:
        hc = ctx["heights"][c.line]
        layout_props(c.line, PREVIEW_STATION[(c.line, "magnet" if "magnet" in c.name else None)])
        if c.prop != "unit" and c.set != "push.slide":
            rr.import_asset("part.flywheel.clamps16" if "screw" in c.name else "part.flywheel.magnets16",
                            Matrix.Translation((0, -hc["so"], hc["h"])))
    if not vis_i or not c.prop:
        return
    if c.prop == "unit":
        rr.import_asset("part.flywheel.magnets16", P["prop"])
    elif c.prop == "part":
        rr.import_asset("part.magnet.v", P["prop"])
    else:
        rr.import_asset(c.prop, P["prop"], hide_children=("bit_screwdriver",))


def sheet_clips(names, fname):
    sk, sol, arr = body("b1")
    clips = {c.name: c for c in cc.make_clips(sk, ctx)}
    st = cs.decode("magneto.w3")
    tiles = []
    for nm in names:
        c = clips[nm]
        ts, poses, vis, _ = cb.sample(sk, sol, c, 10)
        for frac in (0.12, 0.45, 0.8):
            i = int(frac * (len(ts) - 1))
            rr.reset()
            rr.add_worker("w", arr, sk, poses[i], styled(st, "b1"))
            scene_props(c, poses[i], vis[i])
            img = tile((380, 500), (2.0, -2.0, 1.45), (0.0, -0.25, 0.85))
            tiles.append(rr.label(img, "%s %.1fS" % (nm, ts[i]), scale=1))
    rr.save_rgb(rr.sheet(tiles, 6), os.path.join(OUT, fname))


def sheet_hands():
    """Close-ups of the grip poses (b1): relaxed, pinch, power on the brace, flat palm, hook."""
    sk, sol, arr = body("b1")
    clips = {c.name: c for c in cc.make_clips(sk, ctx)}
    st = cs.decode("magneto.w3")
    picks = [("idle.stand", 1.0, "R", "RELAXED"), ("place.small_part.h35", 1.5, "R", "PINCH (PART)"),
             ("place.small_part.h35", 4.0, "L", "FLAT (RIM)"), ("fasten.brace.bolt.h35", 2.0, "R", "POWER (CRANK)"),
             ("fasten.brace.bolt.h35", 2.0, "L", "POWER (HEAD)"), ("place.heavy_part.load.h35", 2.5, "L", "HOOK (FLYWHEEL)"),
             ("fasten.wrench.h35", 0.6, "R", "POWER (WRENCH)"), ("wait.h35", 1.5, "R", "ON THE RAIL")]
    tiles = []
    for nm, t, s, lab in picks:
        c = clips[nm]
        ts, poses, vis, _ = cb.sample(sk, sol, c, 15)
        i = min(range(len(ts)), key=lambda k: abs(ts[k] - t))
        P = poses[i]
        rr.reset()
        rr.add_worker("w", arr, sk, P, styled(st, "b1"))
        scene_props(c, P, vis[i])
        h = P["hand_" + s].translation
        sg = cr.side_sign(s)
        cam = h + Vector((sg * 0.28, -0.30, 0.16))
        img = tile((360, 300), tuple(cam), tuple(h), lens=50)
        tiles.append(rr.label(img, "%s %s" % (lab, s), scale=1))
    rr.save_rgb(rr.sheet(tiles, 4), os.path.join(OUT, "hands.png"))


def photo_crop(h_out):
    img = bpy.data.images.load(PHOTO)
    w, h = img.size
    a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, img.channels)[::-1]
    bpy.data.images.remove(img)
    a = a[:, :, :3] if a.shape[2] >= 3 else np.repeat(a[:, :, :1], 3, axis=2)
    x0, y0, x1, y1 = R003_CROP
    a = a[y0:y1, x0:x1]
    s = h_out / a.shape[0]
    yi = np.minimum((np.arange(h_out) / s).astype(int), a.shape[0] - 1)
    xi = np.minimum((np.arange(int(a.shape[1] * s)) / s).astype(int), a.shape[1] - 1)
    return a[yi][:, xi]


def sheet_pair():
    """Two men at the 35 in line, one-sided working (D010 baseline), camera roughly as R003."""
    hc = ctx["heights"]["h35"]
    so, h = hc["so"], hc["h"]
    looks = [("magneto.w11", "fasten.geared_driver.bolt.h35", 0.5, -0.8),
             ("magneto.w27", "place.small_part.h35", 0.4, 0.8),
             ("magneto.w40", "fasten.wrench.h35", 0.3, 2.4)]
    rr.reset()
    for k in range(-2, 4):
        rr.import_asset(BAY["h35"], Matrix.Translation((k * 1.5875, -so, 0)) @ Matrix.Rotation(math.pi, 4, "Z"),
                        name="bay%d" % k)
    for wid, cname, frac, x in looks:
        d = cs.decode(wid)
        sk, sol, arr = body(d["body"])
        c = next(c for c in cc.make_clips(sk, ctx) if c.name == cname)
        ts, poses, vis, _ = cb.sample(sk, sol, c, 10)
        i = int(frac * (len(ts) - 1))
        place = Matrix.Translation((x, 0, 0))
        rr.add_worker(wid, arr, sk, poses[i], d, place=place)
        rr.import_asset("part.flywheel.magnets16", Matrix.Translation((x, -so, h)), name="fw" + wid)
        if c.prop and vis[i]:
            asset = "part.magnet.v" if c.prop == "part" else c.prop
            rr.import_asset(asset, place @ poses[i]["prop"], name="pr" + wid, hide_children=("bit_screwdriver",))
    hfov = 55.0
    lens = 18.0 / math.tan(math.radians(hfov / 2))
    crop_h = R003_CROP[3] - R003_CROP[1]
    crop_w = R003_CROP[2] - R003_CROP[0]
    H = 552
    W = int(round(H * crop_w / crop_h))
    img = tile((W, H), (3.4, -2.6, 1.5), (0.3, -so, 0.95), lens=lens)
    img = rr.label(img, "RENDER WORKBENCH (NO MATERIALS, NO LIGHTING PASS)", scale=1)
    ph = rr.label(photo_crop(H), "R003 S001 P.110 (1915, PD), REFERENCE ONLY", scale=1)
    rr.save_rgb(rr.sheet([img, ph], 2), os.path.join(OUT, "pair_r003.png"))


def load_photo(path, crop, h_out):
    img = bpy.data.images.load(path)
    w, h = img.size
    a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, img.channels)[::-1]
    bpy.data.images.remove(img)
    a = a[:, :, :3] if a.shape[2] >= 3 else np.repeat(a[:, :, :1], 3, axis=2)
    if crop:
        x, y, cw, ch = crop
        a = a[y:y + ch, x:x + cw]
    s = h_out / a.shape[0]
    yi = np.minimum((np.arange(h_out) / s).astype(int), a.shape[0] - 1)
    xi = np.minimum((np.arange(int(a.shape[1] * s)) / s).astype(int), a.shape[1] - 1)
    return a[yi][:, xi]


def sheet_camera(cid, H_px=560):
    """The worker group of a matched camera (world/cameras/<cid>.json) next to its photo crop:
    layout props, a flywheel at every station, every station's man in the clip anim_map gives
    his station (segment and phase from a hash of the station id). Plant feet -> Blender metres
    directly (X east, Y north, Z up); the men face south (-Y), as the character frame does."""
    import hashlib
    import json as js
    cam = js.load(open(os.path.join(REPO, "world", "cameras", cid + ".json")))
    scn = "A" if cam["state"] == "A" else "B"
    hk = "h27" if scn == "A" else "h35"
    hc = ctx["heights"][hk]
    st, yc, lay = cc.station_frames(scn)
    amap = js.load(open(os.path.join(REPO, "world", "layout", "anim_map.json")))["ops"]
    FT = cc.FT
    rr.reset()
    tgt = Vector((cam["target"]["X"], cam["target"]["Y"], cam["target"]["Z"])) * FT
    for p in lay["props"]:
        X, Y, Z = p["at"]["X"], p["at"].get("Y", yc), p["at"].get("Z", 0.0)
        if not p["asset"].startswith(("mach.magneto", "prop.")):
            continue
        if (Vector((X, Y, 0)) * FT - Vector((tgt.x, tgt.y, 0))).length > 22:
            continue
        rr.import_asset(p["asset"], Matrix.Translation((X * FT, Y * FT, Z * FT)) @
                        Matrix.Rotation(math.radians(p.get("rotZ", 0.0)), 4, "Z"), name=p["id"])
    bpy.ops.mesh.primitive_plane_add(size=80, location=(tgt.x, tgt.y, 0.0))
    for sid, X in st.items():
        hsh = int(hashlib.sha1(sid.encode()).hexdigest()[:8], 16)
        num = "".join(ch for ch in sid.split(".")[-1] if ch.isdigit())
        # State A: one op per man (station NN does op NN); State B: map entry per station
        key = ("magneto.op%s" % num) if scn == "A" else ("magneto.B.st%s" % num)
        e = amap.get(key)
        if e is None:
            continue
        segs = e.get("segments") or [e]
        cname = segs[hsh % len(segs)]["clip"]
        d = cs.decode(sid)
        sk, sol, arr = body(d["body"])
        c = next((c for c in cc.make_clips(sk, ctx) if c.name == cname), None)
        if c is None:
            continue
        ts, poses, vis, _ = cb.sample(sk, sol, c, 6)
        i = (hsh >> 8) % len(ts)
        place = Matrix.Translation((X * FT, yc * FT + hc["so"], 0.0))
        rr.add_worker(sid, arr, sk, poses[i], d, place=place)
        if not (c.prop == "unit" and vis[i]):
            rr.import_asset("part.flywheel.magnets16", Matrix.Translation((X * FT, yc * FT, hc["h"])), name="fw" + sid)
        if c.prop and vis[i]:
            asset = {"unit": "part.flywheel.magnets16", "part": "part.magnet.v"}.get(c.prop, c.prop)
            rr.import_asset(asset, place @ poses[i]["prop"], name="pr" + sid, hide_children=("bit_screwdriver",))
    ph = load_photo(os.path.join(REPO, cam["photoFile"]), cam.get("photoCrop"), H_px)
    W = ph.shape[1]
    hfov = cam["hfov_deg"]
    lens = 18.0 / math.tan(math.radians(hfov / 2))
    pos = Vector((cam["position"]["X"], cam["position"]["Y"], cam["position"]["Z"])) * FT
    img = tile((W, H_px), tuple(pos), tuple(tgt), lens=lens)
    img = rr.label(img, "%s WORKERS, WORKBENCH (NO MATERIALS OR LIGHT PASS)" % cid, scale=1)
    ph = rr.label(ph, "%s PHOTO CROP, REFERENCE ONLY" % cid, scale=1)
    rr.save_rgb(rr.sheet([img, ph], 2), os.path.join(OUT, "pair_%s.png" % cid.lower()))


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    only = set(argv[argv.index("--only") + 1].split(",")) if "--only" in argv else None
    os.makedirs(OUT, exist_ok=True)
    run = lambda k: only is None or k in only  # noqa: E731
    if run("bodies"):
        sheet_bodies()
    if run("outfits"):
        sheet_outfits()
    if run("lods"):
        sheet_lods()
    if run("heads"):
        sheet_heads()
    if run("clips"):
        sheet_clips(["idle.stand", "walk.loop", "carry.loop"], "clips_common.png")
        for hk in ("h27", "h35"):
            names = [n for n in ("wait", "place.small_part", "place.small_part.magnet", "place.heavy_part.load",
                                 "place.heavy_part.unload", "fasten.brace.bolt", "fasten.brace.screw",
                                 "fasten.geared_driver.bolt", "fasten.geared_driver.screw", "fasten.wrench",
                                 "push.slide", "work.generic")]
            sheet_clips(["%s.%s" % (n, hk) for n in names], "clips_%s.png" % hk)
    if run("hands"):
        sheet_hands()
    if run("pair"):
        sheet_pair()
    if run("cameras"):
        for cid in ("R001", "R003", "R004", "R108"):
            sheet_camera(cid)
    if os.path.exists(TMP):
        os.remove(TMP)


if __name__ == "__main__":
    main()
