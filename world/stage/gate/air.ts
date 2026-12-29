// Breath in the cold, and a few flakes of snow ("a trace" fell that day, S445; that it fell at this hour is an estimate).
import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import { FAR_EAST, type View } from "./place";
import { gateLamps, LAMPLIGHT, mist, SKY, uTime } from "./light";
import { GATE } from "./place";
type N = any;
const { Fn, float, vec2, vec3, vec4, mix, smoothstep, uv, instanceIndex, instancedBufferAttribute, hash, sin, cos, varying, positionWorld } = TSL as any;
/** Clouds of breath in the air at once for every man, and seconds from one breath to the next (at rest about 15 a minute; estimate). */
const PUFFS = 2, BREATH = 3.9;
export function breath(mouths: Float32Array, _view: View): THREE.Sprite {
  const n = mouths.length / 4, all = new Float32Array(n * PUFFS * 4), turn = new Float32Array(n * PUFFS); for (let i = 0; i < n; i++) for (let k = 0; k < PUFFS; k++) { all.set(mouths.subarray(i * 4, i * 4 + 4), (i * PUFFS + k) * 4); turn[i * PUFFS + k] = k; }
  const at = instancedBufferAttribute(new THREE.InstancedBufferAttribute(all, 4)) as N, nr = instancedBufferAttribute(new THREE.InstancedBufferAttribute(turn, 1)) as N, seed = at.w, every = seed.mul(29.3).fract().mul(1.3).add(BREATH - .6), age = uTime.div(every).add(seed.mul(17.7)).add(nr.div(PUFFS)).fract().mul(every).toVar(), life = float(1.9).add(seed.mul(7.1).fract().mul(.7)), t = varying(age.div(life)) as N;
  const m = new THREE.SpriteNodeMaterial({ name: "gate.breath", transparent: true, depthWrite: false, fog: false });
  // out of the mouth, slower and slower, then up and away with a breath of wind from the west
  const go = age.mul(-1.7).exp().oneMinus().mul(.24); m.positionNode = vec3(at.x.add(FAR_EAST).sub(go).add(age.mul(age).mul(.035)), at.y.sub(age.mul(.02)).add(age.mul(age).mul(.055)), at.z.add(age.mul(.05).mul(seed.mul(3.3).fract().sub(.5))));
  m.scaleNode = age.mul(-1.2).exp().oneMinus().mul(.50).add(.07); m.rotationNode = seed.mul(40).add(nr).add(age.mul(.3));
  const s7 = varying(seed) as N; m.colorNode = Fn(() => {
    const p = uv().sub(.5), r = p.length().mul(2), a = p.y.atan(p.x), rag = sin(a.mul(3).add(s7.mul(50))).mul(.12).add(sin(a.mul(5).add(s7.mul(90)).add(t.mul(3))).mul(.09)), body = smoothstep(1, .15, r.add(rag.mul(r))), fade = smoothstep(0, .06, t).mul(smoothstep(1, .25, t)).mul(t.lessThan(1).select(float(1), float(0)));
    const P = positionWorld as N, light = vec3(...SKY.low).mul(.62).add(vec3(...SKY.mid).mul(.35)).add(gateLamps(P, vec3(-1, 0, 0), float(1), float(0), GATE.posts, GATE.post).mul(.8)); void LAMPLIGHT; void mix; void vec2; return vec4(mist(light, P), body.mul(fade).mul(.34));
  })();
  const s = new THREE.Sprite(m as never); s.count = n * PUFFS; s.frustumCulled = false; s.name = "breath"; s.renderOrder = 3; return s;
}
export function flakes(count = 2600): THREE.Sprite {
  const m = new THREE.SpriteNodeMaterial({ name: "gate.flakes", transparent: true, depthWrite: false, fog: false }), i = float(instanceIndex), h = (k: number): N => hash(i.mul(7).add(k)), W = 26, H = 11, t = uTime, x = h(1).mul(W).add(t.mul(h(4).mul(.25).add(.35))).mod(W).sub(6), y = h(2).mul(H).sub(t.mul(h(5).mul(.35).add(.75))).mod(H).sub(.3), z = h(3).mul(24).add(sin(t.mul(h(6).add(.6)).add(h(7).mul(6))).mul(.22));
  m.positionNode = vec3(x.add(FAR_EAST), y, z.sub(1).add(cos(t.add(h(8).mul(6))).mul(.05))); m.scaleNode = h(9).mul(.012).add(.011); m.colorNode = vec4(vec3(...SKY.mid).mul(1.5).add(vec3(.05, .05, .05)), smoothstep(1, .2, uv().sub(.5).length().mul(2)).mul(.6));
  const s = new THREE.Sprite(m as never); s.count = count; s.frustumCulled = false; s.name = "flakes"; s.renderOrder = 4; return s;
}
