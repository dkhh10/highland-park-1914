# Light pass 40: does a Cycles DIFFUSE bake carry a volume's extinction when the baked texel sits inside the volume box?
#   blender -b --factory-startup -P bakevoltest.py -- <density> <absorptionColour>
# Scene: a 2 x 2 m plane (bake target, white diffuse) at z = 0 facing up, a 400 m emissive ceiling (radiance 1) at z = H,
# no world light. A volume box (Volume Absorption, density s, colour c) encloses both, its faces 2 m clear of them.
# Expected irradiance ratio with / without the box for absorption k = s (1 - c): 2 E3(k H) (uniform-radiance
# hemisphere of an infinite plane through a slab of optical depth k H; E3 the exponential integral of order 3).
import bpy, numpy as np, sys, math
a_ = sys.argv[sys.argv.index('--') + 1:]
s = float(a_[0]); c = float(a_[1]); H = 10.0
GAP = float(a_[2]) if len(a_) > 2 else -2.0   # light pass 40: box bottom at z = GAP (negative: the box encloses the plane)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 256
sc.cycles.use_adaptive_sampling = False
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0
def mat_emit():
    m = bpy.data.materials.new('e'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission'); e.inputs[1].default_value = 1
    nt.links.new(e.outputs[0], o.inputs[0]); return m
def mat_diff():
    m = bpy.data.materials.new('d'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); d = nt.nodes.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (1, 1, 1, 1)
    nt.links.new(d.outputs[0], o.inputs[0]); return m
bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, H)); ce = bpy.context.object
ce.rotation_euler = (math.pi, 0, 0); ce.data.materials.append(mat_emit())
bpy.ops.mesh.primitive_plane_add(size=2, location=(0, 0, 0)); pl = bpy.context.object; pl.data.materials.append(mat_diff())
img = bpy.data.images.new('bk', 16, 16, alpha=True, float_buffer=True)
nt = pl.data.materials[0].node_tree; tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = img; nt.nodes.active = tn
def bake():
    for o in bpy.context.view_layer.objects: o.select_set(False)
    pl.select_set(True); bpy.context.view_layer.objects.active = pl
    bk = sc.render.bake; bk.use_pass_direct = True; bk.use_pass_indirect = True; bk.use_pass_color = False; bk.margin = 0
    bpy.ops.object.bake(type='DIFFUSE')
    a = np.empty(16 * 16 * 4, np.float32); img.pixels.foreach_get(a); return a.reshape(-1, 4)[:, 0].mean()
e0 = bake()
z0, z1 = GAP, H + 2
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, (z0 + z1) / 2)); cb = bpy.context.object; cb.scale = (440, 440, z1 - z0)
vm = bpy.data.materials.new('v'); vm.use_nodes = True; vt = vm.node_tree; vt.nodes.clear()
vo = vt.nodes.new('ShaderNodeOutputMaterial'); va = vt.nodes.new('ShaderNodeVolumeAbsorption'); va.inputs['Density'].default_value = s
va.inputs['Color'].default_value = (c, c, c, 1); vt.links.new(va.outputs[0], vo.inputs['Volume']); cb.data.materials.append(vm)
e1 = bake()
k = s * (1 - c) * (H - max(GAP, 0))
# E3(x) by numerical integration: E3(x) = int_0^1 mu e^(-x/mu) dmu
mu = np.linspace(1e-6, 1, 200001); E3 = np.trapezoid(mu * np.exp(-k / mu), mu)
print(f"RESULT gap {GAP} density {s} colour {c} E_no_box {e0:.5f} E_box {e1:.5f} ratio {e1 / e0:.4f} expected 2E3(kH) {2 * E3:.4f} (kH {k:.3f})")
