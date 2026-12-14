// The intermediate-file paths are defined twice (TypeScript and Python generators); they must agree
// and stay under build/ (outside the leakage scan, D017 item 5).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as P from '../tools/build_paths';

const py = readFileSync(fileURLToPath(new URL('../blender/build_paths.py', import.meta.url)), 'utf8');

describe('build paths (intermediates under build/)', () => {
  const names = ['RAW_ASSETS', 'ENV_INSTANCES', 'DRESSING_INSTANCES', 'ENV_TRIS', 'ENV_UV2_REPORT', 'BACKGROUND_BUILD', 'JOHNR_INSTANCES', 'JOHNR_BUILD', 'CHAR_BUILD', 'CHAR_GARMENT_CACHE', 'CHAR_TEX_BUILD', 'MAKEHUMAN_DIR'] as const;
  for (const n of names) {
    it(`${n} is the same in build_paths.ts and build_paths.py and lies under build/`, () => {
      const m = py.match(new RegExp(`^${n} = "([^"]+)"`, 'm'));
      expect(m?.[1], n).toBe(P[n]);
      expect(P[n].startsWith('build/'), n).toBe(true);
    });
  }
  it('MAKEHUMAN_LEGACY_DIR is the same in both (read in place, not under build/)', () => {
    expect(py.match(/^MAKEHUMAN_LEGACY_DIR = "([^"]+)"/m)?.[1]).toBe(P.MAKEHUMAN_LEGACY_DIR);
  });
  it('rawGlb maps an id to build/assets/<class>/<id>.glb', () => {
    expect(P.rawGlb('/r', 'env.shop.column')).toBe('/r/build/assets/env/env.shop.column.glb');
  });
});
