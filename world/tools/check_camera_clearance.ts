/**
 * Crowd r11: strict camera clearance check (world/tools/cameraClearance.ts): fails when any worker's body,
 * background or simulated, comes within about 2 ft of a tour waypoint (W01-W10) or a matched camera
 * (R001-R112) at the sampled sim times; the known list of world/test/cameraClearance.test.ts is ignored here.
 *
 *   npx tsx world/tools/check_camera_clearance.ts
 *
 * The measure runs under vitest (world/src/lineLayout.ts uses import.meta.glob, which tsx does not provide).
 */
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const REPO = resolve(import.meta.dirname, '..', '..');
const r = spawnSync('npx', ['vitest', 'run', 'world/test/cameraClearance.test.ts', '--reporter=verbose'], {
  cwd: REPO, env: { ...process.env, CAMERA_CLEARANCE_STRICT: '1' }, encoding: 'utf8',
});
const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
for (const l of out.split('\n')) if (l.includes('camera clearance:')) console.log(l.trim());
if (r.status !== 0) {
  console.error('camera clearance FAILED (strict): see the conflicts above');
  process.exit(1);
}
console.log('camera clearance OK (strict)');
