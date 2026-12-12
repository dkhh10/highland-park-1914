// Crowd r11 (QA round 10, tour W06: a man stood inside the camera): no worker's body within about 2 ft of a
// tour waypoint or a matched camera (world/tools/cameraClearance.ts has the measure and its estimates).
//
// KNOWN lists conflicts that are measured and reported but lie in a layer the crowd builder does not own
// (the background men of world/tools/make_background.ts, machinery builder). The test fails on any conflict
// not listed AND on any listed conflict that no longer occurs, so the list can only shrink as the owner fixes
// it; it is not a tolerance. world/tools/check_camera_clearance.ts runs the same measure strictly (any
// conflict fails), with CAMERA_CLEARANCE_STRICT=1.
import { describe, expect, it } from 'vitest';
import { cameraClearance } from '../tools/cameraClearance';

const KNOWN = new Set<string>([
  // machinery pass 13: empty. R111|bg.man.piston_bench.09 (1.70 ft) is refused by make_background.ts, which now
  // uses this measure (world/tools/cameraClearanceMeasure.ts) with a 3-ft threshold.
]);

describe('camera clearance (crowd r11)', () => {
  it('no body within 2 ft of a tour waypoint or matched camera, except the known list', () => {
    const r = cameraClearance();
    for (const c of r.conflicts) console.log(`camera clearance: ${c.text}`);
    const got = new Set(r.conflicts.map((c) => `${c.camera}|${c.man}`));
    const strict = process.env.CAMERA_CLEARANCE_STRICT === '1';
    const unexpected = [...got].filter((k) => strict || !KNOWN.has(k));
    const gone = strict ? [] : [...KNOWN].filter((k) => !got.has(k));
    console.log(`camera clearance: ${r.cameras} camera positions, ${r.men} man positions; nearest body ${r.nearest.d.toFixed(2)} ft (${r.nearest.m} at ${r.nearest.c}); ${r.conflicts.length} conflicts`);
    expect(unexpected, 'conflicts not on the known list').toEqual([]);
    expect(gone, 'known conflicts that no longer occur: take them off the list').toEqual([]);
  });
});
