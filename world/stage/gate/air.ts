// Breath in the cold. (A few flakes were tried: "a trace" fell that day, S445. At this size they read as faults of the picture.)
import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import { FAR_EAST } from "./place";
import { gateLamps, mist, SKY, uTime } from "./light";
import { GATE } from "./place";
type N = any;
const { Fn, float, vec3, vec4, smoothstep, uv, instancedBufferAttribute, sin, varying, positionWorld } = TSL as any;
/** Clouds of breath in the air at once for every man, and seconds from one breath to the next (at rest about 15 a minute; estimate). */
const PUFFS = 1, BREATH = 3.9;
export function breath(mouths: Float32Array): THREE.Sprite {
  const n = mouths.length / 4, all = new Float32Array(n * PUFFS * 4), turn = new Float32Array(n * PUFFS); for (let i = 0; i < n; i++) for (let k = 0; k < PUFFS; k++) { all.set(mouths.subarray(i * 4, i * 4 + 4), (i * PUFFS + k) * 4); turn[i * PUFFS + k] = k; }
  const at = instancedBufferAttribute(new THREE.InstancedBufferAttribute(all, 4)) as N, nr = instancedBufferAttribute(new THREE.InstancedBufferAttribute(turn, 1)) as N, seed = at.w, every = seed.mul(29.3).fract().mul(1.3).add(BREATH - .6), age = uTime.div(every).add(seed.mul(17.7)).add(nr.div(PUFFS)).fract().mul(every).toVar(), life = float(1.9).add(seed.mul(7.1).fract().mul(.7)), t = varying(age.div(life)) as N;
  const m = new THREE.SpriteNodeMaterial({ name: "gate.breath", transparent: true, depthWrite: false, fog: false });
  // out of the mouth, slower and slower, then beside the face, up and away with a breath of wind across the street: a cloud that stays before the chin looks like a white beard
  const go = age.mul(-1.7).exp().oneMinus().mul(.30); m.positionNode = vec3(at.x.add(FAR_EAST).sub(go).add(age.mul(age).mul(.035)), at.y.add(age.mul(.05)).add(age.mul(age).mul(.05)), at.z.add(age.mul(.17).add(age.mul(age).mul(.03)).mul(seed.mul(3.3).fract().mul(.5).add(.75))));
  m.scaleNode = age.mul(-1.2).exp().oneMinus().mul(.46).add(.04).mul(smoothstep(5, 1.5, at.x).mul(-.34).add(1)); m.rotationNode = seed.mul(40).add(nr).add(age.mul(.3));
  const s7 = varying(seed) as N; m.colorNode = Fn(() => {
    const p = uv().sub(.5), r = p.length().mul(2), a = p.y.atan(p.x), rag = sin(a.mul(3).add(s7.mul(50))).mul(.12).add(sin(a.mul(5).add(s7.mul(90)).add(t.mul(3))).mul(.09)), body = smoothstep(1, 0, r.add(rag.mul(r))).pow(1.3), fade = smoothstep(.03, .34, t).mul(smoothstep(1, .38, t)).mul(t.lessThan(1).select(float(1), float(0)));
    const P = positionWorld as N, light = vec3(...SKY.low).mul(.62).add(vec3(...SKY.mid).mul(.35)).add(gateLamps(P, vec3(-1, 0, 0), float(1), float(0), GATE.posts, GATE.post).mul(.5)); return vec4(mist(light, P), body.mul(fade).mul(.20));
  })();
  const s = new THREE.Sprite(m as never); s.count = n * PUFFS; s.frustumCulled = false; s.name = "breath"; s.renderOrder = 3; return s;
}
