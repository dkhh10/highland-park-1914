// Cloth and leather looks per man. Colours are linear estimates inside the census tone shares
// (docs/showpiece/facts_men.md); fabric layers: 0 linen, 1 herringbone wool, 2 duck, 3 leather, 4 twill, 5 poplin.
import { MATS, type MatLook } from "./crowdMaterial";
const base: Record<string, MatLook> = {
  head: l([1, 1, 1], .5), arm: l([1, 1, 1], .5), eye: l([.10, .13, .15], .08),
  shirt: l([.50, .48, .43], .96, .06, .07, 0, .16, 2.2), trousers: l([.060, .055, .052], .97, .22, .04, 1, .20, 3.0), vest: l([.050, .046, .044], .97, .22, .04, 1, .20, 3.0), vestback: l([.05, .048, .046], .6, .25, .1, 0, .27, 2),
  apron: l([.30, .26, .19], .95, .08, .06, 2, .27, 1.2), web: l([.17, .15, .13], .9, .2, .1, 4, .12, 1.5), leather: l([.050, .032, .021], .46, .04, .03, 3, .34, 1.6), sole: l([.035, .028, .022], .85, 0, .02, 3, .34, .8),
  hair: l([.05, .03, .018], .55), metal: l([.21, .205, .19], .52), button: l([.05, .035, .025], .35), steel: l([.4, .39, .38], .35), lace: l([.02, .016, .013], .8), cap: l([.070, .064, .055], .97, .28, .05, 1, .14, 2.6), brow: l([.05, .03, .018], .5),
};
function l(colour: [number, number, number], rough: number, sheen = 0, wrap = 0, layer = -1, tile = .27, gain = 1): MatLook { return { colour, rough, sheen, wrap, layer, tile, gain }; }
/** Cloth takes its colour from the man (cast.ts), so the look itself is white. */
const DYED = ["shirt", "trousers", "vest", "apron", "web"];
/** Looks of a part: the common ones, then what the part itself says. */
export function looksFor(p: { looks: Record<string, Partial<MatLook>> }): MatLook[] { return MATS.map((n) => ({ ...base[n], ...(DYED.includes(n) ? { colour: [1, 1, 1] as [number, number, number] } : {}), ...(p.looks[n] ?? {}) })); }
