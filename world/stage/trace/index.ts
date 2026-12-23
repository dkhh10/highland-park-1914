// StageModule "trace": the ways of men and cars drawn in light, after the chronocyclegraphs of Frank and
// Lillian Gilbreth: a small lamp on the hand, a current that is broken at a steady beat, a long exposure.
// One dash is half a second of the plant's time: far apart = fast, run together = slow. The thick end is
// the front. Men amber, cars white-blue. What it shows is the choreography, so it is an INTERPRETATION:
// the simulation knows who works where and when, the ways between are estimates (docs/showpiece/facts_core.md).

import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import type { StageContext, StageFrame, StageModule, Year } from "../contract";
import { overlay } from "../core/overlay";

const { Fn, attribute, cameraProjectionMatrix, cameraViewMatrix, clamp, exp, float, ivec2, length, max, min, mix, positionGeometry, screenCoordinate, select, smoothstep, step, uniform, varyingProperty, vec2, vec3, vec4 } = TSL as any;

/** The beat of the lamp (ms of simulated time) and the lit share of it. */
const BEAT = 500, LIT = 0.62;
/** Dashes kept per year; the oldest give way. */
const RING = 1 << 17, LIVE = 1024, STRIDE = 12;
/** Way after which a slow lamp gets a new mark (m), and what is still a walk and not a jump (m/s). */
const STEP = 0.04, JUMP = 5;
/** Lamp heights (m): on the hand of a man on his way; over the dash of a car. Estimates. */
const HAND = 1.04, DASH = { up: 1.32, ahead: 0.32 };

interface Lamp { x: number; y: number; z: number; t: number; seen: number; since: number; hue: number; car: boolean }
const hash = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; return ((h * 2654435761) >>> 0) / 4294967296; };

class Web {
  readonly data = new Float32Array(RING * STRIDE);
  readonly buf = new THREE.InstancedInterleavedBuffer(this.data, STRIDE, 1);
  readonly mesh: THREE.Mesh;
  readonly lamps = new Map<string | number, Lamp>();
  head = 0; count = 0;
  first = -1; from = 0;
  constructor(mat: THREE.Material, quad: THREE.BufferGeometry) {
    this.mesh = mesh(quad, this.buf, mat);
  }
  clear(): void { this.lamps.clear(); this.head = this.count = this.from = 0; this.first = -1; }
  dash(l: Lamp, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, t: number, size: number): void {
    write(this.data, this.head, x0, y0, z0, x1, y1, z1, (t - this.first) / 1000, l.hue, l.car, size, 1);
    this.head = (this.head + 1) % RING;
    this.count = Math.min(RING, this.count + 1);
  }
  flush(): void {
    (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    if (this.head === this.from) return;
    // three.js empties the ranges when it uploads; until then (paths hidden) they have to add up
    if (this.buf.updateRanges.length > 64) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, RING * STRIDE); }
    if (this.head > this.from) this.buf.addUpdateRange(this.from * STRIDE, (this.head - this.from) * STRIDE);
    else { this.buf.addUpdateRange(this.from * STRIDE, (RING - this.from) * STRIDE); if (this.head) this.buf.addUpdateRange(0, this.head * STRIDE); }
    this.buf.needsUpdate = true;
    this.from = this.head;
  }
}
function write(d: Float32Array, i: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, t: number, hue: number, car: boolean, size: number, power: number): void {
  const o = i * STRIDE;
  d[o] = x0; d[o + 1] = y0; d[o + 2] = z0; d[o + 3] = t; d[o + 4] = x1; d[o + 5] = y1; d[o + 6] = z1; d[o + 7] = hue; d[o + 8] = car ? 1 : 0; d[o + 9] = size; d[o + 10] = power; d[o + 11] = 0;
}
function mesh(quad: THREE.BufferGeometry, buf: THREE.InstancedInterleavedBuffer, mat: THREE.Material): THREE.Mesh {
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(quad.index); g.setAttribute("position", quad.getAttribute("position"));
  ["tA", "tB", "tC"].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)));
  g.instanceCount = 0;
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false;
  return m;
}


