// Clip-body pairing at assignment time (crowd r07, D037 item 1, Part A item 2).
//
// Some clips put a hand or the tool's head before the face on some bodies and posture variants
// (world/blender/diag_face_cover.py: a 15 cm box before the face, D035). They are not re-posed;
// instead such a (body, clip) pair is never assigned. world/layout/clip_exclusions.json lists the
// excluded pairs by catalogue clip name (posture variant suffix included) per body, and the
// substitutes to try, in order, when no posture variant of a clip is clean on a body.
// Pure functions, no three.js.

export interface ClipExclusions {
  /** body id -> catalogue clip name -> measured values (face cover % of frames; carry intrusion) */
  excluded: Record<string, Record<string, string>>;
  /** bodies to draw a carrying man with, in order, when his own body is excluded for the carry clip */
  carryBodies?: string[];
  /** base clip with "<line>" for the line key -> ordered substitute base clips (same notation) */
  substitutes: Record<string, string[]>;
  /** substitutes for background men (looping, idle-safe clips only), in order */
  backgroundSubstitutes: string[];
}

export interface PairingCatalogue {
  clips: Record<string, { prop?: string | null; loop?: boolean }>;
  bodies: Record<string, { postureVariant?: string; clipVariants?: Record<string, Record<string, string>>; bones: { clips: Record<string, unknown> } }>;
}

export interface Pairing {
  /** Catalogue clip name to play (posture variant suffix included). */
  clip: string;
  /** Base clip the operation asked for, when a substitute is played instead (else null). */
  substitutedFrom: string | null;
  /** The variant first asked for was excluded on this body and another variant is played. */
  variantChanged: boolean;
}

const VARIANTS = ["v0", "v1", "v2"];

/** Line key of a base clip name ("h27" of "fasten.wrench.h27"), else null. */
export function lineOf(clip: string): string | null {
  const m = /\.(h\d+)$/.exec(clip);
  return m ? m[1] : null;
}

export function isExcluded(ex: ClipExclusions, body: string, clip: string): boolean {
  return !!ex.excluded[body]?.[clip];
}

/** Catalogue names of the posture variants of `base` on `body`, the wanted variant first. */
export function variantNames(cat: PairingCatalogue, body: string, base: string, want: string): string[] {
  const b = cat.bodies[body];
  if (!b) return [base];
  const cv = b.clipVariants?.[base];
  const own = b.postureVariant ?? "v0";
  const order = [want, ...VARIANTS.filter((v) => v !== want)];
  const out: string[] = [];
  for (const v of order) {
    const name = cv?.[v] ?? (v === own || !cv ? base : undefined);
    if (name && cat.clips[name] && b.bones.clips[name] && !out.includes(name)) out.push(name);
  }
  if (!out.length) out.push(base);
  return out;
}

function firstClean(ex: ClipExclusions, cat: PairingCatalogue, body: string, base: string, want: string, loopOnly: boolean): string | null {
  for (const n of variantNames(cat, body, base, want)) {
    if (isExcluded(ex, body, n)) continue;
    if (loopOnly && !cat.clips[n]?.loop) continue;
    return n;
  }
  return null;
}

/**
 * Body to draw a man with while he plays the carry clip `clip` (prop unit): his own when the pair is
 * clean, else the first clean body of carryBodies that has the clip; null when his own is fine.
 */
export function carryBody(ex: ClipExclusions, cat: PairingCatalogue, body: string, clip: string): string | null {
  if (cat.clips[clip]?.prop !== "unit" || !isExcluded(ex, body, clip)) return null;
  for (const b of ex.carryBodies ?? []) if (b !== body && !isExcluded(ex, b, clip) && cat.bodies[b]?.bones.clips[clip]) return b;
  return null;
}

/**
 * The clip a man of `body` plays for the base clip `base` the operation (or his placement) asks
 * for, in posture variant `want` ("v0".."v2"): that variant when clean on this body, else another
 * clean variant of the same clip, else the first clean substitute (its wanted variant first),
 * else work.generic of the line (clean on every body). `background`: idle-safe substitutes only.
 */
