# Light pass 39: Cycles Volume Absorption check. blender -b --factory-startup -P voltest.py -- <colour>. Colour 0.8 (node default) gives T 0.81 = exp(-(1-0.8) x 1), colour 0 gives exp(-1): absorption = density x (1 - colour).
import bpy, numpy as np, sys
# camera looks at an emissive plane (radiance 1) through a 10 m box: absorption only (density 0.1, colour c) -> T
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=16; sc.cycles.device='CPU'
sc.render.resolution_x=sc.render.resolution_y=8
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[1].default_value=0
bpy.ops.mesh.primitive_plane_add(size=50, location=(0,0,-20)); pl=bpy.context.object
m=bpy.data.materials.new('e'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear()
o=nt.nodes.new('ShaderNodeOutputMaterial'); e=nt.nodes.new('ShaderNodeEmission'); e.inputs[1].default_value=1; nt.links.new(e.outputs[0],o.inputs[0]); pl.data.materials.append(m)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0,0,-5)); cb=bpy.context.object; cb.scale=(60,60,10)
vm=bpy.data.materials.new('v'); vm.use_nodes=True; vt=vm.node_tree; vt.nodes.clear()
vo=vt.nodes.new('ShaderNodeOutputMaterial'); va=vt.nodes.new('ShaderNodeVolumeAbsorption'); va.inputs['Density'].default_value=0.1
col=float(sys.argv[-1]); va.inputs['Color'].default_value=(col,col,col,1)
vt.links.new(va.outputs[0], vo.inputs['Volume']); cb.data.materials.append(vm)
print('default absorption colour', tuple(bpy.data.materials.new('t').node_tree.nodes.new('ShaderNodeVolumeAbsorption').inputs['Color'].default_value) if False else '')
bpy.ops.object.camera_add(location=(0,0,2)); sc.camera=bpy.context.object
sc.view_settings.view_transform='Standard'
sc.render.filepath='/tmp/voltest39.exr'; sc.render.image_settings.file_format='OPEN_EXR'
bpy.ops.render.render(write_still=True)
img=bpy.data.images.load(sc.render.filepath); px=np.array(img.pixels[:]).reshape(-1,4)
print('RESULT colour',col,'T',px[:,0].mean(),'exp(-1)',np.exp(-1),'exp(-(1-c))',np.exp(-(1-col)))
