// From which distance men are drawn with their second and third finest mesh, as a share of the distances that men/crowd.ts asks for (2.8 and 6.5 m).
// On a GPU that is busy with triangles this saves as much as a clearly coarser picture and does not show (facts_core.md, section 5).
// Only these two steps move: from the third on (14 m) hands no longer reach for the part and a pose holds for several pictures. The meshes of the
// cars stay as they are: with a little less of theirs the straps of the tank and the round of a tyre are gone.

import { LOD_DIST } from "../men/crowd";

const FULL = LOD_DIST.slice(0, 2);
export function setDetail(share: number): void { FULL.forEach((d, i) => { LOD_DIST[i] = d * share; }); }
