"""Animation clips for slice 1 (magneto line), authored as functions of time.

Each clip returns, for a time t, a pose specification for char_rig.Solver: pelvis, trunk,
head target, hand targets (grip point + hand orientation + finger curl), feet, the prop
(tool or part) transform, and `contacts`: for each hand that is meant to touch something at
that moment, (label, point). check_workers.py measures the solved grip point against these
points (hand-to-target table).

Where the targets come from (nothing is placed by eye):
- line geometry: rail height from the sim parameters (magneto.<S>.line.height); the stand-off
  from the layout files (world/layout/magneto_<S>.json, stations[].standOff);
- parts sources: the trough and magnet-board props of the layout files, as offsets from each
  station's anchor (layout_sources() below; the spread over stations is reported);
- flywheel features: bolt circle and clamp-screw circle from the manifest dimensions of
  part.flywheel.* (8.1 in and 14 in circles), angles and top heights measured on the shipped
  part glbs (see FLYWHEEL below);
- tools: grip and tip sockets of the shipped tool glbs (assets/prop/prop.tool.*.glb), so the
  hands meet the grips by construction once the tool tip sits on the fastener.

Stand-off (definition proposed for docs/interfaces/world_scene.md): the horizontal distance,
perpendicular to the line, from the line centre to the midpoint of the worker's two ankle
joints in his reference stance (frame 0 of a work clip). The skeleton puts the ankle joints on
y = 0, so the asset root (the feet origin the runtime places) is that midpoint.

Character frame: Blender axes, metres; the man faces -Y, his left is +X; the line centre runs
along X at y = -standOff in front of him; material flows towards his right (-X). A flywheel
lying on the line keeps the world orientation of the part glb (the runtime draws units with
identity rotation and the line runs along plant X with the men on the north side), so a
feature at angle theta of the part frame (glTF x = r cos theta, z = r sin theta) is at
(r cos theta, -standOff - r sin theta) here; theta = 270 deg is the point nearest the man.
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
FT = 0.3048

# Flywheel features, part frame (glTF, metres above the bottom face). Measured on the lod0
# meshes of assets/part/part.flywheel.{magnets16,boltsdown16,supports16,clamps16,screwsdown16}.glb
# (2026-12-09, by differencing successive stages): 16 magnet bolts on r = 4.05 in at
# theta = 22.5 k deg, hex tops at y 0.0840; 16 clamp screws on r = 7.0 in at theta = 11.0 + 22.5 k,
# tops at y 0.0840 seated; started fasteners stand 0.417 in higher (manifest, 'started fastener
# rise'); magnets centred on theta = 22.5 k, top y 0.094; spools at the screw angles, top y 0.0756;
# clamps top y 0.0943; outer face y 0.0444 at r 5.3-8 in.
# Crowd pass 8 (2026-12-10): bolt_top and screw_top re-measured on the shipped lod0 meshes after
# machinery pass three (world/tools measurement, vertices within 7 mm of each fastener axis):
# magnet bolt heads seated at y 0.0518 (boltsdown16; started 0.0624 in boltsdown04 / magnets16),
# clamp screw heads seated at y 0.0583 (screwsdown16; started 0.0689 in clamps16): the rise of
# 0.417 in holds; the old 0.0840 put the bit tip 2.6 to 3.2 cm above the heads in the runtime.
# The rim face is unchanged (0.0445). Radial profiles (max y per 0.25 in bin, lod0) along the
# feature angles: the magnets lie flat, top y 0.0502 from r 5.5 to 7.25 in (heel 0.0518 at the
# bolts); the spools (supports16) top y 0.0502 at the screw; the clamp plates top y 0.0537 either
# side of the screw (clamps16 at 252 and 265 deg). Old values 0.094 / 0.0756 / 0.0943.
# Crowd pass 9 (machinery pass 4, wheel 14.63 in, rim 1.06 in): re-measured on the shipped lod0
# part.flywheel.* glbs (max z per 0.25 in radial bin, world/blender diag fwmeasure): bolt heads seated
# 0.0507 at r 3.43-3.99 in (bolt circle 7.41 in), started 0.0612; screw heads seated 0.0508 at r 7.0,
# started 0.0614 (rise 0.0105-0.0106 m = 0.413-0.417 in, kept); magnets and spools top 0.0427 over
# r 5.0-6.75 in (centre 5.75); clamp plates 0.0462; rim top 0.0269 at r 6.75-7.25, outer radius 7.316 in.
# The hub and its pins (0.0558) are unchanged, so face_top (gauge seat on the hub) is kept; the rim
# grip now uses rim_top and rim_r 7.2 in (the old 7.9 in lay 15 mm outside the new wheel).
FLYWHEEL = dict(bolt_r=3.705 * IN, bolt_top=0.0507, screw_r=7.0 * IN, screw_top=0.0508, screw0=11.0,
                rise=0.417 * IN, magnet_r=5.75 * IN, magnet_top=0.0427, spool_top=0.0427, clamp_top=0.0462,
                face_top=0.0444, rim_r=7.2 * IN, rim_top=0.0269)
# a bolt head next to 270 deg: the bolts now pair either side of each magnet's axis, at 266.6 and
# 273.4 deg (measured on part.flywheel.magnets16 lod0, crowd pass 9); 270 fell between two heads
BOLT_270 = 273.4
# trunk side lean (deg, solver 'side') for the run-down tools at the 35 in line: the head moves off the
# tool's axis so the hand on the tool head is not in front of the face (crowd pass 9, diag_brace)
BRACE_SIDE = {"prop.tool.brace": 6.0, "prop.tool.geared_driver": -18.0}
# crowd pass 10 (coordinator: "the brace man's arm still covers his face on b1"; b1 99 % of the brace
# bolt frames, diag_brace): at the 35 in line he stands with both feet this far to his right of the
# work stance (m, + = his left), so the tool axis and the left hand on the knob are off to his left
# instead of in front of his face (estimate; set with diag_brace and the hand-to-target check)
# crowd pass 11: -0.10 -> -0.12 with BRACE_TWIST 24 and BRACE_LOOK (below)
BRACE_STEP = {"prop.tool.brace": -0.12, "prop.tool.geared_driver": 0.0}
# with the step, the trunk twist (deg) is eased by this much so the right shoulder comes forward to
# the crank (estimate). Measured (hand-to-target, worst crank): step -0.10 twist 0: 5.7 cm; -0.07/0:
# 3.9 cm; -0.10/10: 2.9 cm; -0.13/16: 3.1 cm; -0.10/20: 0.0 cm (kept). Hand in front of the face
# (diag_brace, brace bolt/screw h35) b1 99/54 -> 25/33 %, b2 77/55 -> 4/25, b3 0/0 -> 0/0,
# b4 91/55 -> 30/40, b5 44/4 -> 8/25 (with -0.10 and no twist change: b1 0/10 but the crank missed)
BRACE_TWIST = 24.0
# crowd pass 11 (coordinator: the brace man's hand before his face in 25-40 % of frames on three
# bodies; the background men "with a hand at the face" run the same clip, fasten.brace.screw.h35:
# diag_brace over every background clip, b1 33 %, b2 25 %, b5 25 %, all the LEFT hand on the knob;
# work.generic, wrench, small_part 0 %). Where he looks at the 35 in line, offset (m, character x:
# + = his left; z: + = up) from the point past the bit: down along the line to his right of the tool
# instead of along it, so his face turns away from the knob hand. Scanned (scratch scan, diag_brace
# test and hand-to-target, worst brace contact), step/side/twist/look x,z: -0.10/6/20/0,0 (pass 10)
# 24-39 % on b1 b2 b4 b5, grip 0.0 cm; side 14: 0 % but b5 crank hand 29 %, grip 2.9 cm (fails);
# -0.14/8/26: b5 crank 28 %; look -0.45,0 alone: b3 screw 18 %; -0.12/6/22/-0.50,0.25: 0 %, 0.33 cm;
# -0.12/6/24/-0.60,0.25: 0 % on every body and clip, grip 0.0 cm (kept). Estimates.
# The geared driver at the 35 in line (fasten.geared_driver.screw.h35, the magneto men "with a hand
# at the face" in R003) had the left hand before the face in 35-39 % of frames on b1 b2 b4 b5 with
# side -18 and no look offset. Scanned side/look: -21: 7-32 %; -22: 2-31 %; -24: 0 %; -26: b5 6 %;
# look -0.6,0.25: up to 91 %; look 0,0.3: 37 %; -20 + look 0.3,0.15: 0 %; -22 + look 0.3,0.15: 0 %
# on every body and clip, grip 0.0 cm (kept, BRACE_SIDE below). Estimates.
BRACE_LOOK = {"prop.tool.brace": (-0.60, 0.25), "prop.tool.geared_driver": (0.30, 0.15)}
BRACE_SIDE["prop.tool.geared_driver"] = -22.0
# Crowd r08 (D043 item 4: the brace stations played a geared driver or a wrench in the air, because every
# brace clip put a hand or the brace head in the 15 cm box before the face on some body and variant).
# The bit brace: he stands close in to the rail (dy, m, - = towards the line) with the brace upright in
# front of his left shoulder, the fasteners run down on his left of the wheel (bolts / screws: the pair
# per cycle, deg, part frame: bolt heads at 273.4 + 22.5 k and 266.6 + 22.5 k, clamp screws at
# 11 + 22.5 k; crowd pass 9 measure), the trunk bent over the work but held fairly upright (pitch, deg
# pelvis, - = back; the solver adds its own lean), leaning and turned to his right (side, twist, deg) so
# the head is beside the brace axis, not over it, looking down past the bit (look: gaze offset, m,
# character x and z). Left palm presses the brace head from above, elbow out to his left; the right
# hand turns the crank. The posture variant's set-back (D015 'back') is stepped back in (cancel_back),
# else the crank is out of reach. var: increments per posture variant; cell: increments per body and
# variant (brace_params). Values chosen with world/blender/diag_brace_r08.py (renders/dev/crowd/r08/
# scan*.txt: face box, chin clearance, hand-to-target); estimates. They replace BRACE_STEP / BRACE_SIDE
# / BRACE_TWIST / BRACE_LOOK for the brace (those stay for the geared driver). With the 0.558 m brace
# (prop.tool.brace sockets, tip to head) the head stood at about 1.31 m on the 27-in line and 1.51 m
# on the 35-in line; with the D046 0.36 m brace (BRACE_D046, crowd r09) at about 1.11 m and 1.32 m.
# Pairs with the hand on the head above the chin are excluded (make_clip_exclusions.mts, chin rule).
# Crowd r09 (QA round 09 W02: from behind the brace men showed forearms across their backs and no hand at the
# work; D046: the brace is 0.36 m, not 0.558 m). With the short brace the old close-in stance (dy -0.12) put
# the brace and both hands against his chest: seen from behind no hand reached past his flank and the
# forearms lay 1-5 cm behind the back surface on 8 of 10 body/clip pairs (world/blender/diag_arms_r09.py,
# renders/dev/crowd/r09/arms_*.txt). He now stands back from the rail (dy +0.04), so the hands work 14-22 cm
# in front of the trunk, leans a little more to his right (side 24) and looks down along the line to his right
# of the fastener (look -0.60 m, +0.25 m), so the face stays out of the 15 cm box and is turned 21-39 deg
# below the horizontal (was 32-62 deg, "heads bowed onto the chest"; a gaze raised to the horizontal would
# look straight across the line into the R001 camera, the round-09 "man staring into the lens").
# diag_brace_r08.py: 0 face-covered pairs of 30, grips 0.00 cm; chin clearance >= 0 on 28 of 30 (b3 v1 bolt
# -2.2 cm, screw -1.0 cm: excluded by the chin rule, b3 plays the brace in v0 or v2).
# Scanned (dy / pitch / side / look): -0.12/-12/20/(-0.15,0) behind-back 8 of 10; pitch 6-18 with dy
# -0.06..0: worse (up to 12.6 cm behind); dy 0.04-0.08 with side 10: hands forward but face box 17-19 of 30;
# dy 0.04 look (-0.25,0.45): 7 of 30; (-0.30,0.65): 0 but face at -14..+31 deg (looks at the camera, rejected);
# side 24 look (-0.45,0.35): 0, chin 2; (-0.60,0.25): 0, chin 2, face -21..-39 deg (kept). Estimates.
# Neighbours (QA round 09 R001: "one man's forearm passes through his neighbour's arm"): two brace men side by
# side at the 21.2 in station spacing, arm and trunk capsules (diag_arms_r09.py --pairs, all bodies and
# variants, four phase offsets; scan on the fallback body, final figures on the MakeHuman bodies): round-09
# stance 97.8 % of pair-phases with an arm in the neighbour; dy +0.04 about 50 %; then per fastener (the clamp
# screws at r 7 in stand nearer him than the bolts, so the brace and the elbows crowd in): screw_dy +0.08,
# bolt_dy +0.04 -> 37.8 % (side lean 12-20 instead of 24: worse by 15-20 points on the fallback body; elbow
# pole down or back: worse). The rest is left to the runtime's neighbour choice
# (clip_exclusions.json neighbourCollision, crowd.ts spreadNeighbourVariants). Estimates.
# Crowd r25 (D137 ruling 1, QA round 14 R108: the nearest man, brace stance v3, "stares sideways at the lens"). Cause,
# measured with world/blender/diag_gaze.py (face forward axis against the line from the eyes to the brace tip, every body
# and stance, 15 fps): the look target (-0.60, +0.25) is a fixed point in the air 0.6 m down the line and 0.25 m above
# the fastener, set at r09 for the bent stance. Every stance looked 44-93 deg to his right of the bit (off the work by
# 65-76 deg mean); the bent men read as looking down only because their face is 33-38 deg below level. v3 stands low
# (crouch) with the trunk nearer upright, so his eyes are near that point's height: the face turned 46-63 deg down the
# line and only 12-23 deg down, into the R108 lens (which stands down the line to his right). The target is now the
# fastener itself (look 0, 0): off the bit 32-47 deg mean per stance (the rest is the neck and face-down limits,
# char_rig NECK_FLEX_MAX / FACE_DOWN_MAX; the eyes are rigid on the head), face 40-56 deg below level, yaw -27..+20 deg.
# Scanned (all bodies and stances, mean off / faces with a hand in the 15 cm box, of 50 body-stance-clip rows):
# (-0.60, 0.25) 68.7 / 8; (0, 0) 37.0 / 18; (-0.10, 0) 38.4 / 16; (-0.15, 0.05) 39.5 / 16; (-0.20, 0.05) 41.4 / 14
# (build/r25/gaze_*.json). The face-box rule's measure rises (hands are under the eyes when he looks at the bit);
# clip_exclusions.json is not re-made from it here (it would change who plays which stance). Estimate.
# Crowd r26 (D143 ruling 3: a hand before the face in 18 of the 50 rows, chin rule failing in 12; pass 24: 8 and 8).
# diag_gaze.py scans (build/r26/gaze_scan*.json, face-covered / chin<0 / mean off the bit, of the 50 rows):
#   look raised or moved to his right alone: (0, 0.05..0.15) 18 / 10-12; (-0.10..-0.30, 0.05..0.20) 13-17 / 12-13;
#   neck flexion held at 35..20 deg (char_rig "neck_max"): 18-15 / 12-10; the face held at most 50 / 45 / 40 / 35 deg
#   below level (char_rig "face_down_max", chest tilt included; the eyes do the rest): 15 / 13 / 11 / 11, chin 10-9.
#   The rows left were the four v3 stances (covered in every setting, also with the r24 gaze: the low stance's
#   hands are at face height) and b3 (the shortest man): b3 needs the look 0.25 m to his right and 0.20 m up and
#   the face at most 35 deg down (v1, never played: chin rule, 30). Kept: look (0, 0.05), face at most 40 deg down,
#   the b3 cells below: 8 face-covered (the v3 rows) / 8 chin / off the bit 53 deg mean, yaw to his right -7..+20
#   deg (to the fastener, not down the line). Estimates.
_BRACE_BASE = dict(dx=0.0, dy=0.04, pitch=-12.0, flex=0.0, side=24.0, twist=25.0, look=(0.0, 0.05), crouch=0.0,
                   face_down_max=40.0,
                   cancel_back=1.0, bolts=(295.9, 318.4), screws=(281.0, 303.5), screw_dy=0.08, bolt_dy=0.04,
                   var={"v1": dict(dy=-0.06, pitch=-10.0), "v2": dict(dy=-0.06, pitch=6.0, side=6.0),
                        # crowd r24 (char_rig BRACE_ONLY_VARIANTS): v3 low on bent knees, trunk nearer upright;
                        # v4 stooped from the hips on straight legs, trunk turned less and leaning less to his right.
                        # Estimates, chosen by scan (build/r24/crowdt.sh, HP_BRACE_VAR_EXPT; brace pairs overlapping at
                        # the pitch, cycle crowd.ts BRACE_ROW over its 5 body rotations, every grip under 1 cm):
                        #   v3 side -8, v4 side +8 (first try):        19.8 % pooled
                        #   v3 side 0, v4 side -6 (kept):              17.4 % (173 of 996)
                        #   v3 side +4 twist -6, v4 side 0 twist 0:    17.8 % (177 of 992)
                        # crowd r27 (char_rig VARIANTS v3/v4 re-made): v3 takes v0's arm set-up (no increments),
                        # v4 v2's; the stances differ in the legs and trunk only
                        "v4": dict(dy=-0.06, pitch=6.0, side=6.0)},
                   cell={"b1v0": dict(dy=0.06, pitch=6.0), "b1v1": dict(side=6.0), "b4v1": dict(side=6.0),
                         "b3v4": dict(dy=-0.03, look=(-0.25, 0.20), face_down_max=-5.0),
                         # crowd r26: b3's gaze (look replaces, face_down_max adds to the line's 40)
                         "b3v0": dict(look=(-0.25, 0.20), face_down_max=-5.0), "b3v1": dict(look=(-0.25, 0.20), face_down_max=-10.0),
                         "b3v2": dict(look=(-0.25, 0.20), face_down_max=-5.0), "b3v3": dict(look=(-0.25, 0.20), face_down_max=-5.0)},
                   lpole=(0.4, 1.0, -0.3))
# Crowd r17 (QA round 11, R108 near group: "arms pass through the backs of the men in front", heads under the
# neighbour's sleeve). Cause, measured on the MakeHuman bodies at the State A pitch (0.538 m, magneto.A.station.
# spacing): the left palm presses the brace head with the elbow pointed out to his left (pole (1.0, 0.4, 0.1)),
# 0.34 m along the line, while the trunk leans and turns to his right (side 24, twist 25, line turn -28) and
# carries the neighbour's head about 0.14 m towards him: the raised sleeve lies across the downstream man's
# face. Scanned with check_workers.py --scene (R108 and W05 who-lists, lod0) and --crowding (h27, lod2):
#   pole (1.0, 0.4, 0.1) (r09..r16):  crowding 24.6 % of 1240 pair-frames, R108 36 vertices inside / 1149
#                                     within 60 mm, W05 66 / 1737
#   line turn 0 / +28 / -15:          28.8 / 38.0 / 36.4 %  (the turn of -28 stays)
#   side 12, twist 12:                22.0 %, but R108 117 / 1831 (worse at the camera)
#   pole down (0.5, 0.3, -0.8):       21.9 %, R108 30 / 933, W05 63 / 975
#   pole back (0.4, 1.0, -0.3):       20.9 %, R108 28 / 921, W05 61 / 776 (kept: the elbow back and down
#                                     behind the brace head, as a man leans his weight onto it). Estimates.
# The 35-in line keeps the pre-r08 brace clips. They never play: no source shows a brace on the State B line
# (D046 item 2), so make_clip_exclusions.mts excludes fasten.brace.*.h35 on every body whatever the
# measurements say (crowd r09; before, the 1.51 m head above every chin excluded them). The
# re-authored clip measured more garment penetration there (check_workers, +746 vertex-frames).
BRACE_R08 = {"h27": dict(_BRACE_BASE)}
# Crowd r25: the cloth clearance pass (char_resolve.poses) samples the brace with the r24 gaze, as char_garments.
# working_poses drapes over the pre-r08 brace (BRACE_LEGACY): with the new gaze in its pose set the collars were pushed
# again and the outer garments with them (b2 lod0: a stray apron_half vertex 0.243 m from the body, mesh check failed;
# triangle counts of the skin decimation moved). The garments stay as built for r24; only the baked clips take the gaze.
# Crowd r26: removed (BRACE_CLOTH_LOOK); the clearance pass samples the baked gaze.
# crowd r24: diagnostic only (scans of the brace stances without editing this file, which would re-drape): a JSON
# of variant -> increments that replaces those variants' entries of BRACE_R08["h27"]["var"]. Unset in every build.
if os.environ.get("HP_BRACE_VAR_EXPT"):
    BRACE_R08["h27"]["var"] = dict(BRACE_R08["h27"]["var"], **json.loads(os.environ["HP_BRACE_VAR_EXPT"]))
# Crowd r19 (D094 ruling 2, D099 "forearm in torso"): elbow pole of the crank hand of the geared driver (man's frame,
# m: x + = his left, y + = back, z + = up), per line. The r08-r18 pole (-0.9, 0.6, -0.3) drew the elbow back, and with
# the crank close before his chest at the 27-in line the right forearm ran through his own chest to the back
# (check_workers.py --arms: geared driver 300 of 489 forearm/hand vertices inside the trunk at worst, 9 cm deep).
GD_POLE = {"h27": (-0.9, 0.6, -0.3), "h35": (-0.9, 0.6, -0.3)}
# The pole was not the cause (pole (-0.9, 0.0, -0.5): 4,056 -> 3,953 vertices on the bolt clip, v0). The cause: the bent
# man (posture variants v0, v2) stood at the work stance with the tool head and crank against his chest, and the
# downstream turn brought his chest over them; the set-back man (v1, 0.25 m back) had none in the forearm measure.
# GD_DY (m) is the least set-back of every man at the geared driver on that line, his own posture set-back included.
# Estimate, set by scan (build/r19/scan.py, 5 bodies, hands within 2 cm in every case): bolt 0.10 m took the bent men's
# forearm-in-torso count from 4,056 / 3,247 (v0 / v2) to 380 / 230 vertices; screw 0.10 m from 5,906 / 5,118 to
# 3,094 / 1,646, screw 0.18 m to 347 / 375 but raised the upright man's neighbour overlap (v1 beside v2) from 45 % to
# 64 % of pair frames, so 0.10 m is kept for both (lead's ruling: over 50 %, the smaller set-back).
GD_DY = {"h27": {"bolt": 0.10, "screw": 0.10}}
# Crowd r33 follow-up (QA round 18, R003: "forearm raised across his face"; D046 item 2 keeps the geared driver on the
# State B line). At the 35 in line the T-handle stands at about face height for the shortest man (b5, 1.65 m), a
# little to his right, so his left forearm (palm on the handle) rose across his mouth and chin in every posture
# variant (diag_forearm_face.py: bolt v0 96 %, v2 55 %, v3 17 %, v4 53 % of frames). Per body, line and fastener kind,
# GD_BODY replaces three of the clip's set-up values for the geared driver only: the elbow pole of the head hand (was
# (0.6, 0.3, -1.0): the elbow comes in under the handle), the trunk's side lean (BRACE_SIDE, was -22: the trunk leans
# further to his left, away from the handle) and the gaze offset (BRACE_LOOK, was (0.30, 0.15): he looks past the
# handle on its left). Hand, tool, crank and fastener paths and the feet are unchanged. Set by a scan on b5 only
# (build/r33/scan, docs/research/crowd_r33.md): bolt v0, v2, v3, v4 at 0 % of frames. Estimates.
# Only the bodies whose men play the bolt at the 35 in line in the scored views carry it (b1, b5).
# b5's v1 (his own posture, 0.12 m set back) keeps the old set-up: with it his left hand fell 2.9 cm short of the
# handle (check_workers hand-to-target, limit 2 cm); that pair stays excluded (tool head before the face, r27).
GD_BODY = {"b5": {"h35": {"bolt": dict(pole=(0.0, 0.3, -1.0), side=-30.0, look=(0.5, 0.15), skip=("v1",))}},
           # b1 (1.70 m) measured the same on the MakeHuman joints (bolt v2 and v4 51 %, v1 100 %) and plays the bolt
           # at the 35 in line in the scored views (w12); the same set-up takes v0 to v4 to 0 %
           "b1": {"h35": {"bolt": dict(pole=(0.0, 0.3, -1.0), side=-30.0, look=(0.5, 0.15))}}}
# diagnostic only: HP_GD_POLE_EXPT='{"b5": {"h35": {"bolt": [x, y, z]}}}' sets the pole alone. Unset in every build.
if os.environ.get("HP_GD_POLE_EXPT"):
    for _b, _l in json.loads(os.environ["HP_GD_POLE_EXPT"]).items():
        for _h, _k in _l.items():
            for _kind, _p in _k.items():
                GD_BODY.setdefault(_b, {}).setdefault(_h, {}).setdefault(_kind, {})["pole"] = tuple(_p)
# Crowd r10 (item 5): the R001 reading (D046; docs/research/hist_r09.md; sources.md S107 addition: "right hand on
# the head, left hand on the sweep handle") is the mirror of the r08/r09 clip (left palm on the head, right hand on
# the crank). With BRACE_HEAD_HAND "R" the whole brace set-up is mirrored across his sagittal plane: the brace
# runs down the pair on his RIGHT of the wheel (part-frame angles a -> 540 - a about the 270 deg point nearest
# him: bolt heads 244.1 / 221.6 = 266.6 - 22.5 k, clamp screws 259.0 / 236.5, the measured screw at 258.8),
# the axis in front of his right shoulder, the right palm on the head from above, the left hand on the crank,
# the trunk leaning and turned to his LEFT, the gaze offset to his left of the fastener; dx, side, twist, the
# look x and the hand aim and pole vectors change sign (brace_params). Length 0.36 m, 8 in sweep, h35 never
# plays (make_clip_exclusions.mts source rule): unchanged.
# Chief architect ruling before the r10 merge: "R" stays OFF. Mirrored as above, the men stood upright with the
# right elbow raised over the head seen from behind (W02, renders/dev/crowd/r10/compare/W02_mirrored_rejected.jpg)
# and 4 of 30 h27 pairs covered the face. "R" needs the stance re-tuned (diag_brace_r08.py, diag_arms_r09.py
# --pairs, W02 from behind) before it can be used; until then the r09 hold ("L": left palm on the head, right
# hand on the crank) ships, which is the mirror of the R001 reading (open, D046).
BRACE_HEAD_HAND = os.environ.get("HP_BRACE_HEAD_HAND", "L")
# The cloth is draped over a working pose taken from the brace clip (char_garments WORK_POSES). That
# pose stays the pre-r08 brace pose (bent over, brace at the rail): with BRACE_LEGACY on, the brace
# clips are authored as before crowd r08, for the drape only. Draped over the new upright brace pose
# (or the geared driver's), garment penetration rose from 72.0 to 75.1 (74.4) per frame (check_workers).
BRACE_LEGACY = {"on": os.environ.get("HP_BRACE_LEGACY") == "1"}   # env: diagnostic comparison only
# Crowd r18 (D094 ruling 2, "heavy-part clips": 70-80 % of neighbouring pairs overlap at the station pitch,
# check_workers.py --crowding). Cause: the load took the wheel 0.44 m to his left (and the unload set it down 0.52 m
# to his right) with the elbows pointed out along the line, i.e. the hands and forearms worked inside the next man's
# place (pitch 0.538 / 0.55 m, half a pitch about 0.27 m). Neither point is a layout position: the skids and the
# rack stand metres away at the line ends (magneto_A.json props), the unit is drawn there until the pick (carry.ts).
# Diagnosed per body part (pair b1|b2, h27, build/r18/diag_heavy.py): besides the hands, the feet (the rest stance,
# ankles 2 hipx + 2 cm apart, toes out 9 deg) touched the neighbour's in most frames, and at the pick the man turned
# TOWARDS the neighbour and bent, so his head and cap went into him (up to 38 cap and 35 head vertices). Now he turns
# about to the stock behind him (to his left for the load, his right for the unload; yaw 150 deg, pelvis and trunk
# share it as before), so the bend goes into the aisle behind him, not along the line; his stance is 7 cm narrower
# with the toes out 4 deg; the elbows follow the wheel's axis (pole_out) instead of pointing along the line. Tried
# (heavy-part load, five body pairs, both lines): the pick 0.24 m to his left turned 85 deg: 75.6 % of pairs, 2264
# vertices; turned 60: 76.7 %, 1837; less crouch: worse; (0.20, 0.12) turned 100: 75.6 %, 2299. With this clip (load
# and unload, 360 pairs): 6.7 % overlapping, 18820 penetration vertex-frames; feet turned half the yaw, pelvis 0.6,
# trunk 0.3: 13.1 %, 18116; feet 0.6, pelvis 0.7, trunk 0.25, yaw 130: 14.2 %, 18160 (optional keys feet_turn,
# pelvis_k, twist_k; defaults 0, 0.55, 0.45 kept: 4 % fewer penetrations is not worth twice the overlap). Station pitch,
# layout and sim parameters unchanged. Estimates (a visual rule, no source). HP_CHAR_HEAVY_R17=1 builds the r17 clips.
HEAVY = (dict(load_src=(0.44, 0.06), load_yaw=75.0, load_via_x=0.28, unload_dst=(-0.52, -0.06, 0.92), unload_yaw=-42.0,
              unload_via_x=-0.30, pole_world=True, pole_out=0.0, load_crouch=0.25)
         if os.environ.get("HP_CHAR_HEAVY_R17") == "1" else
         dict(load_src=(0.10, 0.30), load_yaw=150.0, load_via_x=0.15, unload_dst=(-0.10, 0.30, 0.92), unload_yaw=-150.0,
              unload_via_x=-0.15, pole_world=False, pole_out=0.10, load_crouch=0.25, feet_dw=-0.07, toe=4.0))
# grip point above a part's top when the fingers hold it (finger thickness)
PINCH = 0.015
# top of the parts in the troughs and on the boards above the prop origin (lod0 'fill' child and
# board magnets of prop.bin.trough, prop.bin.trough.short, prop.board.magnets16), minus a
# finger's depth into the parts
FILL_TOP = {"prop.bin.trough": 0.0166, "prop.bin.trough.short": 0.0173, "prop.board.magnets16": 0.0381}
DIG = 0.010


# ------------------------------------------------------------------ inputs from data

def glb_json(path):
    with open(path, "rb") as f:
        data = f.read()
    clen, _ = struct.unpack_from("<II", data, 12)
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


def length_m(v, P=None):
    """A layout length ({ft, in} or {param}) or a parameter id, in metres."""
    if isinstance(v, str):
        p = P[v]
        u = p.get("unit", "in").split(" ")[0]
        return float(p["value"]) * {"in": IN, "ft": FT}.get(u, IN)
    if "param" in v:
        return length_m(v["param"], P)
    return v.get("ft", 0) * FT + v.get("in", 0) * IN


def layout_sources(scn, P):
    """Parts sources of one layout as offsets from the station anchors, in the character frame.

    Returns {asset: [(station id, dx, dy_from_line_centre, z_prop_origin)]}: dx along the line
    (+ = towards the man's left = plant +X for a man on the north side facing south), dy the
    lateral distance of the prop origin from the line centre (+ = towards the man)."""
    lay = json.load(open(os.path.join(REPO, "world", "layout", "magneto_%s.json" % scn)))
    t = lay["transports"][0]
    x0, yc = t["path"][0]["X"], t["path"][0]["Y"]
    st, side = {}, {}
    for s in lay["stations"]:
        a = s["along"]
        st[s["id"]] = x0 + (length_m(a["base"], P) + length_m(a["step"], P) * a["index"]) / FT
        side[s["id"]] = s.get("side", "N")
    out = {}
    for p in lay["props"]:
        if not p["asset"].startswith(("prop.bin.trough", "prop.board")):
            continue
        X, Y, Z = p["at"]["X"], p["at"]["Y"], p["at"].get("Z", 0.0)
        # D022 (State B men on both sides): a prop belongs to the nearest station on its own side
        # of the line when there is one (State A: all men north, the trough beyond the line south);
        # a man on the south side faces north, so his left is plant -X and "towards him" is -Y
        own = [k for k in st if (side[k] == "N") == (Y >= yc)] or list(st)
        sid = min(own, key=lambda k: abs(st[k] - X))
        sg = -1.0 if side[sid] == "S" else 1.0
        out.setdefault(p["asset"], []).append((sid, sg * (X - st[sid]) * FT, sg * (Y - yc) * FT, Z * FT))
    return out, lay


def station_frames(scn):
    """{station id: plant X of its anchor}, the line centre Y and the layout (for preview scenes)."""
    P = params()
    lay = json.load(open(os.path.join(REPO, "world", "layout", "magneto_%s.json" % scn)))
    t = lay["transports"][0]
    x0, yc = t["path"][0]["X"], t["path"][0]["Y"]
    st = {}
    for s in lay["stations"]:
        a = s["along"]
        st[s["id"]] = x0 + (length_m(a["base"], P) + length_m(a["step"], P) * a["index"]) / FT
    return st, yc, lay


# Crowd r09 (D046 item 1, conflict B1/B2): the bit brace is about 0.36 m overall (range 0.30 to 0.42; read on
# R001 against the same man's fist and face, one photograph, low confidence) with an 8 in (0.20 m) sweep, so
# the crank grip stands 0.10 m off the axis. Both `estimate` (D046; docs/research/hist_r09.md; sources S107
# addition (R001 reading), S166 (catalogue sweeps 6-14 in), S167 (a 10 in sweep brace 14 in long)).
# The prop glb still carried the 0.558 m brace and a 10 in sweep when this was written; the machinery builder
# changes it in parallel. Grip convention kept (the prop's socket empties, Blender frame after glb_sockets):
# `tip` = bit end on the fastener (origin-relative position unchanged, so the prop joint stays where it was
# relative to the bit); `grip_head` = centre of the head pad, on the brace axis (+z) at tip + length;
# `grip_crank` = centre of the crank handle, +x off the axis by sweep / 2, at CRANK_FRAC of the length from
# the tip (0.591, the old prop's proportion: (0.1778 + 0.1524) / 0.5588; estimate). If the glb's own sockets
# already give a length inside the D046 range, they are used as they stand.
BRACE_D046 = dict(length=0.36, length_range=(0.30, 0.42), sweep=0.20, crank_frac=0.591)
# the prop's sockets before crowd r09 (0.558 m, 10 in sweep; Blender frame), for the cloth drape pose only
BRACE_PRE_R09 = dict(tip=(0.0, 0.0, -0.1524), grip_head=(0.0, 0.0, 0.4064), grip_crank=(0.127, 0.0, 0.1778))


def brace_sockets(S):
    """prop.tool.brace sockets with the D046 length and sweep (see BRACE_D046); glb sockets kept when in range."""
    S = dict(S)
    L = (S["grip_head"] - S["tip"]).length
    lo, hi = BRACE_D046["length_range"]
    if lo <= L <= hi:
        return S
    tip, Ln = S["tip"], BRACE_D046["length"]
    S["grip_head"] = tip + Vector((0.0, 0.0, Ln))
    S["grip_crank"] = tip + Vector((BRACE_D046["sweep"] / 2.0, 0.0, BRACE_D046["crank_frac"] * Ln))
    return S


def build_context():
    P = params()
    tools = {t: glb_sockets(t) for t in ("prop.tool.brace", "prop.tool.geared_driver", "prop.tool.wrench",
                                          "prop.tool.pliers", "prop.tool.gauge_clamp", "prop.tool.hammer_copper")}
    if BRACE_LEGACY["on"]:
        # the cloth drape pose (char_garments WORK_POSES) keeps the pre-r09 0.558 m brace, so the drape and
        # the garment meshes do not change with D046 (crowd r09: no cloth work while D049 item 4 stands)
        tools["prop.tool.brace"] = dict(tools["prop.tool.brace"], **{k: Vector(v) for k, v in BRACE_PRE_R09.items()})
    else:
        tools["prop.tool.brace"] = brace_sockets(tools["prop.tool.brace"])
    fw = glb_bbox("part.flywheel.magnets16")
    heights = {}
    for hk, scn in (("h27", "A"), ("h35", "B")):
        src, lay = layout_sources(scn, P)
        so = length_m(lay["stations"][0]["standOff"])
        heights[hk] = dict(h=length_m("magneto.%s.line.height" % scn, P), so=so, sources=src,
                           param="magneto.%s.line.height" % scn, layout="world/layout/magneto_%s.json" % scn,
                           scn=scn)
    return dict(tools=tools, heights=heights, fw_r=fw["max"][0], fw_top=fw["max"][1], feet=None)


# ----------------------------------------------------------------------- helpers

def smooth(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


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


def place_on(sockets, socket, at, R):
    """Matrix placing an asset so that its `socket` lands at `at` with rotation R."""
    return T(Vector(at) - (R @ sockets[socket].to_4d()).xyz) @ R


def pt(M, v):
    return (M @ Vector(v).to_4d()).xyz


def tup(v):
    return tuple(v)


# ------------------------------------------------------------------------ clips

class Clip:
    def __init__(self, name, set_, duration, loop, fn, nominal=None, prop=None, line=None, events=None,
                 notes="", root_speed=0.0, flow=False, key_times=None, posture=None):
        self.name = name
        self.posture = posture            # char_rig.PROFILES key (stance search), None = as authored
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
        self.flow = flow                  # flow-dependent: mirrored where the flow runs to his left
        self.key_times = key_times or []  # key poses tabulated by check_workers.py


def make_clips(sk, ctx):
    H = sk.H
    az = sk.bones["foot_L"][0].z
    hipx = abs(sk.bones["foot_L"][0].x)
    clips = []

    def feet(width=None, stagger=0.07, toe=9.0, yaw=0.0, yawL=None, yawR=None, liftL=0.0, liftR=0.0, lead="L",
             offL=(0.0, 0.0), offR=(0.0, 0.0)):
        """Ankle positions; the ankle midpoint stays at the origin unless the feet turn.
        stagger: the lead foot is this much further forward than the other."""
        w = 2 * hipx + 0.02 if width is None else width
        out = {}
        for s in "LR":
            sg = cr.side_sign(s)
            fwd = stagger / 2 if s == lead else -stagger / 2
            base = V(sg * w / 2, -fwd, 0.0)
            yw = yaw if (yawL if s == "L" else yawR) is None else (yawL if s == "L" else yawR)
            p = (Rz(yw) @ base.to_4d()).xyz + V(*(offL if s == "L" else offR), 0.0)
            lift = liftL if s == "L" else liftR
            out[s] = {"p": (p.x, p.y, az + lift), "yaw": yw + sg * toe}
        return out

    var = cr.variant_of(sk)
    rest_feet = feet(stagger=0.0)
    # the work stance of this body's posture variant: lead foot, stagger, stance width
    work_feet = feet(lead=var["lead"], stagger=var["stagger"], width=2 * hipx + 0.02 + var["width"] + cr.habit_of(sk)["width"])  # per-body stance (BODY_HABIT)

    # ------------------------------------------------------------ idle.stand (12 s)
    # free hands (hanging, on the hips, wiping) do not drive the stance search ("free": True)
    def hips_hand(s, t_out=0.0):
        sg = cr.side_sign(s)
        # 3.5 cm out from the hip (was 2 cm: the hand sank into the trousers' waistband, 2026-12-10)
        return {"p": (sg * (0.112 * H * sk.bt["girth"] ** 0.5 + 0.035), 0.02, 0.585 * H), "y": (-sg * 0.25, 0.45, -1),
                "palm": (-sg, 0.0, 0.2), "g": cr.GRIPS["rail"], "pole": (sg * 1.0, 0.5, 0.0), "free": True}

    def wipe_hand(s, u):
        sg = cr.side_sign(s)
        z = (0.56 - 0.10 * u) * H
        return {"p": (sg * 0.055 * H, -0.125 * H * sk.bt["girth"] - 0.02, z), "y": (sg * 0.2, -0.15, -1),
                "palm": (0, 1, 0.1), "g": cr.GRIPS["flat"], "pole": (sg * 0.6, 0.6, -0.3), "free": True}

    def blend_hand(a, b, u):
        if a is None or b is None:
            return b if u > 0.5 else a
        out = dict(b)
        for k in ("p", "y", "palm", "pole"):
            if k in a and k in b:
                out[k] = tuple(x + (y - x) * u for x, y in zip(a[k], b[k]))
        ga, gb = cr.grip_angles(a), cr.grip_angles(b)
        out["g"] = tuple(x + (y - x) * u for x, y in zip(ga, gb))
        out.pop("grip", None)
        out["free"] = bool(a.get("free")) if u < 0.5 else bool(b.get("free"))
        return out

    def hang_hand(s, sw=0.0):
        sg = cr.side_sign(s)
        return {"p": (sg * (0.125 * H * sk.bt["shoulder"] + 0.012), 0.005 - sw, 0.425 * H), "y": (0, -0.1, -1),
                "palm": (-sg, 0.1, 0), "grip": "relaxed", "pole": (sg * 0.15, 1.0, -0.2), "free": True}

    def rest_front(s, sw=0.0):
        """A hand at rest on the front of the thigh or apron, elbow given (no arm hangs dead straight;
        QA round 05: idle men stood with arms hanging straight)."""
        sg = cr.side_sign(s)
        return {"p": (sg * (0.085 * H * sk.bt["shoulder"] + 0.01), -0.085 * H * sk.bt["girth"] - 0.02 - sw, 0.47 * H),
                "y": (sg * 0.15, -0.45, -1), "palm": (-sg * 0.3, 0.7, 0.1), "grip": "relaxed",
                "pole": (sg * 0.5, 1.0, -0.2), "free": True}

    def idle(t):
        w = 2 * math.pi * t / 12.0
        # 0-3 left hand on the hip, right at rest on the apron; 3.5-6.5 both hands on the hips;
        # 7-9 wipes the right hand down the apron, the left stays on the hip; 9.5-12 right hand on
        # the hip, left at rest. At no time do both hands hang or rest in front together (2026-12-10:
        # a man standing with both hands in front of his thighs reads as idle and limp, R001 shows none)
        hips_u = keys(t, [(0, 0), (3.0, 0), (3.8, 1), (6.3, 1), (7.0, 0), (12, 0)])
        wipe_u = keys(t, [(0, 0), (6.8, 0), (7.3, 1), (9.0, 1), (9.6, 0), (12, 0)])
        one_hip = {"L": min(1.0, keys(t, [(0, 1), (3.0, 1), (3.8, 0), (12, 0)]) + keys(t, [(0, 0), (6.3, 0), (7.0, 1), (9.4, 1), (10.2, 0), (12, 0)])
                            + keys(t, [(0, 0), (11.2, 0), (12, 1)])),
                   "R": keys(t, [(0, 0), (9.4, 0), (10.2, 1), (11.4, 1), (12, 0)])}
        stroke = 0.5 - 0.5 * math.cos(2 * math.pi * max(0.0, min(1.0, (t - 7.3) / 1.7)) * 2)
        hands = {}
        for s in "LR":
            a = rest_front(s, 0.01 * math.sin(w + (0 if s == "L" else 2)))
            if one_hip[s] > 0:
                a = blend_hand(a, hips_hand(s), min(1.0, one_hip[s]))
            if hips_u > 0:
                a = blend_hand(a, hips_hand(s), hips_u)
            if wipe_u > 0 and s == "R":
                a = blend_hand(a, wipe_hand(s, stroke), wipe_u)
            hands[s] = a
        look = keys(t, [(0, (1.5, -3.0, 1.5)), (2.0, (1.5, -3.0, 1.5)), (3.0, (-2.5, -3.0, 1.4)), (6.0, (-2.5, -2.5, 1.6)),
                        (7.0, (0, -0.5, 0.0)), (9.2, (0, -0.5, 0.0)), (10.2, (2.0, -4.0, 1.7)), (12, (1.5, -3.0, 1.5))])
        return dict(hands=hands, feet=feet(stagger=0.05, lead="R", toe=11), look=look, breath=1.0 * math.sin(3 * w),
                    shift=0.022 * math.sin(w), flex=2.0, crouch=0.0)
    clips.append(Clip("idle.stand", "idle", 12.0, True, idle,
                      notes="standing at rest: weight shifts, a hand on the hip or both, wipes his hands down the front, looks round; no arm hangs straight; worker.state idle/resting"))

    # ------------------------------------------------------------ walk.loop
    def walk_fn(Tc, front, back, lift, carry=None):
        duty = 0.62

        def foot(phase):
            phase %= 1.0
            if phase < duty:
                u = phase / duty
                y = front + (back - front) * u
                heel = 0.0 if u < 0.7 else 28.0 * smooth((u - 0.7) / 0.3)
                return y, 0.0, heel, -heel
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

    fr = ctx["fw_r"]

    def carry_hands(spec, t, w):
        zc = 0.62 * H + 0.008 * math.cos(2 * w)
        c = V(0, -0.15, zc)
        spec["prop"] = T(c) @ Rx(90)
        th = ctx["fw_top"] * 0.5
        for s in "LR":
            sg = cr.side_sign(s)
            p = c + V(sg * (fr - 0.004), -th, 0.04)
            spec.setdefault("hands", {})[s] = {"p": p, "y": (-sg * 0.25, -0.35, -1), "palm": (-sg, 0, 0), "grip": "hook",
                                               "pole": (sg * 0.5, 0.6, -0.4)}
        spec["flex"] = -5.0
        spec["pelvis_rot"] = (spec["pelvis_rot"][0] * 0.6, -3.0, spec["pelvis_rot"][2])
        spec["head_pitch"] = 4.0
        spec["twist"] *= 0.4
    Tc, fc_, bc_ = 1.15, -0.28, 0.24
    clips.append(Clip("carry.loop", "carry", Tc, True, walk_fn(Tc, fc_, bc_, 0.05, carry_hands),
                      prop="unit", root_speed=(bc_ - fc_) / (0.62 * Tc),
                      notes="carrying a flywheel magneto upright; prop bone = unit (part.flywheel.*), origin at its bottom face"))

    for hk, hc in ctx["heights"].items():
        line_clips(clips, sk, ctx, hk, hc, feet, work_feet, rest_feet, rest_front, hips_hand, wipe_hand, blend_hand)
    # posture profile of the stance search (char_rig.PROFILES): the line's height, or a lift
    for c in clips:
        if c.line:
            c.posture = "lift" if c.set == "place.heavy_part" else "inspect35" if c.set == "inspect.piston" else c.line
    return clips



# ------------------------------------------------------------------ inspector (crowd r35)
# The inspector of the new-style piston-and-rod bench (S001 pp.104-110, text and the p.104 drawing only; D199):
# "the inspector places the assemblies on one or another of four shelves, according to center marks on the piston
# head" (p.106); the slide "delivers the completed assemblies close in front of the inspector" (p.110); the drawing's
# slide "falls to the inspector's block (G)" at his end (p.104); "inspector at one end of bench" (p.108). The rate,
# "2,400 assemblies in 8 hours, with 7 men" (p.109, average), gives 12 s an assembly: the clip's cycle. What he does
# on the block is "trying the stiffness of the rod movement" (S001 p.107 caption text, used as text, D199 ruling 5):
# the assembly stands on its crown on the block and he works the rod on the pin, then turns the head up to read the
# centre marks and sets it on the shelf of its class.
# Geometry, in the man's frame (char frame: he faces -Y, his left is +X): the slide's low end and the shelves are
# read from the background layer (world/layout/background_se.json, the two inspector groups, as placed by
# world/tools/make_background.ts); the block G stands where the slide delivers, close in front of him
# (INSPECT["block_fwd"], estimate), and make_background.ts places the block at the clip's work point
# (world/tools/work_points.ts, the block's top centre). One clip per bench: the North Bench's slide ends straight
# ahead of its inspector, the South Bench's 0.64 m to his right (its inspector stands on the north half of the end,
# D200), so the take differs; the rest of the cycle is the same. Times within the cycle are estimates.
INSPECT = {"block_fwd": 0.50, "block_h": 0.128, "shelf": 2, "spot_in": 0.25, "spot_side": 0.55,
           "T": 12.0, "slide_half_ft": 7.0}
INSPECT_GROUPS = {"inspect.piston": "north_piston_bench", "inspect.piston.right": "south_piston_bench"}
FTM = 0.3048
PR_R, PR_PIN, PR_BIG = 3.75 / 2 * IN, 1.9 * IN, 7.5 * IN * 0.99     # build_background P: piston radius, pin from crown, rod centres


def _man_frame(man, X, Y):
    """Plant feet -> this man's char frame (m): x = his left, y = -forward."""
    r = math.radians(man.get("rotZ", 0.0))
    dx, dy = (X - man["at"]["X"]) * FTM, (Y - man["at"]["Y"]) * FTM
    fwd = dx * math.sin(r) - dy * math.cos(r)
    left = dx * math.cos(r) + dy * math.sin(r)
    return left, -fwd


def inspector_geometry(h):
    """{clip key: dict(slide, shelf, block)} in each inspector's char frame, from background_se.json."""
    lay = json.load(open(os.path.join(REPO, "world", "layout", "background_se.json")))
    out = {}
    for key, grp in INSPECT_GROUPS.items():
        man = next(m for m in lay["men"] if m["group"] == grp)
        pls = [p for p in lay["placements"] if p["group"] == grp]
        slide = next(p for p in pls if p["asset"] == "prop.bg.work_slide_sheet")
        shelf = next(p for p in pls if p["asset"] == "prop.bg.sort_shelves")
        # slide low end (crowd r35b, after mach-slide/mach-blockg, D202): the 14-ft slide lies on the centre line,
        # low end towards -x (rotZ 0), its last 0.75 ft flat on the bench top behind an end plate
        # (docs/research/mach_slide.md); he takes the first queued assembly, against the end plate (0.12 ft inside its outer face), from the
        # trough floor (sheet on the bench top)
        half = INSPECT["slide_half_ft"]
        lo = _man_frame(man, slide["at"]["X"] - half + 0.12, slide["at"]["Y"])
        z_slide = slide["at"]["Z"] * FTM + 0.004
        # shelves (2.0 x 1.2 ft, front at local -Y, boards at 1.5/2.5/3.5/4.5 ft + 0.04 ft sheet; rotZ 90): a spot
        # just inside the front lip at the end nearest the man
        rz = math.radians(shelf["rotZ"])
        best = None
        for sx in (-1.0, 1.0):
            lx, ly = sx * (1.0 - INSPECT["spot_side"]), -0.6 + INSPECT["spot_in"]
            X = shelf["at"]["X"] + lx * math.cos(rz) - ly * math.sin(rz)
            Y = shelf["at"]["Y"] + lx * math.sin(rz) + ly * math.cos(rz)
            c = _man_frame(man, X, Y)
            if best is None or math.hypot(*c) < math.hypot(*best):
                best = c
        z_shelf = ((1.5, 2.5, 3.5, 4.5)[INSPECT["shelf"]] + 0.04) * FTM
        out[key] = dict(man=man["id"], slide=V(lo[0], lo[1], z_slide), shelf=V(best[0], best[1], z_shelf),
                        block=V(0.0, -INSPECT["block_fwd"], h + INSPECT["block_h"]))
    return out


def inspect_piston_clip(clips, key, geo, hk, feet, work_feet, blend_hand, C):
    """One 12-s cycle of the piston-bench inspector: take the assembly off the low end of the slide, stand it on its
    crown on the block and try the rod on its pin, turn it up to read the centre marks, set it on his shelf."""
    Tc = INSPECT["T"]
    blk, sld, shf = geo["block"], geo["slide"], geo["shelf"]
    right = sld.x < -0.2                              # the slide ends at his right (South Bench before D202)
    # the prop (prop.bg.wip.piston_rod, glTF frame taken as the char frame: rod up, crown down, pin along Y);
    # pin centre at local (0, R, 0), crown at z -pin_t, big end at z +rod_cc
    pin = V(0.0, PR_R, 0.0)

    def stand_on(top):                                # crown on a surface point, piston axis over it
        return T(top - V(0.0, PR_R, -PR_PIN))
    lying = Rx(90)                                    # as built: lying on its skirt, crown towards the man
    M_take = T(sld + V(0.0, 0.0, 0.0)) @ lying
    M_block = stand_on(blk)
    look_pt = V(-0.02, -0.36, 1.08)                  # held out and low, under his eyes (not before the face)
    M_read = T(look_pt) @ Rx(150) @ T(-pin)
    M_shelf = stand_on(shf)
    M_lift = T(V(0.0, 0.0, 0.03)) @ M_block          # carried low, just clear of the block

    def rock(phi):
        return M_block @ T(pin) @ Ry(phi) @ T(-pin)

    def lerpM(a, b, u):
        return a.lerp(b, smooth(max(0.0, min(1.0, u))))

    def prop_at(t):
        if t < 1.6:
            return M_take
        if t < 2.5:
            u = (t - 1.6) / 0.9
            return lerpM(M_take, M_lift, u / 0.8) if u < 0.8 else lerpM(M_lift, M_block, (u - 0.8) / 0.2)
        if t < 7.0:
            ph = (t - 2.6) / 4.2
            phi = 0.0 if t < 2.6 or t > 6.8 else 7.0 * math.sin(2 * math.pi * 3 * ph) * math.sin(math.pi * ph)
            return rock(phi)
        if t < 7.8:
            return lerpM(M_block, M_read, (t - 7.0) / 0.8)
        if t < 8.4:
            return M_read
        if t < 9.6:
            return lerpM(M_read, M_shelf, (t - 8.4) / 1.2)
        return M_shelf

    # hand points on the assembly, prop-local (glTF frame as char frame): both hands take the piston off the slide (it
    # comes down crown first, the rod trailing up the slide); on the block the right hand goes to the rod
    PIST_L = V(PR_R, PR_R, 0.012)                     # left hand round the piston, his left side
    PIST_R = V(-PR_R, PR_R, 0.012)                    # right hand round the piston, his right side
    ROD_R = V(0.0, 0.022, 0.10)                       # right hand on the rod shank, below the big end

    def hand_on(M, s, t):
        if s == "L":
            return {"p": tup(pt(M, PIST_L)), "y": (-0.2, -0.8, -0.6), "palm": (-1, 0, 0), "grip": "power", "pole": (1.0, 0.6, -0.3)}
        a = {"p": tup(pt(M, PIST_R)), "y": (0.2, -0.8, -0.6), "palm": (1, 0, 0), "grip": "power", "pole": (-1.0, 0.6, -0.3)}
        b = {"p": tup(pt(M, ROD_R)), "y": (0.3, -0.8, -0.4), "palm": (1, 0, 0), "grip": "power", "pole": (-1.0, 0.6, -0.3)}
        u = keys(t, [(0, 0.0), (2.55, 0.0), (2.95, 1.0), (12, 1.0)])
        return a if u <= 0 else b if u >= 1 else blend_hand(a, b, u)

    def ready(s):                                     # hands come back towards the slide side, free
        base = sld + V(0.0, 0.42, 0.06) if not right else V(-0.25, -0.22, 1.08)
        q = base + V(0.10 if s == "L" else -0.10, 0.0, 0.0)
        if not right:
            q = V(q.x, max(q.y, -0.38), q.z)
        return {"p": tup(q), "y": (0, -1, -0.4), "palm": (0, 0.2, -1), "grip": "relaxed", "pole": (cr.side_sign(s) * 0.8, 0.8, -0.3), "free": True}

    def fn(t):
        M = prop_at(t)
        on = 0.8 <= t <= 9.75                         # holding the assembly
        hands = {}
        for s in "LR":
            hold = hand_on(M, s, t)
            if right and s == "L" and t < 2.3:
                # South Bench: the slide ends 0.64 m to his right; he reaches for the assembly with the right hand alone
                # and the left joins it over the block
                free_l = {"p": tup(blk + V(0.12, 0.10, 0.12)), "y": (0, -1, -0.4), "palm": (0, 0.2, -1), "grip": "relaxed",
                          "pole": (0.8, 0.8, -0.3), "free": True}
                u = smooth(max(0.0, (t - 1.9) / 0.4))
                hands[s] = blend_hand(free_l, dict(hold, free=False), u) if u > 0 else free_l
            elif t < 0.8:
                u = smooth(t / 0.8)
                hands[s] = blend_hand(ready(s), dict(hold, free=False), u)
            elif t <= 9.75:
                hands[s] = hold
            else:
                u = smooth((t - 9.75) / 2.0)
                hands[s] = blend_hand(dict(hold, free=True), ready(s), min(1.0, u))
        # stance: step in to the slide's low end and back; turn to the shelf
        reach = keys(t, [(0, 0.6), (0.7, 1.0), (1.6, 1.0), (2.4, 0.0), (10.6, 0.0), (12.0, 0.6)])
        shelf_u = keys(t, [(0, 0.0), (8.2, 0.0), (9.2, 1.0), (9.9, 1.0), (10.8, 0.0), (12, 0.0)])
        # the body front stays at the bench end (1.25 ft ahead): a short step in, the reach made by leaning over the end
        if right:                                     # a side step to his right, turned towards the slide's end
            offL, offR = (-0.48 * reach, -0.25 * reach), (-0.62 * reach, -0.31 * reach)
            spec = dict(pelvis=(-0.55 * reach, -0.26 * reach, 0.0), pelvis_rot=(-12.0 * reach + 24.0 * shelf_u, 0, 0),
                        twist=-4.0 * reach + 30.0 * shelf_u)
            fyaw = -8.0 * reach
        else:                                         # the slide's end ahead (crowd r35b: both benches, D202)
            lat = 0.8 * sld.x * reach                 # a little towards it when it is off his centre
            offL, offR = (lat, -0.32 * reach), (lat, -0.22 * reach)
            spec = dict(pelvis=(lat, -0.28 * reach, 0.0), pelvis_rot=(24.0 * shelf_u, 0, 0), twist=30.0 * shelf_u)
            fyaw = 0.0
        # the shelf stands at his left, level with him or a little behind: a step to it, longer when it is further
        # than an arm's sideways reach (crowd r35b: the South inspector, on the centre line, has it 1.0 m to his left)
        far = max(0.0, shf.x - 0.45)
        offL = (offL[0] + (0.12 + far) * shelf_u, offL[1] + 0.04 * shelf_u)
        offR = (offR[0] + (0.06 + 0.9 * far) * shelf_u, offR[1] + 0.02 * shelf_u)
        spec["pelvis"] = (spec["pelvis"][0] + (0.08 + 0.9 * far) * shelf_u, spec["pelvis"][1] + 0.03 * shelf_u, 0.0)
        f = feet(lead="L", stagger=0.10, offL=offL, offR=offR, yaw=fyaw)
        if t < 1.6:
            look = sld + V(0.0, 0.0, 0.60)            # eyes on the slide, head carried (not bowed over the hands)
        elif t < 2.5:
            look = blk + V(0.0, 0.0, 0.30)
        elif t < 7.0:
            look = blk + V(0.0, 0.0, 0.10)
        elif t < 8.4:
            look = look_pt
        elif t < 10.0:
            look = shf + V(0.0, 0.0, 0.05)
        else:
            look = blend_look(shf, sld, (t - 10.0) / 2.0)
        contacts = {}
        if 1.0 <= t <= 9.6:
            contacts = {} if right and t < 2.3 else {"L": C("piston, his left side", pt(M, PIST_L))}
            if t < 2.55:
                contacts["R"] = C("piston, his right side", pt(M, PIST_R))
            elif t > 2.95:
                contacts["R"] = C("rod shank below the big end", pt(M, ROD_R))
        spec.update(hands=hands, feet=f, look=tup(look), prop=M, contacts=contacts, prop_visible=on)
        return spec

    name = key + "." + hk
    clips.append(Clip(name, "inspect.piston", Tc, True, fn, line=hk, prop="prop.bg.wip.piston_rod",
                      key_times=[1.3, 4.0, 8.0, 9.6],
                      notes="piston-bench inspector (S001 pp.104-110): takes the assembly off the low end of the slide (%s), stands "
                            "it on its crown on his block and tries the rod on the pin, turns it up to read the centre marks, sets it "
                            "on his shelf; 12 s an assembly (2,400 in 8 h, p.109); background men %s" % (
                                "at his right" if right else "straight ahead", geo["man"])))


def blend_look(a, b, u):
    u = smooth(max(0.0, min(1.0, u)))
    return a + (b - a) * u


def brace_params(hk, sk):
    """BRACE_R08 values of a line for this body: the line's values, plus the posture variant's
    increments (BRACE_R08[line]["var"][variant], added), the body-and-variant increments
    (["cell"]["b1v0"], added), then the body's own overrides
    (BRACE_R08[line]["body"][body id], replacing): the five statures and the three variants need
    different stances (crowd r08, diag_brace_r08.py)."""
    B = BRACE_R08[hk]
    P = {k: v for k, v in B.items() if k not in ("body", "var", "cell")}
    vn = cr.variant_name(sk)
    for inc in (B.get("var", {}).get(vn, {}), B.get("cell", {}).get(sk.bt.get("id", "") + vn, {})):
        for k, v in inc.items():
            P[k] = P.get(k, 0.0) + v if isinstance(v, float) else v
    P.update(B.get("body", {}).get(sk.bt.get("id"), {}))
    if BRACE_HEAD_HAND == "R":
        # crowd r10: mirrored set-up (see BRACE_HEAD_HAND)
        mx = lambda v: (-v[0],) + tuple(v[1:])
        P["bolts"] = tuple(round(540.0 - a, 1) for a in P["bolts"])
        P["screws"] = tuple(round(540.0 - a, 1) for a in P["screws"])
        for k in ("dx", "side", "twist"):
            P[k] = -P.get(k, 0.0)
        P["look"] = mx(P["look"])
        P["ly"] = mx(P.get("ly", (-0.25, -1.0, -0.35)))
        P["lpole"] = mx(P.get("lpole", (1.0, 0.4, 0.1)))
        P["head_hand"] = "R"
    return P


def source_point(hc, asset, prefer_dx=None):
    """Character-frame grip point in a parts source of this line, and the spread of the offsets
    over the stations that have one (for the report)."""
    rows = hc["sources"].get(asset, [])
    if not rows:
        return None, None
    dxs = sorted(r[1] for r in rows)
    dx = dxs[len(dxs) // 2] if prefer_dx is None else prefer_dx
    dy = rows[0][2]                   # plant north of the line centre = towards the man
    z = rows[0][3] + FILL_TOP[asset] - DIG
    return V(dx, -hc["so"] + dy, z), dict(asset=asset, stations=len(rows), dx_used=round(dx, 4),
                                          dx_range=[round(dxs[0], 3), round(dxs[-1], 3)],
                                          dy_from_line_centre=round(dy, 4), grip_z=round(z, 4))


def line_clips(clips, sk, ctx, hk, hc, feet, work_feet, rest_feet, hang_hand, hips_hand, wipe_hand, blend_hand):
    H = sk.H
    F_ = FLYWHEEL
    G = cr.GRIPS
    h, so = hc["h"], hc["so"]
    yl = -so
    tools = ctx["tools"]
    fr = ctx["fw_r"]
    scn = hc["scn"]

    def feat(theta, r, top):
        a = math.radians(theta)
        return V(r * math.cos(a), yl - r * math.sin(a), h + top)

    def bolt(theta, rise=0.0):
        return feat(theta, F_["bolt_r"], F_["bolt_top"] + rise)

    def screw(theta, rise=0.0):
        return feat(theta, F_["screw_r"], F_["screw_top"] + rise)

    def rim(theta, dz=0.0):
        return feat(theta, F_["rim_r"], F_["rim_top"] + PINCH + dz)

    # line props in the plant frame: y of the layout = north; the man stands north of the line,
    # so a prop north of the centre (dy > 0) is on his side: character y = -so + dy.
    # The trough of State A hangs south of the line (dy < 0): character y = -so + dy, beyond the line.
    if scn == "A":
        trough, tinfo = source_point(hc, "prop.bin.trough", prefer_dx=0.0)
        board, binfo = source_point(hc, "prop.board.magnets16")
    else:
        trough, tinfo = source_point(hc, "prop.bin.trough.short")
        board, binfo = source_point(hc, "prop.board.magnets16")
    hc["source_info"] = {"trough": tinfo, "board": binfo}
    # the clip's own working stance: weight a little on the leading (left) foot
    wf = work_feet

    def steady(theta=300.0):
        return {"p": tup(rim(theta)), "y": (0.25, -1, -0.45), "palm": (0, 0, -1), "grip": "flat"}

    def C(label, p):
        return (label, Vector(p))

    # ---------------------------------------------------------------- wait (16 s)
    def wait(t):
        """Between cycles at the line (blocked, starved, waiting for a part). What the men of R001,
        R108 and R003 do when not on a fastener: lean on the line with both hands on the rails,
        rest a hand on the flywheel rim or the far rail, look up the line for the next unit and
        down it, sort parts in the trough with one hand, one hand on the hip. No phase has both
        arms hanging or both hands in front of the body (2026-12-10: the first man of R001 stood
        blocked in the old wipe-on-apron phase with both hands hanging in front of him)."""
        w = 2 * math.pi * t / 16.0
        near = {s: {"p": (cr.side_sign(s) * 0.17, yl + fr * 0.55, h + 0.03), "y": (0, -1, -0.45),
                    "palm": (0, 0.2, -1), "grip": "rail"} for s in "LR"}
        # leaning down the line: the right hand on the near rail a step downstream (the far rail
        # was 3.5-6 cm out of reach in the grip check, 2026-12-10)
        far_r = {"p": (-0.22, yl + fr * 0.55, h + 0.03), "y": (-0.3, -1, -0.45), "palm": (0, 0.2, -1), "grip": "rail"}
        # the trough (parts source of this line): his right hand sorts spools and clamps in it
        if trough is not None and scn != "A":
            # State B: the trough on the worker-side ledge (State A's hangs 0.8 m out beyond the
            # line: sorting in it while waiting bent the trunk 49 deg, so there the hand rests on
            # the far rail upstream instead)
            tr = trough
            sort = {"p": tup(tr + V(0.02 * math.sin(2 * math.pi * t / 1.3), 0.0, 0.035 + 0.012 * math.sin(2 * math.pi * t / 0.9))),
                    "y": (0.2, -0.6, -1), "palm": (0.3, 0.2, -1), "grip": "relaxed"}
        else:
            sort = dict(near["R"])   # State A: hand stays on the near rail, he looks up the line (the upstream reach missed by 14 cm at h27)
        # right hand: 0-3.6 near rail; 4.2-7.6 far rail (leans over, looks down the line);
        # 8.2-10.8 sorts in the trough; 11.4-16 near rail
        r_far = keys(t, [(0, 0), (3.6, 0), (4.2, 1), (7.6, 1), (8.2, 0), (16, 0)])
        r_sort = keys(t, [(0, 0), (7.6, 0), (8.2, 1), (10.8, 1), (11.4, 0), (16, 0)])
        # left hand: on the near rail except 11.6-14.0 (on the hip, the right still on the rail)
        l_hip = keys(t, [(0, 0), (11.4, 0), (12.0, 1), (13.6, 1), (14.2, 0), (16, 0)])
        hands = {"R": near["R"], "L": near["L"]}
        if r_far > 0:
            hands["R"] = blend_hand(hands["R"], far_r, r_far)
        if r_sort > 0:
            hands["R"] = blend_hand(hands["R"], sort, r_sort)
        if l_hip > 0:
            hands["L"] = blend_hand(near["L"], hips_hand("L"), l_hip)
        up_line = (2.2, yl, h + 0.15)   # clip frame: flow to his right, so the next flywheel comes from his left (+X)
        down_line = (-2.4, yl, h + 0.10)
        work = (0.0, yl, h)
        tr_look = tup(sort["p"])
        look = keys(t, [(0, work), (1.0, up_line), (2.8, up_line), (3.6, work), (4.6, down_line), (6.8, down_line),
                        (7.8, tr_look), (10.6, tr_look), (11.6, up_line), (13.4, up_line), (14.4, work), (16, work)])
        contacts = {}
        for s in "LR":
            if s == "L" and l_hip < 0.001:
                contacts["L"] = C("near rail", near["L"]["p"])
        if r_far < 0.001 and r_sort < 0.001:
            contacts["R"] = C("near rail", near["R"]["p"])
        elif r_far > 0.999:
            contacts["R"] = C("near rail, downstream", far_r["p"])
        elif r_sort > 0.999 and scn == "A":
            contacts["R"] = C("near rail", sort["p"])
        lean = keys(t, [(0, 0), (3.6, 0), (4.4, 1), (7.4, 1), (8.2, 0), (16, 0)])
        return dict(hands=hands, feet=wf, look=look, breath=0.8 * math.sin(4 * w), shift=0.018 * math.sin(w) - 0.01 * lean,
                    twist=-4.0 * lean, contacts=contacts)
    # crowd r11 (QA round 09/10 R001, D061 item 5): at the 27-in line the men stand 21.2 in apart, and the
    # wait clip above put an arm into the neighbour (the right hand a step downstream at x -0.22, the left
    # hand on the hip with the elbow out) and turned the face up the line into the matched camera. No
    # posture variant removed it (wait beside the magnet clip collided on 86 to 99 % of phases). Here the
    # wait clip of this line keeps both hands in front of his own body on the near rail (within
    # WAIT_A_HX of his centre line), the elbows down and back along his sides (WAIT_A_POLE), and the
    # head bowed to the work: every look target lies on the line within 0.5 m of his station, at rail
    # height (estimates; measured with build/r11/neighbours_mixed.py and the R001 renders). HP_WAIT_A_* env:
    # diagnostic scans only. Tried: hands at 0.11 m with the elbows back along his sides (pole 0.12, 1.0,
    # -0.55): the forearms then ran across his hips, cloth penetration of this clip 3,405 -> 6,056 vertex-frames.
    # Hands at 0.13 m on the rail line with the knees given 0.04: 5,089. Chosen (wait.h27 cells, PEN_MATCH
    # scan, build/r11/scan.sh): hands at 0.17 m, on the rail edge 7 cm out and 3 cm up, knees straight:
    # 2,920 (0.16 m: 3,297; 0.18 m: 2,562 but the arm-in-neighbour share 42.0 % of wait pair-phases vs
    # 40.3 % at 0.17 m; 0.14 m: 4,146).
    WAIT_A_HX = float(os.environ.get("HP_WAIT_A_HX", "0.17"))
    WAIT_A_POLE = tuple(float(x) for x in os.environ.get("HP_WAIT_A_POLE", "0.35,0.8,-0.6").split(","))
    # hips a little in towards the rail (pelvis dy m) and crouch (knees given): less bend at the hip joint
    # over the low rail, where the jacket skirt and the aprons met the thighs (estimate)
    WAIT_A_IN = tuple(float(x) for x in os.environ.get("HP_WAIT_A_IN", "-0.05,0.0").split(","))
    # hands on the rail edge: forward of the rail line (towards the line, -y here) and lift above it (m),
    # so the forearms clear his hips and the apron/trousers front
    WAIT_A_EDGE = tuple(float(x) for x in os.environ.get("HP_WAIT_A_EDGE", "0.07,0.03").split(","))

    def wait_a(t):
        w = 2 * math.pi * t / 16.0
        ry = yl + fr * 0.55

        def rail(s, x, lift=0.0):
            sg = cr.side_sign(s)
            return {"p": (x, ry - WAIT_A_EDGE[0], h + 0.03 + WAIT_A_EDGE[1] + lift), "y": (0, -1, -0.45), "palm": (0, 0.2, -1), "grip": "rail",
                    "pole": (sg * WAIT_A_POLE[0], WAIT_A_POLE[1], WAIT_A_POLE[2])}
        # right hand: 0-5 on the rail before him; 5.6-6.2 lifted and set down 4 cm nearer his middle
        # (straightens the next wheel's place); 6.2-11 there; 11.6-12.2 back. Left hand: on the rail,
        # 8.4-9.0 shifted 3 cm in towards the right hand (he leans his weight onto it), back by 14.6.
        rx = keys(t, [(0, -WAIT_A_HX), (5.6, -WAIT_A_HX), (6.2, -WAIT_A_HX + 0.04), (11.0, -WAIT_A_HX + 0.04),
                      (11.6, -WAIT_A_HX), (16, -WAIT_A_HX)])
        rl = 0.03 * max(0.0, math.sin(math.pi * min(1.0, max(0.0, (t - 5.6) / 0.6)))) \
            + 0.03 * max(0.0, math.sin(math.pi * min(1.0, max(0.0, (t - 11.0) / 0.6))))
        lx = keys(t, [(0, WAIT_A_HX), (8.4, WAIT_A_HX), (9.0, WAIT_A_HX - 0.03), (14.0, WAIT_A_HX - 0.03),
                      (14.6, WAIT_A_HX), (16, WAIT_A_HX)])
        hands = {"R": rail("R", rx, rl), "L": rail("L", lx)}
        work = (0.0, yl, h)
        up_low = (0.45, yl, h)        # the next wheel's place, a little up the line (his left), on the line
        down_low = (-0.40, yl, h)     # the wheel just passed on (his right)
        look = keys(t, [(0, work), (2.0, work), (3.0, up_low), (4.8, up_low), (5.6, work), (6.4, (-0.04, yl, h)),
                        (8.6, work), (9.6, down_low), (11.2, down_low), (12.0, work), (16, work)])
        contacts = {}
        if rl < 0.001:
            contacts["R"] = C("near rail", hands["R"]["p"])
        contacts["L"] = C("near rail", hands["L"]["p"])
        lean = keys(t, [(0, 0), (8.4, 0), (9.0, 1), (14.0, 1), (14.6, 0), (16, 0)])
        return dict(hands=hands, feet=wf, look=look, breath=0.8 * math.sin(4 * w),
                    shift=0.014 * math.sin(w) + 0.01 * lean, twist=2.0 * lean, contacts=contacts,
                    pelvis=(0.0, WAIT_A_IN[0], 0.0), crouch=WAIT_A_IN[1])
    clips.append(Clip("wait." + hk, "wait", 16.0, True, wait_a if hk == "h27" else wait, line=hk, flow=True,
                      key_times=[1.5, 6.0, 9.5, 12.8, 15.0],
                      notes=("blocked, starved or waiting for parts at the 27-in line: leans on the near rail with both hands "
                             "in front of him, elbows at his sides, head bowed to the line; glances a little up and down the "
                             "line at rail height; shifts a hand along the rail; never an arm out to the side (21.2 in spacing)")
                      if hk == "h27" else
                      "blocked, starved or waiting for parts: leans on the line with both hands on the rails, looks up the line for the next unit, leans down the line with the right hand on the near rail a step downstream, sorts parts in the trough with the right hand, rests the left hand on the hip; never both arms hanging; flow-dependent so he looks upstream"))

    # ------------------------------------------------- place.small_part (spools, clamps)
    def small(t):
        S = trough + V(0, 0.025, 0) if scn == "A" else trough   # A: the near compartment, just beyond the edge pipe
        tgt = screw(258.5, F_["clamp_top"] - F_["screw_top"] + PINCH)     # top of the clamp seat at the screw
        W0 = tgt + V(0.02, 0.02, 0.06)
        if scn == "A":
            # the trough hangs beyond the line under the heavy edge pipe: reach over the flywheel and the pipe
            via = V(S.x + 0.02, yl - 0.24, h + 0.13)
            ks = [(0, tup(W0)), (0.9, tup(via)), (1.35, tup(S + V(0, 0, 0.04))), (1.55, tup(S)), (1.75, tup(S)), (1.95, tup(S + V(0, 0, 0.05))),
                  (2.35, tup(via)), (3.0, tup(tgt + V(0, 0, 0.04))), (3.3, tup(tgt)), (4.8, tup(tgt)), (6.0, tup(W0))]
        else:
            ks = [(0, tup(W0)), (1.15, tup(S + V(0, 0, 0.05))), (1.4, tup(S)), (1.6, tup(S)), (1.8, tup(S + V(0, 0, 0.05))),
                  (3.0, tup(tgt + V(0, 0, 0.04))), (3.3, tup(tgt)), (4.8, tup(tgt)), (6.0, tup(W0))]
        p = keys(t, ks)
        # open towards the trough, pinch the part, hold it, roll the screw between the fingers, let go
        g = keys(t, [(0, G["relaxed"]), (1.2, G["flat"]), (1.55, G["pinch"]), (3.4, G["pinch"]), (4.8, G["pinch"]),
                     (5.4, G["relaxed"]), (6.0, G["relaxed"])])
        tw = 35 * math.sin(2 * math.pi * (t - 3.4) / 0.47) if 3.4 < t < 4.8 else 0.0
        fing = Rz(tw) @ V(0.25, -0.6, -1).to_4d()
        hands = {"R": {"p": p, "y": tup(fing.xyz), "palm": (0.3, 0.2, -1), "g": g}, "L": steady(300.0)}
        look = keys(t, [(0, tup(tgt)), (0.8, tup(S)), (1.8, tup(S)), (2.6, tup(tgt)), (6.0, tup(tgt))])
        vis = 1.55 <= t <= 3.3
        contacts = {"L": C("flywheel rim (steady)", steady(300.0)["p"])}
        if (1.55 <= t <= 1.75) if scn == "A" else (1.4 <= t <= 1.6):
            contacts["R"] = C("parts trough", S)
        if 3.3 <= t <= 4.8:
            contacts["R"] = C("clamp seat at screw 258.5 deg", tgt)
        if scn == "A":
            # a half step in with the left foot and the knees given, as R001's men do over the low line
            st = keys(t, [(0, 0), (0.4, 0), (1.0, 1), (2.0, 1), (2.7, 0), (6, 0)])
            lift = 0.04 * math.sin(math.pi * min(1, max(0, (t - 0.4) / 0.6))) + 0.04 * math.sin(math.pi * min(1, max(0, (t - 2.0) / 0.7)))
            # a man of the set-back stagger variant (D015, back > 0) steps that much further in, so
            # the reach to the trough is the same for every man (b2/v1 missed it by 4.4 cm, pass 7)
            bk = max(0.0, cr.stagger_back(sk, "place.small_part." + hk))   # crowd r19: with the posture rule's set-back
            ft = feet(offL=(0.03 * st, (-0.17 - bk) * st), liftL=max(0.0, lift))
            crouch = 0.07 * st
            pel = (0.0, (-0.08 - 0.8 * bk) * st, 0.0)
            # the trough is 0.8 m out beyond the line (layout): turn the right shoulder into the reach
            # (pelvis and trunk turned towards his left) instead of folding deeper at the hips
            tw = keys(t, [(0, 0), (0.8, 0), (1.35, 24), (1.95, 24), (2.6, 0), (6, 0)])
            prot = (keys(t, [(0, 0), (0.8, 0), (1.35, 12), (1.95, 12), (2.6, 0), (6, 0)]), 0, 0)
        else:
            st = keys(t, [(0, 0), (0.7, 0), (1.2, 1), (1.8, 1), (2.6, 0), (6, 0)])
            ft, crouch, pel = wf, 0.11 * st, (0.0, -0.03 * st, 0.0)
            tw = keys(t, [(0, 0), (1.2, -6), (1.8, -6), (2.8, 0), (6, 0)])
            prot = (0, 0, 0)
        return dict(hands=hands, feet=ft, look=look, prop_attach="R" if vis else None, prop_visible=vis,
                    twist=tw, pelvis_rot=prot, contacts=contacts, shift=-0.012, crouch=crouch, pelvis=pel)
    clips.append(Clip("place.small_part." + hk, "place.small_part", 6.0, True, small, line=hk, prop="part",
                      events=[(3.3, "part.set")], key_times=[1.55, 3.3, 4.0],
                      notes="spool or clamp: take one from the trough (State A: beyond the line, over the edge pipe; State B: on the worker-side ledge), set it at the screw circle and start the screw with the fingers"))

    # ------------------------------------------------- place.small_part.magnet
    tgt_m = feat(270.0, F_["magnet_r"], F_["magnet_top"] + PINCH)
    if scn == "A":
        # boards of magnets on the bench behind the man: turn round, take one, turn back, seat it
        Bp = board

        # side-hand offset beyond the shoulder line (m) and the time the pelvis starts to turn (s); HP_MAG_A: scans only
        MAG_A = tuple(float(x) for x in os.environ.get("HP_MAG_A", "-0.06,0.55").split(","))

        def magnet(t):
            # crowd r12 (QA round 10 / D069 item 4, R001: a back-row man's forearms hang limp over his neighbour's
            # back; build/r12 who.ts: w4, b2, this clip at t 0.5 s, and w5 at 2.8 s). Cause: in the turn phases the
            # empty right hand was carried before his chest at 0.60 H with the fingers pointing down (flat grip) and
            # the left hand "rested on the front of the thigh" (line_clips passes rest_front as hang_hand), both
            # turned with the pelvis while the trunk was still bent over the low rail, so the bent trunk swung the
            # forearms over the neighbour and they read as dangling. Now: he straightens (0.25-0.55 s) before the
            # pelvis turns (from 0.55 s), both free hands hang at his own sides and turn with him (side()), and on
            # the way back the magnet is carried close before his belly, palm up, elbow at his side (carry_m).
            yaw = keys(t, [(0, 0), (MAG_A[1], 0), (1.25, 165), (2.0, 165), (2.8, 0), (5.2, 0)])
            stp = keys(t, [(0, 0), (1.0, 0), (1.3, 1), (1.9, 1), (2.2, 0), (5.2, 0)])
            yl_ = keys(t, [(0, 0), (0.55, 0), (0.85, 80), (1.25, 165), (2.0, 165), (2.5, 85), (2.8, 0), (5.2, 0)])
            yr_ = keys(t, [(0, 0), (0.65, 0), (1.05, 90), (1.3, 165), (2.0, 165), (2.3, 165), (2.65, 70), (2.9, 0), (5.2, 0)])
            liftL = 0.05 * math.sin(math.pi * min(1, max(0, (t - 0.55) / 0.7))) + 0.05 * math.sin(math.pi * min(1, max(0, (t - 2.0) / 0.8)))
            liftR = 0.05 * math.sin(math.pi * min(1, max(0, (t - 0.65) / 0.65))) + 0.05 * math.sin(math.pi * min(1, max(0, (t - 2.3) / 0.6)))
            ft = feet(stagger=0.0, yawL=yl_, yawR=yr_, liftL=max(0.0, liftL), liftR=max(0.0, liftR),
                      offL=(0.0, 0.36 * stp), offR=(0.0, 0.28 * stp))
            Rw = Rz(yaw)
            home = tgt_m + V(0.03, 0.05, 0.07)
            pick = Bp
            off = V(0, 0.32 * stp, 0)

            def turned(hd):
                hd = dict(hd)
                hd["p"] = tup((Rw @ Vector(hd["p"]).to_4d()).xyz + off)
                for k in ("y", "palm", "pole"):
                    if hd.get(k) is not None:
                        hd[k] = tup((Rw @ Vector(hd[k]).to_4d()).xyz)
                return hd

            def side(sd):
                sg = cr.side_sign(sd)
                return turned({"p": (sg * (0.125 * H * sk.bt["shoulder"] + MAG_A[0]), 0.01, 0.445 * H), "y": (sg * 0.1, -0.15, -1),
                               "palm": (-sg, 0.15, 0), "grip": "relaxed", "pole": (sg * 0.2, 1.0, -0.2), "free": True})
            carry_m = turned({"p": (-0.07, -0.19, 0.555 * H), "y": (0.25, -1.0, 0.1), "palm": (0.0, 0.1, 1.0),
                              "g": G["pinch"], "pole": (-0.6, 1.0, -0.3), "free": True})
            p0 = Vector(keys(t, [(0, tup(home)), (1.3, tup(pick + V(0, 0, 0.05))), (1.5, tup(pick)), (1.65, tup(pick)),
                                 (1.85, tup(pick + V(0, 0, 0.06))), (3.4, tup(tgt_m + V(0, 0, 0.05))),
                                 (3.7, tup(tgt_m)), (4.6, tup(tgt_m)), (5.2, tup(home))]))
            wr = {"p": tup(p0), "y": tup((Rw @ V(0.1, -0.7, -1).to_4d()).xyz), "palm": (0.2, 0.1, -1),
                  "g": keys(t, [(0, G["flat"]), (1.3, G["flat"]), (1.6, G["pinch"]), (3.6, G["pinch"]), (3.9, G["flat"]),
                                (4.6, G["flat"]), (5.2, G["flat"])])}
            # out: hand at his side 0.3-1.05; back: magnet at the belly 2.2-2.9
            u_out = keys(t, [(0, 0), (0.3, 1), (1.05, 1), (1.4, 0), (5.2, 0)])
            u_back = keys(t, [(0, 0), (1.9, 0), (2.2, 1), (2.9, 1), (3.3, 0), (5.2, 0)])
            rh = wr
            if u_out > 0:
                rh = blend_hand(wr, side("R"), u_out)
            if u_back > 0:
                rh = blend_hand(wr, carry_m, u_back)
            hands = {"R": rh}
            lsteady = steady(305.0)
            hold = keys(t, [(0, 1), (0.3, 0), (3.2, 0), (3.7, 1), (5.2, 1)])
            hands["L"] = blend_hand(side("L"), {**lsteady, "p": tup(tgt_m + V(0.08, 0.0, 0.0))}, hold)
            look = keys(t, [(0, tup(tgt_m)), (0.5, tup(tgt_m)), (1.2, tup(pick)), (1.9, tup(pick)), (2.7, (0, yl, h)),
                            (3.4, tup(tgt_m)), (5.2, tup(tgt_m))])
            contacts = {}
            if 1.5 <= t <= 1.65:
                contacts["R"] = C("magnet board on the bench behind", pick)
            if 3.7 <= t <= 4.6:
                contacts["R"] = C("magnet seat at 270 deg", tgt_m)
                contacts["L"] = C("magnet (second hand)", tgt_m + V(0.08, 0, 0))
            vis = 1.55 <= t <= 3.7
            return dict(hands=hands, feet=ft, look=look, pelvis_rot=(yaw * 0.95, 0, 0), twist=yaw * 0.05,
                        pelvis=(0.0, 0.32 * stp, 0.0), crouch=0.03 * stp,
                        prop_attach="R" if vis else None, prop_visible=vis, contacts=contacts)
        clips.append(Clip("place.small_part.magnet." + hk, "place.small_part", 5.2, True, magnet, line=hk, prop="part",
                          events=[(3.7, "part.set")], key_times=[1.55, 3.7, 4.2],
                          notes="State A magnets: turn round to the board of magnets on the bench behind (layout bench + board), take a magnet, turn back and seat it with both hands"))
    else:
        Bp = board

        def magnet(t):
            # crowd r14 (hands measure, world/tools/hands_measure.ts): between magnets the left hand
            # waited 7 cm above the flywheel, held still in the air for 25 % of the clip; it now rests
            # on the tops of the seated magnets beside the next seat (a contact)
            home = tgt_m + V(0.04, -0.04, 0.0)
            p = keys(t, [(0, tup(home)), (0.35, tup(home)), (1.0, tup(Bp + V(0, 0, 0.05))), (1.2, tup(Bp)), (1.35, tup(Bp)),
                         (1.55, tup(Bp + V(0, 0, 0.06))), (2.6, tup(tgt_m + V(0, 0, 0.05))), (2.9, tup(tgt_m)), (3.8, tup(tgt_m)),
                         (4.15, tup(home)), (4.5, tup(home))])
            hands = {"L": {"p": p, "y": (-0.2, -0.7, -1), "palm": (-0.2, 0.1, -1),
                           "g": keys(t, [(0, G["flat"]), (1.1, G["flat"]), (1.3, G["pinch"]), (2.8, G["pinch"]), (3.1, G["flat"]),
                                         (3.8, G["flat"]), (4.5, G["flat"])])}}
            r_on = keys(t, [(0, 1), (0.5, 1), (1.2, 0), (2.4, 0), (2.9, 1), (4.5, 1)])
            hands["R"] = blend_hand(hang_hand("R"), {"p": tup(tgt_m + V(-0.07, 0.0, 0.0)), "y": (-0.2, -1, -0.5),
                                                      "palm": (0, 0, -1), "grip": "flat"}, r_on)
            look = keys(t, [(0, tup(tgt_m)), (0.7, tup(Bp)), (1.6, tup(Bp)), (2.3, tup(tgt_m)), (4.5, tup(tgt_m))])
            contacts = {}
            if 1.2 <= t <= 1.35:
                contacts["L"] = C("magnet board on the ledge", Bp)
            if 2.9 <= t <= 3.8:
                contacts["L"] = C("magnet seat at 270 deg", tgt_m)
                contacts["R"] = C("magnet (second hand)", tgt_m + V(-0.07, 0, 0))
            elif (V(*p) - home).length < 0.005:
                contacts["L"] = C("on the seated magnets beside the next seat (resting)", home)
            vis = 1.25 <= t <= 2.9
            return dict(hands=hands, feet=feet(lead="L", stagger=0.08), look=look, prop_attach="L" if vis else None,
                        prop_visible=vis, twist=keys(t, [(0, 0), (1.0, 10), (1.6, 10), (2.6, 0), (4.5, 0)]),
                        shift=keys(t, [(0, 0), (1.0, 0.02), (1.6, 0.02), (2.6, 0), (4.5, 0)]), contacts=contacts,
                        crouch=keys(t, [(0, 0), (0.9, 0.05), (1.5, 0.05), (2.3, 0), (4.5, 0)]))
        clips.append(Clip("place.small_part.magnet." + hk, "place.small_part", 4.5, True, magnet, line=hk, prop="part",
                          events=[(2.9, "part.set")], key_times=[1.25, 2.9, 3.4],
                          notes="State B magnets: take a magnet from the board on the worker-side ledge at his left with the left hand, seat it with both hands"))

    # ------------------------------------------------- place.heavy_part load / unload
    def heavy(t, load):
        fwt = ctx["fw_top"]
        hv = HEAVY
        src = V(hv["load_src"][0], hv["load_src"][1], 0.10 + 4 * fwt) if load else V(0.0, yl, h)
        dst = V(0.0, yl, h) if load else V(*hv["unload_dst"])
        yaw_src = hv["load_yaw"] if load else 0.0
        yaw_dst = 0.0 if load else hv["unload_yaw"]
        if load:
            c = keys(t, [(0, tup(src)), (1.3, tup(src)), (2.5, (hv["load_via_x"], -0.32, max(0.84, h + 0.12))),
                         (3.6, tup(dst + V(0, 0, 0.10))), (4.3, tup(dst)), (5.2, tup(dst))])
            yaw = keys(t, [(0, 0), (0.8, yaw_src), (1.4, yaw_src), (3.2, 0), (5.2, 0)])
            held = 1.0 <= t <= 4.35
            rel = keys(t, [(0, 0.15), (0.95, 0.0), (4.35, 0.0), (5.0, 0.18), (5.2, 0.18)])
            nb = keys(t, [(0, 1.0), (0.9, 0.0), (4.4, 0.0), (5.2, 1.0)])
            cyaw = keys(t, [(0, yaw_src), (1.3, yaw_src), (3.4, yaw_dst), (5.2, yaw_dst)])
        else:
            c = keys(t, [(0, tup(src)), (0.9, tup(src)), (1.5, tup(src + V(0, 0, 0.10))), (2.4, (hv["unload_via_x"], -0.30, max(0.95, h + 0.12))),
                         (3.6, tup(dst + V(0, 0, 0.06))), (4.1, tup(dst)), (5.0, tup(dst))])
            yaw = keys(t, [(0, 0), (1.4, 0), (3.2, yaw_dst), (4.3, yaw_dst), (5.0, 0)])
            held = 0.75 <= t <= 4.15
            rel = keys(t, [(0, 0.18), (0.7, 0.0), (4.15, 0.0), (4.8, 0.18), (5.0, 0.18)])
            nb = keys(t, [(0, 1.0), (0.7, 0.0), (4.15, 0.0), (5.0, 1.0)])
            cyaw = keys(t, [(0, 0), (1.5, 0), (3.6, yaw_dst), (5.0, yaw_dst)])
        Rw = Rz(cyaw)
        cen = V(*c)
        hands = {}
        contacts = {}
        for s in "LR":
            sg = cr.side_sign(s)
            lat = (Rw @ V(sg, 0, 0).to_4d()).xyz
            fwd = (Rw @ V(0, -1, 0).to_4d()).xyz
            grip = cen + V(0, 0, fwt * 0.5) + lat * (fr + 0.005) + fwd * 0.02
            p = grip + lat * rel + V(0, 0, rel * 0.6)
            p = p.lerp(V(sg * 0.17, yl + fr * 0.55, h + 0.03), nb)
            # crowd r18: the elbow pole turns with the wheel (was fixed (sg 0.6, 0.4, -0.5) in the man's frame, so the
            # elbow on the pick side pointed out along the line into the neighbour)
            pole = V(sg * 0.6, 0.4, -0.5) if hv["pole_world"] else lat * hv["pole_out"] + V(0, 0.4, -0.8)
            hands[s] = {"p": p, "y": tup(-lat * 0.4 + V(0, 0, -1)), "palm": tup(-lat),
                        "g": tuple(a + (b - a) * min(1.0, rel / 0.12) for a, b in zip(G["hook"], G["relaxed"])),
                        "pole": tup(pole)}
            if held and rel < 0.001:
                contacts[s] = C("flywheel rim (held)", grip)
        hfeet = rest_feet if hv["pole_world"] else feet(stagger=0.0, width=2 * abs(sk.bones["foot_L"][0].x) + 0.02 + hv["feet_dw"], toe=hv["toe"], yaw=yaw * hv.get("feet_turn", 0.0))
        return dict(hands=hands, feet=hfeet, pelvis=(0, 0, 0), pelvis_rot=(yaw * hv.get("pelvis_k", 0.55), 0, 0), twist=yaw * hv.get("twist_k", 0.45),
                    look=tup(cen), prop=(T(cen) @ Rz(cyaw)) if held else None, prop_visible=held, contacts=contacts,
                    crouch=keys(t, [(0, 0), (0.9, hv["load_crouch"]), (1.4, hv["load_crouch"]), (2.4, 0.0), (5.2, 0)]) if load else 0.0)
    # crowd pass 9: 0.20 -> 0.25; the skid stack of four 14.63 in wheels puts the pick 3.3 cm lower
    # (0.376 m), and b2/b4 fell 3.1-3.5 cm short of the rim at 0.20
    clips.append(Clip("place.heavy_part.load." + hk, "place.heavy_part", 5.2, False, lambda t: heavy(t, True),
                      line=hk, prop="unit", flow=True, key_times=[1.3, 4.3],
                      notes="lift a flywheel (35 lb) from a stock skid at the worker's upstream side onto the rails; prop = unit while held"))
    clips.append(Clip("place.heavy_part.unload." + hk, "place.heavy_part", 5.0, False, lambda t: heavy(t, False),
                      line=hk, prop="unit", flow=True, key_times=[0.9, 4.1],
                      notes="lift the finished flywheel magneto (about 47 lb) off the rails into a rack at the worker's downstream side"))

    # ------------------------------------------------- run-down tools: two fasteners per cycle
    def rundown(tool, kind, theta1, theta2, Tseat, Tturn, Tmove):
        """Tool tip on fastener 1, crank, lift and move to fastener 2, crank, back. kind bolt|screw."""
        fpos = bolt if kind == "bolt" else screw
        Tf = Tseat + Tturn + Tmove
        sockets = tools[tool]
        # crowd r33: per-body set-up of the geared driver (GD_BODY)
        GDB = GD_BODY.get(sk.bt.get("id"), {}).get(hk, {}).get(kind, {}) if tool == "prop.tool.geared_driver" else {}
        if cr.variant_name(sk) in GDB.get("skip", ()):
            GDB = {}
        is_brace = tool == "prop.tool.brace" and hk in BRACE_R08 and not BRACE_LEGACY["on"]
        BP = brace_params(hk, sk) if is_brace else None
        # the work stance stepped sideways (+ = his left): the brace on both lines (BRACE_R08, crowd r08),
        # the geared driver at the 35 in line (BRACE_STEP)
        dx = BP["dx"] if is_brace else (BRACE_STEP.get(tool, 0.0) if hk == "h35" else 0.0)
        dy = BP["dy"] if is_brace else 0.0
        if tool == "prop.tool.geared_driver" and GD_DY.get(hk):
            # crowd r19: every man stands at least GD_DY back from the work stance (his own set-back counts)
            dy += max(0.0, GD_DY[hk][kind] - cr.stagger_back(sk, "fasten.geared_driver." + hk))
        if is_brace:
            # crowd r09: per-fastener increments (the clamp screws at r 7 in stand 9 cm nearer him than the bolts)
            dx += BP.get(kind + "_dx", 0.0)
            dy += BP.get(kind + "_dy", 0.0)
        if is_brace and BP.get("cancel_back", 0.0):
            # the D015 set-back of the posture variant (char_rig VARIANTS back) is stepped back in at the
            # brace: set back, the crank was out of reach (diag_brace_r08, crank 4-8 cm off on v1)
            dy -= BP["cancel_back"] * cr.stagger_back(sk, "fasten.brace." + hk)   # crowd r19: the rule's set-back too
        stance = {s: dict(work_feet[s], p=(work_feet[s]["p"][0] + dx, work_feet[s]["p"][1] + dy) + tuple(work_feet[s]["p"][2:]))
                  for s in "LR"} if (dx or dy) else work_feet

        def fn(t):
            k = 0 if t < Tf else 1
            tl = t - k * Tf
            th_a, th_b = (theta1, theta2) if k == 0 else (theta2, theta1)
            prog = max(0.0, min(1.0, (tl - Tseat) / Tturn))
            F = fpos(th_a, F_["rise"] * (1 - prog))
            Fn = fpos(th_b, F_["rise"])
            up = keys(tl, [(0, 0.03), (Tseat, 0.0), (Tseat + Tturn, 0.0), (Tf, 0.03)])
            mv = smooth((tl - Tseat - Tturn) / Tmove) if tl > Tseat + Tturn else 0.0
            at = F.lerp(Fn, mv) + V(0, 0, up)
            seated = Tseat <= tl <= Tseat + Tturn
            if tool == "prop.tool.brace":
                turns = 8.0
                phi = -360.0 * turns * prog
                M = place_on(sockets, "tip", at, Rz(phi + 90))
                head = pt(M, sockets["grip_head"])
                crank = pt(M, sockets["grip_crank"])
                # crowd r08: the palm on the brace head from above, fingers forward and a little to his
                # right, elbow out to his left and back (the brace stands in front of his left shoulder)
                if is_brace:
                    lh = {"p": head, "y": tuple(BP.get("ly", (-0.25, -1.0, -0.35))), "palm": (0, 0, -1), "grip": "power",
                          "pole": tuple(BP.get("lpole", (1.0, 0.4, 0.1)))}
                else:   # pre-r08 hold (BRACE_LEGACY, cloth drape pose only)
                    lh = {"p": head, "y": (0.1, -1, -0.4), "palm": (0, 0, -1), "grip": "power"}
                    if hk == "h35" and head.z > sk.bones["upperarm_L"][0].z - 0.10:
                        lh = {"p": head, "y": (-0.25, -0.35, 0.9), "palm": (-1, 0.1, 0.1), "grip": "power",
                              "pole": (0.6, 0.2, -1.0)}
                hands = {"L": lh,
                         "R": {"p": crank, "y": tup(V(0.25, -1, 0) - (crank - at).normalized() * 0.3), "z": (0, 0, 1),
                               "grip": "power", "pole": tuple(BP.get("rpole", (-0.9, 0.5, -0.3))) if is_brace else (-0.9, 0.5, -0.3)}}
                if is_brace and BP.get("head_hand") == "R":
                    # crowd r10: right palm on the head, left hand on the crank (BRACE_HEAD_HAND)
                    hands = {"R": lh,
                             "L": {"p": crank, "y": tup(V(-0.25, -1, 0) - (crank - at).normalized() * 0.3), "z": (0, 0, 1),
                                   "grip": "power", "pole": (0.9, 0.5, -0.3)}}
            else:
                turns = 3.0
                phi = -360.0 * turns * prog
                M = place_on(sockets, "tip", at, Rz(90))
                gc = sockets["grip_crank"]
                shaft = V(0, gc.y, gc.z)
                loc = shaft + (Matrix.Rotation(math.radians(phi), 3, "Y") @ (gc - shaft))
                crank = pt(M, loc)
                head = pt(M, sockets["grip_head"])
                lh = {"p": head, "y": (-1, -0.2, -0.5), "palm": (0, 0, -1), "grip": "power"}
                if hk == "h35" and head.z > sk.bones["upperarm_L"][0].z - 0.10:
                    # T-handle at about shoulder height (35 in line): hand round the bar, palm turned
                    # back and down, elbow kept down at his side (pass 7, as the brace above)
                    lh = {"p": head, "y": (-1, -0.1, -0.15), "palm": (0, 0.55, -0.8), "grip": "power",
                          "pole": GDB.get("pole", (0.6, 0.3, -1.0))}
                hands = {"L": lh,
                         "R": {"p": crank, "y": (0.6, -0.8, -0.2), "palm": (0.2, 0, -1), "grip": "power",
                               "pole": GD_POLE.get(hk, (-0.9, 0.6, -0.3))}}
            contacts = {"L": C("tool head grip", head), "R": C("tool crank grip", crank)}
            if is_brace and BP.get("head_hand") == "R":
                contacts = {"R": C("tool head grip", head), "L": C("tool crank grip", crank)}
            if seated:
                contacts["tip"] = C("%s head at %.1f deg (tool tip)" % (kind, th_a), F)
            # crowd pass 9 (lead: "one State B man's raised arm covers his face while using the brace"):
            # at the 35 in line the tool head stands at about shoulder height and looking straight down
            # at the bit bowed his face (1.41-1.50 m) down behind his hands; a hand was in front of the
            # face in 96-100 % of the geared-driver frames and up to 100 % of the brace frames (b1, b3,
            # b5; diag_brace). He now looks at the work from above, past the bit, head up.
            if is_brace:
                # crowd r08: bent over the work, head to the right of the brace, eyes on the fastener
                lx, lz = BP["look"]
                return dict(hands=hands, feet=stance, look=tup(F + V(lx, 0.0, lz)), prop=M, contacts=contacts,
                            neck_max=BP.get("neck_max"), face_down_max=BP.get("face_down_max"),
                            side=BP["side"], flex=BP["flex"], crouch=BP["crouch"],
                            pelvis_rot=(0.0, BP["pitch"], 0.0),
                            pelvis=(dx + 0.006 * math.sin(math.radians(phi)), dy, 0),
                            twist=2.0 * math.cos(math.radians(phi)) + BP["twist"],
                            shift=0.01 * math.sin(2 * math.pi * t / (2 * Tf)))
            lx, lz = GDB.get("look", BRACE_LOOK.get(tool, (0.0, 0.0))) if hk == "h35" else (0.0, 0.0)
            look = F + V(lx, -0.35, 0.05 + lz) if hk == "h35" else F
            side = GDB.get("side", BRACE_SIDE[tool]) if hk == "h35" else 0.0
            return dict(hands=hands, feet=stance, look=tup(look), prop=M, contacts=contacts, side=side,
                        # the pelvis goes with the feet (the solver places it from 'pelvis', not the feet)
                        pelvis=(dx + 0.006 * math.sin(math.radians(phi)), dy, 0), twist=2.0 * math.cos(math.radians(phi)) - 10.0 + BRACE_TWIST * (dx != 0),  # left shoulder turned in over the tool head
                        shift=0.01 * math.sin(2 * math.pi * t / (2 * Tf)))
        return fn, 2 * Tf

    short = {"prop.tool.brace": "brace", "prop.tool.geared_driver": "geared_driver"}
    for tool, (Tseat, Tturn, Tmove) in (("prop.tool.brace", (0.6, 4.6, 0.8)), ("prop.tool.geared_driver", (0.45, 1.65, 0.5))):
        # bolts: the bolt pairs of the 14.63 in wheel at 273.4 and 250.9 deg (was 270 / 247.5, between
        # heads); screws measured at 258.8 and 281.2 deg (part.flywheel.*16 lod0, crowd pass 9)
        for kind, (a1, a2) in (("bolt", (BOLT_270, BOLT_270 - 22.5)), ("screw", (258.5, 281.0))):
            if tool == "prop.tool.brace" and hk in BRACE_R08 and not BRACE_LEGACY["on"]:
                # crowd r08: the brace runs down the pair on his left of the wheel (BRACE_R08 angles), so
                # its axis stands in front of his left shoulder with a small step instead of a large one
                a1, a2 = brace_params(hk, sk)[kind + "s"]
            fn, dur = rundown(tool, kind, a1, a2, Tseat, Tturn, Tmove)
            nm = "fasten.%s.%s.%s" % (short[tool], kind, hk)
            clips.append(Clip(nm, "fasten." + short[tool], dur, True, fn, line=hk, prop=tool,
                              events=[(Tseat, "tool.on"), (Tseat + Tturn, "fastener.seated"),
                                      (dur / 2 + Tseat, "tool.on"), (dur / 2 + Tseat + Tturn, "fastener.seated")],
                              key_times=[Tseat + 0.3, Tseat + Tturn * 0.5, dur / 2 + Tseat + Tturn * 0.5],
                              notes="%s on two %s per cycle (%s at %.1f and %.1f deg): tip on the head, the head sinks as it is run down"
                                    % (short[tool].replace("_", " "), "magnet bolts" if kind == "bolt" else "clamp screws",
                                       "r 4.05 in" if kind == "bolt" else "r 7.0 in", a1, a2)))

    # ------------------------------------------------- fasten.wrench: final pulls on a bolt
    ws = tools["prop.tool.wrench"]

    def wrench(t):
        F = bolt(BOLT_270)
        up = keys(t, [(0, 0.03), (0.35, 0.0), (0.85, 0.0), (0.95, 0.01), (1.1, 0.0), (1.6, 0.0), (2.0, 0.03)])
        psi = keys(t, [(0, 0), (0.35, 0), (0.85, -38), (0.95, -38), (1.1, 0), (1.6, -38), (2.0, 0)])
        M = place_on(ws, "tip", F + V(0, 0, up - 0.006), Rz(-90 + psi))
        g = pt(M, ws["grip"])
        hands = {"R": {"p": g, "y": (1, -0.2, -0.6), "palm": (0, 0, -1), "grip": "power"}, "L": steady(300.0)}
        contacts = {"R": C("wrench grip", g), "L": C("flywheel rim (steady)", steady(300.0)["p"])}
        return dict(hands=hands, feet=work_feet, look=tup(F), prop=M, contacts=contacts)
    clips.append(Clip("fasten.wrench." + hk, "fasten.wrench", 2.0, True, wrench, line=hk, prop="prop.tool.wrench",
                      events=[(0.85, "wrench.pull"), (1.6, "wrench.pull")], key_times=[0.6, 0.85],
                      notes="S-wrench on the magnet bolt at 270 deg: two pulls, left hand steadies the flywheel"))

    # ------------------------------------------------- fasten.lockwire (dropped from the model, D009 a)
    ps_ = tools["prop.tool.pliers"]

    def lockwire(t):
        F = bolt(BOLT_270)
        roll = 65 * math.sin(2 * math.pi * (t - 0.4) / 0.75) if 0.4 < t < 1.9 else 0.0
        pull = keys(t, [(0, 0.04), (0.4, 0.0), (1.9, 0.0), (2.4, 0.04)])
        R = Rz(-90) @ Ry(25) @ Rx(roll)
        M = place_on(ps_, "tip", F + V(0, pull * 0.5, 0.01 + pull * 0.3), R)
        g = pt(M, ps_["grip"])
        hands = {"R": {"p": g, "y": (0.8, -0.3, -0.5), "palm": (0, 0.2, -1), "grip": "power"},
                 "L": {"p": F + V(0.06, 0.02, 0.02), "y": (-0.6, -0.8, -0.5), "palm": (0.2, 0, -1), "grip": "pinch"}}
        return dict(hands=hands, feet=work_feet, look=tup(F), prop=M, contacts={"R": C("pliers grip", g)})
    clips.append(Clip("fasten.lockwire." + hk, "fasten.lockwire", 2.4, True, lockwire, line=hk, prop="prop.tool.pliers",
                      events=[(1.9, "wire.cut")], key_times=[1.0],
                      notes="lock-wiring a bolt head (operation dropped from the scored model, D009 a; kept for sensitivity scenarios)"))

    # ------------------------------------------------- inspect.gauge
    gg = tools["prop.tool.gauge_clamp"]

    def gauge(t):
        up = keys(t, [(0, 0.03), (0.5, 0.0), (3.0, 0.0), (3.4, 0.03), (4.0, 0.03)])
        psi = keys(t, [(0, 0), (0.5, 0), (3.0, 90), (3.4, 90), (4.0, 0)])
        hub = V(0, yl, h + F_["face_top"] + up)
        M = place_on(gg, "centre", hub, Rz(90 + psi))
        g = pt(M, gg["grip"])
        hands = {"R": {"p": g, "y": (0.7, -0.7, -0.6), "palm": (0, 0, -1), "grip": "power"},
                 "L": {"p": tup(rim(310)), "y": (0.3, -1, -0.4), "palm": (0, 0, -1), "grip": "flat"}}
        return dict(hands=hands, feet=work_feet, look=tup(hub), prop=M, contacts={"R": C("gauge grip", g), "L": C("flywheel rim", rim(310))})
    clips.append(Clip("inspect.gauge." + hk, "inspect.gauge", 4.0, True, gauge, line=hk, prop="prop.tool.gauge_clamp", key_times=[1.5],
                      notes="clamp-height gauge on the hub swept a quarter turn (operation dropped from the scored model, D009 b)"))

    # ------------------------------------------------- push.slide (State A hand slide)
    def push(t):
        """Push within his own bay (22 in at State A, D015): the near (right) hand on the flywheel
        rim at the point nearest him, a stroke of 0.24 m downstream that starts the unit sliding on
        the rails; the far (left) hand trails on the rim's upstream quarter for the first part of
        the stroke and lifts off. Both hands stay within about 0.25 m either side of his centre;
        the old clip reached 0.47 m downstream with both hands and swept into the next man
        (31 of 144 neighbour pairs touched, worst with push.slide)."""
        D = 0.24
        d = keys(t, [(0, 0.0), (0.25, 0.0), (0.80, D), (1.2, 0.0)])
        dl = min(d, 0.10)                              # the trailing hand follows 0.10 m, then lets go
        on = keys(t, [(0, 0.03), (0.25, 0.0), (0.80, 0.0), (0.95, 0.04), (1.2, 0.03)])
        on_l = keys(t, [(0, 0.03), (0.25, 0.0), (0.50, 0.0), (0.70, 0.05), (1.2, 0.03)])
        pR = rim(282) + V(-d, 0, on)
        pL = rim(318) + V(-dl, 0, on_l)
        hands = {"R": {"p": pR, "y": (-0.35, -0.85, -0.5), "palm": (-0.55, 0.1, -0.8), "grip": "flat"},
                 "L": {"p": pL, "y": (-0.2, -0.9, -0.5), "palm": (-0.3, 0, -0.9), "grip": "flat"}}
        # crowd r14 (hands measure): once the trailing hand lets go it no longer hangs still over the
        # rim (23 % of the clip at h35, 9 % at h27) but goes down onto the near rail upstream of him,
        # in his own bay (as in the wait clip), and back to the rim for the next push
        rail_l = {"p": (0.17, yl + fr * 0.55, h + 0.03), "y": (0, -1, -0.45), "palm": (0, 0.2, -1), "grip": "rail"}
        u_rail = keys(t, [(0, 0.0), (0.55, 0.0), (0.80, 1.0), (1.02, 1.0), (1.2, 0.0)])
        if u_rail > 0:
            hands["L"] = blend_hand(hands["L"], rail_l, u_rail)
        contacts = {}
        if on < 0.001:
            contacts["R"] = C("flywheel rim, near side (moving with it)", pR)
        if on_l < 0.001 and u_rail < 0.001:
            contacts["L"] = C("flywheel rim, upstream quarter (trailing)", pL)
        elif u_rail > 0.999:
            contacts["L"] = C("near rail, upstream", rail_l["p"])
        u = d / D
        return dict(hands=hands, feet=work_feet, pelvis=(-0.06 * u, -0.02 * u, 0), pelvis_rot=(-3 * u, 0, 0),
                    look=tup(pR + V(-0.25, -0.05, -0.05)), twist=-5 * u, contacts=contacts, shift=-0.03 * u,
                    crouch=0.03 * u)
    clips.append(Clip("push.slide." + hk, "push.slide", 1.2, False, push, line=hk, flow=True, key_times=[0.5, 0.8],
                      notes="State A: start the flywheel sliding along the rails to the next man (downstream) with the near hand on the rim, the far hand trailing; the arms stay in his own 22 in bay; the unit moves with the sim's push"))

    # ------------------------------------------------- work.generic
    def generic(t):
        w = 2 * math.pi * t / 4.0
        a = 255 + 18 * math.sin(w)
        b = 285 + 18 * math.sin(w + 2.0)
        pL = rim(b, 0.012 * max(0, math.sin(3 * w)))
        pR = rim(a, 0.012 * max(0, math.sin(3 * w + 1.5)))
        hands = {"L": {"p": pL, "y": (0.2, -1, -0.6), "palm": (0, 0, -1), "grip": "flat"},
                 "R": {"p": pR, "y": (-0.2, -1, -0.6), "palm": (0, 0, -1), "grip": "relaxed"}}
        return dict(hands=hands, feet=work_feet, look=(0, yl, h), head_yaw_add=5 * math.sin(w),
                    contacts={"L": C("flywheel face", rim(b)), "R": C("flywheel face", rim(a))} if math.sin(3 * w) <= 0 and math.sin(3 * w + 1.5) <= 0 else {})
    clips.append(Clip("work.generic." + hk, "work.generic", 4.0, True, generic, line=hk, key_times=[],
                      notes="fallback and hand-only work (aligning magnets, visual inspection): both hands on the flywheel"))

    # ------------------------------------------------- inspect.piston (crowd r35, the piston-bench inspectors)
    if hk == "h35":
        for key, geo in inspector_geometry(h).items():
            inspect_piston_clip(clips, key, geo, hk, feet, work_feet, blend_hand, C)
