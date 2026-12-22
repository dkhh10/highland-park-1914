// One material for a whole man: skin, eyes, wool, cotton, leather, hair and metal, chosen per vertex.
// Vertices come from the SRB format (docs/showpiece/men_format.md): residual basis, then skinning,
// for this frame and the last one, so motion vectors are exact.
import * as THREE from "three/webgpu";
import { Fn, If, Loop, attribute, cameraPosition, cameraViewMatrix, dFdx, dFdy, diffuseColor, float, frontFacing, int, max, mix, normalLocal, normalView, positionPrevious, positionViewDirection, positionWorld, pow, roughness, smoothstep, storage, texture, transformDirection, uint, uniform, uniformArray, unpackSnorm4x8, varying, vec2, vec3, vec4, vertexIndex, hash } from "three/tsl";

type N = any;
/** id -> look. rough, sheen (cloth fuzz), wrap (light bleeding), fabric layer (-1 none), tile size m, normal gain. */
export interface MatLook { colour: [number, number, number]; rough: number; sheen: number; wrap: number; layer: number; tile: number; gain: number }
export const MATS = ["head", "arm", "eye", "shirt", "trousers", "vest", "vestback", "apron", "web", "leather", "sole", "hair", "metal", "button", "steel", "lace", "cap", "brow"];

/** Direct light with a soft terminator (skin: red bleeds furthest; cloth: slight) and a cloth fuzz rim. */
class ManLighting extends (THREE as any).PhysicalLightingModel {
  constructor(private readonly wrap: N, private readonly fuzz: N) { super(); }
  direct(input: any, builder: any): void {
    super.direct(input, builder);
    const { lightDirection, lightColor, reflectedLight } = input as { lightDirection: N; lightColor: N; reflectedLight: any };
    const nl = (normalView as N).dot(lightDirection), w = this.wrap as N;
    const soft = nl.add(w).div(w.add(1)).clamp().mul(nl.add(w).div(w.add(1)).clamp()).sub(nl.clamp()).max(0);
    reflectedLight.directDiffuse.addAssign(soft.mul(lightColor).mul((diffuseColor as N).rgb).mul(1 / Math.PI));
    const rim = pow((normalView as N).dot(positionViewDirection).clamp().oneMinus(), 3.5);
    reflectedLight.directSpecular.addAssign(rim.mul(nl.mul(.6).add(.4).clamp()).mul(lightColor).mul(this.fuzz).mul(1 / Math.PI));
  }
}

export interface ManTextures { head: THREE.Texture; headN: THREE.Texture; arm: THREE.Texture; armN: THREE.Texture; mac: THREE.Texture; mac2: THREE.Texture; fabrics: THREE.DataArrayTexture }
export interface ManBuffers { basis: THREE.StorageBufferAttribute; cur: THREE.StorageBufferAttribute; prev: THREE.StorageBufferAttribute; nd: number; k: number; bones: number; stride: number; posR: number; uvR: number[]; uv2R: number[]; scales: number[][] }

