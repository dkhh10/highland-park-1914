# The kitchen table of the letter (D518), built and photographed in Cycles. The room is imagined; what stands in it is plausible for a Detroit worker's home of January 1914 (S450 to S453), all sizes `estimate`.
#   blender -b -t 4 --factory-startup -P build.py -- DL JACKET.npz OUT --view A|B --state hot|cold [--w 960 --h 540 --spp 64] [--final]
# DL: CC0 models and textures of Poly Haven (docs/showpiece/credits.md). Metres, z up; his place is at +y, the eye of view A at -y.
# --final: two pictures (everything; the room without the things on the table) in two lights (lamp; window) as EXR, and the shapes they are thrown on.
import bpy, bmesh, sys, math, random, os
import numpy as np
from mathutils import Vector, Matrix, Euler, noise
A = sys.argv[sys.argv.index("--") + 1:]
DL, JACKET, OUT = A[:3]
opt = lambda n, d: type(d)(A[A.index("--" + n) + 1]) if "--" + n in A else d
VIEW, STATE, COLD = opt("view", "A"), opt("state", "hot"), opt("state", "hot") == "cold"
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; COL = S.collection
TOP = .755                                   # height of the table
FRONT = []                                   # what stands on the table: its own layer

# ---------- materials
def mat(name, color=(.5, .5, .5), rough=.5, metal=0., **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    for k, v in kw.items(): b.inputs[k.replace("_", " ")].default_value = v
    return m
class N:
    """A few nodes in a line."""
    def __init__(s, m): s.m, s.t, s.b = m, m.node_tree, m.node_tree.nodes["Principled BSDF"]
    def new(s, kind, **kw):
        n = s.t.nodes.new(kind)
        for k, v in kw.items(): setattr(n, k, v)
        return n
    def link(s, a, b): s.t.links.new(a, b)
    def coord(s, scale=1., kind="Object", rot=(0, 0, 0)):
        c, p = s.new("ShaderNodeTexCoord"), s.new("ShaderNodeMapping"); s.link(c.outputs[kind], p.inputs[0]); p.inputs["Scale"].default_value = (scale,) * 3 if isinstance(scale, (int, float)) else scale; p.inputs["Rotation"].default_value = rot; return p.outputs[0]
    def noise(s, scale, detail=4, rough=.55, co=None, dist=0.):
        n = s.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = detail; n.inputs["Roughness"].default_value = rough; n.inputs["Distortion"].default_value = dist
        s.link(co or s.coord(), n.inputs["Vector"]); return n.outputs["Fac"] if "Fac" in n.outputs else n.outputs[0]
    def ramp(s, x, *stops):
        r = s.new("ShaderNodeValToRGB"); e = r.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for q, (p, c) in zip(e, stops): q.position = p; q.color = (*(c if isinstance(c, tuple) else (c,) * 3), 1)
        s.link(x, r.inputs[0]); return r.outputs[0]
    def mix(s, f, a, b, how="MIX"):
        n = s.new("ShaderNodeMix", data_type="RGBA", blend_type=how); i = n.inputs
        for sock, v in ((i[0], f), (i[6], a), (i[7], b)):
            if hasattr(v, "is_output"): s.link(v, sock)
            else: sock.default_value = v if isinstance(v, (int, float)) else (*v, 1)
        return n.outputs[2]
    def math(s, op, a, b=0.):
        n = s.new("ShaderNodeMath", operation=op)
        for k, v in enumerate((a, b)):
            if hasattr(v, "is_output"): s.link(v, n.inputs[k])
            else: n.inputs[k].default_value = v
        return n.outputs[0]
    def bump(s, h, dist=.001, strength=1., after=None):
        n = s.new("ShaderNodeBump"); n.inputs["Distance"].default_value = dist; n.inputs["Strength"].default_value = strength; s.link(h, n.inputs["Height"])
        if after: s.link(after, n.inputs["Normal"])
        s.link(n.outputs[0], s.b.inputs["Normal"]); return n.outputs[0]
    def set(s, k, v): s.link(v, s.b.inputs[k])
def pic(m, folder, scale, tint=(1, 1, 1), sat=1., strength=1., files=("Diffuse", "Rough", "nor_gl"), kind="Object", rot=(0, 0, 0), box=True):
    n = N(m); co = n.coord(scale, kind, rot)
    def im(f, data):
        t = n.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(f"{DL}/{folder}/{f}.jpg", check_existing=True)
        if data: t.image.colorspace_settings.name = "Non-Color"
        if box: t.projection = 'BOX'; t.projection_blend = .2
        n.link(co, t.inputs[0]); return t.outputs[0]
    h = n.new("ShaderNodeHueSaturation"); h.inputs["Saturation"].default_value = sat; n.link(im(files[0], False), h.inputs["Color"])
    c = n.mix(1., h.outputs[0], tint, "MULTIPLY"); n.set("Base Color", c); r = im(files[1], True); n.set("Roughness", r)
    k = n.new("ShaderNodeNormalMap"); k.inputs["Strength"].default_value = strength; n.link(im(files[2], True), k.inputs["Color"]); n.set("Normal", k.outputs[0]); return n, c, k.outputs[0]

# ---------- shapes
def obj(name, bm, m=None, smooth=True, front=False, at=None, rot=None):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); COL.objects.link(o)
    if smooth: me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    if m: me.materials.append(m)
    if at: o.location = at
    if rot: o.rotation_euler = rot
    if front: FRONT.append(o)
    return o
def lathe(name, prof, m, n=96, **kw):
    bm = bmesh.new(); rings = []
    for r, z in prof: rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z)) for i in range(n)] if r > 1e-6 else [bm.verts.new((0, 0, z))])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            if len(a) == 1 and len(b) == 1: break
            if len(a) == 1: bm.faces.new((a[0], b[j], b[i]))
            elif len(b) == 1: bm.faces.new((a[i], a[j], b[0]))
            else: bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return obj(name, bm, m, **kw)
