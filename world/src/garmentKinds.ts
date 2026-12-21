// Which near-worker surfaces take which detail texture (world/src/garmentDetail.ts binds them).
// Plain data, no renderer imports (tested in Node).

/** Garment pieces (char.worker.variants.json pieces) by detail texture; others take none. */
export const PIECE_DETAIL: Record<string, string> = {
  shirt_rolled: "tex.cloth.woven",
  shirt_long: "tex.cloth.woven",
  waistcoat: "tex.cloth.woven",
  jacket: "tex.cloth.woven",
  trousers: "tex.cloth.woven",
  braces: "tex.cloth.woven",
  cap_flat: "tex.cloth.woven",
  cap_flat_low: "tex.cloth.woven",
  cap_flat_back: "tex.cloth.woven",
  apron_long: "tex.cloth.canvas",
  apron_half: "tex.cloth.canvas",
  apron_long_coat: "tex.cloth.canvas", // crowd r38: the long apron worn over the jacket
  overalls: "tex.cloth.canvas",
};
/** Regions that are never cloth even inside a garment piece (a rolled sleeve's forearm). */
export const BARE_REGIONS = new Set(["skin_head", "skin_hands", "forearm_lower", "hair", "moustache", "neck", "eyes", "boots"]);
/**
 * Library detailTextures id of a head texture set (files assets/tex/<id>.albedo.webp and
 * .normal.webp), bound on HEAD_REGION when the library lists it and the files are shipped. None
 * exist yet (request to the crowd builder).
 */
export const HEAD_TEXTURE_ID = "tex.head.skin";
export const HEAD_REGION = "skin_head";

/**
 * crowd r13: the cloth atlas (assets/char/tex/tex.char.atlas.normal.webp at TEXCOORD_2; construction
 * lines, folds and tone of world/blender/gen_char_cloth.py) is bound on every region but bare skin,
 * hair and eyes (boots take it: toe cap, laces, welt), and on every piece but these: the braces (thin
 * straps laid over the waistcoat's chart, whose welts and buckle they would show), the felt bowler
 * and the knitted cap (the cap chart's creases are a cloth cap's).
 */
export const ATLAS_BARE_REGIONS = new Set(["skin_head", "skin_hands", "forearm_lower", "hair", "moustache", "neck", "eyes"]);
// crowd r38: + hat_felt (slot 10 renamed; the felt hat was "the felt bowler" above), the leather belt and the spectacles
export const ATLAS_NO_PIECES = new Set(["braces", "hat_bowler", "hat_felt", "cap_knit", "belt", "spectacles"]);
/** Cloth atlas weight per piece and per region (1 = bound, 0 = not), in the variants' list order. */
export function atlasKinds(pieces: string[], regions: string[]): { piece: number[]; region: number[] } {
  return { piece: pieces.map((p) => (ATLAS_NO_PIECES.has(p) ? 0 : 1)), region: regions.map((r) => (ATLAS_BARE_REGIONS.has(r) ? 0 : 1)) };
}

/** Detail kind per piece and per region: 0 none, 1 woven, 2 canvas (region: 1 = may take cloth). */
export function detailKinds(pieces: string[], regions: string[]): { piece: number[]; region: number[] } {
  const kindOf = (id: string | undefined) => (id === "tex.cloth.woven" ? 1 : id === "tex.cloth.canvas" ? 2 : 0);
  return { piece: pieces.map((p) => kindOf(PIECE_DETAIL[p])), region: regions.map((r) => (BARE_REGIONS.has(r) ? 0 : 1)) };
}
