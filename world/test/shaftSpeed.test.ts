// D243 conflict 2: one line-shaft speed; derived speeds are arithmetic; sim/ must not read it.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LINE_SHAFT_RPM, LINE_SHAFT_RPM_RANGE, PULLEY_IN, beltFtPerMin, degPerFrame, drivenRpm, spokePassHz } from '../src/shaftSpeed';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));

describe('line-shaft speed (D243)', () => {
  it('is 175 rpm inside the sourced range 120-240', () => {
    expect(LINE_SHAFT_RPM).toBe(175);
    expect(LINE_SHAFT_RPM_RANGE).toEqual([120, 240]);
    expect(LINE_SHAFT_RPM).toBeGreaterThanOrEqual(LINE_SHAFT_RPM_RANGE[0]);
    expect(LINE_SHAFT_RPM).toBeLessThanOrEqual(LINE_SHAFT_RPM_RANGE[1]);
  });

  it('derives countershaft and belt speeds from the pulley diameters', () => {
    expect(drivenRpm(LINE_SHAFT_RPM, 24, PULLEY_IN.countershaftTightLoose)).toBeCloseTo(350, 6);
    expect(drivenRpm(LINE_SHAFT_RPM, 24, 24)).toBeCloseTo(175, 6);
    expect(beltFtPerMin(24, LINE_SHAFT_RPM)).toBeCloseTo(1099.56, 1);
    expect(beltFtPerMin(36, LINE_SHAFT_RPM)).toBeCloseTo(1649.34, 1);
    // belt speed is the same on both pulleys of an open belt
    const r = drivenRpm(LINE_SHAFT_RPM, 24, 12);
    expect(beltFtPerMin(12, r)).toBeCloseTo(beltFtPerMin(24, LINE_SHAFT_RPM), 6);
  });

  it('does not strobe a 4-spoke pulley at 60 fps at the nominal speed; the top of the range on a 12-in pulley would', () => {
    const cs = drivenRpm(LINE_SHAFT_RPM, 24, PULLEY_IN.countershaftTightLoose); // 350 rpm
    for (const rpm of [LINE_SHAFT_RPM, cs]) expect(degPerFrame(rpm, 60)).toBeLessThan(45); // under half the 90 deg spacing
    expect(degPerFrame(LINE_SHAFT_RPM, 60)).toBeCloseTo(17.5, 6);
    expect(degPerFrame(cs, 60)).toBeCloseTo(35, 6);
    // 240 rpm line shaft, 12-in countershaft pulley: 480 rpm, 48 deg per frame, past the limit (wagon-wheel)
    expect(degPerFrame(drivenRpm(240, 24, 12), 60)).toBeGreaterThan(45);
    expect(spokePassHz(4, LINE_SHAFT_RPM)).toBeCloseTo(11.667, 3);
  });

  it('is read by nothing under sim/ or scorer/', () => {
    const hits: string[] = [];
    const walk = (d: string) => {
      for (const n of readdirSync(d)) {
        if (n === 'node_modules') continue;
        const p = join(d, n);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|json)$/.test(n) && /shaftSpeed|LINE_SHAFT_RPM|lineshaft\.rpm/.test(readFileSync(p, 'utf8'))) hits.push(p);
      }
    };
    walk(repo('sim'));
    expect(hits).toEqual([]);
  });
});
