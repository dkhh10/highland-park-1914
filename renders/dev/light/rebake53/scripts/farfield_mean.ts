// light-rebake53 (D234 r2, diagnostic only, never a target): mean print level of each matched flash view's far field,
// the pixels whose ray meets the room shell beyond 15 m. Distance from a proxy shell computed per pixel, no render read:
// the floor plane (Z 0), one roof plane at the sawtooth's mean height (valley 13 ft and ridge 20 ft: Z 16.5 ft) and
// the walls of the south-east block (plant.json blocks "se": X 483-741, Y 30-568). Men, machines, hung sheets and
// columns are ignored, so a far-field pixel may show a nearer object: the region is an upper bound of the far field.
// Camera as scorer/ui/render.ts (world/cameras/<id>.json position and target, hfov, height = width / sensorAspect,
// centred principal point, no roll).
//   npx tsx renders/dev/light/rebake53/scripts/farfield_mean.ts <dirA> <dirB> [...]   (dirs hold <view>.png)
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import sharp from "sharp";

const REPO = resolve(import.meta.dirname, "../../../../..");
const VIEWS = ["R002_B", "R003_B", "R108_A", "R110_B", "R111_B", "R112_B"];
const FAR_FT = 15 / 0.3048, ROOF_FT = 16.5, BX = [483, 741], BY = [30, 568];
const dirs = process.argv.slice(2);
const res: Record<string, Record<string, unknown>> = {};
for (const v of VIEWS) {
  const cam = JSON.parse(readFileSync(join(REPO, "world/cameras", `${v.split("_")[0]}.json`), "utf8"));
  const P = cam.position, T = cam.target;
  let fx = T.X - P.X, fy = T.Y - P.Y, fz = T.Z - P.Z;
  const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl;
  // right = forward x up(0,0,1), normalised; up' = right x forward
  let rx = fy, ry = -fx; const rl = Math.hypot(rx, ry); rx /= rl; ry /= rl;
  const ux = ry * fz - 0, uy = -rx * fz, uz = rx * fy - ry * fx;
  const row: Record<string, unknown> = {};
  let mask: Uint8Array | null = null, W = 0, H = 0;
  for (const d of dirs) {
    const img = await sharp(join(d, `${v}.png`)).removeAlpha().greyscale().raw().toBuffer({ resolveWithObject: true });
    W = img.info.width; H = img.info.height;
    if (!mask) {
      mask = new Uint8Array(W * H);
      const th = Math.tan((cam.hfov_deg * Math.PI) / 360), tv = th * (H / W);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const sx = ((x + 0.5) / W * 2 - 1) * th, sy = (1 - (y + 0.5) / H * 2) * tv;
        const dx = fx + sx * rx + sy * ux, dy = fy + sx * ry + sy * uy, dz = fz + sy * uz;
        const dl = Math.hypot(dx, dy, dz);
        let t = Infinity;
        if (dz < 0) t = Math.min(t, -P.Z / dz);
        if (dz > 0) t = Math.min(t, (ROOF_FT - P.Z) / dz);
        if (dx > 0) t = Math.min(t, (BX[1] - P.X) / dx); if (dx < 0) t = Math.min(t, (BX[0] - P.X) / dx);
        if (dy > 0) t = Math.min(t, (BY[1] - P.Y) / dy); if (dy < 0) t = Math.min(t, (BY[0] - P.Y) / dy);
        if (t * dl > FAR_FT) mask[y * W + x] = 1;
      }
    }
    let s = 0, n = 0;
    for (let i = 0; i < W * H; i++) if (mask[i]) { s += img.data[i]; n++; }
    row[d.split("/").slice(-1)[0]] = +(s / Math.max(n, 1)).toFixed(2);
    row.farShare = +((100 * n) / (W * H)).toFixed(1);
  }
  res[v] = row;
}
console.log(JSON.stringify(res, null, 1));
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(res, null, 1));
