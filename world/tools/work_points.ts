/**
 * Work point of each idle-safe background clip in the man's frame (metres; x to his left, y up, z forward):
 * the point his tool tip or fingers act on. One table, read by world/tools/make_background.ts (where a
 * man's workpiece is placed, D021 item 3: no man without his work) and world/tools/check_men_work.ts
 * (the geometric check). Machinery pass 10 moved it here from the two copies so they cannot drift.
 *
 * History (all measured from the shipped char.worker.b1-b5 clips, the five bodies agree within 3 mm):
 *  - pass four (hands.ts audit): brace tip 0.155 m below the prop joint, wrench head at the prop joint,
 *    the mid point of the fingers for the other clips. Values: brace h35 [-0.035, 0.976, 0.436], wrench
 *    h35 [0.022, 0.971, 0.429], generic h35 [0, 0.953, 0.468], small part h35 [0.048, 0.952, 0.45], brace
 *    h27 [-0.036, 0.772, 0.283], wrench h27 [0.022, 0.768, 0.276], generic h27 [0, 0.749, 0.315], small
 *    part h27 [0.05, 0.755, 0.41].
 *  - machinery pass 9 (D051 item 4): re-measured at frame 0 after crowd r08/r09 (three.js AnimationMixer
 *    on the glbs, build/p9/measure_workpt.mts in the pass-9 worktree): brace = bit tip of the D046 0.36 m
 *    prop.tool.brace, wrench = prop joint, others = mid point of the two `fingers_` joints. Brace h35
 *    [-0.035, 1.031, 0.436], brace h27 [0.034, 0.828, 0.283]; the other rows as below.
 *  - crowd r10 (D061 item 2): the brace rows re-measured after the worker rebuild (build/r10/brace_tip.py,
 *    frame 0, b1-b5 identical): the clips now take the 0.36 m prop's own tip socket (0.1016 m below the
 *    prop joint; the shipped r09 clips held the joint 0.1524 m above the tip, so the bit stood 5.1 cm
 *    above the work). Hold unchanged (r09, left palm on the head; char_clips.BRACE_HEAD_HAND "L").
 */
export const WORK_PT: Record<string, [number, number, number]> = {
  'fasten.brace.screw.h35': [-0.035, 0.980, 0.435], 'fasten.wrench.h35': [0.005, 0.961, 0.432],
  'work.generic.h35': [0.024, 0.936, 0.491], 'place.small_part.h35': [0.046, 0.961, 0.477],
  'fasten.brace.screw.h27': [0.034, 0.777, 0.283], 'fasten.wrench.h27': [0.005, 0.758, 0.279],
  'work.generic.h27': [0.024, 0.733, 0.338], 'place.small_part.h27': [0.046, 0.758, 0.325],
  // crowd r35: the piston-bench inspector's clips (char_clips.py inspect_piston_clip). Not measured from a frame: the
  // work point is the top centre of his block G by construction (the clip stands the assembly on its crown there,
  // INSPECT block_fwd 0.50 m ahead, block 0.128 m on the 35 in top), and make_background.ts places the block there.
  'inspect.piston.h35': [0, 1.017, 0.5], 'inspect.piston.right.h35': [0, 1.017, 0.5],
};