export class ManMaterial extends THREE.MeshStandardNodeMaterial {
  /** Cost tests only: skip the residual basis, or the surface. */
  static noBasis = false; static flat = false;
  private wrapN!: N; private fuzzN!: N;
  /** Number of basis components used (LOD). */
  constructor(b: ManBuffers, t: ManTextures, looks: MatLook[], kUsed: number) {
    super(); this.side = THREE.DoubleSide; (this as any).shadowSide = THREE.DoubleSide;
    const basis = storage(b.basis, "uint", b.basis.count).toReadOnly() as N, cur = storage(b.cur, "vec4", b.cur.count).toReadOnly() as N, prv = storage(b.prev, "vec4", b.prev.count).toReadOnly() as N;
    const sp = uniformArray(b.scales.map((s) => new THREE.Vector4(s[0], s[1], s[2], 0)), "vec4") as N;
    const lookA = uniformArray(looks.map((l) => new THREE.Vector4(l.colour[0], l.colour[1], l.colour[2], l.rough)), "vec4") as N;
    const lookB = uniformArray(looks.map((l) => new THREE.Vector4(l.sheen, l.wrap, l.layer, l.gain)), "vec4") as N, lookC = uniformArray(looks.map((l) => new THREE.Vector4(1 / l.tile, 0, 0, 0)), "vec4") as N;
    const aPos = attribute("aPos", "vec4") as N, aNrm = attribute("aNrm", "vec4") as N, aUv = attribute("aUv", "vec2") as N, aUv2 = attribute("aUv2", "vec2") as N, aWi = attribute("aWi", "uvec4") as N, aWw = attribute("aWw", "vec4") as N, aMat = attribute("aMat", "uvec4") as N, slot = attribute("slot", "uint") as N;
    const vN = varying(vec3(0), "vManN") as N, vAo = varying(float(0), "vManAo") as N, vId = varying(float(0), "vManMat") as N, vA = varying(vec4(0), "vManA") as N, vB = varying(vec4(0), "vManB") as N, vUv = varying(vec4(0), "vManUv") as N, vT = varying(float(1), "vManTile") as N, vTan = varying(vec3(0), "vManTan") as N;
    const K = b.k, wOff = b.bones * 3;
    this.positionNode = Fn(() => {
      const base = slot.mul(uint(b.stride)).toVar();
      const p = aPos.xyz.mul(b.posR).toVar(), q = p.toVar(), n = aNrm.xyz.toVar(), ao = aNrm.w.toVar();
      if (kUsed > 0 && !ManMaterial.noBasis) If(vertexIndex.lessThan(uint(b.nd)), () => {
        Loop({ start: int(0), end: int(kUsed), type: "int", condition: "<" }, ({ i }: any) => {
          const at = vertexIndex.mul(uint(K)).add(uint(i)).mul(2).toVar(), s = sp.element(i).toVar();
          const w = cur.element(base.add(wOff).add(uint(i).div(4))).element(uint(i).mod(4)).toVar(), wp = prv.element(base.add(wOff).add(uint(i).div(4))).element(uint(i).mod(4));
          const d = (unpackSnorm4x8 as N)(basis.element(at)).toVar(), e = (unpackSnorm4x8 as N)(basis.element(at.add(1)));
          p.addAssign(d.xyz.mul(s.x.mul(w))); q.addAssign(d.xyz.mul(s.x.mul(wp))); ao.addAssign(d.w.mul(s.z.mul(w))); n.addAssign(e.xyz.mul(s.y.mul(w)));
        });
      });
      const rows = (buf: N) => {
        const r = [vec4(0).toVar(), vec4(0).toVar(), vec4(0).toVar()];
        for (let j = 0; j < 4; j++) { const c = "xyzw"[j], o = base.add(uint(aWi[c]).mul(3)).toVar(); for (let a = 0; a < 3; a++) r[a].addAssign(buf.element(o.add(a)).mul(aWw[c])); }
        return r;
      };
      const M = rows(cur), P = rows(prv), h = vec4(p, 1), h0 = vec4(q, 1), at = cur.element(base.add(b.stride - 1)).xyz, at0 = prv.element(base.add(b.stride - 1)).xyz;
      const nw = vec3(M[0].xyz.dot(n), M[1].xyz.dot(n), M[2].xyz.dot(n)).normalize();
      vN.assign(nw); (normalLocal as N).assign(nw); vAo.assign(ao.clamp()); const id = int(aMat.x); vId.assign(float(id)); vA.assign(lookA.element(id)); vB.assign(lookB.element(id)); vT.assign(lookC.element(id).x);
      vUv.assign(vec4(aUv.mul(vec2(b.uvR[2], b.uvR[3])).add(vec2(b.uvR[0], b.uvR[1])), aUv2.mul(vec2(b.uv2R[2], b.uv2R[3])).add(vec2(b.uv2R[0], b.uv2R[1]))));
      (positionPrevious as N).assign(vec3(P[0].dot(h0), P[1].dot(h0), P[2].dot(h0)).add(at0));
      return vec3(M[0].dot(h), M[1].dot(h), M[2].dot(h)).add(at);
    })();
    void vTan;
    // ---- surface
    const is = (n: string) => vId.sub(MATS.indexOf(n)).abs().lessThan(.5);
    const uv = vUv.xy, uv2 = vUv.zw, skin = vId.lessThan(1.5), head = is("head"), eye = is("eye"), hair = is("hair").or(is("brow")), cloth = vB.z.greaterThan(-.5), sewn = uv2.x.greaterThan(-.5);
    const flip = (v: N) => vec2(v.x, v.y);
    const cH = texture(t.head, flip(uv)) as N, nH = texture(t.headN, flip(uv)) as N, cA = texture(t.arm, flip(uv)) as N, nA = texture(t.armN, flip(uv)) as N;
    const m1 = texture(t.mac, flip(uv2)) as N, m2 = texture(t.mac2, flip(uv2)) as N, fab = (texture(t.fabrics, uv.mul(vT)) as N).depth(int(vB.z.max(0).add(.5)));
    const dist = (positionWorld as N).sub(cameraPosition).length();
    const S = Fn(() => {
      // eye: uv is the offset from the pupil in units of 12 mm
      const r = uv.length().mul(12), ang = uv.y.atan(uv.x), fib = hash(ang.mul(40).floor()).mul(.35).add(.75), iris = vA.rgb.mul(fib).mul(mix(1.35, .75, smoothstep(2.2, 5.6, r)));
      const ey = mix(iris, vec3(.50, .45, .40).mul(mix(vec3(1), vec3(.86, .52, .46), smoothstep(8., 13., r))), smoothstep(5.3, 6.1, r)).mul(mix(.35, 1, smoothstep(.2, .9, r.sub(5.5).abs()))).mul(smoothstep(1.7, 2.1, r));
      const c = vA.rgb.toVar(), rgh = vA.w.toVar();
      If(skin, () => { c.assign(mix(cA.rgb, cH.rgb, head.select(1, 0))); rgh.assign(mix(nA.b, nH.b, head.select(1, 0))); const scalp = smoothstep(1.3, 1.85, uv2.x.negate()).mul(head.select(1, 0)).mul(smoothstep(1, 5, dist).mul(.35).add(.6)); c.assign(mix(c, (lookA.element(MATS.indexOf("hair")) as N).rgb.mul(.8), scalp)); rgh.assign(mix(rgh, .75, scalp)); }).ElseIf(eye, () => { c.assign(ey); rgh.assign(.08); }).ElseIf(hair, () => { rgh.assign(mix(.9, vA.w, smoothstep(8, 1.5, dist))); c.assign(vA.rgb.mul(uv.x.mul(1.1).add(.45)).mul(uv.y.mul(.5).add(.6))); }).ElseIf(cloth, () => {
        c.mulAssign(fab.b.mul(1.2).add(.4)); If(sewn, () => {
          const dirt = m1.b, wear = m2.r; c.mulAssign(m2.g.mul(2)); const grime = vec3(.040, .032, .025); const lum = c.dot(vec3(.3, .6, .1)); c.assign(mix(c, mix(grime, c.mul(vec3(.42, .36, .29)), .45), dirt.mul(.86).mul(smoothstep(.0, .06, lum).mul(.5).add(.5)))); c.assign(mix(c, c.mul(1.5).add(.018), wear.mul(.45))); c.mulAssign(m2.b.mul(1.33).clamp(.4, 1.25)); rgh.subAssign(dirt.mul(.12));
        }).ElseIf(is("cap"), () => { // the crown's eight panels meet at the button
          const rr = uv.length(), pn = uv.y.atan(uv.x).div(Math.PI / 4).fract().sub(.5).abs().mul(Math.PI / 4).mul(rr), on = smoothstep(.16, .14, rr); c.mulAssign(mix(float(1), smoothstep(.0002, .0016, pn).mul(.55).add(.45), on)); c.mulAssign(mix(1, 1.18, smoothstep(.006, .002, pn).mul(on))); c.mulAssign(fab.b.sub(.5).mul(.5).add(1));
        }).Else(() => { // boots, cap band: dust near the ground, scuffs from the weave
          const dust = uv2.x.add(1).negate().mul(.2 / 1).clamp(0, 1); c.assign(mix(vec3(.13, .115, .095), c, smoothstep(.0, .12, dust).mul(.6).add(.4))); rgh.addAssign(smoothstep(.10, .0, dust).mul(.2)); });
      });
      return vec4(c, rgh);
    })().toVar();
    const near = smoothstep(9, 2, dist);
    // detail normal in a frame made from screen derivatives of position and uv
    const nrm = Fn(() => {
      const N0 = vN.normalize().toVar(); N0.assign(hair.select(N0, frontFacing.select(N0, N0.negate())));
      const det = (coord: N, s: N) => { const dp1 = dFdx(positionWorld) as N, dp2 = dFdy(positionWorld) as N, d1 = dFdx(coord) as N, d2 = dFdy(coord) as N; const a = dp2.cross(N0), b2 = N0.cross(dp1); const T = a.mul(d1.x).add(b2.mul(d2.x)), B = a.mul(d1.y).add(b2.mul(d2.y)); const inv = max(T.dot(T), B.dot(B)).max(1e-20).inverseSqrt(); return T.mul(inv).mul(s.x).add(B.mul(inv).mul(s.y)); };
      const sHead = nH.xy.mul(2).sub(1), sArm = nA.xy.mul(2).sub(1), sFab = fab.xy.mul(2).sub(1).mul(vB.w).mul(near), sMac = m1.xy.mul(2).sub(1).mul(1.6);
      const dU = det(uv, skin.select(mix(sArm, sHead, head.select(1, 0)).mul(head.select(1.0, .85)), cloth.select(sFab, vec2(0)))), dM = det(uv2, cloth.and(sewn).select(sMac, vec2(0)));
      return N0.add(dU).add(dM).normalize();
    })();
    this.colorNode = vec4(S.rgb, 1); this.roughnessNode = S.w.clamp(.05, 1); this.metalnessNode = is("metal").or(is("steel")).select(float(.9), float(0));
    this.normalNode = (transformDirection as N)(nrm, cameraViewMatrix); this.aoNode = vAo.mul(vAo).mul(.35).add(vAo.mul(.65)).mul(hair.select(uv.y.mul(.45).add(.55), 1)).max(skin.select(.16, .07));
    if (ManMaterial.flat) { this.colorNode = vec4(vA.rgb, 1); this.roughnessNode = float(.9); this.metalnessNode = float(0); this.normalNode = (transformDirection as N)(vN.normalize(), cameraViewMatrix); this.aoNode = vAo; }
    this.wrapN = mix(vec3(vB.y), vec3(.17, .07, .045), skin.select(1, 0)); this.fuzzN = S.rgb.mul(vB.x).add(vB.x.mul(.02)); void roughness; void uniform;
  }
  override setupLightingModel(): any { return new ManLighting(this.wrapN, this.fuzzN); }
}