export function createModule(): StageModule {
  let year: Year = "1913", webs: Record<Year, Web>, live: THREE.Mesh, liveBuf: THREE.InstancedInterleavedBuffer, frameNo = 0, ctx: StageContext;
  const liveData = new Float32Array(LIVE * STRIDE), root = new THREE.Group(), size = new THREE.Vector2();
  const uNow = uniform(0), uFocal = uniform(1000);

  function material(piped: boolean): THREE.NodeMaterial {
    const m = new THREE.NodeMaterial();
    m.name = "light traces";
    m.transparent = true; m.depthWrite = false; m.depthTest = !piped; m.side = THREE.DoubleSide;
    m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation;
    m.blendSrc = m.blendDst = m.blendDstAlpha = THREE.OneFactor; m.blendSrcAlpha = THREE.ZeroFactor;
    const A = attribute("tA", "vec4"), B = attribute("tB", "vec4"), C = attribute("tC", "vec4");
    const vAt = varyingProperty("vec4", "tAt"), vWide = varyingProperty("vec4", "tWide"), vInk = varyingProperty("vec4", "tInk");
    // a capsule on the screen round the two ends of the dash
    m.vertexNode = Fn(() => {
      const near = 0.12, age = clamp(uNow.sub(A.w).div(overlay.window), 0, 1).toVar(), s = positionGeometry.xy;
      const a = cameraViewMatrix.mul(vec4(A.xyz, 1)).xyz.toVar(), b = cameraViewMatrix.mul(vec4(B.xyz, 1)).xyz.toVar();
      const gone = max(a.z.negate(), b.z.negate()).lessThan(near).or(age.greaterThanEqual(1)).toVar();
      const cut = (p: any, q: any) => select(p.z.negate().lessThan(near), mix(q, p, clamp(q.z.add(near).div(q.z.sub(p.z).add(1e-6)), 0, 1)), p);
      const a1 = cut(a, b).toVar(), b1 = cut(b, a).toVar();
      const px = (p: any) => { const c = cameraProjectionMatrix.mul(vec4(p, 1)); return c.xy.div(c.w).mul(overlay.uOut).mul(0.5); };
      const pa = px(a1).toVar(), pb = px(b1).toVar(), d = pb.sub(pa).toVar(), L = length(d).toVar(), dir = select(L.greaterThan(0.01), d.div(L.max(0.01)), vec2(1, 0)).toVar();
      const ra = C.y.mul(uFocal).div(a1.z.negate()).toVar(), rb = C.y.mul(uFocal).div(b1.z.negate()).toVar(), R = max(ra, rb).max(0.8).mul(3.6).add(1).toVar(), u = s.x.mul(0.5).add(0.5).toVar();
      const at = mix(pa, pb, u).add(dir.mul(s.x.mul(R))).add(vec2(dir.y.negate(), dir.x).mul(s.y.mul(R)));
      vAt.assign(vec4(mix(R.negate(), L.add(R), u), s.y.mul(R), L, 0));
      vWide.assign(vec4(ra, rb, a1.z.negate(), b1.z.negate()));
      // a new dash is white-hot, then takes its own colour and stays; the oldest go out
      const since = uNow.sub(A.w).max(0).toVar(), hot = exp(since.div(-12)).mul(0.6), old = exp(since.div(-170));
      const man = mix(vec3(1.0, 0.25, 0.035), vec3(1.0, 0.5, 0.13), B.w.mul(0.65).add(old.mul(0.35))), car = vec3(0.32, 0.62, 1.0);
      vInk.assign(vec4(mix(mix(man, car, C.x), vec3(1, 0.93, 0.82), hot), C.z.mul(smoothstep(1, 0.9, age)).mul(hot.mul(2).add(old.mul(0.55)).add(0.45)).mul(select(gone, float(0), float(1)))));
      return select(gone, vec4(3, 3, 0.5, 1), vec4(at.div(overlay.uOut).mul(2), 0.5, 1));
    })();
    m.fragmentNode = Fn(() => {
      const u = clamp(vAt.x.div(vAt.z.max(1e-3)), 0, 1).toVar(), r0 = mix(vWide.x.mul(mix(0.35, 1, step(vAt.z, 1))), vWide.y, u).toVar(), r = r0.max(0.62).toVar();
      const d = length(vec2(vAt.x.sub(u.mul(vAt.z)), vAt.y)).toVar(), z = mix(vWide.z, vWide.w, u).toVar();
      // thinner than a pixel: dimmer instead of thinner
      const thin = min(r0.div(r), 1), q = d.div(r).toVar();
      // a hot thread in a soft glow: no edge anywhere, or it looks like a tube
      const core = exp(q.mul(q).mul(-2.2)), halo = exp(q.mul(-1.15)).mul(0.13).mul(smoothstep(3.55, 1.6, q)); // gone before the edge of its quad, or bright points stand in squares
      const k = core.add(halo).mul(thin).mul(mix(0.3, 1, u.mul(u))).mul(exp(z.mul(-0.024))).mul(smoothstep(0.35, 1.3, z)).toVar();
      if (piped) {
        // behind a car or a column it shines through faintly, as in a double exposure
        const sd = overlay.depth.load(ivec2(screenCoordinate.xy.div(overlay.uOut).mul(overlay.uDepthSize))).r, n = float(CAM.near), f = float(CAM.far);
        const zs = n.mul(f).div(f.sub(sd.mul(f.sub(n))));
        k.mulAssign(mix(0.12, 1, smoothstep(0.16, 0.0, z.sub(zs))));
      }
      return vec4(vInk.rgb.mul(vInk.a).mul(k).mul(overlay.uShown).mul(piped ? 5 : 0.7), 0);
    })();
    return m;
  }
  const CAM = { near: 0.08, far: 420 };

  /** Follows one lamp for a frame; the ways of the frame are straight pieces between beats. */
  function follow(w: Web, id: string | number, x: number, y: number, z: number, t: number, car: boolean): Lamp {
    let l = w.lamps.get(id);
    if (!l || t < l.t) {
      if (!l) w.lamps.set(id, (l = { x, y, z, t, seen: frameNo, since: t, hue: hash(String(id)), car }));
      else Object.assign(l, { x, y, z, t, since: t });
      l.seen = frameNo;
      return l;
    }
    l.seen = frameNo;
    const dt = t - l.t, dx = x - l.x, dy = y - l.y, dz = z - l.z, D = Math.hypot(dx, dy, dz);
    if (D > (JUMP * dt) / 1000 + 0.6) { still(w, l, t); Object.assign(l, { x, y, z, t, since: t }); return l; }
    if (D < STEP) return l; // he stands: the lamp burns on in one place
    if (dt < BEAT) return l;
    still(w, l, t);
    // one dash per beat that has passed; slow things keep one mark per STEP, which makes a line
    const n = Math.max(1, Math.min(400, Math.round(Math.min(dt / BEAT, D / STEP))));
    for (let i = 0; i < n; i++) {
      const a = (i + 1 - LIT) / n, b = (i + 1) / n;
      w.dash(l, l.x + dx * a, l.y + dy * a, l.z + dz * a, l.x + dx * b, l.y + dy * b, l.z + dz * b, l.t + dt * b, car ? 0.011 : 0.0085);
    }
    l.x = x; l.y = y; l.z = z; l.t = l.since = t;
    return l;
  }
  /** The mark of a lamp that stood: the longer, the brighter the point. */
  function still(w: Web, l: Lamp, t: number): void {
    const s = (t - l.since) / 1000;
    if (s > 3) w.dash(l, l.x, l.y, l.z, l.x, l.y, l.z, t, swell(s));
  }
  const swell = (s: number) => 0.012 + 0.0042 * Math.log2(1 + s / 6);

  return {
    id: "trace",
    async init(c) {
      ctx = c;
      const piped = overlay.depth !== null, quad = new THREE.BufferGeometry();
      quad.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
      quad.setIndex([0, 1, 2, 0, 2, 3]);
      const mat = material(piped);
      webs = { "1913": new Web(mat, quad), "1914": new Web(mat, quad) };
      liveBuf = new THREE.InstancedInterleavedBuffer(liveData, STRIDE, 1);
      live = mesh(quad, liveBuf, mat); live.renderOrder = 1;
      root.name = "trace"; root.add(webs["1913"].mesh, webs["1914"].mesh, live);
      (piped ? overlay.scene : c.scene).add(root);
    },
    setYear(y) { year = y; },
    update(f: StageFrame) {
      frameNo++;
      const w = webs[f.year], t = f.t;
      if (w.first < 0 || t < w.first) { if (t < w.first) w.clear(); w.first = t; }
      let n = 0;
      const lamp = (l: Lamp, x: number, y: number, z: number) => { if (n < LIVE) write(liveData, n++, x, y, z, x, y, z, (t - w.first) / 1000, l.hue, l.car, swell(Math.min(600, (t - l.since) / 1000)) + 0.003, 1.6); };
      for (const m of f.men) {
        const h = m.target ? m.target : null, side = 0.24, s = Math.sin(m.heading), c = Math.cos(m.heading);
        // the lamp is on the right hand: at the work point, or swinging beside him
        const x = h ? h[0] : m.x + s * 0.12 - c * side, y = h ? h[1] : m.y + HAND + (hash(m.id) - 0.5) * 0.34, z = h ? h[2] : m.z + c * 0.12 + s * side;
        lamp(follow(w, m.id, x, y, z, t, false), x, y, z);
      }
      for (const c of f.cars) {
        const x = c.x + Math.sin(c.heading) * DASH.ahead, z = c.z + Math.cos(c.heading) * DASH.ahead, y = c.y + DASH.up;
        lamp(follow(w, c.id, x, y, z, t, true), x, y, z);
      }
      if (frameNo % 120 === 0) for (const [id, l] of w.lamps) if (l.seen < frameNo - 100) { still(w, l, t); w.lamps.delete(id); }
      overlay.drawn = Math.min(overlay.window, (t - w.first) / 1000);
      root.visible = overlay.shown > 0.001;
      if (!root.visible) return;
      for (const y of ["1913", "1914"] as const) if (y !== year) webs[y].mesh.visible = false;
      w.flush();
      (live.geometry as THREE.InstancedBufferGeometry).instanceCount = n; live.visible = n > 0;
      liveBuf.clearUpdateRanges(); liveBuf.addUpdateRange(0, n * STRIDE); liveBuf.needsUpdate = true;
      uNow.value = (t - w.first) / 1000; // times count from the first one: 32-bit floats would lose the seconds of a long shift
      ctx.renderer.getDrawingBufferSize(size);
      overlay.uOut.value.copy(size); uFocal.value = (size.y / 2) * ctx.camera.projectionMatrix.elements[5];
      CAM.near = ctx.camera.near; CAM.far = ctx.camera.far;
    },
    dispose() { root.removeFromParent(); },
  };
}
