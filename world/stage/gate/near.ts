// The men right before the eye (assets/stage/gate/near.bin; tools/gate/near.json, pose.ts --near, world/blender/stage/gate/men.py --near): faces, eyes and hands as the crowd of the hall has them, in winter coats. They blink, look about,
// screw up their faces against the cold, rub their hands, and whoever holds the rail goes on holding it. Forms, cuts and times are estimates; nobody is a likeness.
import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import { gateLamps, LAMPLIGHT, lit, mist, noise, SNOW, uBefore, uTime } from "./light";
import { moved, turned } from "./moves";
import { FAR_EAST, GATE } from "./place";
type N = any;
const { Fn, attribute, varying, float, vec2, vec3, vec4, uint, mix, smoothstep, texture, hash, positionWorld, positionPrevious, cameraPosition, frontFacing } = TSL as any;
export interface NearHead { scale: number; way: number; uv: number; men: { hair: [number, number, number] | null }[] }

/** What a face does at a time: lids (0..1), look to his left and down, and how far he screws it up. */
const face = (t: N, seed: N): N => {
  const a = (k: number): N => seed.mul(k).fract(), every = a(83.1).mul(3.2).add(2.4), k = t.div(every).add(a(3.7)).toVar(), u = k.fract().mul(every).toVar(), lid = (x: N): N => smoothstep(0, .07, x).mul(smoothstep(.26, .08, x));
  const hold = a(61.7).mul(1.5).add(.8), j = t.div(hold).add(a(9.9)).toVar(), i = j.floor(), go = j.fract().mul(hold).div(.05).min(1), n = (q: N): N => hash(q.add(seed.mul(9173)).floor().add(7)).mul(2).sub(1), look = mix(n(i), n(i.add(1)), go), down = mix(n(i.add(311)), n(i.add(312)), go);
  const span = a(29.3).mul(3).add(3.5), m = t.div(span).add(a(5.1)).toVar(), v = m.fract().mul(span), wry = smoothstep(.4, .9, v).mul(smoothstep(2.6, 1.9, v)).mul(smoothstep(-.2, .5, n(m.floor().add(97))));
  return vec4(lid(u).max(lid(j.fract().mul(hold)).mul(smoothstep(.5, .9, look.abs()))), look.mul(.75), down.mul(.35).add(.18), wry);
};

