// Prints the --pose argument of `npm run render` for a close view of a background man and his
// work (machinery passes four and five): the camera stands 5 ft to the man's left-front and 6.4 ft
// in front of him (across the bench), lens 5.3 ft, looking back at him at 18 deg down, hfov 50.
// Usage: node world/tools/close_pose.mjs bg.man.piston_bench.08   -> "<pose> <state>"
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const bg = JSON.parse(readFileSync(join(root, 'world/layout/background_se.json'), 'utf8'));
const FT = 0.3048;
for (const id of process.argv.slice(2)) {
  const m = bg.men.find((x) => x.id === id);
  if (!m) throw new Error(`no man ${id}`);
  const a = (m.rotZ * Math.PI) / 180;
  const ox = 5 * Math.cos(a) + 6.4 * Math.sin(a), oy = 5 * Math.sin(a) - 6.4 * Math.cos(a);
  const X = m.at.X + ox, Y = m.at.Y + oy;
  const yaw = Math.atan2(Math.sin(0.7854 + a), Math.cos(0.7854 + a));
  const st = m.state === 'A' ? 'A' : 'B';
  console.log(`${(X * FT).toFixed(3)},1.615,${(-Y * FT).toFixed(3)},${yaw.toFixed(4)},-0.3145,50 ${st}`);
}