def spline(P, k=8):
    """A soft line through the points of a profile."""
    out = []; P = [Vector((*p, 0)) for p in P]
    for i in range(len(P) - 1):
        a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        for j in range(k):
            t = j / k; q = .5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3); out.append((max(0, q.x), q.y))
    return out + [(P[-1].x, P[-1].y)]
def cube(name, c, h, m, bev=.004, front=False, rot=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2)
    for v in bm.verts: v.co = Vector((v.co.x * h[0], v.co.y * h[1], v.co.z * h[2]))
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=2, affect='EDGES')
    return obj(name, bm, m, at=c, front=front, rot=rot, smooth=False)
def wire(name, P, r, m, front=False, cyc=False, at=None, rot=None):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 4; s = c.splines.new('NURBS'); s.points.add(len(P) - 1)
    for q, p in zip(s.points, P): q.co = (*p, 1)
    s.use_endpoint_u = True; s.order_u = 3; s.use_cyclic_u = cyc; s.resolution_u = 6
    t = bpy.data.objects.new(name, c); COL.objects.link(t); me = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(t)
    bm = bmesh.new(); bm.from_mesh(me); return obj(name, bm, m, front=front, at=at, rot=rot)
def flat(name, outline, thick, lift, m, voxel=.0011, **kw):
    """Cutlery: an outline (x, y) with a thickness, bent by lift(x, y)."""
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = thick / 2; c.bevel_depth = thick * .3; c.offset = -thick * .3
    for O in outline if isinstance(outline[0][0], tuple) else [outline]:
        s = c.splines.new('POLY'); s.points.add(len(O) - 1); s.use_cyclic_u = True
        for q, p in zip(s.points, O): q.co = (*p, 0, 1)
    t = bpy.data.objects.new(name, c); COL.objects.link(t); r = t.modifiers.new("r", "REMESH"); r.mode = 'VOXEL'; r.voxel_size = voxel; sm = t.modifiers.new("s", "SMOOTH"); sm.iterations = 2
    bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(t)
    bm = bmesh.new(); bm.from_mesh(me)
    for v in bm.verts: v.co.z += lift(v.co.x, v.co.y)
    return obj(name, bm, m, front=True, **kw)
def lump(name, size, m, seed, detail=.18, freq=1.3, power=1., sub=4, **kw):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    for v in bm.verts:
        p = v.co.copy(); q = Vector([math.copysign(abs(t) ** power, t) for t in p]); k = 1 + detail * noise.noise(p * freq + Vector((seed * 7.3, seed, 0))) + detail * .3 * noise.noise(p * freq * 3.7 + Vector((seed, 0, 5))); v.co = Vector((q.x * size[0], q.y * size[1], q.z * size[2])) * k
    return obj(name, bm, m, front=True, **kw)
def load(a):
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f"{DL}/{a}/{a}.gltf"); return [o for o in bpy.data.objects if o not in old]

# ---------- the room
wall = mat("wall"); n, c, nn = pic(wall, "painted_plaster_wall", .6, (.50, .47, .33), .8, .8)
c = n.mix(n.ramp(n.noise(1.7, 5), (.35, .0), (.75, .75)), c, (.30, .24, .15), "MULTIPLY"); n.set("Base Color", c)
wood = mat("trim", (.16, .11, .065), .45); n = N(wood); g = n.noise(6, 6, .6, n.coord((14, 14, .8))); n.set("Base Color", n.ramp(g, (.3, (.10, .062, .034)), (.7, (.21, .14, .08)))); n.bump(g, .0006); n.set("Roughness", n.ramp(n.noise(9), (.3, .32), (.7, .6)))
floor = mat("floor"); pic(floor, "wood_floor_worn", .55, (.38, .33, .30), .7, 1.2, rot=(0, 0, math.pi / 2))
dark = mat("dark", (.004, .004, .005), 1)
BACK, SIDE = 1.95, 2.3
cube("floor", (0, 0, -.02), (3.2, 3.2, .02), floor, 0)
DX = (.92, 1.68)                             # the doorway into the dark room where he lies: nothing of him is seen
def wallpiece(x0, x1, z0, z1, m=wall, y=BACK, t=.05): return cube("wall", ((x0 + x1) / 2, y + t, (z0 + z1) / 2), ((x1 - x0) / 2, t, (z1 - z0) / 2), m, 0)
WX, WZ = (-1.52, -.84), (1.02, 1.98)
for a in ((-3, WX[0], 0, 2.7), (WX[1], DX[0], 0, 2.7), (DX[1], 3, 0, 2.7), (WX[0], WX[1], 0, WZ[0]), (WX[0], WX[1], WZ[1], 2.7), (DX[0], DX[1], 2.03, 2.7)): wallpiece(*a)
cube("ceiling", (0, 0, 2.72), (3.2, 3.2, .02), wall, 0)
for x in (-SIDE - .05, SIDE + .05): cube("side", (x, 0, 1.35), (.05, 3.2, 1.35), wall, 0)
cube("front wall", (0, -2.3, 1.35), (3, .05, 1.35), wall, 0)
def boards(x0, x1, y=BACK, z1=.96):          # narrow tongued boards to the height of a chair, as on the door of S450
    k = round((x1 - x0) / .062); w = (x1 - x0) / k
    for i in range(k): cube("board", (x0 + w * (i + .5), y - .006, z1 / 2), (w / 2 - .0012, .008, z1 / 2), wood, .003)
    cube("rail", ((x0 + x1) / 2, y - .012, z1 + .018), ((x1 - x0) / 2, .018, .022), wood, .005); cube("skirt", ((x0 + x1) / 2, y - .014, .07), ((x1 - x0) / 2, .012, .07), wood, .004)
