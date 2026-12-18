# Light pass 36: does a volume-only box count as an occluder for the AO node? Plane under a box 1 cm above it; AO with the
# box visible, hidden, and visible_shadow off. Run: blender -b -P aotest.py
import bpy, math
import numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = 64; sc.cycles.device = "CPU"
sc.cycles.use_adaptive_sampling = False; sc.cycles.use_denoising = False
sc.render.resolution_x = 32; sc.render.resolution_y = 32
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[1].default_value = 1.0
bpy.ops.mesh.primitive_plane_add(size=20); pl = bpy.context.active_object
m = bpy.data.materials.new("m"); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
o = nt.nodes.new("ShaderNodeOutputMaterial"); ao = nt.nodes.new("ShaderNodeAmbientOcclusion"); ao.samples = 6
ao.inputs["Distance"].default_value = 0.6
em = nt.nodes.new("ShaderNodeEmission"); nt.links.new(ao.outputs["AO"], em.inputs["Color"]); nt.links.new(em.outputs[0], o.inputs["Surface"])
pl.data.materials.append(m)
bpy.ops.mesh.primitive_cube_add(size=1); bx = bpy.context.active_object
bx.location = (0, 0, 0.01 + 1.0); bx.scale = (30, 30, 2.0)
vm = bpy.data.materials.new("v"); vm.use_nodes = True; vt = vm.node_tree; vt.nodes.clear()
vo = vt.nodes.new("ShaderNodeOutputMaterial"); vs = vt.nodes.new("ShaderNodeVolumeScatter"); vs.inputs["Density"].default_value = 0.005
vt.links.new(vs.outputs[0], vo.inputs["Volume"]); bx.data.materials.append(vm)
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (0, 0, 1.5); cam.rotation_euler = (0, 0, 0)  # looking straight down
def run(tag):
    sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_depth = "16"
    f = "/private/tmp/claude-501/s/702063390616/scratchpad/ao.png"; sc.render.filepath = f
    sc.view_settings.view_transform = "Standard"
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(f); a = np.array(im.pixels[:]).reshape(32, 32, 4)[..., 0]
    print(f"RES {tag}: AO (display-encoded) mean {a.mean():.3f}")
    bpy.data.images.remove(im)
run("with volume box (as light_pass)")
bx.hide_render = True; run("box hidden")
bx.hide_render = False
for attr in ("visible_shadow", "visible_diffuse", "visible_glossy", "visible_transmission", "visible_volume_scatter"):
    setattr(bx, attr, False); run(f"box {attr} False"); setattr(bx, attr, True)
