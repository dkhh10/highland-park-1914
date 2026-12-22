// Cloth and leather looks per man. Colours are linear estimates inside the census tone shares
// (docs/showpiece/facts_men.md); fabric layers: 0 linen, 1 herringbone wool, 2 duck, 3 leather, 4 twill, 5 poplin.
import { MATS, type MatLook } from "./manMaterial";
type L = Partial<MatLook> & { colour: [number, number, number] };
const base: Record<string, MatLook> = {
  head: l([1, 1, 1], .5), arm: l([1, 1, 1], .5), eye: l([.10, .13, .15], .08),
  shirt: l([.50, .48, .43], .92, .10, .22, 0, .27, 3.2), trousers: l([.060, .055, .052], .95, .55, .10, 1, .27, 2.4), vest: l([.055, .050, .048], .95, .6, .10, 1, .27, 2.4), vestback: l([.05, .048, .046], .6, .25, .1, 0, .27, 2),
  apron: l([.30, .26, .19], .93, .18, .14, 2, .27, 1.2), web: l([.17, .15, .13], .9, .2, .1, 4, .12, 1.5), leather: l([.050, .032, .021], .46, .04, .03, 3, .34, 1.6), sole: l([.035, .028, .022], .85, 0, .02, 3, .34, .8),
  hair: l([.05, .03, .018], .42), metal: l([.55, .53, .49], .34), button: l([.05, .035, .025], .35), steel: l([.4, .39, .38], .35), lace: l([.02, .016, .013], .8), cap: l([.075, .068, .058], .95, .6, .10, 1, .27, 2.6), brow: l([.05, .03, .018], .5),
};
function l(colour: [number, number, number], rough: number, sheen = 0, wrap = 0, layer = -1, tile = .27, gain = 1): MatLook { return { colour, rough, sheen, wrap, layer, tile, gain }; }
const own: Record<string, Record<string, L>> = {
  A: { hair: { colour: [.075, .042, .022] }, brow: { colour: [.055, .032, .018] }, eye: { colour: [.11, .15, .17] }, web: { colour: [.12, .085, .055] }, shirt: { colour: [.46, .45, .42] } },
  B: { hair: { colour: [.24, .22, .195] }, brow: { colour: [.20, .175, .15] }, eye: { colour: [.09, .12, .10] }, shirt: { colour: [.19, .215, .25] }, trousers: { colour: [.085, .072, .058] }, cap: { colour: [.045, .043, .042] } },
  C: { hair: { colour: [.022, .016, .012] }, brow: { colour: [.020, .015, .012] }, eye: { colour: [.055, .034, .018] }, shirt: { colour: [.36, .33, .28] }, trousers: { colour: [.045, .043, .044] } },
};
export function looksFor(m: string): MatLook[] { return MATS.map((n) => ({ ...base[n], ...(own[m]?.[n] ?? {}) })); }