boards(-2.3, DX[0] - .09); boards(DX[1] + .09, 2.3)
for x in (DX[0] - .045, DX[1] + .045): cube("jamb", (x, BACK - .012, 1.02), (.047, .022, 1.02), wood, .005)
cube("lintel", (sum(DX) / 2, BACK - .012, 2.09), ((DX[1] - DX[0]) / 2 + .11, .024, .055), wood, .005)
cube("beyond", (sum(DX) / 2, BACK + 1.7, 1.2), (1.2, .02, 1.3), dark, 0)
leaf = cube("door", (DX[1] - .33, BACK + .30, 1.0), (.38, .018, 1.0), wood, .004, rot=(0, 0, math.radians(-52)))
# the window: night and snow light, frost on the panes
pane = mat("pane", (.0, .0, .0), .25); n = N(pane); fr = n.ramp(n.math('ADD', n.noise(7, 4, .5), n.math('MULTIPLY', n.math('SUBTRACT', n.noise(55, 8, .75, dist=2.5), .5), 1.3)), (.36, .0), (.70, 1.)); e = n.mix(fr, (.05, .09, .16), (.30, .42, .62)); n.set("Emission Color", e); pane.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = .05
o = cube("pane", ((WX[0] + WX[1]) / 2, BACK + .05, (WZ[0] + WZ[1]) / 2), ((WX[1] - WX[0]) / 2, .004, (WZ[1] - WZ[0]) / 2), pane, 0); o.lightgroup = "cold"
xm = (WX[0] + WX[1]) / 2; zm = (WZ[0] + WZ[1]) / 2
for x in (WX[0] - .035, WX[1] + .035): cube("casing", (x, BACK - .012, zm), (.045, .02, .55), wood, .005)
for z, h in ((WZ[1] + .04, .045), (WZ[0] - .02, .028)): cube("casing", (xm, BACK - .02, z), (.44, .03, h), wood, .005)
for z, h in ((WZ[1] - .02, .022), (WZ[0] + .03, .025), (zm, .02)): cube("sash", (xm, BACK + .025, z), (.34, .018, h), wood, .003)
for x, h in ((WX[0] + .02, .02), (WX[1] - .02, .02), (xm, .011)): cube("sash", (x, BACK + .025, zm), (h, .018, .48), wood, .003)

# ---------- the table and its oilcloth
hx, hy = .60, .35
deal = mat("deal"); pic(deal, "kitchen_wood", 1.2, (.55, .42, .30), .9)
for x in (-1, 1):
    for y in (-1, 1): cube("leg", (x * (hx - .06), y * (hy - .06), .35), (.028, .028, .35), deal, .005)
for y in (-1, 1): cube("apron", (0, y * (hy - .055), .67), (hx - .06, .011, .055), deal, .003)
cube("top", (0, 0, TOP - .016), (hx - .006, hy - .006, .0125), deal, .003)
oil = mat("oilcloth", rough=.3, Coat_Weight=.0); n = N(oil); uv = n.new("ShaderNodeTexCoord").outputs["UV"]
sep = n.new("ShaderNodeSeparateXYZ"); n.link(uv, sep.inputs[0])
def stripe(s, period, w):
    f = n.math("FRACT", n.math("MULTIPLY", s, 1 / period)); return n.math("SUBTRACT", 1., n.math("SMOOTH_MIN", 1., n.math("MULTIPLY", n.math("ABSOLUTE", n.math("SUBTRACT", f, .5)), period / w)))
def band(s): return n.math("LESS_THAN", n.math("FRACT", n.math("MULTIPLY", s, 1 / .046)), .5)
bx, by = band(sep.outputs[0]), band(sep.outputs[1])
chk = n.mix(n.math("MULTIPLY", n.math("ADD", bx, by), .5), (.60, .55, .43), (.085, .125, .19))
fade = n.ramp(n.noise(5.5, 8, .65, uv), (.42, 0.), (.72, .55)); base = n.mix(fade, chk, (.52, .46, .34))
crease = n.math("MAXIMUM", stripe(n.math("ADD", sep.outputs[0], .21), .42, .0035), stripe(n.math("ADD", sep.outputs[1], .13), .30, .0035))
wear = n.math("MULTIPLY", crease, n.ramp(n.noise(38, 6, .7, uv), (.40, 0.), (.56, 1.)))
base = n.mix(wear, base, (.30, .24, .16)); stain = n.ramp(n.noise(3.1, 7, .6, uv, 1.), (.55, 1.), (.78, .55)); n.set("Base Color", n.mix(1., base, stain, "MULTIPLY"))
r = n.math("ADD", n.ramp(n.noise(11, 8, .7, uv), (.3, .20), (.75, .46)), n.math("MULTIPLY", wear, .3)); n.set("Roughness", r)
h = n.math("ADD", n.math("MULTIPLY", n.noise(900, 2, .5, uv), .10), n.math("ADD", n.math("MULTIPLY", crease, .8), n.math("MULTIPLY", n.noise(9, 3, .5, uv), 2.2))); n.bump(h, .0011)
bm = bmesh.new(); L = bm.loops.layers.uv.new("UV"); nx, ny, over = 300, 220, .17; G = []
for j in range(ny + 1):
    row = []
    for i in range(nx + 1):
        u, v = (i / nx * 2 - 1) * (hx + over), (j / ny * 2 - 1) * (hy + over); ex, ey = max(0, abs(u) - hx), max(0, abs(v) - hy); d = math.hypot(ex, ey); sx, sy = math.copysign(1, u), math.copysign(1, v)
        bend = .008; a = min(d / bend, math.pi / 2); drop = bend * (1 - math.cos(a)) + max(0, d - bend * math.pi / 2); out = bend * math.sin(a)
        sway = min(1, d / .1) * (.010 + .011 * noise.noise(Vector((u * 6, v * 6, 1.5))) + .006 * noise.noise(Vector((u * 17, v * 17, 4)))) + d * .06
        ux, uy = (ex / d, ey / d) if d > 0 else (0, 0); corner = min(ex, ey) / (max(ex, ey) + 1e-6) if d > 0 else 0
        x = sx * (min(abs(u), hx) + ux * (out + sway) + corner * d * .22); y = sy * (min(abs(v), hy) + uy * (out + sway) + corner * d * .22)
        z = TOP - drop + (.0006 * noise.noise(Vector((u * 9, v * 9, 0))) if d == 0 else 0); row.append((bm.verts.new((x, y, z)), (u, v)))
    G.append(row)
for j in range(ny):
    for i in range(nx):
        q = (G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i]); f = bm.faces.new([p[0] for p in q])
        for l, p in zip(f.loops, q): l[L].uv = p[1]
