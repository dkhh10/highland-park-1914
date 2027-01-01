// StageModule "trace": the ways of men and cars, drawn as lines in the hall, an idea taken from the light paths of Frank and
// Lillian Gilbreth. A man's line lies on the floor where he walked, a car's runs over its dash; each has the colour of the mark
// at his feet or on the car. It begins with one of them, then his gang, then the hall (core/overlay.ts). What it shows is the
// choreography, so it is an INTERPRETATION: the simulation knows who works where and when, the ways between are estimates
// (docs/showpiece/facts_core.md).

import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import type { StageContext, StageFrame, StageModule, Year } from "../contract";
import { overlay, type Pane } from "../core/overlay";

const { Fn, attribute, cameraProjectionMatrix, cameraViewMatrix, clamp, exp, float, ivec2, length, max, min, mix, positionGeometry, screenCoordinate, select, smoothstep, uniform, varyingProperty, vec2, vec3, vec4 } = TSL as any;

/** Pieces kept per year; the oldest give way. */
const RING = 1 << 17, KNOT = 1 << 14, WAYS = 1 << 15, LIVE = 1024, STRIDE = 12;
/** A new piece after so many ms and metres; faster than JUMP (m/s) is not a walk but a new place. */
const BEAT = 400, STEP = 0.08, JUMP = 5;
/**
 * Over the floor and over the dash of a car (m), and half widths of the lines (m); no line is drawn wider than FINE of the
 * picture's height to each side, however near it is. HALO: how much further its light reaches on the floor. Choices.
 */
const FLOOR = 0.015, DASH = { up: 1.32, ahead: 0.32, long: 0.05 }, WIDE = { man: 0.008, car: 0.014 }, FINE = 0.00125, HALO = 7;
/** Colours after exposure. One for men, one for cars: at the feet, on the car and on the line alike. */
const MAN: [number, number, number] = [1.0, 0.40, 0.035], CAR: [number, number, number] = [0.16, 0.52, 1.0], ONE: [number, number, number] = [2.0, 1.5, 0.25], YOU: [number, number, number] = [0.12, 0.95, 1.7];

/** The way scored over and over: a stroke is at its full light for about so many seconds of the plant, and so much of it stays (shares; choices). */
const FRESH = 90, WORN = 0.008;

/** The ways of 1914 lie along the rails, under men and cars: so much of their light is seen through what stands before them (a choice of the picture, D670). */
const THROUGH = 0.7;

/** Whose line it is: 0 the one it begins with, 1 his gang (or the men at that car), 2 all others, 3 the visitor's own (the story). */
type Part = 0 | 1 | 2 | 3;
interface Lamp { x: number; y: number; z: number; t: number; seen: number; part: Part; car: boolean }

class Web {
  readonly data = new Float32Array(RING * STRIDE);
  readonly buf = new THREE.InstancedInterleavedBuffer(this.data, STRIDE, 1);
  readonly mesh: THREE.Mesh;
  readonly lamps = new Map<string | number, Lamp>();
  head = 0; count = 0;
  first = -1; from = 0; run = -1;
  constructor(mat: THREE.Material, quad: THREE.BufferGeometry) { this.mesh = mesh(quad, this.buf, mat); }
  clear(t: number, run: number): void { this.lamps.clear(); this.head = this.count = this.from = 0; this.first = t; this.run = run; }
  piece(l: Lamp, x: number, y: number, z: number, t: number): void {
    write(this.data, this.head, l.x, l.y, l.z, x, y, z, (t - this.first) / 1000, l);
    this.head = (this.head + 1) % RING;
    this.count = Math.min(RING, this.count + 1);
  }
  flush(): void {
    (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    if (this.head === this.from) return;
    if (this.buf.updateRanges.length > 64) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, RING * STRIDE); }
    if (this.head > this.from) this.buf.addUpdateRange(this.from * STRIDE, (this.head - this.from) * STRIDE);
    else { this.buf.addUpdateRange(this.from * STRIDE, (RING - this.from) * STRIDE); if (this.head) this.buf.addUpdateRange(0, this.head * STRIDE); }
    this.buf.needsUpdate = true;
    this.from = this.head;
  }
}
function write(d: Float32Array, i: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, t: number, l: { part: Part; car: boolean }, wide = 1): void {
  d.set([x0, y0, z0, t, x1, y1, z1, 0, l.car ? 1 : 0, (l.car ? WIDE.car : WIDE.man) * wide * (l.part === 0 || l.part === 3 ? 1.7 : 1), l.part, 0], i * STRIDE);
}
function mesh(shape: THREE.BufferGeometry, buf: THREE.InstancedInterleavedBuffer, mat: THREE.Material): THREE.Mesh {
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(shape.index); g.setAttribute("position", shape.getAttribute("position"));
  ["tA", "tB", "tC"].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)));
  g.instanceCount = 0;
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false;
  return m;
}

