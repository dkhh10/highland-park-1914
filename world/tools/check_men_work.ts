/**
 * Geometric check of the background men's work (D021 item 3: no man without his work).
 *
 *   npx tsx world/tools/check_men_work.ts [root]
 *
 * For every man in world/layout/background_se.json it computes his clip's work point in plant feet
 * (WORK_PT of work_points.ts, the table make_background.ts uses) and looks for a placed object that holds it: a
 * placement of world/layout/background_se.json or world/layout/dressing_se.json whose box (assets/
 * manifest.json bbox_m, turned by rotZ) contains the point within 0.1 ft sideways, with the point from
 * 0.10 ft below to 0.15 ft above its top (the tool tip or fingers rest on or just above the work); a
 * machine tool (mach.*) also holds a point anywhere inside its body. Benches, racks, troughs and overhead pipes do not count as work. Near men (64) must all pass;
 * the far men are reported. `root` lets the same check read another checkout's files (baseline runs).
 * Exit code 1 when a near man fails.
 *
 *   npx tsx world/tools/check_men_work.ts [root] --varied
 *
 * Crowd r23 (D124 ruling 4): the same test on the poses the near rigs draw with the per-man stance variation
 * (world/src/stanceVary.ts, the man's own id). For every man, his clip is sampled from his body's glb (assets/char,
 * glTF channels, linear and slerp as three's mixer) at frame 0 and at 8 times over the clip; the pose is varied by
 * applyStance in the frame crowd.ts uses (the root bone's parent frame); the work point moves by the displacement
 * of the joint it is measured on (work_points.ts: the brace and wrench rows on the prop joint, the others on the mid
 * point of the two fingers_ joints) between the clip's pose and the varied one, and the moved point must pass the
 * same holds() test with the same tolerances. Every man (near and far) must pass in this mode; the largest
 * displacement of any hand, finger or prop joint is reported.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { WORK_PT } from './work_points';

const VARIED = process.argv.includes('--varied');
const SAMPLES = 8;   // --varied: clip times besides frame 0
const VARIED_MOVED = { head: 0, hipsLo: Infinity, hipsHi: -Infinity, feet: 0 };
// crowd r32: the trunk scale applyStance used per man and sample (1 = his full variation; less when a wrist or foot was out of reach)
const K_USED: number[] = [];
const root = resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '.');
const json = (p: string) => JSON.parse(readFileSync(resolve(root, p), 'utf8'));
const bg = json('world/layout/background_se.json');
const dr = json('world/layout/dressing_se.json');
const man = json('assets/manifest.json');
const FT = 0.3048;
// metres in the man's frame (x left, y up, z forward): the one table shared with make_background.ts
// (machinery pass 10; the crowd r10 brace rows and their history are in work_points.ts)
const NOT_WORK = /bench_flat|bench_motor|line_pipe|trough|rack_|drop_cord|pipe_hung|crate|tote|barrel|pile_castings/;
const SIDE = 0.1, BELOW = 0.1, ABOVE = 0.15;

type At = { X: number; Y: number; Z: number };
type Pl = { id: string; asset: string; at: At; rotZ?: number };
const assets: Record<string, { bbox_m: { min: number[]; max: number[] } }> = {};
for (const a of Array.isArray(man.assets) ? man.assets : Object.values(man.assets ?? man)) if ((a as any)?.id) assets[(a as any).id] = a as any;
const places: Pl[] = [...bg.placements, ...dr.placements].filter((p: Pl) => p?.asset && p?.at && !NOT_WORK.test(p.asset));

const holds = (p: Pl, w: At) => {
  const a = assets[p.asset];
  if (!a?.bbox_m) return null;
  const { min, max } = a.bbox_m;   // glTF metres: x = local X, y = up, z = -local Y
  const r = ((p.rotZ ?? 0) * Math.PI) / 180;
  const dx = w.X - p.at.X, dy = w.Y - p.at.Y;
  const lx = dx * Math.cos(r) + dy * Math.sin(r), ly = -dx * Math.sin(r) + dy * Math.cos(r);
  const x0 = min[0] / FT, x1 = max[0] / FT, y0 = -max[2] / FT, y1 = -min[2] / FT;
  const top = (p.at.Z ?? 0) + max[1] / FT;
  const inside = lx >= x0 - SIDE && lx <= x1 + SIDE && ly >= y0 - SIDE && ly <= y1 + SIDE;
  const dz = w.Z - top;   // positive: the point is above the top
  // a machine tool holds the work inside its body (a lathe man's hands at the carriage, under the head)
  const body = p.asset.startsWith('mach.') && w.Z >= (p.at.Z ?? 0) && dz <= ABOVE;
  return { inside, dz, ok: inside && ((dz >= -BELOW && dz <= ABOVE) || body) };
};

let nearN = 0, nearFail = 0, farN = 0, farFail = 0;
const fails: string[] = [];
// crowd r23: --varied, the work point's displacement per man under the stance variation (metres, his frame)
const shifts = VARIED ? await variedShifts() : null;
let worstJoint = 0, worstAt = '';
// the work point k (his frame, metres) of man m: null when a placed object holds it, else the failure line
const test = (m: any, k: number[] | undefined): string | null => {
  const far = /\.far_/.test(m.id);
  if (!k) return `${m.id}: clip ${m.clip} has no work point`;
  const a = ((m.rotZ ?? 0) * Math.PI) / 180;
  const w = { X: m.at.X + (k[0] * Math.cos(a) + k[2] * Math.sin(a)) / FT, Y: m.at.Y + (k[0] * Math.sin(a) - k[2] * Math.cos(a)) / FT, Z: (m.at.Z ?? 0) + k[1] / FT };
  let near: string | null = null;
  for (const p of places) {
    const h = holds(p, w);
    if (h?.ok) return null;
    if (h?.inside && !near) near = `${p.id} (${p.asset}) top off by ${h.dz.toFixed(3)} ft`;
  }
  return `${far ? 'far ' : ''}${m.id} ${m.clip} at work point (${w.X.toFixed(2)}, ${w.Y.toFixed(2)}, ${w.Z.toFixed(2)}): ${near ?? 'nothing under it'}`;
};
for (const m of bg.men) {
  const far = /\.far_/.test(m.id);
  far ? farN++ : nearN++;
  const k0 = WORK_PT[m.clip];
  const sh = shifts?.get(m.id);
  if (sh && sh.joint > worstJoint) { worstJoint = sh.joint; worstAt = `${m.id} ${m.clip}`; }
  // the clip's point, or (--varied) the point moved by the variation at each sampled clip time
  let fail: string | null = null;
  for (const d of sh ? sh.work : [[0, 0, 0]]) {
    fail = test(m, k0 ? [k0[0] + d[0], k0[1] + d[1], k0[2] + d[2]] : undefined);
    if (fail) break;
  }
  if (fail) { far ? farFail++ : nearFail++; fails.push(fail); }
}
for (const f of fails) console.log('FAIL', f);
if (VARIED) {
  if (K_USED.length) console.log(`trunk scale used: full (1) in ${K_USED.filter((k) => k === 1).length} of ${K_USED.length} man-samples, reduced in ${K_USED.filter((k) => k > 0 && k < 1).length}, none (0) in ${K_USED.filter((k) => k === 0).length}`);
  console.log(`men's work (varied poses, ${bg.men.length} men x ${SAMPLES + 1} clip times): largest hand, finger or prop joint displacement ${(1000 * worstJoint).toFixed(2)} mm (${worstAt})`);
  console.log(`men's work (varied poses): the variation moved the head up to ${(1000 * VARIED_MOVED.head).toFixed(0)} mm, the pelvis height by ${(1000 * VARIED_MOVED.hipsLo).toFixed(0)} to ${(1000 * VARIED_MOVED.hipsHi).toFixed(0)} mm, the feet up to ${(1000 * VARIED_MOVED.feet).toFixed(0)} mm`);
  console.log(`men's work (varied poses): near ${nearFail} of ${nearN} failing; far ${farFail} of ${farN} failing`);
  process.exit(nearFail || farFail ? 1 : 0);
}
console.log(`men's work: near ${nearFail} of ${nearN} failing; far ${farFail} of ${farN} failing`);
process.exit(nearFail ? 1 : 0);

// ------------------------------------------------------------------ crowd r23: the varied poses
async function variedShifts(): Promise<Map<string, { work: number[][]; joint: number }>> {
  const THREE = await import('three/webgpu');
  const { NodeIO } = await import('@gltf-transform/core');
  const { ALL_EXTENSIONS } = await import('@gltf-transform/extensions');
  const { MeshoptDecoder } = await import('meshoptimizer');
  const { applyStance, GLTF_AXES, STANCE_PARENT, STANCE_SKIP, stanceParams } = await import('../src/stanceVary');
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const docs = new Map<string, any>();
  const out = new Map<string, { work: number[][]; joint: number }>();
  const JOINTS = ['hand_L', 'hand_R', 'fingers_L', 'fingers_R', 'fingers2_L', 'fingers2_R', 'thumb_L', 'thumb_R', 'prop'];
  for (const m of bg.men) {
    if (STANCE_SKIP.test(m.clip)) { out.set(m.id, { work: [[0, 0, 0]], joint: 0 }); continue; }
    let doc = docs.get(m.body);
    if (!doc) docs.set(m.body, (doc = await io.read(resolve(root, `assets/char/char.worker.${m.body}.glb`))));
    const r = doc.getRoot();
    const nodes = r.listNodes();
    const parentOf = new Map<any, any>();
    for (const n of nodes) for (const c of n.listChildren()) parentOf.set(c, n);
    const byName = new Map<string, any>();
    for (const n of Object.keys(STANCE_PARENT)) byName.set(n, nodes.find((x: any) => x.getName() === `char.worker.${m.body}/${n}`));
    const anim = r.listAnimations().find((a: any) => a.getName() === m.clip);
    if (!anim || [...byName.values()].some((x) => !x)) { out.set(m.id, { work: [[NaN, NaN, NaN]], joint: Infinity }); continue; }
    // the frame of the root bone's parent and the axes in it (crowd.ts varyStance)
    const trs = (n: any, L?: { t: number[]; r: number[]; s: number[] }) => new THREE.Matrix4().compose(new THREE.Vector3().fromArray(L?.t ?? n.getTranslation()), new THREE.Quaternion().fromArray(L?.r ?? n.getRotation()), new THREE.Vector3().fromArray(L?.s ?? n.getScale()));
    const frame = new THREE.Matrix4();
    for (let o = parentOf.get(byName.get('root')); o; o = parentOf.get(o)) frame.premultiply(trs(o));
    const inv = new THREE.Matrix4().extractRotation(frame).transpose();
    const axes = { L: GLTF_AXES.L.clone().applyMatrix4(inv), U: GLTF_AXES.U.clone().applyMatrix4(inv), F: GLTF_AXES.F.clone().applyMatrix4(inv), headF: GLTF_AXES.headF };
    let tmax = 0;
    for (const ch of anim.listChannels()) { const a = ch.getSampler().getInput().getArray(); tmax = Math.max(tmax, a[a.length - 1]); }
    const sp = stanceParams(m.id);
    const work: number[][] = [];
    let joint = 0;
    for (let i = 0; i <= SAMPLES; i++) {
      const t = i === 0 ? 0 : (tmax * (i - 0.5)) / SAMPLES;
      const local = new Map<any, { t: number[]; r: number[]; s: number[] }>();
      for (const n of byName.values()) local.set(n, { t: [...n.getTranslation()], r: [...n.getRotation()], s: [...n.getScale()] });
      for (const ch of anim.listChannels()) {
        const L = local.get(ch.getTargetNode());
        if (!L) continue;
        const smp = ch.getSampler(), ti = smp.getInput().getArray(), vo = smp.getOutput().getArray(), k = smp.getOutput().getElementSize();
        let j = 0;
        while (j < ti.length - 2 && ti[j + 1] <= t) j++;
        const a = ti.length > 1 ? Math.min(1, Math.max(0, (t - ti[j]) / Math.max(1e-9, ti[j + 1] - ti[j]))) : 0;
        const v0 = Array.from(vo.slice(j * k, j * k + k)) as number[], v1 = ti.length > 1 ? Array.from(vo.slice((j + 1) * k, (j + 1) * k + k)) as number[] : v0;
        const path = ch.getTargetPath();
        if (path === 'rotation') L.r = new THREE.Quaternion().fromArray(v0).slerp(new THREE.Quaternion().fromArray(v1), a).toArray();
        else if (path === 'translation') L.t = v0.map((x, q) => x + (v1[q] - x) * a);
        else if (path === 'scale') L.s = v0.map((x, q) => x + (v1[q] - x) * a);
      }
      const P0: Record<string, any> = {};
      for (const n of Object.keys(STANCE_PARENT)) {
        const par = STANCE_PARENT[n];
        const M = trs(byName.get(n), local.get(byName.get(n)));
        P0[n] = par ? P0[par].clone().multiply(M) : M;
      }
      const P: Record<string, any> = {};
      for (const n of Object.keys(P0)) P[n] = P0[n].clone();
      const kUsed = applyStance(P, sp, axes, t * 3.7); // crowd r32: a different weight-shift phase at each sample
      K_USED.push(kUsed);
      const at = (Q: Record<string, any>, n: string) => new THREE.Vector3().setFromMatrixPosition(Q[n]);
      for (const n of JOINTS) joint = Math.max(joint, at(P, n).distanceTo(at(P0, n)));
      // that the variation acted: the head's move, the pelvis height change, the feet's move
      VARIED_MOVED.head = Math.max(VARIED_MOVED.head, at(P, 'head').distanceTo(at(P0, 'head')));
      const dh = at(P, 'hips').sub(at(P0, 'hips')).dot(axes.U);
      VARIED_MOVED.hipsLo = Math.min(VARIED_MOVED.hipsLo, dh); VARIED_MOVED.hipsHi = Math.max(VARIED_MOVED.hipsHi, dh);
      for (const f of ['foot_L', 'foot_R']) VARIED_MOVED.feet = Math.max(VARIED_MOVED.feet, at(P, f).distanceTo(at(P0, f)));
      const wp = (Q: Record<string, any>) => /^fasten\.(brace|wrench)/.test(m.clip) ? at(Q, 'prop') : at(Q, 'fingers_L').add(at(Q, 'fingers_R')).multiplyScalar(0.5);
      const d = wp(P).sub(wp(P0));
      // into his frame (x left, y up, z forward): the axes of the root's parent frame
      work.push([d.dot(axes.L), d.dot(axes.U), d.dot(axes.F)]);
    }
    out.set(m.id, { work, joint });
  }
  return out;
}
