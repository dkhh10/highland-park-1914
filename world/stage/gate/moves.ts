// How the men at the gate move: functions of the scene's time and of the man's own number alone, worked out by the graphics chip. Sizes and times are estimates. That they press and shove by six in the morning is told (S444).
import * as TSL from "three/tsl";
type N = any;
const { float, vec3, mix, sin, cos, smoothstep, hash } = TSL as any;
export const turned = (q: N, a: N): N => { const c = cos(a), s = sin(a); return vec3(q.x.mul(c).add(q.z.mul(s)), q.y, q.z.mul(c).sub(q.x.mul(s))); };
/** A man at a time: he shifts his weight, stamps his feet against the cold, turns his head, hunches his shoulders, goes on his toes to see over the others; and a shove goes through them all from behind.
 *  who: place, turn, his number. held: how firmly a point is where the hands hold on (it stays). rubs: hands before the mouth; such a man keeps his head still. */
export const moved = (p: N, t: N, who: N, neck: N, held: N = float(0), rubs: N | null = null): N => {
  const seed = who.w, a = (k: number): N => seed.mul(k).fract(), q = p.toVar(), wave = (k: number, slow: number): N => sin(t.mul(a(k).mul(.5).add(.75)).mul(slow).add(a(k + 7.3).mul(6.283)));
  // the head: from one side to the other with rests between, a little down
  const on = smoothstep(neck.y.sub(.03), neck.y.add(.045), q.y).mul(rubs ? rubs.oneMinus() : 1).toVar(), yaw = wave(13.7, .9).mul(1.6).clamp(-1, 1).mul(a(31.1).mul(.42).add(.10)).add(a(17.9).sub(.5).mul(rubs ? .25 : .5)).mul(on), c = cos(yaw), s = sin(yaw), d = q.xz.sub(neck.xz);
  q.x.assign(neck.x.add(d.x.mul(c)).add(d.y.mul(s))); q.z.assign(neck.z.add(d.y.mul(c)).sub(d.x.mul(s))); q.y.subAssign(on.mul(q.z.sub(neck.z)).mul(a(23.3).mul(.30).sub(.16).add(wave(2.9, .7).mul(.06)))); q.x.addAssign(on.mul(q.y.sub(neck.y)).mul(wave(27.1, .6).mul(.07)));
  // four in ten stamp: one foot, then the other, and the whole man goes with it
  const stamps = smoothstep(.60, .62, a(41.7)), beat = t.mul(a(5.9).mul(.5).add(1.0)).add(a(9.1).mul(7)), foot = (k: number): N => { const f = beat.mul(.5).add(k).fract(); return smoothstep(0, .16, f).mul(smoothstep(.40, .24, f)); }, L = foot(0).toVar(), R = foot(.5).toVar(), low = smoothstep(.62, .12, q.y), left = smoothstep(-.03, .03, q.x);
  q.y.addAssign(low.mul(mix(R, L, left)).mul(.085).mul(stamps)); q.z.addAssign(low.mul(smoothstep(.05, .45, q.y)).mul(mix(R, L, left)).mul(.05).mul(stamps));
  const h = q.y.toVar(), up = smoothstep(.5, 1.0, h), over = L.sub(R).mul(stamps).mul(-.028).add(wave(3.1, 1.3).mul(a(47.9).mul(.016).add(.010)));
  // now and then one goes on his toes to see over the others, or hunches his shoulders
  const every = a(77.7).mul(7).add(6), k = t.div(every).add(a(3.3)).toVar(), u = k.fract().mul(every), tall = smoothstep(0, .45, u).mul(smoothstep(2.6, 2.0, u)).mul(smoothstep(.45, .5, hash(k.floor().add(seed.mul(8111)).floor()))), e2 = a(57.1).mul(4).add(4), u2 = t.div(e2).add(a(6.1)).fract().mul(e2), hunch = smoothstep(0, .35, u2).mul(smoothstep(1.9, 1.2, u2)).mul(smoothstep(1.12, 1.36, h)).mul(smoothstep(neck.y.add(.05), neck.y.sub(.04), h));
  const free = held.oneMinus();
  q.y.addAssign(up.mul(L.add(R).mul(stamps).mul(.014).add(wave(19.3, 2.1).mul(.0025))).add(tall.mul(smoothstep(.03, .3, h)).mul(.065)).add(hunch.mul(.020)).mul(free)); q.x.addAssign(over.mul(h).mul(free));
  // the shove: a push from behind that runs through the crowd to the gate and out to the sides, everybody a little later than his neighbour
  const far = who.x.mul(.42).add(who.y.sub(10).mul(sin(who.x.mul(.05).add(1)).mul(.35))), push = (w: number, shift: number): N => { const f = t.mul(w).add(far.mul(.13)).add(a(63.3).mul(.05)).add(shift).fract(); return smoothstep(0, .10, f).mul(smoothstep(.42, .10, f)); }, shove = push(.21, 0).add(push(.13, .4).mul(.7)).mul(a(81.9).mul(.6).add(.6)).mul(.052).toVar(), lean = h.mul(.62).mul(free);
  // it takes him toward the gate, whichever way he looks: -x of the street, told in his own axes
  q.x.addAssign(shove.mul(lean).mul(cos(who.z)).negate()); q.z.addAssign(shove.mul(lean).mul(sin(who.z)).negate()); q.z.addAssign(wave(7.7, 1.0).mul(.010).mul(h).mul(free)); if (rubs) q.y.addAssign(rubs.mul(sin(t.mul(11).add(seed.mul(40)))).mul(smoothstep(.2, .5, wave(33.3, 1.7))).mul(.005).mul(smoothstep(-.02, .02, q.x).mul(2).sub(1)));
  return q;
};