obj("oilcloth", bm, oil)

# ---------- the lamp
LX, LY = -.36, .10
clear = lambda nm, tint=(1, 1, 1), ior=1.5, r=0.: mat(nm, tint, r, Transmission_Weight=1., IOR=ior)
brass = mat("brass", (.55, .36, .14), .33, 1.); n = N(brass); n.set("Roughness", n.ramp(n.noise(60, 5), (.3, .24), (.7, .5))); n.set("Base Color", n.ramp(n.noise(25, 6), (.35, (.30, .18, .07)), (.65, (.58, .38, .15))))
glass = clear("lamp glass", (.93, .97, .93)); chim = clear("chimney", (1, 1, 1), 1.38); keros = clear("kerosene", (.96, .90, .62), 1.44)
n = N(chim); thin, shine, fr, lay = n.new("ShaderNodeBsdfTransparent"), n.new("ShaderNodeBsdfGlossy"), n.new("ShaderNodeFresnel"), n.new("ShaderNodeMixShader"); fr.inputs[0].default_value = 1.5; shine.inputs["Roughness"].default_value = .03; n.link(n.math("MULTIPLY", fr.outputs[0], .38), lay.inputs[0]); n.link(thin.outputs[0], lay.inputs[1]); n.link(shine.outputs[0], lay.inputs[2]); n.link(lay.outputs[0], n.t.nodes["Material Output"].inputs[0])    # thin glass: as a solid it bent the light and showed a second flame
body = spline([(.062, .0), (.064, .006), (.050, .014), (.022, .030), (.014, .052), (.013, .085), (.018, .102), (.046, .118), (.066, .140), (.070, .164), (.060, .188), (.036, .206), (.022, .212)])
L0 = Vector((LX, LY, TOP + .001)); gl = []
gl.append(lathe("lamp font", [(0, .0)] + body + [(.019, .212)] + spline([(.030, .203), (.055, .186), (.0655, .164), (.0615, .141), (.043, .1225), (.014, .112), (0, .110)]), glass, front=True, at=L0))
gl.append(lathe("oil", [(0, .1105)] + (spline([(.014, .1125), (.043, .123), (.061, .1412), (.0645, .156)]) + [(0, .156)] if not COLD else spline([(.014, .1125), (.043, .123), (.0465, .1258)]) + [(0, .1258)]), keros, front=True, at=L0))
collar = [(.0225, .208), (.0245, .210), (.0245, .220), (.021, .222), (.021, .226), (.033, .229), (.035, .234), (.035, .240), (.040, .243), (.040, .247), (.037, .249), (.037, .252)]
lathe("burner", collar + [(.0355, .252), (.0355, .242), (.018, .240), (.0165, .256), (.0115, .268), (.0085, .268), (.0085, .2)], brass, front=True, at=L0)
wire("wick key", [(.02, 0, .232), (.045, -.004, .231), (.062, -.006, .230)], .0016, brass, True, at=L0, rot=(0, 0, -.9)); k = lathe("wick wheel", [(0, -.001), (.0085, -.001), (.009, 0), (.0085, .001), (0, .001)], brass, 24, front=True, at=L0 + Matrix.Rotation(-.9, 3, 'Z') @ Vector((.063, -.006, .230)), rot=(0, math.pi / 2, -.9))
cp = spline([(.0335, .249), (.0335, .262), (.041, .285), (.0445, .305), (.040, .330), (.030, .362), (.0245, .400), (.0235, .455), (.0250, .474)]); gl.append(lathe("chimney", cp + [(r - .0016, z) for r, z in reversed(cp)] + [cp[0]], chim, front=True, at=L0))
for o in gl: o.visible_shadow = False; o.visible_diffuse = False
FZ = .286 if not COLD else .277; fs = 1. if not COLD else .50
flame = mat("flame", (0, 0, 0), 1); n = N(flame); s2 = n.new("ShaderNodeSeparateXYZ"); n.link(n.new("ShaderNodeTexCoord").outputs["Generated"], s2.inputs[0]); n.set("Emission Color", n.ramp(s2.outputs[2], (.0, (.05, .10, .35)), (.16, (.9, .32, .05)), (.42, (1., .62, .22)), (.9, (.95, .38, .07)))); n.b.inputs["Emission Strength"].default_value = .6 if not COLD else .45
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=24, radius=1)
for v in bm.verts:
    t = (v.co.z + 1) / 2; w = math.sin(math.pi * t ** .62) ** .8 if 0 < t < 1 else 0; a = math.atan2(v.co.y, v.co.x); v.co = Vector((math.cos(a) * w * (.0100 if not COLD else .0140), math.sin(a) * w * .0042, t * .046)) * (1, fs)[1] ; v.co.x += .0012 * math.sin(t * 5)
blaze = obj("flame", bm, flame, front=True, at=L0 + Vector((0, 0, .268)), rot=(0, 0, .5)); blaze.lightgroup = "lamp"; blaze.visible_diffuse = False; blaze.visible_shadow = False; blaze.visible_glossy = False
p = bpy.data.lights.new("lamp", 'POINT'); p.energy = 5.6 if not COLD else 2.7; p.color = (1, .56, .235) if not COLD else (1, .50, .18); p.shadow_soft_size = .011; lo = bpy.data.objects.new("lamp", p); lo.location = L0 + Vector((0, 0, FZ)); COL.objects.link(lo); lo.lightgroup = "lamp"
lo.visible_glossy = False
p = bpy.data.lights.new("night", 'AREA'); p.energy = 1.1; p.color = (.42, .62, 1); p.shape = 'RECTANGLE'; p.size = .62; p.size_y = .9; no = bpy.data.objects.new("night", p); no.location = (xm, BACK - .03, zm); no.rotation_euler = (math.radians(-90), 0, 0); COL.objects.link(no); no.lightgroup = "cold"; no.visible_camera = False; no.visible_glossy = False; no.visible_transmission = False

