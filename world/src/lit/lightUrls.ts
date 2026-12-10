// Platform-free part of the lightmap loader (lit.ts), so world/test can reach it without DOM types.

/**
 * URLs to try for a file of assets/light, best first: an AVIF twin (`<name>.avif` next to
 * `<name>.webp`) when one is shipped and AVIF is still allowed (`avifOk`: this browser has not
 * failed to decode one yet), then the file as named (WebP). Empty when neither is shipped.
 */
export function lightUrls(file: string, lookup: (f: string) => string | null, avifOk = true): string[] {
  const out: string[] = [];
  if (avifOk && /\.webp$/i.test(file)) {
    const a = lookup(file.replace(/\.webp$/i, ".avif"));
    if (a) out.push(a);
  }
  const w = lookup(file);
  if (w) out.push(w);
  return out;
}
