"""K2: Cycles point light (flash radius, power 4 pi) at z = 2.438 m (pan.height_m) over a white Lambert plane, with
the two haze layers of light_pass.py add_haze (1 mm gaps at the 8 ft split, densities of shop_se.json) on/off and the
light's visible_volume_scatter on/off. Camera 0.3 m above the plane looking down at points under and beside the lamp.
Reports the plane's radiance x pi / albedo (E/pi) against I cos / (pi d^2) (I = 1).
  blender -b --factory-startup --python-exit-code 1 -P build/p35a/cycles_flash_haze_unit.py"""
import json, math, bpy, numpy as np
LIGHT = json.load(open("world/lighting/shop_se.json")); h = LIGHT["haze"]; FT = 0.3048
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = 512; sc.cycles.use_denoising = False
sc.render.resolution_x = sc.render.resolution_y = 16; sc.world = bpy.data.worlds.new("w"); sc.world.use_nodes = True
sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.0
sc.view_settings.view_transform = "Standard"; sc.view_settings.look = "None"
sc.cycles.max_bounces = 8; sc.cycles.diffuse_bounces = 0; sc.cycles.use_light_tree = True
bpy.ops.mesh.primitive_plane_add(size=60); pl = bpy.context.object
m = bpy.data.materials.new("w"); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
o_ = nt.nodes.new("ShaderNodeOutputMaterial"); df = nt.nodes.new("ShaderNodeBsdfDiffuse"); df.inputs["Color"].default_value = (1, 1, 1, 1)
nt.links.new(df.outputs[0], o_.inputs["Surface"]); pl.data.materials.append(m)
fd = bpy.data.lights.new("p", "POINT"); fd.energy = 4 * math.pi; fd.shadow_soft_size = LIGHT["flash"].get("source_m", 0.16) / 2
lo = bpy.data.objects.new("p", fd); sc.collection.objects.link(lo); lo.location = (0, 0, 2.438)
cd = bpy.data.cameras.new("c"); cd.lens = 400; co = bpy.data.objects.new("c", cd); sc.collection.objects.link(co); sc.camera = co
split, top, GAP = h["layerSplit_ft"] * FT, h["top_ft"] * FT, 0.001
haze = []
for nm, za, zb, sig in (("floor", 0.01, split - GAP, h["extinction_per_m"]["floor"]), ("roof", split + GAP, top, h["extinction_per_m"]["roof"])):
    bpy.ops.mesh.primitive_cube_add(size=1.0); ob = bpy.context.object; ob.location = (0, 0, (za + zb) / 2); ob.scale = (60, 60, zb - za)
    mm = bpy.data.materials.new(nm); mm.use_nodes = True; t = mm.node_tree; t.nodes.clear()
    out = t.nodes.new("ShaderNodeOutputMaterial"); vs = t.nodes.new("ShaderNodeVolumeScatter"); va = t.nodes.new("ShaderNodeVolumeAbsorption"); ad = t.nodes.new("ShaderNodeAddShader")
    vs.inputs["Color"].default_value = (*h["color_linear"], 1); vs.inputs["Density"].default_value = sig * h["singleScatterAlbedo"]; vs.inputs["Anisotropy"].default_value = h["anisotropy_g"]
    va.inputs["Density"].default_value = sig * (1 - h["singleScatterAlbedo"])
    t.links.new(vs.outputs[0], ad.inputs[0]); t.links.new(va.outputs[0], ad.inputs[1]); t.links.new(ad.outputs[0], out.inputs["Volume"])
    ob.data.materials.append(mm); haze.append(ob)
vl = sc.view_layers[0]; vl.use_pass_diffuse_direct = True
try:
    sc.render.image_settings.media_type = "MULTI_LAYER_IMAGE"
except Exception:
    pass
sc.render.image_settings.file_format = "OPEN_EXR_MULTILAYER"
import OpenImageIO as oiio
res = {}
for case, hz in (("no haze", False), ("haze (light volume-scatter off)", True)):
    for ob in haze: ob.hide_render = not hz
    lo.visible_volume_scatter = False
    for dcam in (0.3, 1.5, 3.0, 5.0):
        tgt = (1.0, 0.0, 0.0)
        co.location = (1.0 - dcam * 0.8, 0.0, 0.0 + dcam * 0.6)
        import mathutils
        dirv = mathutils.Vector(tgt) - co.location
        co.rotation_euler = dirv.to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = "build/p35a/cyc_unit3.exr"
        bpy.ops.render.render(write_still=True)
        inp = oiio.ImageInput.open(sc.render.filepath); vals = {}; si = 0
        while inp.seek_subimage(si, 0):
            spec = inp.spec(); px = inp.read_image(si, 0, 0, spec.nchannels, "float").reshape(-1, spec.nchannels)
            for i, n in enumerate(spec.channelnames): vals[n] = float(px[:, i].mean())
            si += 1
        inp.close()
        d = math.hypot(1.0, 2.438); cos = 2.438 / d; e = cos / (math.pi * d * d)
        comb = [v for k, v in vals.items() if k.endswith("Combined.R")][0]; ddr = [v for k, v in vals.items() if "DiffDir" in k and k.endswith(".R")]
        res[f"{case} | camera {dcam} m"] = {"combined/expected": round(comb / e, 4), "diffdir/expected": round(ddr[0] / e, 4) if ddr else None}
print("UNIT3", json.dumps(res, indent=1))
