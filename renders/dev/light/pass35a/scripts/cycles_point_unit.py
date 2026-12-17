"""K2: Cycles point light convention, measured. Point light of power P = 4 pi I (I = 1), radius as the flash
(shop_se.json flash.source_m / 2), soft falloff as Blender's default, over a white diffuse plane at distances
r = 0.5, 1, 1.7, 3 m, camera looking at the foot point. Expected radiance under E = I / r^2: L = 1 / (pi r^2).
  blender -b --factory-startup --python-exit-code 1 -P build/p35a/cycles_point_unit.py"""
import json, math, bpy, numpy as np
LIGHT = json.load(open("world/lighting/shop_se.json"))
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = 256; sc.cycles.use_denoising = False
sc.render.resolution_x = sc.render.resolution_y = 32; sc.world = bpy.data.worlds.new("w"); sc.world.use_nodes = True
sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.0
sc.view_settings.view_transform = "Standard"; sc.view_settings.look = "None"; sc.view_settings.exposure = 0; sc.view_settings.gamma = 1
sc.cycles.max_bounces = 0
bpy.ops.mesh.primitive_plane_add(size=50); pl = bpy.context.object
m = bpy.data.materials.new("w"); m.use_nodes = True; bs = m.node_tree.nodes["Principled BSDF"]
bs.inputs["Base Color"].default_value = (1, 1, 1, 1); bs.inputs["Roughness"].default_value = 1.0
for k in ("Specular IOR Level",):
    if k in bs.inputs: bs.inputs[k].default_value = 0.0
pl.data.materials.append(m)
fd = bpy.data.lights.new("p", "POINT"); fd.energy = 4 * math.pi; fd.shadow_soft_size = LIGHT["flash"].get("source_m", 0.16) / 2
lo = bpy.data.objects.new("p", fd); sc.collection.objects.link(lo)
cd = bpy.data.cameras.new("c"); cd.lens = 200; co = bpy.data.objects.new("c", cd); sc.collection.objects.link(co); sc.camera = co
out = {"radius": fd.shadow_soft_size, "soft_falloff": getattr(fd, "use_soft_falloff", None)}
for r in (0.5, 1.0, 1.7, 3.0):
    lo.location = (0, 0, r); co.location = (0.0, 0.0, r * 0.5); co.rotation_euler = (0, 0, 0)
    sc.render.filepath = f"//cyc_unit_{r}.exr"
    sc.render.image_settings.file_format = "OPEN_EXR"
    bpy.ops.render.render(write_still=False)
    px = np.array(bpy.data.images["Render Result"].pixels[:]) if False else None
    sc.render.filepath = "build/p35a/cyc_unit.exr"; bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load("build/p35a/cyc_unit.exr"); a = np.array(img.pixels[:]).reshape(-1, 4)[:, 0]; bpy.data.images.remove(img)
    out[str(r)] = {"radiance": float(a.mean()), "expected_1_over_pi_r2": 1 / (math.pi * r * r), "ratio": float(a.mean()) * math.pi * r * r}
print("UNIT", json.dumps(out))