# ---------- the supper: a stew of meat, potatoes and carrots (S451), bread, coffee
PX, PY = .02, .085
ware = mat("ironstone", (.66, .62, .53), .16, Subsurface_Weight=.05, Coat_Weight=.4); n = N(ware); rad = n.new("ShaderNodeVectorMath", operation="LENGTH"); mp = n.coord((1, 1, 0)); n.link(mp, rad.inputs[0]); line = n.math("MULTIPLY", n.math("GREATER_THAN", rad.outputs["Value"], .1045), n.math("LESS_THAN", rad.outputs["Value"], .1085)); n.set("Base Color", n.mix(line, n.ramp(n.noise(30, 6), (.3, (.60, .56, .47)), (.7, (.70, .665, .58))), (.05, .085, .17)))
pp = spline([(.0, .004), (.050, .004), (.066, .006), (.078, .017), (.085, .0265), (.100, .030), (.1175, .0345), (.1185, .0362), (.1165, .0368), (.099, .0325), (.083, .0295), (.075, .020), (.063, .0095), (.048, .0075), (0, .0075)], 6)
lathe("plate", [(0, .0)] + [(.050, .0)] + pp[8:], ware, 160, front=True, at=(PX, PY, TOP + .001))
gravy = mat("gravy", (.115, .042, .013), .13 if not COLD else .42, Subsurface_Weight=.15, Coat_Weight=.6 if not COLD else .05, Coat_Roughness=.08); gravy.node_tree.nodes["Principled BSDF"].inputs["Subsurface Radius"].default_value = (.004, .0015, .0006); n = N(gravy)
fat = n.ramp(n.noise(42, 7, .62, dist=.8), *(((.43, 0.), (.53, 1.)) if not COLD else ((.36, 0.), (.47, 1.)))); lean = n.ramp(n.noise(130, 5), (.35, (.075, .024, .007)), (.7, (.17, .066, .02)))
if COLD: n.set("Base Color", n.mix(n.math("MULTIPLY", fat, .95), lean, (.66, .57, .43))); n.bump(n.math("ADD", fat, n.noise(220, 4)), .0006)
else: n.set("Base Color", lean); n.bump(n.noise(150, 5), .0007)
random.seed(5)
bm = bmesh.new(); R = .0855; bmesh.ops.create_grid(bm, x_segments=110, y_segments=110, size=1)
for v in bm.verts:
    x, y = v.co.x, v.co.y; rr = max(abs(x), abs(y)); l = math.hypot(x, y); q = Vector((x, y, 0)) * (rr / l if l else 0); e = 1 + .03 * noise.noise(q * 3); v.co = q * R * e; v.co.z = .0298 + .0022 * noise.noise(q * 5) + .0012 * noise.noise(q * 13) - .003 * max(0, rr - .93) / .07
obj("stew", bm, gravy, front=True, at=(PX, PY, TOP + .001))
def food(name, a, b, wet, radius, bumpd=.0007, scale=70):
    m = mat(name, a, .22 if not COLD else .46, Subsurface_Weight=.55, Coat_Weight=(.55 if not COLD else .06), Coat_Roughness=.1); bs = m.node_tree.nodes["Principled BSDF"]; bs.inputs["Subsurface Radius"].default_value = radius; bs.inputs["Subsurface Scale"].default_value = 1.
    n = N(m); g = n.new("ShaderNodeNewGeometry"); sp = n.new("ShaderNodeSeparateXYZ"); n.link(g.outputs["Position"], sp.inputs[0]); up = n.math("SUBTRACT", sp.outputs[2], TOP + .031); soak = n.math("ADD", n.math("MULTIPLY", up, 55.), n.math("MULTIPLY", n.math("SUBTRACT", n.noise(60, 5), .5), 1.5))
    c = n.mix(n.ramp(n.noise(scale, 6), (.3, 0.), (.7, 1.)), a, b)
    if COLD: c = n.mix(n.ramp(n.noise(48, 7, .6, dist=.6), (.40, 0.), (.55, .9 if name == 'meat' else .5)), c, (.60, .52, .40))      # grown cold: the fat stands white, the potatoes have gone grey
    n.set("Base Color", n.mix(n.ramp(soak, (.05, 1.), (.75, wet)), c, (.13, .048, .014))); n.bump(n.noise(scale * 2.2, 6, .65), bumpd); return m
pot = food("potato", (.66, .47, .20), (.75, .58, .30), .06, (.006, .004, .0015)); car = food("carrot", (.62, .17, .018), (.70, .24, .03), .08, (.005, .0015, .0004)); meat = food("meat", (.15, .062, .030), (.25, .115, .06), .35, (.002, .0008, .0004), .0022, 95)
sp = [("p", -.040, .022, .021, .4), ("p", .034, .036, .019, 1.2), ("p", .012, -.043, .020, 2.2), ("p", -.052, -.028, .016, 3.1), ("p", .060, -.012, .015, .2),
      ("m", -.006, .010, .019, .7), ("m", -.022, -.018, .017, 1.9), ("m", .030, -.004, .018, 2.8), ("m", -.012, .050, .016, .1), ("m", .045, -.040, .016, 1.4), ("m", -.034, -.055, .014, 2.4),
      ("c", -.006, -.022, .0125, .5), ("c", .010, .030, .012, 1.8), ("c", -.062, .000, .012, 2.6), ("c", .050, .014, .0115, .9), ("c", .030, -.058, .0115, 2.1), ("c", -.030, .044, .011, 3.0)]
for i, (k, x, y, s, a) in enumerate(sp):
    at = (PX + x, PY + y, TOP + .0315 + {"p": .0035, "m": .0045, "c": .0035}[k] * random.uniform(.6, 1.35)); rot = (random.uniform(-.35, .35), random.uniform(-.35, .35), a)
    if k == "p": lump("potato", (s * 1.15, s * .92, s * .78), pot, i, .30, 1.1, .82, at=at, rot=rot)
    elif k == "m": lump("meat", (s * 1.05, s * .85, s * .72), meat, i, .55, 1.7, .72, 5, at=at, rot=rot)
    else:
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=40, radius1=s, radius2=s * .93, depth=s * 1.0); bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and any(len(f.verts) > 4 for f in e.link_faces)], offset=s * .16, segments=3, affect='EDGES')
        obj("carrot", bm, car, front=True, at=at, rot=(rot[0] * 1.7, rot[1] * 1.7, a))
