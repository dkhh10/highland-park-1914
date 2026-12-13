// Covered geometry of the near workers (crowd r15, Part B; D078 ruling 2). Plain data, no renderer
// imports (tested in Node).
//
// A worker glb carries every alternative garment in one mesh, one piece per triangle (TEXCOORD_1.y).
// The build (world/blender/char_cover.py) also writes a per-vertex mask `_COVER` (three.js attribute
// `_cover`): bit p set = piece p, when worn, hides this vertex in every tested pose, with a margin at
// every opening. A man's index keeps the triangles of the pieces he wears, minus those whose three
// vertices are all covered by one piece he wears (the AND of the three masks shares a bit with his
// piece mask). The choice is made once per outfit combination (piece mask) when the index is built;
// no shader change, the same draw call.

/** Triangles grouped by piece, with the AND of their vertices' cover masks (0 where none is shipped). */
export interface PieceSplit {
  byPiece: number[][];
  coverBy: number[][];
}

/**
 * Groups an index (triangle list) by piece. `pieceOf(v)` returns the piece id of vertex v; `coverOf(v)`
 * its cover mask, or null when the mesh carries none.
 */
export function splitByPiece(index: ArrayLike<number>, pieceOf: (v: number) => number, coverOf: ((v: number) => number) | null): PieceSplit {
  const byPiece: number[][] = [];
  const coverBy: number[][] = [];
  for (let t = 0; t + 2 < index.length; t += 3) {
    const a = index[t], b = index[t + 1], c = index[t + 2];
    const p = pieceOf(a);
    (byPiece[p] ??= []).push(a, b, c);
    (coverBy[p] ??= []).push(coverOf ? coverOf(a) & coverOf(b) & coverOf(c) : 0);
  }
  return { byPiece, coverBy };
}

/** The index a man with piece mask `mask` draws (worn pieces, covered triangles left out). */
export function wornIndex(split: PieceSplit, mask: number): number[] {
  const out: number[] = [];
  split.byPiece.forEach((tris, p) => {
    if (!tris || !((mask >>> p) & 1)) return;
    const cov = split.coverBy[p];
    for (let k = 0; k < tris.length / 3; k++) {
      if (cov[k] & mask) continue;
      out.push(tris[3 * k], tris[3 * k + 1], tris[3 * k + 2]);
    }
  });
  return out;
}
