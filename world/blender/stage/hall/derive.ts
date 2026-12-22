/**
 * Writes build/hall/derived.json: the John R room as johnRDerived() gives it (one truth for the
 * column grid, walls, door D, shafts and line axes), extended to the whole ground storey the
 * showpiece hall shows. Run: npx tsx world/blender/stage/hall/derive.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPlant } from '../../../src/layout';
import { dayOfYear, sunDirectionWorld, sunPosition } from '../../../src/lighting/sun';
import { johnRDerived, type ParamTable } from '../../../src/johnR';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const read = (p: string) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const raw = read('world/layout/plant.json');
const tables: ParamTable[] = [read('sim/params/chassis_B.json')];
const d = johnRDerived(loadPlant(raw), tables);
const st = raw.structure['bldg.johnR'];
const fa = st.finalAssembly;
const sun = (date: string) => {
  const p = sunPosition({ dayOfYear: dayOfYear(date), solarHour: 8.5 });
  return { date, solarHour: 8.5, ...p, directionWorld: sunDirectionWorld(p) };
};
const out = {
  sun: { '1913': sun('1913-09-15'), '1914': sun('1914-04-15') },
  ...d,
  sash: { w: fa.eastWall.pierWidth.sashWidth.ft, h: fa.eastWall.pierWidth.sashHeight.ft, sill: fa.eastWall.pierWidth.sill.ft, cols: 15, rows: 5 },
  ventShare: fa.eastWall.ventShare.value,
  dado: { column: fa.column.darkBand.ft, wall: fa.eastWall.dado.ft },
  column: {
    shaft: fa.column.shaft.in / 12, chamfer: fa.column.shaft.chamfer.in / 12,
    flareBottom: fa.column.capital.flareBottom.ft, blockBottom: fa.column.capital.blockBottom.ft, blockWidth: fa.column.capital.blockWidth.ft,
  },
  pits: fa.pits, platforms: fa.platforms, chuteOpenings: fa.chuteOpenings, planBoxes: fa.ends.planBoxes ?? null,
  buildings: raw.buildings.filter((b: { footprint?: { X: number[] } }) => b.footprint && b.footprint.X[1] > 800),
};
mkdirSync(join(root, 'build/hall'), { recursive: true });
writeFileSync(join(root, 'build/hall/derived.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ sun: out.sun, n: { ...out, buildings: out.buildings.length, facadeY: `${d.facadeY[0]}..${d.facadeY.at(-1)} (${d.facadeY.length})`, rowsY: d.rowsY.length }.rowsY }, null, 1));