# cutlery, clean: nobody has touched it
steel = mat("tinned iron", (.42, .40, .37), .30, 1.); n = N(steel); n.set("Roughness", n.ramp(n.noise(90, 6, .7), (.3, .22), (.72, .48))); n.bump(n.noise(500, 3), .00006); n.set("Base Color", n.ramp(n.noise(35, 7), (.35, (.24, .22, .20)), (.6, (.46, .44, .41))))
def fork():
    O = [(-.0035, -.02), (-.0055, -.06), (-.0085, -.115), (-.0075, -.126), (0, -.130), (.0075, -.126), (.0085, -.115), (.0055, -.06), (.0035, -.02), (.0045, -.004), (.0105, .008), (.0122, .020)]
    for i in range(4):
        x = .0122 - i * .0071; O += [(x, .060), (x - .0016, .064), (x - .0031, .060)]
        if i < 3: O += [(x - .0031, .023), (x - .0051, .0195), (x - .0071, .023)]
    return O + [(-.0122, .020), (-.0105, .008), (-.0045, -.004)]
flat("fork", fork(), .0021, lambda x, y: .0025 + .011 * math.exp(-((y + .012) / .035) ** 2) + max(0, y - .02) * .10 + .0015 * max(0, -y - .1) * 30, steel, .00085, at=(PX - .163, PY - .005, TOP + .0005), rot=(0, 0, math.pi + .06))
def spoon():
    O = []
    for i in range(33): a = math.pi * (-.42 + 1.84 * i / 32); O.append((.0205 * math.cos(a) * (1 - .12 * math.sin(a)), .034 + .0315 * math.sin(a)))
    return O + [(-.0045, -.004), (-.0035, -.02), (-.0055, -.06), (-.0085, -.115), (-.0075, -.126), (0, -.130), (.0075, -.126), (.0085, -.115), (.0055, -.06), (.0035, -.02), (.0045, -.004)]
flat("spoon", spoon(), .0019, lambda x, y: .0028 + .010 * math.exp(-((y + .012) / .03) ** 2) - (.0085 * max(0, 1 - (x / .0205) ** 2 - ((y - .034) / .0315) ** 2) if y > 0 else 0) + (.0085 if y > 0 else .0085 * math.exp(-(y / .02) ** 2)), steel, .00095, at=(PX + .196, PY - .020, TOP + .0005), rot=(0, 0, math.pi - .05))
hand = mat("handle", (.045, .026, .016), .42); O = [(-.0095, 0), (-.0085, .06), (-.007, .10), (-.002, .124), (.004, .128), (.0085, .118), (.0095, .06), (.0085, 0)]; kn = flat("knife blade", O, .0012, lambda x, y: .0062, steel, .0008, at=(PX + .166, PY - .012, TOP + .0005), rot=(0, 0, math.pi - .03)); flat("knife handle", [(-.0085, .004), (.0085, .004), (.0095, -.045), (.0105, -.095), (0, -.102), (-.0105, -.095), (-.0095, -.045)], .0095, lambda x, y: .0056, hand, .0014, at=kn.location, rot=kn.rotation_euler)
# bread: a round loaf cut open, two slices before it, on a board
crumb = mat("crumb", (.60, .43, .235), .85, Subsurface_Weight=.4); crumb.node_tree.nodes["Principled BSDF"].inputs["Subsurface Radius"].default_value = (.004, .0025, .0012); n = N(crumb); v = n.new("ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value = 170; v.feature = 'SMOOTH_F1'; n.link(n.coord(), v.inputs["Vector"]); hole = n.ramp(n.math("ADD", v.outputs["Distance"], n.math("MULTIPLY", n.noise(45, 5), .9)), (.45, 0.), (.85, 1.)); n.bump(hole, .0007); n.set("Base Color", n.mix(hole, (.52, .37, .20), (.64, .48, .285)))
BX, BY = .40, .03; board = mat("board"); pic(board, "kitchen_wood", 2.2, (.52, .36, .22), 1., rot=(0, 0, .3)); bo = lathe("board", spline([(0, 0), (.108, 0), (.1135, .004), (.1135, .012), (.109, .016), (0, .016)], 4), board, 96, front=True, at=(BX, BY, TOP + .001))
bun = [o for o in load("hamburger_buns") if o.type == 'MESH']; src = bun[1].data.copy(); srcM = bun[1].matrix_world.copy()
for o in bun: bpy.data.objects.remove(o)
crust = src.materials[0]; cb = crust.node_tree.nodes["Principled BSDF"]
def bread(name, cuts, at, rot, scale=(1.75, 1.45, 1.65)):
    bm = bmesh.new(); bm.from_mesh(src); bm.transform(srcM); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.transform(Matrix.Diagonal((*scale, 1)))
    for co, no in cuts:
        r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, clear_outer=True); ed = [e for e in r["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
        fl = bmesh.ops.holes_fill(bm, edges=ed, sides=0)["faces"]
        for f in fl:
            if isinstance(f, bmesh.types.BMFace): f.material_index = 1
    o = obj(name, bm, None, at=at, rot=rot, front=True)
    o.data.materials.append(crust); o.data.materials.append(crumb)
    for p in o.data.polygons: p.use_smooth = p.material_index == 0
    return o
bread("loaf", [((-.012, 0, 0), (-1, .0, 0))], (BX + .025, BY + .022, TOP + .017), (0, 0, .62))
for i, (x, y, a, tilt) in enumerate(((-.030, -.030, .55, .0), (-.043, -.052, .30, .11))): s = bread("slice", [((.0085, 0, 0), (1, 0, 0)), ((-.0085, 0, 0), (-1, 0, 0))], (BX + x, BY + y, TOP + .0265 + i * .0165), (0, math.pi / 2 - tilt * .7, a)); s.location.x -= .035 * math.cos(a); s.location.y -= .035 * math.sin(a)
# a tin mug of coffee
enam = mat("enamel", (.60, .60, .56), .2, Coat_Weight=.3); n = N(enam); n.set("Base Color", n.ramp(n.noise(75, 4, .5, dist=.4), (.40, (.17, .20, .24)), (.60, (.50, .52, .52)))); rimm = mat("chipped rim", (.03, .035, .05), .3)
MX, MY = .262, .225; M0 = (MX, MY, TOP + .001); lathe("mug", [(0, .001), (.036, .001), (.0385, .003), (.040, .010), (.041, .078), (.0425, .080), (.0415, .0815), (.0395, .0795), (.0385, .010), (.036, .004), (0, .004)], enam, 80, front=True, at=M0); lathe("mug rim", [(.0418, .0785), (.0432, .0805), (.0418, .0822), (.0400, .0812), (.0402, .079), (.0418, .0785)], rimm, 80, front=True, at=M0)
coffee = mat("coffee", (.010, .004, .0015) if not COLD else (.05, .03, .018), .05 if not COLD else .4); lathe("coffee", [(0, .066), (.0382, .066), (.0388, .0668)], coffee, 80, front=True, at=M0); wire("mug handle", [(.0395, 0, .068), (.058, 0, .070), (.068, 0, .052), (.060, 0, .030), (.0395, 0, .022)], .0042, enam, True, at=M0, rot=(0, 0, -.55))
# ---------- what is his: dinner pail and cap on the table, the jacket on the chair
tin = mat("tin", (.36, .35, .33), .38, 1.); n = N(tin); n.set("Roughness", n.ramp(n.noise(22, 8, .7), (.3, .26), (.7, .62))); n.set("Base Color", n.ramp(n.noise(14, 9, .7), (.34, (.13, .11, .095)), (.62, (.42, .41, .385)))); n.bump(n.noise(16, 4), .0018)
QX, QY = -.075, .315
def cap(at, rot):
    wool = mat("cap wool"); pic(wool, "poly_wool_herringbone", 5., (.30, .25, .20), .5, 1.6); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=120, v_segments=60, radius=1)
    for v in bm.verts:
        x, y, z = v.co; a = math.atan2(y, x); r = math.hypot(x, y); up = z > 0; w = .116 + .008 * math.cos(2 * a); seam = abs(math.sin(4 * a)) ** .35
        if up: Z = .052 * (1 - r ** 2.6) ** .75 * (1 + .25 * y) * (.94 + .06 * seam) + .010 * noise.noise(Vector((x * 2.1, y * 2.1, 3))) + .004 * noise.noise(Vector((x * 6, y * 6, 1)))
        else: Z = -.030 * (1 - r ** 6) ; r = r * .80 if r < .97 else r
        if y < 0: y *= .74; Z = Z * (1 - .25 * r * abs(math.sin(a))) - (.012 * r if up else 0)    # laid down: the crown sinks towards the peak, which stands out from under it
        k = (r / max(1e-6, math.hypot(x, v.co.y))) if r else 0; v.co = Vector((x * k * w, y * k * w * 1.06, Z + .030 - .010 * y))
    o = obj("cap", bm, wool, front=True, at=at, rot=rot); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=60, y_segments=24, size=1)
    for v in bm.verts:
        a = v.co.x * 1.12 - math.pi / 2; t = (v.co.y + 1) / 2; r = .088 + t * .082 * math.cos(v.co.x * 1.35) ** .8; v.co = Vector((r * math.cos(a) * 1.02, r * math.sin(a), .016 - t * .010 - .016 * (v.co.x ** 2)))
    q = obj("peak", bm, wool, front=True, at=at, rot=rot); sd = q.modifiers.new("s", "SOLIDIFY"); sd.thickness = .0045; lump("button", (.0075, .0075, .004), wool, 1, .05, sub=3, at=Vector(at) + Vector((0, 0, .083)))
