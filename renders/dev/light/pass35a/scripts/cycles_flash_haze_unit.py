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
res = {}
for case, hz, vvs in (("no haze", False, True), ("haze, light volume-scatter visible", True, True), ("haze, light volume-scatter off (light_pass.py)", True, False)):
    for ob in haze: ob.hide_render = not hz
    lo.visible_volume_scatter = vvs
    for x in (0.0, 1.0, 1.5):
        co.location = (x, 0, 0.3); co.rotation_euler = (0, 0, 0)
        sc.render.filepath = "build/p35a/cyc_unit2.exr"; sc.render.image_settings.file_format = "OPEN_EXR"
        bpy.ops.render.render(write_still=True)
        img = bpy.data.images.load(sc.render.filepath); a = np.array(img.pixels[:]).reshape(-1, 4)[:, 0]; bpy.data.images.remove(img)
        d = math.hypot(x, 2.438); cos = 2.438 / d
        res[f"{case} | x {x}"] = round(float(a.mean()) / (cos / (math.pi * d * d)), 4)
print("UNIT2", json.dumps(res, indent=1))