export function resolvePairing(ex: ClipExclusions, cat: PairingCatalogue, body: string, base: string, want: string, background = false): Pairing {
  const names = variantNames(cat, body, base, want);
  const direct = firstClean(ex, cat, body, base, want, false);
  if (direct) return { clip: direct, substitutedFrom: null, variantChanged: direct !== names[0] };
  // a clip that carries the unit (load, unload: carry.ts follows its name and prop window) is never
  // replaced; an excluded carry pair is a defect of the clip, reported by the test
  if (cat.clips[base]?.prop === "unit") return { clip: names[0], substitutedFrom: null, variantChanged: false };
  const line = lineOf(base);
  const sub = (s: string) => (line ? s.replace("<line>", line) : s);
  const key = line ? base.slice(0, -line.length) + "<line>" : base;
  const list = background ? ex.backgroundSubstitutes : [...(ex.substitutes[key] ?? []), "work.generic.<line>"];
  for (const s of list) {
    const name = firstClean(ex, cat, body, sub(s), want, background);
    if (name) return { clip: name, substitutedFrom: base, variantChanged: false };
  }
  return { clip: names[0], substitutedFrom: null, variantChanged: false };
}

/** Extra posture variants that only some clips carry (crowd r35 upright v5, crowd r36 deep v6). */
const EXTRA_VARIANTS = ["v5", "v6"];

/**
 * Crowd r36 (D204 ruling 4, D203): the base clip a man actually plays for `base`, before any posture variant is chosen:
 * `base` itself when any of its variants (v0..v2, his own, or an extra variant) is clean on this body, or when it carries
 * the unit; else the first substitute (of the line, or the background list) with a clean variant; else `base`.
 * It depends only on the body and the exclusions, never on the variant he will ask for.
 */
export function playedBase(ex: ClipExclusions, cat: PairingCatalogue, body: string, base: string, background = false): { base: string; substitutedFrom: string | null } {
  const clean = (b: string, loopOnly: boolean) => ["v0", ...EXTRA_VARIANTS].some((w) => firstClean(ex, cat, body, b, w, loopOnly) !== null);
  if (clean(base, false) || cat.clips[base]?.prop === "unit") return { base, substitutedFrom: null };
  const line = lineOf(base);
  const sub = (s: string) => (line ? s.replace("<line>", line) : s);
  const key = line ? base.slice(0, -line.length) + "<line>" : base;
  const list = background ? ex.backgroundSubstitutes : [...(ex.substitutes[key] ?? []), "work.generic.<line>"];
  for (const s of list) if (clean(sub(s), background)) return { base: sub(s), substitutedFrom: base };
  return { base, substitutedFrom: null };
}

/**
 * Crowd r36 (D204 ruling 4): resolve the played clip first, then draw the posture variant from that clip's own posture
 * row. `wantOf(played)` gives the variant he asks for on the played base clip (crowdPosture.ts postureVariant on that
 * clip, or a fixed variant). Before this, the variant was computed on the layout clip and carried over to a substitute,
 * so baking or dropping any variant of a clip moved the men whose layout clip it was, though they never play it
 * (docs/research/crowd_r35.md). Now a man's variant depends only on his id, his body and the clip he plays.
 */
export function resolvePosturePairing(ex: ClipExclusions, cat: PairingCatalogue, body: string, base: string, wantOf: (played: string) => string, background = false): Pairing {
  const pb = playedBase(ex, cat, body, base, background);
  const want = wantOf(pb.base);
  const names = variantNames(cat, body, pb.base, want);
  const clip = firstClean(ex, cat, body, pb.base, want, pb.substitutedFrom ? background : false);
  // only an extra variant is clean on this clip and he did not ask for it: the old chain decides (substitute or fallback)
  if (!clip) return resolvePairing(ex, cat, body, base, wantOf(base), background);
  return { clip, substitutedFrom: pb.substitutedFrom, variantChanged: !pb.substitutedFrom && clip !== names[0] };
}