if VIEW == "A": PAIL = (.49, .205)
else: PAIL = (-.50, -.20)
P0 = Vector((*PAIL, TOP + .001)); lathe("pail", [(0, 0), (.066, 0), (.068, .002), (.068, .006), (.0665, .008), (.0665, .030), (.0675, .0315), (.0665, .033), (.0665, .118), (.0690, .121)], tin, front=True, at=P0); lathe("pail lid", [(.0700, .112), (.0705, .122), (.0690, .126), (.050, .131), (.036, .133), (.0355, .135), (.0355, .160), (.034, .162), (0, .1625)], tin, front=True, at=P0)
wire("bail", [(-.070, 0, .100), (-.074, .0, .108), (-.078, .045, .118), (-.045, .088, .112), (0, .098, .108), (.045, .088, .112), (.078, .045, .118), (.074, 0, .108), (.070, 0, .100)], .0017, tin, True, at=P0, rot=(0, 0, 2.6))
CAPAT = (-.42, -.02)
# chair: turned from the table as one leaves it, its bare half towards the lamp; the jacket hangs by its collar from the other post (D561)
cr = Matrix.Translation((.10, .74, 0)) @ Matrix.Rotation(.30, 4, 'Z') if VIEW == "A" else Matrix.Translation((.20, .80, 0)) @ Matrix.Rotation(.45, 4, 'Z')
ch = [o for o in load("painted_wooden_chair_02") if o.type == 'MESH'][0]; own = ch.matrix_world.copy(); ch.parent = None; ch.matrix_world = cr @ Matrix.Scale(.76, 4) @ own
nt = ch.data.materials[0].node_tree; pb = nt.nodes["Principled BSDF"]; lk = pb.inputs["Base Color"].links; hs = nt.nodes.new("ShaderNodeHueSaturation"); hs.inputs["Saturation"].default_value = .7; hs.inputs["Value"].default_value = .62; nt.links.new(lk[0].from_socket, hs.inputs["Color"]); nt.links.new(hs.outputs[0], pb.inputs["Base Color"])
HIS = [ch]
if os.path.exists(JACKET):
    Z = np.load(JACKET); duck = mat("jacket cloth", rough=.9, Sheen_Weight=.25); n, c, nn = pic(duck, "poly_wool_herringbone", 4., (.27, .245, .23), .6, 1.5); n.set("Base Color", n.mix(n.ramp(n.noise(7, 6), (.35, .0), (.75, .6)), c, (.02, .016, .012)))
    lining = mat("lining", (.20, .165, .12), .55, Sheen_Weight=.2); horn = mat("horn", (.03, .018, .010), .3)
    for kind in (0, 1):                      # the coat, and what lies on it: collar, lapels, pocket flaps
        bm = bmesh.new(); vs = [bm.verts.new(p) for p in Z["P"].tolist()]
        for f, k in zip(Z["F"].tolist(), Z["K"].tolist()):
            if k == kind: bm.faces.new([vs[i] for i in f if i >= 0])
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        j = obj("jacket" if not kind else "lapel", bm, duck); j.data.materials.append(lining if not kind else duck); j.matrix_world = cr; HIS.append(j)
        sb = j.modifiers.new("b", "SUBSURF"); sb.levels = sb.render_levels = 1; sd = j.modifiers.new("s", "SOLIDIFY"); sd.thickness = .0035 if not kind else .0042; sd.offset = -1. if not kind else 0.; sd.material_offset = 1
    for p in Z["B"].tolist(): bt = lathe("horn button", [(0, 0), (.009, 0), (.0105, .0015), (.0095, .003), (.006, .0022), (0, .0022)], horn, 32); bt.matrix_world = cr @ Matrix.Translation(p) @ Matrix.Rotation(math.pi / 2, 4, 'X'); HIS.append(bt)
