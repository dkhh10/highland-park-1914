// Written by world/blender/stage/men/crowdclips.py: length of every clip (s) and ground speed it was made at (m/s).
export const CLIPS = {
  stand_rest: { seconds: 4.033, speed: 0 },
  stand_look: { seconds: 3, speed: 0 },
  stand_hips: { seconds: 3, speed: 0 },
  stand_fold: { seconds: 4.033, speed: 0 },
  stand_watch: { seconds: 3, speed: 0 },
  stand_wipe: { seconds: 4.033, speed: 0 },
  stand_hold: { seconds: 4.033, speed: 0 },
  walk: { seconds: 1.133, speed: 1.2914 },
  carry: { seconds: 1.133, speed: 1.2914 },
  push: { seconds: 1.367, speed: 1.0585 },
  push_stand: { seconds: 4.033, speed: 0 },
  frame_low: { seconds: 3.667, speed: 0 },
  bend_low: { seconds: 3.367, speed: 0 },
  kneel: { seconds: 3.333, speed: 0 },
  line_wrench: { seconds: 3.7, speed: 0 },
  line_low: { seconds: 3.667, speed: 0 },
  line_fit: { seconds: 3.7, speed: 0 },
  line_hammer: { seconds: 2.433, speed: 0 },
  sit: { seconds: 4.033, speed: 0 },
} as const;
export type ClipName = keyof typeof CLIPS;
