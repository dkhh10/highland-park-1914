// K2: the look the R111 near man gets (decodeWorker, as crowd.ts lookOf), and the linear values crowd.ts rowFor writes.
import variants from "../../../../../assets/char/char.worker.variants.json";
import { decodeWorker, coatRegions, coatTone, type VariantTables } from "../../../../../world/src/workerVariant";
import { clothingAlbedoMax } from "../../../../../world/src/lit/litConstants";
const V = variants as unknown as VariantTables;
const s2l = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
for (const id of process.argv.slice(2)) for (const st of ["B", "A"]) {
  const l = decodeWorker(id, V, st);
  const coat = coatRegions(l, V.outfits);
  const tone = coat.length ? coatTone(id) : 1;
  console.log(id, st, "body", l.body, "outfit", (l as any).outfit, "pieces", l.pieces.join(","), "coat", coat.join(","), "tone", tone.toFixed(3));
  for (const [k, hex] of Object.entries(l.colours)) {
    const rgb = [1, 3, 5].map((i) => s2l(parseInt(hex.slice(i, i + 2), 16) / 255));
    const lum = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
    console.log(`  ${k.padEnd(16)} ${hex} lin ${rgb.map((x) => x.toFixed(3)).join(" ")} lum ${lum.toFixed(3)} ortho ${(0.024 * rgb[1] + 0.976 * rgb[2]).toFixed(3)}${lum > clothingAlbedoMax() ? " CLAMPED" : ""}`);
  }
}
console.log("clothingAlbedoMax", clothingAlbedoMax());