export function nearMaterial(h: NearHead, skin: THREE.DataArrayTexture, bump: THREE.DataArrayTexture, cloth: THREE.DataArrayTexture, WOOL: number[][], FELT: number[][]): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ name: "gate.men.first", fog: false, side: THREE.DoubleSide }), who = attribute("iWho", "vec4") as N, build = attribute("iBuild", "vec4") as N, aNrm = attribute("aNrm", "vec4") as N, aMat = attribute("aMat", "uvec4") as N, way = (i: number): N => (attribute(`aWay${i}`, "vec4") as N).xyz.mul(h.way);
  const vN = varying(vec4(0), "gNearN") as N, vL = varying(vec4(0), "gNearL") as N, vU = varying(vec4(0), "gNearU") as N, vW = varying(vec4(0), "gNearW") as N, vK = (varying(uint(0), "gNearK") as N).setInterpolation("flat", "either"), neck = vec3(0, build.z, build.w);
  m.positionNode = Fn(() => {
    const p = (attribute("aPos", "vec4") as N).xyz.mul(h.scale).toVar(), who4 = who.toVar(), place = vec3(who.x.add(FAR_EAST), 0, who.y), held = float(aMat.y).div(255).toVar(), rubs = float(aMat.z).div(255).toVar();
    const at = (t: N): N => { const f = face(t, who4.w).toVar(), q = p.add(way(0).mul(f.x)).add(way(1).mul(f.y)).add(way(2).mul(f.z)).add(way(3).mul(f.w)); return turned(moved(q, t, who4, neck, held, rubs), who4.z).mul(build.x).add(place); };
    vN.assign(vec4(turned(aNrm.xyz, who.z), aNrm.w)); vL.assign(vec4(aNrm.xyz, who.z)); vU.assign(vec4((attribute("aUv", "vec2") as N).mul(h.uv), p.x, p.y)); vW.assign(vec4(who.w, build.y, build.x, p.z)); vK.assign(aMat.x); (positionPrevious as N).assign(at(uBefore)); return at(uTime);
  })();
  m.colorNode = Fn(() => {
    const id = vK.toVar(), is = (k: number): N => id.equal(uint(k)), seed = vW.x, kind = vW.y.add(.5).floor(), pick = (list: number[][], f: N): N => { let c: N = vec3(...(list[0] as [number, number, number])); for (let i = 1; i < list.length; i++) c = mix(c, vec3(...(list[i] as [number, number, number])), f.equal(i).select(1, 0)); return c; }, any = (list: number[][], k: number): N => pick(list, seed.mul(k).fract().mul(list.length).floor());
    const P = (positionWorld as N).toVar(), dist = P.sub(cameraPosition).length().toVar(), eye = cameraPosition.sub(P).div(dist), side = frontFacing.select(float(1), float(-1)), n0 = vN.xyz.normalize().mul(side).toVar(), n = n0.toVar(), x = vU.z, y = vU.w, z = vW.w, tone = seed.mul(71.3).fract().mul(.5).add(.75);
    const uv = vU.xy, dp1 = P.dFdx(), dp2 = P.dFdy(), du1 = uv.dFdx(), du2 = uv.dFdy(), a = dp2.cross(n0), b = n0.cross(dp1), T = a.mul(du1.x).add(b.mul(du2.x)), B = a.mul(du1.y).add(b.mul(du2.y)), inv = T.dot(T).max(B.dot(B)).max(1e-20).inverseSqrt(), layer = kind.toInt();
    const col = (texture(skin, uv) as N).depth(layer).rgb.toVar(), nm = (texture(bump, uv) as N).depth(layer).toVar(), isSkin = is(3), isEye = is(8), isHand = is(6), isCloth = id.lessThan(uint(2)), isHat = is(5), isScarf = is(7);
    // wool: laid on from the front and from the side, with the creases of worn cloth, each man his own piece of them
    const l = vL.xyz.normalize(), front = smoothstep(.45, .65, l.z.abs()), own = vec2(seed.mul(17.3).fract(), seed.mul(53.9).fract()), at = mix(vec2(z, y), vec2(x, y), front), woven = isCloth.or(isHat).or(isScarf);
    const crease = (texture(cloth, at.div(isHat.select(float(.9), float(.62))).add(own)) as N).depth(TSL.int(7)).rgb.toVar(), weave = (texture(cloth, at.div(.16)) as N).depth(TSL.int(4)).rgb.sub(.5).toVar(), c = vL.w.cos(), s = vL.w.sin(), along = mix(vec3(s, 0, c), vec3(c, 0, s.negate()), front);
    const d = crease.xy.mul(2).sub(1).mul(isCloth.select(float(.42), float(.12))).add(weave.xy.mul(isScarf.select(float(4), float(1.6))).mul(smoothstep(6, 2, dist)));
    n.assign(woven.select(n0.add(along.mul(d.x)).add(vec3(0, d.y, 0)).normalize(), isSkin.select(n0.add(T.mul(inv).mul(nm.x.mul(2).sub(1)).add(B.mul(inv).mul(nm.y.mul(2).sub(1)))).normalize(), n0)));
    const fleck = noise(at.mul(420)).mul(.5).add(noise(at.mul(95)).mul(.5)), wool = any(WOOL, 37.1).mul(tone).mul(1.25).add(.004).mul(fleck.mul(.7).add(.62)).mul(crease.z.sub(.5).mul(.22).add(1)).toVar(); wool.assign(mix(wool, vec3(wool.dot(vec3(.3, .6, .1))).mul(vec3(1.06, 1, .93)), .45)); // wool at dawn: hardly a colour

    // the lap of the coat with its edge sewn, down the front
    wool.mulAssign(l.z.greaterThan(.2).and(y.lessThan(1.36)).and(is(0)).select(mix(float(1), smoothstep(.0, .005, x.add(.082).abs()), .6).mul(mix(float(1), smoothstep(.0, .0016, x.add(.066).abs()), .25)), float(1)));
    const felt = any(FELT, 53.7).mul(tone).mul(fleck.mul(.3).add(.85)), hair = pick(h.men.map((q) => q.hair ?? [.03, .02, .013]), kind).mul(noise(vec2(x.mul(900), y.mul(60)).add(z.mul(700))).mul(.8).add(.5));
    // frost has reddened nose, cheeks and ears
    const shut = smoothstep(.02, .30, vN.w), flesh = col.mul(.80).mul(vec3(1.03, .93, .93)).mul(shut.mul(.75).add(.25));
    // eyes as in the hall (men/crowdMaterial.ts): the white is no white, the upper lid shades the ball
    const r = uv.length().mul(12), hue = kind.mul(.618).fract(), iris = mix(vec3(.050, .026, .013), vec3(.062, .078, .088), smoothstep(.5, .54, hue)).mul(mix(1.5, .75, smoothstep(2., 5.4, r))).mul(smoothstep(5.9, 5.0, r).mul(.75).add(.25)), ball = mix(iris, vec3(.27, .235, .205).mul(mix(vec3(1), vec3(.62, .45, .40), smoothstep(7.5, 12.5, r))), smoothstep(5.2, 6.3, r)).mul(smoothstep(1.75, 2.15, r).mul(.97).add(.03)).mul(smoothstep(.60, .02, uv.y).mul(.72).add(.28));
    // two in three wear gloves
    const glove = seed.mul(13.7).fract().greaterThan(.4), palm = glove.select(vec3(.040, .031, .025).mul(fleck.mul(.6).add(.7)), vec3(.40, .235, .175)), knit = noise(vec2(at.x.mul(60), at.y.mul(170))).mul(.5).add(.7);
    const C = wool.toVar(); C.assign(is(1).select(any(WOOL, 91.7).mul(.9), C)); C.assign(is(2).select(vec3(.020, .016, .013), C)); C.assign(isSkin.select(flesh, C)); C.assign(is(4).select(hair, C)); C.assign(isHat.select(felt, C)); C.assign(isHand.select(palm, C)); C.assign(isScarf.select(any([[.085, .034, .028], [.16, .15, .13], [.035, .05, .075], [.09, .075, .05]], 19.9).mul(knit), C)); C.assign(isEye.select(ball, C)); C.assign(is(9).select(vec3(.014, .012, .010), C));
    // some of the night's snow is still on hats and shoulders
    const snow = smoothstep(.62, .95, n0.y).mul(smoothstep(.56, .80, noise(P.xz.mul(38).add(seed.mul(50))).mul(.55).add(noise(P.xz.mul(150)).mul(.3)).add(seed.mul(7.7).fract().mul(.34)))).mul(y.greaterThan(1.25).and(woven).select(float(.7), float(0))); C.assign(mix(C, vec3(...SNOW), snow));
    const deep = float(1.66).sub(P.y), free = vN.w.clamp(0, 1).toVar(), soft = isSkin.or(isHand).select(float(1), float(0)), E = lit(P, n, free, deep).toVar(), L = vec3(0).toVar(), S = vec3(0).toVar(), gloss = isEye.select(float(420), nm.z.mul(-30).add(42).max(8)), shine = isEye.select(float(.9), soft.mul(.055).add(woven.select(float(.012), float(.03))));
    for (const pz of GATE.posts) { // the lamps of the gate, with a peak or a brim before them, and their glint
      const q = vec3(FAR_EAST, GATE.post, pz).sub(P), d2 = q.dot(q), v = q.div(d2.sqrt()), wrap = soft.mul(.22).add(.08), nl = n.dot(v).add(wrap).div(wrap.add(1)).max(0), I = float(1.9).div(d2.add(.7)).mul(TSL.exp(deep.max(0).mul(-.55).div(v.y.max(.2)))).mul(free.mul(.72).add(.28));
      L.addAssign(vec3(...LAMPLIGHT).mul(I).mul(mix(vec3(nl), vec3(nl, nl.mul(nl.mul(.12).add(.88)), nl.mul(nl.mul(.2).add(.8))), soft))); const half = v.add(eye).normalize(); S.addAssign(vec3(...LAMPLIGHT).mul(I).mul(n.dot(half).max(0).pow(gloss)).mul(shine).mul(gloss.mul(.12)));
    }
    // against the dawn the nap of the wool and the edge of a cheek catch light; the sky lies on what looks up
    const rim = eye.dot(n).clamp().oneMinus().pow(2.6), east = vec3(.40, .33, .28).mul(rim).mul(n0.x.mul(.7).add(.55).clamp()).mul(TSL.exp(deep.max(0).mul(-2.2))).mul(free.mul(.7).add(.3));
    return vec4(mist(C.mul(E.mul(1.25).add(L)).mul(1.15).add(S).add(east.mul(isEye.select(float(0), soft.mul(-.08).add(.22)))), P), 1);
  })();
  return m;
}
/** Maps of all heads (colour, and form with roughness) and of cloth, at the size a face near the eye needs. */
export async function maps(url: (p: string) => string, layers: number[]): Promise<THREE.DataArrayTexture[]> {
  const names = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "x", "y"], load = async (files: string[], w: number, h: number, colour: boolean, flip: boolean, cut = 1): Promise<THREE.DataArrayTexture> => {
    const n = files.length * cut, data = new Uint8Array(w * h * 4 * n), c = new OffscreenCanvas(w, h * cut).getContext("2d", { willReadFrequently: true })!; await Promise.all(files.map(async (f, i) => { const r = await fetch(url(`stage/men/${f}`)); if (!r.ok) throw new Error(`gate: no ${f}`); const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none", imageOrientation: flip ? "flipY" : "none" }); c.drawImage(b, 0, 0, w, h * cut); b.close(); data.set(c.getImageData(0, 0, w, h * cut).data, w * h * cut * 4 * i); }));
    const t = new THREE.DataArrayTexture(data, w, h, n); if (colour) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = cut > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
  };
  return Promise.all([load(layers.map((l) => `head_${names[l]}_col.webp`), 1024, 512, true, true), load(layers.map((l) => `head_${names[l]}_nrm.webp`), 1024, 512, false, true), load(["fabrics.webp"], 512, 512, false, false, 8)]);
}
