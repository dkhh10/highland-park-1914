"""mat-ceiling-albedo: does the Cycles Diffuse Color pass carry the camera ray's volume transmittance? 32 px, 64 spp.
  blender -b --factory-startup -P voltest.py -- <outdir>"""
# Does Cycles' Diffuse Color pass carry the camera ray's volume transmittance? Plane (diffuse 0.5) seen through a
# homogeneous absorbing/scattering box of known optical depth; compare Diffuse Color, Diffuse Direct, Combined.
import bpy, numpy as np, os, sys, math
OUT = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = 64; sc.cycles.use_adaptive_sampling = False
sc.cycles.use_denoising = False
sc.render.resolution_x = sc.render.resolution_y = 32
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 1.0
bpy.ops.mesh.primitive_plane_add(size=50, location=(0, 0, 0))
pl = bpy.context.object
mt = bpy.data.materials.new("p"); mt.use_nodes = True
b = mt.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (0.5, 0.5, 0.5, 1); b.inputs["Roughness"].default_value = 0.85
pl.data.materials.append(mt)
results = {}
for dens in (0.0, 0.05):
    for o in [o for o in bpy.data.objects if o.name.startswith("vol")]:
        bpy.data.objects.remove(o)
    if dens > 0:
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 5)); v = bpy.context.object; v.name = "vol"; v.scale = (40, 40, 9.6)
        vm = bpy.data.materials.new("v"); vm.use_nodes = True; nt = vm.node_tree; nt.nodes.clear()
        o_ = nt.nodes.new("ShaderNodeOutputMaterial"); pv = nt.nodes.new("ShaderNodeVolumePrincipled")
        pv.inputs["Density"].default_value = dens; pv.inputs["Color"].default_value = (0.5, 0.5, 0.5, 1)
        nt.links.new(pv.outputs[0], o_.inputs["Volume"]); v.data.materials.append(vm)
    cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); co.location = (0, 0, 10); sc.camera = co
    vl = sc.view_layers[0]
    for k in ("diffuse_direct", "diffuse_indirect", "diffuse_color", "glossy_color"):
        setattr(vl, f"use_pass_{k}", True)
    for k in ("volume_direct", "volume_indirect"):
        setattr(vl.cycles, f"use_pass_{k}", True)
    ims = sc.render.image_settings
    try:
        ims.media_type = "MULTI_LAYER_IMAGE"
    except Exception:
        pass
    ims.file_format = "OPEN_EXR_MULTILAYER"; ims.color_depth = "32"
    p = os.path.join(OUT, f"vt_{dens}.exr"); sc.render.filepath = p
    bpy.ops.render.render(write_still=True)
    import OpenImageIO as oiio
    i = oiio.ImageInput.open(p); r = {}; si = 0
    while i.seek_subimage(si, 0):
        sp = i.spec(); a = i.read_image(si, 0, 0, sp.nchannels, "float").reshape(sp.height, sp.width, sp.nchannels)
        for j, n in enumerate(sp.channelnames):
            if n.endswith(".R") or n.endswith(".X") or n == "R":
                r[f"{si}:{n}"] = float(a[8:24, 8:24, j].mean())
        si += 1
    i.close()
    results[dens] = r
    print("DENS", dens, {k: round(v, 4) for k, v in r.items()})
# optical depth of the path from camera (z 10) to plane: box z 0.2..9.8 -> 9.6 m x density
print("T expected for dens 0.05:", math.exp(-0.05 * 9.6))