export function createModule(): StageModule {
  let ways: THREE.Mesh, waysBuf: THREE.InstancedInterleavedBuffer, walked: Float32Array | null = null, year: Year = "1913", webs: Record<Year, Web>, live: THREE.Mesh, knot: THREE.Mesh, knotBuf: THREE.InstancedInterleavedBuffer, scored: Float32Array | null = null, liveBuf: THREE.InstancedInterleavedBuffer, feet: THREE.Mesh, feetBuf: THREE.InstancedInterleavedBuffer, frameNo = 0, ctx: StageContext;
  const liveData = new Float32Array(LIVE * STRIDE), feetData = new Float32Array(LIVE * STRIDE), root = new THREE.Group(), size = new THREE.Vector2();
  const uWeb = { "1913": uniform(1), "1914": uniform(1) } as Record<Year, { value: number }>, uNow = uniform(0), uFocal = uniform(1000), near = 0.12, far = 420;

  const his = (k: any) => k.lessThan(0.5).or(k.greaterThan(2.5)), part = (k: any) => select(his(k), overlay.uPart[0], select(k.lessThan(1.5), overlay.uPart[1], (overlay.uPart[2] as any).mul(0.8)));
  const base = (name: string, piped: boolean) => {
    const m = new THREE.NodeMaterial();
    m.name = name;
    m.transparent = true; m.depthWrite = false; m.depthTest = !piped; m.side = THREE.DoubleSide;
    // where lines cross, the stronger one counts: many of them do not add up to a glow
    m.blending = THREE.CustomBlending; m.blendEquation = piped ? THREE.MaxEquation : THREE.AddEquation;
    m.blendSrc = THREE.OneFactor; m.blendDst = piped ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor;
    return m;
  };
  /** Share in sight: what stands in front hides a line. */
  const open = (z: any, P?: Pane) => {
    const at = P ? screenCoordinate.xy.div(overlay.uOut).add(P.move as any).toVar() : screenCoordinate.xy.div(overlay.uOut), sd = overlay.depth.load(ivec2(at.mul(overlay.uDepthSize))).r, n = 0.08, live = float(n * far).div(float(far).sub(sd.mul(far - n)));
    const zs = P ? select((P.kept as any).greaterThan(0.5), overlay.still.load(ivec2(at.sub(0.5).mul(overlay.uStill).add(0.5).clamp(0, 0.9999).mul(overlay.uStillSize))).a, live) : live;
    return (smoothstep(z.mul(0.012).add(0.22), z.mul(0.012).add(0.05), z.sub(zs)) as any);
  };
  /** The line of the one, when it is to stand out: nearly white gold. */
  const own = (C: any) => mix(ink(C.x), select(C.z.lessThan(0.5), vec3(...ONE), vec3(...YOU)), select(his(C.z), overlay.uOne as any, float(0)));
  const ink = (car: any) => mix(vec3(...MAN), vec3(...CAR), car);

  /** `knot`: here every stroke adds its light to what lies there already, the newest brightest, so that a way gone two hundred times is burnt in and one gone once is a thread. */
  function lines(piped: boolean, much: { value: number }, P?: Pane, knot = false, fixed = false): THREE.NodeMaterial {
    const m = base("lines", piped); if (knot) m.blendEquation = THREE.AddEquation, m.blendDst = THREE.OneFactor; const A = attribute("tA", "vec4"), B = attribute("tB", "vec4"), C = attribute("tC", "vec4");
    const vAt = varyingProperty("vec4", "tAt"), vWide = varyingProperty("vec4", "tWide"), vInk = varyingProperty("vec4", "tInk");
    // a capsule on the screen round the two ends of the piece
    m.vertexNode = Fn(() => {
      const since = (overlay.uKnot as any).sub(A.w).toVar(), age = (knot ? select(since.lessThan(0), float(1), float(0)) : fixed ? select(A.w.greaterThan(overlay.uWays as any), float(1), float(0)) : clamp(uNow.sub(A.w).div(overlay.window), 0, 1)).toVar(), s = positionGeometry.xy;
      const a = cameraViewMatrix.mul(vec4(A.xyz, 1)).xyz.toVar(), b = cameraViewMatrix.mul(vec4(B.xyz, 1)).xyz.toVar();
      const gone = max(a.z.negate(), b.z.negate()).lessThan(near).or(age.greaterThanEqual(1)).or(P ? A.w.greaterThan(P.till as any) : false).toVar();
      const cut = (p: any, q: any) => select(p.z.negate().lessThan(near), mix(q, p, clamp(q.z.add(near).div(q.z.sub(p.z).add(1e-6)), 0, 1)), p);
      const a1 = cut(a, b).toVar(), b1 = cut(b, a).toVar();
      const px = (p: any) => { const c = cameraProjectionMatrix.mul(vec4(p, 1)); return c.xy.div(c.w).mul(overlay.uOut).mul(0.5); };
      const pa = px(a1).toVar(), pb = px(b1).toVar(), d = pb.sub(pa).toVar(), L = length(d).toVar(), dir = select(L.greaterThan(0.01), d.div(L.max(0.01)), vec2(1, 0)).toVar();
      const most = overlay.uOut.y.mul(FINE).mul(select(his(C.z), (overlay.uOne as any).mul(0.9).add(1.6), float(1))).mul(overlay.uBold as any).toVar(), wide = C.y.mul(overlay.uBold as any).mul(select(his(C.z), (overlay.uBold as any).sub(1).clamp(0, 1).mul(0.7).add(1), float(1))).toVar(), ra = min(wide.mul(uFocal).div(a1.z.negate()), most).toVar(), rb = min(wide.mul(uFocal).div(b1.z.negate()), most).toVar(), R = max(ra, rb).max(0.7).mul(HALO).add(1.5).toVar(), u = s.x.mul(0.5).add(0.5).toVar();
      const at = mix(pa, pb, u).add(dir.mul(s.x.mul(R))).add(vec2(dir.y.negate(), dir.x).mul(s.y.mul(R)));
      vAt.assign(vec4(mix(R.negate(), L.add(R), u), s.y.mul(R), L, 0));
      vWide.assign(vec4(ra, rb, a1.z.negate(), b1.z.negate()));
      vInk.assign(vec4(knot ? vec3(...ONE) : own(C), part(C.z).mul(much).mul(smoothstep(1, 0.9, age)).mul(select(gone, float(0), float(1))).mul(knot ? exp(since.div(-FRESH)).mul(1 - WORN).add(WORN) : float(1))));
      const move = P ? (P.move as any).mul(vec2(-2, 2)) : vec2(0);
      return select(gone, vec4(3, 3, 0.5, 1), vec4(at.div(overlay.uOut).mul(2).add(move), 0.5, 1));
    })();
    m.fragmentNode = Fn(() => {
      const u = clamp(vAt.x.div(vAt.z.max(1e-3)), 0, 1).toVar(), r0 = mix(vWide.x, vWide.y, u).toVar(), r = r0.max(0.6).toVar(), z = mix(vWide.z, vWide.w, u).toVar();
      const d = length(vec2(vAt.x.sub(clamp(vAt.x, 0, vAt.z)), vAt.y));
      // thinner than a pixel: paler instead of thinner; and paler with the distance, or the far end closes to a sheet
      const thread = smoothstep(r.add(0.7), r.sub(0.7), d).toVar(), glow = exp(d.div(r.mul(HALO * 0.42)).pow(2).negate()).mul(0.13);
      const far = min(r0.div(r), 1).mul(exp(z.mul(-0.05))).mul(smoothstep(0.5, 1.6, z)).mul(vInk.a).mul(knot ? overlay.uKnotOn : (overlay.uShown as any).mul(overlay.uGlow as any)).toVar();
      if (piped) far.mulAssign(fixed ? mix(open(z, P), float(1), THROUGH) : open(z, P));
      if (piped && P) { const s = screenCoordinate.xy.div(overlay.uOut), a = P.from as any, b = P.to as any; far.mulAssign(select(s.x.greaterThan(a.x).and(s.y.greaterThan(a.y)).and(s.x.lessThan(b.x)).and(s.y.lessThan(b.y)), float(1), float(0))); }
      // the thread is a little paler than its light, as a flame is
      return vec4(mix(vInk.rgb, vec3(1, 0.95, 0.88), thread.mul(0.22)).mul(thread.mul(0.8).add(glow)), thread.mul(0.55)).mul(far);
    })();
    return m;
  }
  /** A little light on the floor under every man, in the colour of his line. */
  function discs(piped: boolean): THREE.NodeMaterial {
    const m = base("marks", piped), A = attribute("tA", "vec4"), C = attribute("tC", "vec4"), vIt = varyingProperty("vec4", "dIt"), vC = varyingProperty("vec2", "dC");
    m.vertexNode = Fn(() => {
      const q = cameraViewMatrix.mul(vec4(A.xyz.add(vec3(positionGeometry.x, 0, positionGeometry.y).mul(C.y)), 1)).toVar();
      vIt.assign(vec4(own(C), part(C.z))); vC.assign(vec2(q.z.negate(), 0));
      return cameraProjectionMatrix.mul(q);
    })();
    const vP = TSL.varying(positionGeometry.xy as any) as any;
    m.fragmentNode = Fn(() => {
      const d = length(vP), k = exp(d.mul(d).mul(-3.2)).mul(smoothstep(1, 0.8, d)).mul(0.5).mul(exp(vC.x.mul(-0.05))).mul(smoothstep(0.5, 1.6, vC.x)).mul(vIt.a).mul(overlay.uShown).toVar();
      if (piped) k.mulAssign(open(vC.x));
      return vec4(vIt.rgb.mul(k), k.mul(0.2));
    })();
    return m;
  }

  /** Follows one of them for a frame. */
  function follow(w: Web, id: string | number, x: number, y: number, z: number, t: number, p: Part, car: boolean): Lamp {
    let l = w.lamps.get(id);
    if (!l) w.lamps.set(id, (l = { x, y, z, t, seen: frameNo, part: p, car }));
    l.seen = frameNo; l.part = p;
    const dt = t - l.t, D = Math.hypot(x - l.x, y - l.y, z - l.z);
    if (dt < 0 || D > (JUMP * dt) / 1000 + 0.6) Object.assign(l, { x, y, z, t });
    else if (D >= STEP && dt >= BEAT) { w.piece(l, x, y, z, t); l.x = x; l.y = y; l.z = z; l.t = t; }
    else if (D < STEP) l.t = Math.max(l.t, t - BEAT);
    return l;
  }

  return {
    id: "trace",
    async init(c) {
      ctx = c;
      const piped = overlay.depth !== null, quad = new THREE.BufferGeometry();
      quad.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
      quad.setIndex([0, 1, 2, 0, 2, 3]);
      const mat = lines(piped, uniform(1) as { value: number });
      webs = { "1913": new Web(lines(piped, uWeb["1913"], overlay.panes["1913"]), quad), "1914": new Web(lines(piped, uWeb["1914"], overlay.panes["1914"]), quad) };
      liveBuf = new THREE.InstancedInterleavedBuffer(liveData, STRIDE, 1); feetBuf = new THREE.InstancedInterleavedBuffer(feetData, STRIDE, 1);
      live = mesh(quad, liveBuf, mat); live.renderOrder = 1;
      feet = mesh(quad, feetBuf, discs(piped));
      knotBuf = new THREE.InstancedInterleavedBuffer(new Float32Array(KNOT * STRIDE), STRIDE, 1); knot = mesh(quad, knotBuf, lines(piped, uniform(1) as { value: number }, undefined, true)); knot.renderOrder = 2;
      waysBuf = new THREE.InstancedInterleavedBuffer(new Float32Array(WAYS * STRIDE), STRIDE, 1); ways = mesh(quad, waysBuf, lines(piped, uniform(1) as { value: number }, undefined, false, true)); ways.renderOrder = 1;
      root.name = "trace"; root.add(ways, knot, webs["1913"].mesh, webs["1914"].mesh, live, feet);
      (piped ? overlay.scene : c.scene).add(root);
    },
    setYear(y) { year = y; },
    update(f: StageFrame) {
      frameNo++;
      root.visible = overlay.shown > 0.001 || overlay.on || overlay.uKnotOn.value > 0 || overlay.uWays.value >= 0;
      if (!root.visible) return;
      if (overlay.knot && overlay.knot !== scored) { const w = (scored = overlay.knot), n = Math.min(KNOT, w.length / 6), l = { part: 0 as Part, car: false }; for (let i = 0; i < n; i++) { const o = i * 6; write(knotBuf.array as Float32Array, i, w[o], FLOOR, w[o + 1], w[o + 3], FLOOR, w[o + 4], w[o + 2], l); } (knot.geometry as THREE.InstancedBufferGeometry).instanceCount = n; knotBuf.needsUpdate = true; }
      knot.visible = !!scored && (overlay.uKnotOn.value > 0 || overlay.rehearse);
      if (overlay.ways && overlay.ways !== walked) { const w = (walked = overlay.ways), n = Math.min(WAYS, w.length / 6); for (let i = 0; i < n; i++) { const o = i * 6; write(waysBuf.array as Float32Array, i, w[o], FLOOR, w[o + 1], w[o + 3], FLOOR, w[o + 4], w[o + 2], { part: w[o + 5] ? 0 : 2, car: false }); } (ways.geometry as THREE.InstancedBufferGeometry).instanceCount = n; waysBuf.needsUpdate = true; }
      ways.visible = !!walked && (overlay.uWays.value >= 0 || overlay.rehearse);
      uWeb["1913"].value = uWeb["1914"].value = 1;
      if (overlay.uWays.value >= 0) { live.visible = feet.visible = webs["1913"].mesh.visible = webs["1914"].mesh.visible = false; ctx.renderer.getDrawingBufferSize(size); overlay.uOut.value.copy(size); uFocal.value = (size.y / 2) * ctx.camera.projectionMatrix.elements[5]; return; } // only these
      if (overlay.kept) { // the ways of the year before, over the hall of the next one, until they have faded
        live.visible = feet.visible = false; for (const y of ["1913", "1914"] as const) webs[y].mesh.visible = y === overlay.kept && webs[y].count > 0;
        ctx.renderer.getDrawingBufferSize(size); overlay.uOut.value.copy(size); uFocal.value = (size.y / 2) * ctx.camera.projectionMatrix.elements[5]; return;
      }
      const w = webs[f.year], t = f.t, F = overlay.focus;
      if (w.run !== overlay.runs || t < w.first) w.clear(t, overlay.runs);
      const one = F && typeof F.one === "number" ? f.cars.find((c) => c.id === F.one) : undefined;
      let n = 0, k = 0;
      const tail = (l: Lamp, x: number, y: number, z: number) => { if (n < LIVE && Math.hypot(x - l.x, y - l.y, z - l.z) > 0.01) write(liveData, n++, l.x, l.y, l.z, x, y, z, (t - w.first) / 1000, l); };
      for (const m of f.men) {
        if (overlay.builders && m.brings) continue;
        if (m.y > 0.4) continue; // up in a car: that one's line goes on for him
        const p: Part = !F ? 2 : m.id === F.one ? 0 : F.gang.includes(m.id) || (one && Math.hypot(m.x - one.x, m.z - one.z) < 2) ? 1 : 2, l = follow(w, m.id, m.x, FLOOR, m.z, t, p, false);
        tail(l, m.x, FLOOR, m.z);
        if (k < LIVE) { write(feetData, k, m.x, FLOOR, m.z, 0, 0, 0, 0, l); feetData[k++ * STRIDE + 9] = p === 0 ? 0.62 : 0.42; }
      }
      if (overlay.you) { const { x, z } = overlay.you, l = follow(w, "you", x, FLOOR, z, t, 3, false); tail(l, x, FLOOR, z); if (k < LIVE) { write(feetData, k, x, FLOOR, z, 0, 0, 0, 0, l); feetData[k++ * STRIDE + 9] = 0.5; } }
      if (overlay.cars) for (const c of f.cars) {
        const s = Math.sin(c.heading), q = Math.cos(c.heading), x = c.x + s * DASH.ahead, z = c.z + q * DASH.ahead, y = c.y + DASH.up, p: Part = F && c.id === F.one ? 0 : 2;
        tail(follow(w, c.id, x, y, z, t, p, true), x, y, z);
        // the lamp on the car itself. Only where cars move: in 1913 they stand, and have no line
        if (n < LIVE && (f.year === "1914" || c.stage === "driven_off")) write(liveData, n++, x - s * DASH.long, y, z - q * DASH.long, x + s * DASH.long, y, z + q * DASH.long, (t - w.first) / 1000, { part: p, car: true }, 2.2);
      }
      if (frameNo % 120 === 0) for (const [id, l] of w.lamps) if (l.seen < frameNo - 100) w.lamps.delete(id);
      overlay.drawn = (t - w.first) / 1000;
      for (const y of ["1913", "1914"] as const) overlay.panes[y].till.value = overlay.till ?? 1e9; if (overlay.till !== null) n = k = 0; // only the ways as they were at that time
      for (const y of ["1913", "1914"] as const) if (y !== year) { webs[y].mesh.visible = overlay.paired && webs[y].count > 0; }
      w.flush();
      for (const [m, b, c] of [[live, liveBuf, n], [feet, feetBuf, k]] as const) {
        (m.geometry as THREE.InstancedBufferGeometry).instanceCount = c; m.visible = c > 0;
        b.clearUpdateRanges(); b.addUpdateRange(0, c * STRIDE); b.needsUpdate = true;
      }
      if (overlay.rehearse) for (const m of [webs["1913"].mesh, webs["1914"].mesh, live, feet]) { const g = m.geometry as THREE.InstancedBufferGeometry; g.instanceCount = Math.max(1, g.instanceCount); m.visible = true; }
      uNow.value = (t - w.first) / 1000; // times count from the first one: 32-bit floats would lose the seconds of a long shift
      ctx.renderer.getDrawingBufferSize(size);
      overlay.uOut.value.copy(size); uFocal.value = (size.y / 2) * ctx.camera.projectionMatrix.elements[5];
    },
    dispose() { root.removeFromParent(); },
  };
}
