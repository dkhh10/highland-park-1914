# Second half of build.py with --final (runs inside it): the pictures of one state, and with --shapes the shapes they are thrown on (D519). OUT is a folder.
#   three layers: room (bare), chair (with what hangs on it, and the table with its cloth), things (what stands on the table); and glass: the light on the chimney of the lamp, as lamp_glass (with it) less lamp_all (without: else it carried the wall behind it along when the eye moved); lamp_* (lamp and window) and night_* (window alone) (.png, 16 bit, as shown): _all, _chair (without the things), _room (without both);
#   mask_things.png, mask_chair.png (alpha 0 where the layer is); table.bin, table.json
import json
os.makedirs(OUT, exist_ok=True); W_, H_ = opt("w", 2560), opt("h", 1536); MARGIN = 1.10    # the picture made is so much wider than the picture shown: room for the eye to move and for other windows
MID = HIS + [o for o in bpy.data.objects if o.name.split('.')[0] in ('oilcloth', 'top', 'apron', 'leg')]; tall = next(o for o in FRONT if o.name == 'chimney'); FRONT.remove(tall); cam.lens = lens / MARGIN; R.resolution_x, R.resolution_y = W_, H_; R.image_settings.file_format = 'PNG'; R.image_settings.color_depth = '16'; R.image_settings.color_mode = 'RGB'
def shoot(name, lamp, bare, scale=100, spp=None):    # bare: 0 everything, 1 without the things on the table, 2 without chair and table too
    for o in FRONT: o.visible_camera = bare < 1
    for o in MID: o.visible_camera = bare < 2
    tall.visible_camera = name.endswith("glass")
    lo.hide_render = not lamp; blaze.hide_render = not lamp;
    C.samples = spp or opt("spp", 256); R.resolution_percentage = scale; R.filepath = os.path.join(OUT, name + ".png"); bpy.ops.render.render(write_still=True)
if "--shapes" not in A:
    shoot("lamp_glass", True, 0)
    for i, k in enumerate(("all", "chair", "room")):
        shoot("lamp_" + k, True, i)
        if COLD: shoot("night_" + k, False, i, 50)
    R.film_transparent = True; R.image_settings.color_mode = 'RGBA'; C.samples = 8; C.use_denoising = False; R.resolution_percentage = 50; lo.hide_render = blaze.hide_render = False
    tall.visible_camera = False
    for k, L in (("things", FRONT), ("chair", MID)):
        for o in FRONT: o.visible_camera = k == "things"
        for o in MID: o.visible_camera = True
        for o in L: o.is_holdout = True
        R.filepath = os.path.join(OUT, f"mask_{k}.png"); bpy.ops.render.render(write_still=True)
        for o in L: o.is_holdout = False
else:
    dep = bpy.context.evaluated_depsgraph_get(); bpy.data.objects.remove(tall); tall = lathe('chimney', cp, None, 64, at=L0); bag = [([], []) for _ in range(4)]    # of the glass one sheet, its outside outwards
    if tall.data.polygons[0].normal.dot(Vector((*tall.data.polygons[0].center.xy, 0))) < 0: tall.data.flip_normals()
    dep = bpy.context.evaluated_depsgraph_get(); many = {"jacket": 14000, "lapel": 5000, "oilcloth": 7000, "painted_wooden_chair_02": 4000, "cap": 2500, "peak": 700, "plate": 2500, "chimney": 1500, "lamp font": 1800, "loaf": 1200, "slice": 700, "fork": 900, "spoon": 700}

    for o in list(bpy.data.objects):
        nm = o.name.split(".")[0]
        if o.type != 'MESH' or nm in ("rail", "skirt", "ceiling", "front wall", "oil", "coffee", "wick key", "wick wheel", "button") or (nm == "board" and o not in FRONT): continue
        front = 3 if o == tall else 2 if o in FRONT else 1 if o in MID else 0; want = many.get(nm, 500)
        d = o.modifiers.new("d", "DECIMATE"); dep.update(); n0 = len(o.evaluated_get(dep).data.loop_triangles) or sum(len(p.vertices) - 2 for p in o.evaluated_get(dep).data.polygons); d.ratio = min(1, want / max(1, n0)); dep.update()
        e = o.evaluated_get(dep).to_mesh(); e.transform(o.matrix_world); e.calc_loop_triangles(); V, T = bag[front]; at = sum(len(v) for v in V)
        p = np.array([v.co for v in e.vertices]); q = np.array([v.normal for v in e.vertices]); 
        if front: p = p + q * .0005
        V.append(p); T.append(np.array([t.vertices for t in e.loop_triangles]) + at); print(nm, front, n0, len(T[-1]))
    out, head = b"", []
    for front in range(4):
        P_ = np.concatenate(bag[front][0]); T_ = np.concatenate(bag[front][1]).astype(np.uint32); P_ = np.stack([P_[:, 0], P_[:, 2], -P_[:, 1]], 1); lo_, hi = P_.min(0), P_.max(0)
        q = np.round((P_ - lo_) / (hi - lo_) * 65535).astype(np.uint16); T_ = T_.astype(np.uint16) if len(q) < 65536 else T_; b1, b2 = q.tobytes(), T_.tobytes(); b1 += b"\0" * (-len(b1) % 4); b2 += b"\0" * (-len(b2) % 4)
        head.append(dict(at=len(out), points=len(q), indices=T_.size, wide=T_.dtype.itemsize, low=[round(float(v), 5) for v in lo_], size=[round(float(v), 5) for v in hi - lo_])); out += b1 + b2
    y = lambda v: [round(v[0], 4), round(v[2], 4), round(-v[1], 4)]
    json.dump(dict(eye=y(EYES[VIEW][0]), to=y(EYES[VIEW][1]), fov=round(math.degrees(2 * math.atan(18 / cam.lens * H_ / W_)), 4), aspect=W_ / H_, margin=MARGIN, plate=y((PX, PY, TOP + .035)), mug=y((MX, MY, TOP + .068)), flame=y((LX, LY, TOP + FZ)), parts=head), open(os.path.join(OUT, "table.json"), "w")); open(os.path.join(OUT, "table.bin"), "wb").write(out); print("shapes", len(out))
