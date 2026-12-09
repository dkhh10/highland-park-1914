"""Animation clips for slice 1 (magneto line), authored as functions of time.

Each clip returns, for a time t, a pose specification for char_rig.Solver: pelvis, trunk,
head target, hand targets (grip point + hand orientation + finger curl), feet and the prop
(tool or part) transform. Tools are placed first and the hands are put on the tool's grip
sockets, read from the shipped tool glbs (assets/prop/prop.tool.*.glb), so hands meet the
grips by construction. Work on the flywheel uses the unit sockets of the line assets: rail
top at the sim parameter line height, flywheel geometry from the flywheel glb, parts trough
at the bay's `bin` socket.

Character frame: Blender axes, metres; the man faces -Y; the line centre runs along X at
y = -standOff in front of him; material flows towards his right (-X).
"""

import json
import math
import os
import struct

from mathutils import Matrix, Vector

import char_rig as cr

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
IN = 0.0254


# ------------------------------------------------------------------ inputs from data

def glb_json(path):
    with open(path, "rb") as f:
        data = f.read()
    magic, ver, length = struct.unpack_from("<III", data, 0)
    clen, ctype = struct.unpack_from("<II", data, 12)
    return json.loads(data[20:20 + clen])


def glb_sockets(asset_id):
    """Socket empties of an asset glb, converted back to Blender axes (x, -z, y), metres."""
    cls = asset_id.split(".")[0]
    g = glb_json(os.path.join(REPO, "assets", cls, asset_id + ".glb"))
    out = {}
    pref = asset_id + "_socket_"
    for n in g.get("nodes", []):
        name = n.get("name", "")
        if name.startswith(pref):
            t = n.get("translation", [0, 0, 0])
            out[name[len(pref):]] = Vector((t[0], -t[2], t[1]))
    return out


def glb_bbox(asset_id):
    for a in json.load(open(os.path.join(REPO, "assets", "manifest.json")))["assets"]:
        if a["id"] == asset_id:
            return a["bbox_m"]
    raise KeyError(asset_id)


def params():
    out = {}
    for f in ("magneto_A.json", "magneto_B.json"):
        for p in json.load(open(os.path.join(REPO, "sim", "params", f)))["params"]:
            out[p["id"]] = p
    return out


def layout_standoff(scn):
    lay = json.load(open(os.path.join(REPO, "world", "layout", "magneto_%s.json" % scn)))
    so = lay["stations"][0]["standOff"]
    return so.get("ft", 0) * 0.3048 + so.get("in", 0) * IN


def build_context():
    P = params()

    def length_m(pid):
        p = P[pid]
        u = p.get("unit", "in").split(" ")[0]
        return float(p["value"]) * {"in": IN, "ft": 0.3048}.get(u, IN)

    tools = {t: glb_sockets(t) for t in ("prop.tool.brace", "prop.tool.geared_driver", "prop.tool.wrench",
                                          "prop.tool.pliers", "prop.tool.gauge_clamp", "prop.tool.hammer_copper")}
    bay_a = glb_sockets("mach.magneto.slide_a.bay")
    bay_b = glb_sockets("mach.magneto.line_b.bay")
    fw = glb_bbox("part.flywheel.magnets16")
    heights = {
        "h27": dict(h=length_m("magneto.A.line.height"), so=layout_standoff("A"),
                    bin=bay_a["bin"], param="magneto.A.line.height", layout="world/layout/magneto_A.json"),
        "h35": dict(h=length_m("magneto.B.line.height"), so=layout_standoff("B"),
                    bin=bay_b["bin"], param="magneto.B.line.height", layout="world/layout/magneto_B.json"),
    }
    return dict(tools=tools, heights=heights,
                fw_r=fw["max"][0], fw_top=fw["max"][1],
                bolt_r=3.95 * IN, screw_r=7.0 * IN, head_z=2.0 * IN)


# ----------------------------------------------------------------------- helpers

