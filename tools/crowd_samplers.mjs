// crowd r21: samplers per fragment shader of the near crowd material, from the WGSL captured by
// tools/crowd_close_render.ts --shaders (shaders_<state>.json, every createShaderModule source of a page).
//   node tools/crowd_samplers.mjs <before shaders.json> <after shaders.json>
// A near crowd fragment module is one that reads the look texture of the crowd (its region count and the
// skinning are in the vertex stage, so the fragment is recognised by the face/cloth atlas samplers it shares with
// main: any fragment module whose source differs between the two captures, plus every fragment module that declares
// the most texture_2d bindings in each capture). Reports texture and sampler bindings of each.
import { readFileSync } from "node:fs";

const [a, b] = process.argv.slice(2).map((p) => JSON.parse(readFileSync(p, "utf8")));
const frag = (src) => /@fragment/.test(src);
const count = (src) => ({
  textures: (src.match(/:\s*texture_(2d|3d|cube|depth_2d|2d_array)\b/g) ?? []).length,
  samplers: (src.match(/:\s*sampler(_comparison)?\b/g) ?? []).length,
  bytes: src.length,
});
const fa = a.filter(frag), fb = b.filter(frag);
const sa = new Set(fa), sb = new Set(fb);
const onlyA = fa.filter((s) => !sb.has(s)).map(count);
const onlyB = fb.filter((s) => !sa.has(s)).map(count);
const max = (l) => l.reduce((m, x) => Math.max(m, x.textures), 0);
console.log(JSON.stringify({ modules: { before: a.length, after: b.length }, fragmentModules: { before: fa.length, after: fb.length },
  changedFragment: { before: onlyA, after: onlyB },
  maxTexturesAnyFragment: { before: max(fa.map(count)), after: max(fb.map(count)) } }, null, 1));