if VIEW == "A": cap((-.10, .285, TOP + .002), (0, 0, -1.7))     # laid on the edge of the table, its peak towards the lamp: on the post its shadow on the wall was a head
else: cap((*CAPAT, TOP + .002), (0, 0, 2.2))
if VIEW == "A":                              # one soft edge of the window's light along the chair and what hangs on it, and on nothing else
    only = bpy.data.collections.new("his"); [only.objects.link(o) for o in HIS]
    p = bpy.data.lights.new("edge", 'AREA'); p.energy = 9.; p.color = (.55, .70, 1); p.shape = 'RECTANGLE'; p.size = .5; p.size_y = .7; ed = bpy.data.objects.new("edge", p); ed.location = (-.75, 1.72, 1.75); ed.rotation_euler = (cr.translation + Vector((0, .15, .8)) - ed.location).to_track_quat('-Z', 'Y').to_euler(); COL.objects.link(ed); ed.lightgroup = "cold"; ed.visible_camera = ed.visible_glossy = ed.visible_transmission = False; ed.light_linking.receiver_collection = only
def boot(at, rot):
    lea = bpy.data.materials.get("boot leather") or mat("boot leather"); 
    if not lea.node_tree.nodes.get("Image Texture"): pic(lea, "brown_leather", 5., (.22, .15, .10), .7, 1.5)
    ps = []
    for i in range(26): t = i / 25; ps.append(((0, .0 + .004 * math.sin(t * 9), .075 + t * .125), .043 + .006 * t))
    for i in range(30): t = i / 29; ps.append(((0, -.035 - t * .165, .052 - .016 * t), .040 + .008 * math.sin(t * math.pi) * t - .010 * max(0, t - .85) * 6))
    ps += [((0, .01, .045), .040)] * 1; mb = bpy.data.metaballs.new("b"); mb.resolution = mb.render_resolution = .008; mb.threshold = .3; mo = bpy.data.objects.new("b", mb); COL.objects.link(mo)
    for p, r in ps: e = mb.elements.new(); e.co = p; e.radius = r * 1.35
    bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(mo.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(mo); bm = bmesh.new(); bm.from_mesh(me)
    for v in bm.verts:
        v.co.z = max(v.co.z, .012)
        v.co.x += .006 * noise.noise(v.co * 18) * min(1, v.co.z * 9); v.co.y += .008 * noise.noise(v.co * 14) * min(1, v.co.z * 9)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > .205], context='VERTS'); b = obj("boot", bm, lea, at=at, rot=rot); sd = b.modifiers.new("s", "SOLIDIFY"); sd.thickness = .004
if VIEW == "B":
    boot((.86, 1.18, .0), (0, 0, 2.5)); boot((1.02, 1.05, .055), (1.45, .2, 1.4))

# ---------- the eye
cam = bpy.data.cameras.new("eye"); co = bpy.data.objects.new("eye", cam); COL.objects.link(co); S.camera = co
EYES = {"A": ((.10, -1.66, 1.38), (.045, .20, .845), 42), "B": ((1.22, 1.72, 1.78), (.02, .22, .70), 35)}
e, to, lens = EYES[VIEW]; co.location = e; co.rotation_euler = (Vector(to) - Vector(e)).to_track_quat('-Z', 'Y').to_euler(); cam.lens = lens; cam.sensor_width = 36; cam.dof.use_dof = True; cam.dof.focus_distance = (Vector((PX, PY, TOP)) - Vector(e)).length; cam.dof.aperture_fstop = 7.
w = bpy.data.worlds.new("w"); S.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[1].default_value = 0
R = S.render; R.engine = 'CYCLES'; R.resolution_x, R.resolution_y = opt("w", 960), opt("h", 540); R.threads_mode = 'FIXED'; R.threads = 4
P = bpy.context.preferences.addons["cycles"].preferences; P.compute_device_type = 'METAL'; P.get_devices()
for d in P.devices: d.use = d.type == 'METAL'
C = S.cycles; C.device = 'GPU'; C.samples = opt("spp", 64); C.use_denoising = True; C.denoising_use_gpu = True; C.max_bounces = 10; C.transmission_bounces = 10; C.sample_clamp_indirect = 4; C.caustics_refractive = False; C.caustics_reflective = False
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = opt("exp", 0.)
if "--final" not in A: R.filepath = OUT; R.image_settings.file_format = 'PNG'; bpy.ops.render.render(write_still=True)
else: exec(open(os.path.join(os.path.dirname(os.path.abspath(sys.argv[sys.argv.index("-P") + 1])), "final.py")).read())