def smooth(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    if isinstance(a, (int, float)):
        return a + (b - a) * t
    return type(a)(x + (y - x) * t for x, y in zip(a, b)) if not isinstance(a, Vector) else a.lerp(b, t)


def keys(t, ks, loop_T=None):
    """Piecewise eased interpolation of (time, value) keys; values numbers or tuples."""
    if loop_T is not None:
        t = t % loop_T
    if t <= ks[0][0]:
        return ks[0][1]
    for (t0, v0), (t1, v1) in zip(ks, ks[1:]):
        if t <= t1:
            u = smooth((t - t0) / (t1 - t0)) if t1 > t0 else 1.0
            if isinstance(v0, (int, float)):
                return v0 + (v1 - v0) * u
            return tuple(a + (b - a) * u for a, b in zip(v0, v1))
    return ks[-1][1]


def V(*a):
    return Vector(a)


def T(v):
    return Matrix.Translation(Vector(v))


def Rz(deg):
    return Matrix.Rotation(math.radians(deg), 4, "Z")


def Rx(deg):
    return Matrix.Rotation(math.radians(deg), 4, "X")


def Ry(deg):
    return Matrix.Rotation(math.radians(deg), 4, "Y")


def stance(width=0.26, stagger=0.0, toe_out=8.0, y=0.02):
    return {"L": {"p": (width / 2, y - stagger, 0.0), "yaw": toe_out},
            "R": {"p": (-width / 2, y + stagger, 0.0), "yaw": -toe_out}}


def feet_rest(sk, dy=0.0, dx=0.0, width=None):
    out = {}
    for s in "LR":
        a = sk.bones["foot_" + s][0]
        x = a.x if width is None else cr.side_sign(s) * width / 2
        out[s] = {"p": (x + dx, a.y + dy, a.z), "yaw": cr.side_sign(s) * 7.0}
    return out


def place_on(sockets, socket, at, R):
    """Matrix placing an asset so that its `socket` lands at `at` with rotation R."""
    return T(Vector(at) - (R @ sockets[socket].to_4d()).xyz) @ R


def pt(M, v):
    return (M @ Vector(v).to_4d()).xyz


# ------------------------------------------------------------------------ clips

class Clip:
    def __init__(self, name, set_, duration, loop, fn, nominal=None, prop=None, repeats_hint=None,
                 line=None, events=None, notes="", root_speed=0.0):
        self.name = name
        self.set = set_
        self.duration = duration
        self.loop = loop
        self.fn = fn
        self.nominal = nominal or duration
        self.prop = prop
        self.line = line
        self.events = events or []
        self.notes = notes
        self.root_speed = root_speed


def make_clips(sk, ctx):
    H = sk.H
    clips = []
    rest_feet = feet_rest(sk)

    # ------------------------------------------------------------ idle.stand
    def idle(t):
        w = 2 * math.pi * t / 4.0
        return dict(pelvis=(0.012 * math.sin(w), 0, -0.006), pelvis_rot=(0, 0, 1.2 * math.sin(w)),
                    breath=1.0 * math.sin(2 * w), feet=rest_feet, head_yaw=8 * math.sin(w + 1.0),
                    head_pitch=4 + 2 * math.sin(2 * w), flex=2.0)
    clips.append(Clip("idle.stand", "idle", 4.0, True, idle, notes="standing at rest; worker.state idle/resting"))

    # ------------------------------------------------------------ walk.loop
    def walk_fn(Tc, front, back, lift, carry=None):
        duty = 0.62

        def foot(phase):
            phase %= 1.0
            if phase < duty:
                u = phase / duty
                y = lerp(front, back, u)
                heel = 0.0 if u < 0.7 else 28.0 * smooth((u - 0.7) / 0.3)
                toe = -heel
                return y, 0.0, heel, toe
            u = (phase - duty) / (1 - duty)
            y = back + (front - back) * smooth(u)
            z = lift * math.sin(math.pi * u)
            heel = 28.0 * (1 - smooth(u / 0.35)) - 8.0 * smooth((u - 0.6) / 0.4)
            return y, z, heel, 0.0 if u > 0.3 else -heel

        def f(t):
            ph = t / Tc
            out = {}
            for s, off in (("L", 0.0), ("R", 0.5)):
                y, z, heel, toe = foot(ph + off)
                sg = cr.side_sign(s)
                a = sk.bones["foot_" + s][0]
                b = sk.bones["toe_" + s][0]
                if heel > 0:
                    out[s] = {"ball": (sg * 0.085 * H / 1.7, y + (b.y - a.y), z + b.z), "yaw": sg * 5, "heel": heel, "toe": toe}
                else:
                    out[s] = {"p": (sg * 0.085 * H / 1.7, y, a.z + z), "yaw": sg * 5, "heel": heel, "toe": toe}
            w = 2 * math.pi * ph
            spec = dict(feet=out, pelvis=(0.018 * math.sin(w), 0.0, -0.035 + 0.016 * math.cos(2 * w)),
                        pelvis_rot=(5 * math.sin(w), 0, 2.5 * math.cos(2 * w)), flex=4.0,
                        twist=-7 * math.sin(w), head_pitch=6.0)
            if carry is None:
                spec["swing"] = {"L": -0.16 * math.sin(w + 0.3), "R": 0.16 * math.sin(w + 0.3)}
            else:
                carry(spec, t, w)
            return spec
        return f

    Tw, fw_, bw_ = 1.05, -0.34, 0.30
    clips.append(Clip("walk.loop", "walk", Tw, True, walk_fn(Tw, fw_, bw_, 0.07),
                      root_speed=(bw_ - fw_) / (0.62 * Tw), notes="in place; move the anchor at rootSpeed along +Z (glTF)"))

    # carry: flywheel magneto (about 47 lb) held upright against the belly
    fr = ctx["fw_r"]

    def carry_hands(spec, t, w):
        zc = 0.62 * H + 0.008 * math.cos(2 * w)
        c = V(0, -0.15, zc)
        R = Rx(90)
        spec["prop"] = T(c) @ R
        th = ctx["fw_top"] * 0.5
        for s in "LR":
            sg = cr.side_sign(s)
            p = c + V(sg * (fr - 0.004), -th, 0.04)
            spec.setdefault("hands", {})[s] = {"p": p, "y": (-sg * 0.25, -0.35, -1), "palm": (-sg, 0, 0), "curl": 0.8,
                                               "pole": (sg * 0.5, 0.6, -0.4)}
        spec["flex"] = -5.0
        spec["pelvis_rot"] = (spec["pelvis_rot"][0] * 0.6, -3.0, spec["pelvis_rot"][2])
        spec["head_pitch"] = 4.0
        spec["twist"] *= 0.4
    Tc, fc_, bc_ = 1.15, -0.28, 0.24
    clips.append(Clip("carry.loop", "carry", Tc, True, walk_fn(Tc, fc_, bc_, 0.05, carry_hands),
                      prop="unit", root_speed=(bc_ - fc_) / (0.62 * Tc),
                      notes="carrying a flywheel magneto upright; prop bone = unit (part.flywheel.*), origin at its bottom face"))

    # ------------------------------------------------------------ line-height dependent clips
    tools = ctx["tools"]
    def line_clips(hk, hc):
        # one scope per line height, so every closure below binds its own geometry
        h, so = hc["h"], hc["so"]
        yl = -so                       # line centre
        ztop = h + ctx["head_z"]       # fastener heads
        zw = h + ctx["fw_top"]         # top of the magnets/clamps
        # Parts trough. The bay assets hang it 14 in beyond the line centre on the side away
        # from the worker (bin socket, BIN_Y); from the layout stand-off that is out of reach
        # (about 0.8 m from the shoulder at full stoop against a 0.56 m arm), so the clips reach
        # to the mirrored position on the worker's side of the near rail. Logged as a change
        # request to the machinery builder; switch with ctx["bin_side"].
        bin_far = V(0.0, yl - hc["bin"].y + 0.09, hc["bin"].z + 0.02)
        bin_near = V(-0.06, yl + 0.21, h - 0.08)
        binp = bin_far if ctx.get("bin_side") == "far" else bin_near

        def fastener(theta_deg, r=None, z=None, yl=yl, ztop=ztop):
            r = ctx["bolt_r"] if r is None else r
            a = math.radians(theta_deg)
            return V(-r * math.sin(a), yl + r * math.cos(a), ztop if z is None else z)

        def rim(theta_deg, dz=0.0, yl=yl, h=h):
            a = math.radians(theta_deg)
            rr = fr - 0.01
            return V(-rr * math.sin(a), yl + rr * math.cos(a), h + 0.045 + dz)

        steady_L = {"p": rim(-38), "y": (0.2, -1, -0.35), "palm": (0, 0, -1), "curl": 0.35}

        # -- wait: hands resting on the near rail, looking upstream for the next flywheel
        def wait(t, yl=yl, h=h):
            w = 2 * math.pi * t / 4.0
            hands = {s: {"p": (cr.side_sign(s) * 0.17, yl + 0.13, h + 0.025), "y": (0, -1, -0.45),
                         "palm": (0, 0.2, -1), "curl": 0.25} for s in "LR"}
            look = keys(t, [(0, (1.6, yl, h)), (1.6, (1.6, yl, h)), (2.4, (0.0, yl - 0.6, h + 0.2)),
                            (3.4, (0.0, yl - 0.6, h + 0.2)), (4.0, (1.6, yl, h))])
            return dict(hands=hands, feet=rest_feet, look=look, breath=0.8 * math.sin(2 * w),
                        pelvis=(0.008 * math.sin(w), 0, 0))
        clips.append(Clip("wait." + hk, "wait", 4.0, True, wait, line=hk,
                          notes="blocked, starved or waiting for parts: hands on the near rail, looking upstream"))

        # -- place.small_part: bin -> flywheel, finger start
        def small(t, yl=yl, h=h, ztop=ztop, binp=binp):
            W0 = fastener(10) + V(0, 0, 0.05)
            Pp = fastener(15)
            B = binp
            p = keys(t, [(0, tuple(W0)), (1.15, tuple(B + V(0, 0, 0.04))), (1.35, tuple(B - V(0, 0, 0.05))), (1.6, tuple(B + V(0, 0, 0.05))),
                         (2.8, tuple(Pp + V(0, 0, 0.04))), (3.3, tuple(Pp + V(0, 0, 0.012))), (4.8, tuple(Pp + V(0, 0, 0.012))),
                         (6.0, tuple(W0))])
            curl = keys(t, [(0, 0.3), (1.15, 0.05), (1.45, 0.8), (3.2, 0.75), (3.4, 0.6), (4.8, 0.7), (5.4, 0.3), (6.0, 0.3)])
            tw = 0.0
            if 3.4 < t < 4.8:
                tw = 35 * math.sin(2 * math.pi * (t - 3.4) / 0.47)
            fing = Rz(tw) @ V(0.25, -0.6, -1).to_4d()
            hands = {"R": {"p": p, "y": tuple(fing.xyz), "palm": (0.3, 0.2, -1), "curl": curl},
                     "L": steady_L}
            look = keys(t, [(0, tuple(Pp)), (0.7, tuple(B)), (1.6, tuple(B)), (2.4, tuple(Pp)), (6.0, tuple(Pp))])
            vis = 1.4 <= t <= 3.3
            return dict(hands=hands, feet=rest_feet, look=look, prop_attach="R" if vis else None,
                        prop_visible=vis, twist=keys(t, [(0, 0), (1.2, -8), (1.6, -8), (2.8, 0), (6, 0)]))
        clips.append(Clip("place.small_part." + hk, "place.small_part", 6.0, True, small, nominal=6.0, line=hk,
                          prop="part", events=[(3.3, "part.set")],
                          notes="one small part per cycle: reach into the trough beyond the line, place it, start the fastener with the fingers"))

        # -- place.heavy_part: load (skid at the left) and unload (rack at the right)
        def heavy(t, load, yl=yl, h=h):
            src = V(0.44, 0.06, 0.10 + 4 * ctx["fw_top"]) if load else V(0.0, yl, h)
            dst = V(0.0, yl, h) if load else V(-0.52, -0.06, 0.92)
            yaw_src = 75.0 if load else 0.0
            yaw_dst = 0.0 if load else -42.0
            if load:
                c = keys(t, [(0, tuple(src)), (1.3, tuple(src)), (2.5, (0.28, -0.32, 0.84)), (3.6, tuple(dst + V(0, 0, 0.10))),
                             (4.3, tuple(dst)), (5.2, tuple(dst))])
                yaw = keys(t, [(0, 0), (0.8, yaw_src), (1.4, yaw_src), (3.2, 0), (5.2, 0)])
                ped = keys(t, [(0, 0), (0.9, -0.30), (1.4, -0.30), (2.4, -0.02), (5.2, 0)])
                held = 1.0 <= t <= 4.35
                rel = keys(t, [(0, 0.15), (0.95, 0.0), (4.35, 0.0), (5.0, 0.18), (5.2, 0.18)])
            else:
                c = keys(t, [(0, tuple(src)), (0.9, tuple(src)), (1.5, tuple(src + V(0, 0, 0.10))), (2.4, (-0.30, -0.30, 0.95)),
                             (3.6, tuple(dst + V(0, 0, 0.06))), (4.1, tuple(dst)), (5.0, tuple(dst))])
                yaw = keys(t, [(0, 0), (1.4, 0), (3.2, yaw_dst), (4.3, yaw_dst), (5.0, 0)])
                ped = keys(t, [(0, 0), (5.0, 0)])
                held = 0.75 <= t <= 4.15
                rel = keys(t, [(0, 0.18), (0.7, 0.0), (4.15, 0.0), (4.8, 0.18), (5.0, 0.18)])
            nb = keys(t, [(0, 1.0), (0.9, 0.0), (4.4, 0.0), (5.2, 1.0)]) if load else \
                keys(t, [(0, 1.0), (0.7, 0.0), (4.15, 0.0), (5.0, 1.0)])
            cyaw = keys(t, [(0, yaw_src), (1.3, yaw_src), (3.4, yaw_dst), (5.2, yaw_dst)]) if load else \
                keys(t, [(0, 0), (1.5, 0), (3.6, yaw_dst), (5.0, yaw_dst)])
            Rw = Rz(cyaw)
            cen = V(*c) + V(0, 0, 0)
            hands = {}
            for s in "LR":
                sg = cr.side_sign(s)
                lat = (Rw @ V(sg, 0, 0).to_4d()).xyz
                fwd = (Rw @ V(0, -1, 0).to_4d()).xyz
                p = cen + V(0, 0, ctx["fw_top"] * 0.5) + lat * (fr + 0.005 + rel) + fwd * 0.02 + V(0, 0, rel * 0.6)
                # start and end with the hands on the near rail (the pose of the wait clip)
                p = p.lerp(V(sg * 0.17, yl + 0.13, h + 0.025), nb)
                hands[s] = {"p": p, "y": tuple(-lat * 0.4 + V(0, 0, -1)), "palm": tuple(-lat), "curl": 0.85 if rel < 0.02 else 0.3,
                            "pole": (sg * 0.6, 0.4, -0.5)}
            prop = (T(cen) @ Rz(cyaw)) if held else None
            spec = dict(hands=hands, feet=rest_feet, pelvis=(0, 0, ped), pelvis_rot=(yaw * 0.55, 0, 0), twist=yaw * 0.45,
                        look=tuple(cen), prop=prop, prop_visible=held)
            return spec
        clips.append(Clip("place.heavy_part.load." + hk, "place.heavy_part", 5.2, False, lambda t, f=heavy: f(t, True),
                          line=hk, prop="unit",
                          notes="lift a flywheel (35 lb) from the stock skid at the worker's left onto the rails; prop = unit while held"))
        clips.append(Clip("place.heavy_part.unload." + hk, "place.heavy_part", 5.0, False, lambda t, f=heavy: f(t, False),
                          line=hk, prop="unit",
                          notes="lift the finished flywheel magneto (about 47 lb) off the rails into the rack at the worker's right"))

        # -- fasten.brace: one fastener per cycle, 8 turns of the crank
        bs = tools["prop.tool.brace"]

        def brace(t, ztop=ztop):
            F = fastener(8)
            up = keys(t, [(0, 0.03), (0.6, 0.0), (5.2, 0.0), (6.0, 0.03)])
            phi = 0.0
            if 0.6 < t <= 5.2:
                phi = -360.0 * 8 * (t - 0.6) / 4.6   # clockwise from above: driving a right-hand thread
            M = place_on(bs, "tip", F + V(0, 0, up), Rz(phi + 90))
            head = pt(M, bs["grip_head"]) + V(0, 0, 0.012)
            crank = pt(M, bs["grip_crank"])
            hands = {"L": {"p": head, "y": (0.1, -1, -0.4), "palm": (0, 0, -1), "curl": 0.55},
                     "R": {"p": crank, "y": tuple((V(0.25, -1, 0) - (crank - F).normalized() * 0.3)), "z": (0, 0, 1), "curl": 0.85,
                           "pole": (-0.9, 0.5, -0.3)}}
            return dict(hands=hands, feet=rest_feet, look=tuple(F), prop=M,
                        pelvis=(0.006 * math.sin(math.radians(phi)), 0, 0), twist=2.0 * math.cos(math.radians(phi)))
        clips.append(Clip("fasten.brace." + hk, "fasten.brace", 6.0, True, brace, nominal=6.0, line=hk,
                          prop="prop.tool.brace", events=[(0.6, "tool.on"), (5.2, "fastener.seated")],
                          notes="bit brace: left hand on the head, right hand on the crank; one fastener per cycle"))

        # -- fasten.geared_driver: one fastener per cycle, about 3 crank turns
        gs = tools["prop.tool.geared_driver"]

        def geared(t, ztop=ztop):
            F = fastener(8)
            up = keys(t, [(0, 0.03), (0.45, 0.0), (2.1, 0.0), (2.6, 0.03)])
            phi = 0.0
            if 0.45 < t <= 2.1:
                phi = -360.0 * 3 * (t - 0.45) / 1.65
            R0 = Rz(90)
            M = place_on(gs, "tip", F + V(0, 0, up), R0)
            # crank handle position for angle phi: rotate the grip about the crank shaft (tool local Y)
            gc = gs["grip_crank"]
            shaft = V(0, gc.y, gc.z)
            loc = shaft + (Matrix.Rotation(math.radians(phi), 3, "Y") @ (gc - shaft))
            crank = pt(M, loc)
            head = pt(M, gs["grip_head"]) + V(0, 0, 0.012)
            hands = {"L": {"p": head, "y": (-1, -0.2, -0.5), "palm": (0, 0, -1), "curl": 0.7},
                     "R": {"p": crank, "y": (0.6, -0.8, -0.2), "palm": (0.2, 0, -1), "curl": 0.85,
                           "pole": (-0.9, 0.6, -0.3)}}
            return dict(hands=hands, feet=rest_feet, look=tuple(F), prop=M,
                        pelvis=(0, 0.004 * math.sin(math.radians(phi)), 0))
        clips.append(Clip("fasten.geared_driver." + hk, "fasten.geared_driver", 2.6, True, geared, nominal=2.6, line=hk,
                          prop="prop.tool.geared_driver", events=[(0.45, "tool.on"), (2.1, "fastener.seated")],
                          notes="geared hand driver: left hand on the T-handle, right hand turns the side crank"))

        # -- fasten.wrench: two pulls per fastener
        ws = tools["prop.tool.wrench"]

        def wrench(t, ztop=ztop):
            F = fastener(5)
            up = keys(t, [(0, 0.03), (0.35, 0.0), (0.85, 0.0), (0.95, 0.01), (1.1, 0.0), (1.6, 0.0), (2.0, 0.03)])
            psi = keys(t, [(0, 0), (0.35, 0), (0.85, -38), (0.95, -38), (1.1, 0), (1.6, -38), (2.0, 0)])
            R = Rz(-90 + psi)
            M = place_on(ws, "tip", F + V(0, 0, up + 0.002), R)
            g = pt(M, ws["grip"])
            hands = {"R": {"p": g + V(0, 0, 0.012), "y": (1, -0.2, -0.6), "palm": (0, 0, -1), "curl": 0.8},
                     "L": steady_L}
            return dict(hands=hands, feet=rest_feet, look=tuple(F), prop=M)
        clips.append(Clip("fasten.wrench." + hk, "fasten.wrench", 2.0, True, wrench, nominal=2.0, line=hk,
                          prop="prop.tool.wrench", events=[(0.85, "wrench.pull"), (1.6, "wrench.pull")],
                          notes="forged S-wrench: two pulls per fastener, left hand steadies the flywheel"))

        # -- fasten.lockwire: twist wire on a drilled bolt head with side-cutting pliers
        ps_ = tools["prop.tool.pliers"]

        def lockwire(t, ztop=ztop):
            F = fastener(12)
            roll = 0.0
            if 0.4 < t < 1.9:
                roll = 65 * math.sin(2 * math.pi * (t - 0.4) / 0.75)
            pull = keys(t, [(0, 0.04), (0.4, 0.0), (1.9, 0.0), (2.4, 0.04)])
            R = Rz(-90) @ Ry(25) @ Rx(roll)
            M = place_on(ps_, "tip", F + V(0, pull * 0.5, 0.02 + pull * 0.3), R)
            g = pt(M, ps_["grip"])
            hands = {"R": {"p": g + V(0, 0, 0.012), "y": tuple((Rz(-90) @ Ry(25) @ V(1, 0, 0).to_4d()).xyz * -0.2 + V(0.8, -0.3, -0.5)),
                           "palm": (0, 0.2, -1), "curl": 0.85},
                     "L": {"p": F + V(0.06, 0.02, 0.025), "y": (-0.6, -0.8, -0.5), "palm": (0.2, 0, -1), "curl": 0.75}}
            return dict(hands=hands, feet=rest_feet, look=tuple(F), prop=M)
        clips.append(Clip("fasten.lockwire." + hk, "fasten.lockwire", 2.4, True, lockwire, nominal=2.4, line=hk,
                          prop="prop.tool.pliers", events=[(1.9, "wire.cut")],
                          notes="lock-wiring a drilled bolt head (the operation itself is an inference, magneto_estimates.md sec.2)"))

        # -- inspect.gauge: sweep the clamp-height gauge round the hub
        gg = tools["prop.tool.gauge_clamp"]

        def gauge(t, h=h, yl=yl):
            up = keys(t, [(0, 0.03), (0.5, 0.0), (3.0, 0.0), (3.4, 0.03), (4.0, 0.03)])
            psi = keys(t, [(0, 0), (0.5, 0), (3.0, 90), (3.4, 90), (4.0, 0)])
            hub = V(0, yl, h + 0.045 + up)
            M = place_on(gg, "centre", hub, Rz(90 + psi))
            g = pt(M, gg["grip"])
            foot = pt(M, V(7 * IN, 0, 0))
            hands = {"R": {"p": g + V(0, 0, 0.01), "y": tuple((Rz(90 + psi) @ V(0, 1, 0).to_4d()).xyz * 0.0 + V(0.7, -0.7, -0.6)),
                           "palm": (0, 0, -1), "curl": 0.7},
                     "L": {"p": rim(-50), "y": (0.3, -1, -0.4), "palm": (0, 0, -1), "curl": 0.35}}
            return dict(hands=hands, feet=rest_feet, look=tuple(foot), prop=M)
        clips.append(Clip("inspect.gauge." + hk, "inspect.gauge", 4.0, True, gauge, nominal=4.0, line=hk,
                          prop="prop.tool.gauge_clamp",
                          notes="clamp-height gauge on the hub swept a quarter turn per cycle (gauge form is a guess); copper hammer not animated"))

        # -- push.slide: push the flywheel to the next man (State A hand slide)
        def push(t, yl=yl, h=h):
            d = keys(t, [(0, 0.0), (0.2, 0.0), (0.85, 0.42), (1.2, 0.0)])
            on = keys(t, [(0, 0.03), (0.2, 0.0), (0.85, 0.0), (1.0, 0.04), (1.2, 0.03)])
            hands = {"L": {"p": rim(-70) + V(-d, 0, on), "y": (-0.5, -0.7, -0.5), "palm": (-0.6, 0, -0.8), "curl": 0.3},
                     "R": {"p": rim(-20) + V(-d, 0, on), "y": (-0.3, -0.9, -0.5), "palm": (-0.5, 0, -0.8), "curl": 0.3}}
            return dict(hands=hands, feet=rest_feet, pelvis=(-0.35 * d * 0.25, 0, 0), pelvis_rot=(-6 * d / 0.42, 0, 0),
                        look=tuple(V(-0.4, yl, h)), twist=-8 * d / 0.42)
        clips.append(Clip("push.slide." + hk, "push.slide", 1.2, False, push, nominal=1.2, line=hk,
                          notes="State A: slide the flywheel along the rails to the next man (to the worker's right); the unit itself moves with the sim's push motion"))

        # -- work.generic: both hands at work on the flywheel
        def generic(t, h=h, yl=yl):
            w = 2 * math.pi * t / 4.0
            a = 25 + 20 * math.sin(w)
            b = -25 + 20 * math.sin(w + 2.0)
            hands = {"L": {"p": rim(-a, 0.01 + 0.015 * max(0, math.sin(3 * w))) + V(0, 0.05, 0), "y": (0.2, -1, -0.6),
                           "palm": (0, 0, -1), "curl": 0.5},
                     "R": {"p": rim(-b, 0.01 + 0.015 * max(0, math.sin(3 * w + 1.5))) + V(0, 0.05, 0), "y": (-0.2, -1, -0.6),
                           "palm": (0, 0, -1), "curl": 0.5}}
            return dict(hands=hands, feet=rest_feet, look=(0, yl, h), head_yaw_add=5 * math.sin(w))
        clips.append(Clip("work.generic." + hk, "work.generic", 4.0, True, generic, nominal=4.0, line=hk,
                          notes="fallback and hand-only work (aligning magnets, visual inspection)"))

    for hk, hc in ctx["heights"].items():
        line_clips(hk, hc)
    return clips
