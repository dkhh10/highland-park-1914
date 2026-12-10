// AVIF lightmaps with WebP fallback (lit.ts lightUrls): the AVIF twin first when shipped, the
// named WebP always; no AVIF shipped -> the WebP alone, as before.
import { describe, expect, it } from 'vitest';
import { lightUrls } from '../src/lit/lightUrls';

const shipped = (files: string[]) => (f: string) => (files.includes(f) ? `/u/${f}` : null);

describe('lightUrls', () => {
  it('lists the AVIF twin before the WebP when both are shipped', () => {
    expect(lightUrls('assets/light/a.lm.webp', shipped(['assets/light/a.lm.webp', 'assets/light/a.lm.avif']))).toEqual(['/u/assets/light/a.lm.avif', '/u/assets/light/a.lm.webp']);
  });
  it('gives the WebP alone when no AVIF is shipped', () => {
    expect(lightUrls('assets/light/a.lm.webp', shipped(['assets/light/a.lm.webp']))).toEqual(['/u/assets/light/a.lm.webp']);
  });
  it('gives nothing when the file is not shipped', () => {
    expect(lightUrls('assets/light/missing.webp', shipped([]))).toEqual([]);
  });
});
