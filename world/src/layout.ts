/**
 * Loader and validator for world/layout/plant.json (schema "plant/0.1").
 * Rules (docs/interfaces/world_scene.md §4, CLAUDE.md guardrail 2):
 *  - every number in the file is covered by a `src` on its own object or the nearest ancestor
 *    object, or by a sibling `<key>_src`;
 *  - a `src` is either "#key" (resolved in `provenance`) or an inline object with
 *    {source, locator} or {source: "estimate", reason};
 *  - footprints are [min, max] ranges; ids are unique; departments name an existing building.
 */

export interface Provenance {
  source: string;
  locator?: string;
  reason?: string;
  code?: string;
  confidence?: string;
}

export type SrcRef = string | Provenance;

export interface Footprint {
  X: [number, number];
  Y: [number, number];
}

export interface BuildingRec {
  id: string;
  name: string;
  footprint: Footprint;
  storeys: number;
  roof: string;
  lod: string;
  state?: string;
  src: SrcRef;
  [k: string]: unknown;
}

export interface DepartmentRec {
  id: string;
  name: string;
  building: string;
  footprint: Footprint;
  src: SrcRef;
}

export interface PlantLayout {
  schema: 'plant/0.1';
  frame: string;
  units: 'ft';
  provenance: Record<string, Provenance>;
  lots: { id: string; name: string; footprint: Footprint; src: SrcRef }[];
  buildings: BuildingRec[];
  departments: DepartmentRec[];
  structure: Record<string, any>;
  gaps: string[];
}

export interface ValidationResult {
  errors: string[];
  warnings: string[];
  /** numbers covered by an estimate vs by a cited source */
  counts: { sourced: number; estimate: number };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function resolveSrc(layout: Pick<PlantLayout, 'provenance'>, src: SrcRef): Provenance {
  if (typeof src === 'string') {
    if (!src.startsWith('#')) throw new Error(`src string must be a "#key" reference, got ${src}`);
    const p = layout.provenance?.[src.slice(1)];
    if (!p) throw new Error(`unresolved provenance reference ${src}`);
    return p;
  }
  return src;
}

function checkProvenance(p: unknown, where: string, errors: string[]): void {
  if (!isObj(p)) {
    errors.push(`${where}: provenance is not an object`);
    return;
  }
  if (typeof p.source !== 'string' || p.source.length === 0) {
    errors.push(`${where}: provenance without source`);
    return;
  }
  if (p.source === 'estimate') {
    if (typeof p.reason !== 'string' || p.reason.length < 10) errors.push(`${where}: estimate without a reason`);
  } else {
    // one source id, or several separated by ", " (as the scorer's layout attribution reads them)
    if (!/^S\d{3}(, S\d{3})*$/.test(p.source)) errors.push(`${where}: source "${p.source}" is not a source id (S###, or a list "S###, S###") or "estimate"`);
    if (typeof p.locator !== 'string' || p.locator.length === 0) errors.push(`${where}: sourced value without locator`);
  }
}

export function validatePlant(raw: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const counts = { sourced: 0, estimate: 0 };
  if (!isObj(raw)) return { errors: ['layout is not an object'], warnings, counts };
  const layout = raw as unknown as PlantLayout;
  if (layout.schema !== 'plant/0.1') errors.push(`schema must be plant/0.1, got ${String(layout.schema)}`);
  if (layout.units !== 'ft') errors.push('units must be ft (plant frame)');
  const prov = isObj(layout.provenance) ? layout.provenance : {};
  for (const [k, p] of Object.entries(prov)) checkProvenance(p, `provenance.${k}`, errors);

  const resolve = (s: unknown, where: string): Provenance | null => {
    if (typeof s === 'string') {
      if (!s.startsWith('#') || !prov[s.slice(1)]) {
        errors.push(`${where}: unresolved src ${s}`);
        return null;
      }
      return prov[s.slice(1)] as Provenance;
    }
    checkProvenance(s, where, errors);
    return isObj(s) ? (s as unknown as Provenance) : null;
  };

  // Walk every value; a number needs coverage by the nearest src.
  const walk = (node: unknown, path: string, inherited: Provenance | null, keySrc: Provenance | null): void => {
    if (typeof node === 'number') {
      const p = keySrc ?? inherited;
      if (!p) errors.push(`${path}: number without provenance`);
      else if (p.source === 'estimate') counts.estimate++;
      else counts.sourced++;
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((v, i) => walk(v, `${path}[${i}]`, inherited, keySrc));
      return;
    }
    if (!isObj(node)) return;
    let own = keySrc ?? inherited;
    if ('src' in node) own = resolve(node.src, `${path}.src`) ?? own;
    for (const [k, v] of Object.entries(node)) {
      if (k === 'src' || k.endsWith('_src') || k === 'provenance') continue;
      let ks: Provenance | null = null;
      const sib = node[`${k}_src`];
      if (sib !== undefined) ks = resolve(sib, `${path}.${k}_src`);
      walk(v, path ? `${path}.${k}` : k, own, ks);
    }
  };
  for (const [k, v] of Object.entries(layout)) {
    if (k === 'provenance') continue;
    walk(v, k, null, null);
  }

  // Footprints, ids, references.
  const ids = new Set<string>();
  const fpCheck = (fp: unknown, where: string) => {
    if (!isObj(fp)) return errors.push(`${where}: footprint missing`);
    for (const ax of ['X', 'Y'] as const) {
      const r = fp[ax];
      if (!Array.isArray(r) || r.length !== 2 || typeof r[0] !== 'number' || typeof r[1] !== 'number' || !(r[0] < r[1])) {
        errors.push(`${where}.${ax}: must be [min, max] with min < max`);
      }
    }
  };
  const idCheck = (id: unknown, where: string) => {
    if (typeof id !== 'string' || !/^[a-z0-9_]+(\.[A-Za-z0-9_]+)*$/.test(id)) errors.push(`${where}: bad id ${String(id)}`);
    else if (ids.has(id)) errors.push(`${where}: duplicate id ${id}`);
    else ids.add(id);
  };
  for (const [i, l] of (layout.lots ?? []).entries()) {
    idCheck(l.id, `lots[${i}]`);
    fpCheck(l.footprint, `lots[${i}]`);
  }
  const bmap = new Map<string, BuildingRec>();
  for (const [i, b] of (layout.buildings ?? []).entries()) {
    idCheck(b.id, `buildings[${i}]`);
    if (typeof b.id === 'string' && !b.id.startsWith('bldg.')) errors.push(`buildings[${i}]: id must start with bldg.`);
    fpCheck(b.footprint, `buildings[${i}]`);
    if (!('src' in b)) errors.push(`buildings[${i}]: no src`);
    bmap.set(b.id, b);
  }
  for (const [i, d] of (layout.departments ?? []).entries()) {
    idCheck(d.id, `departments[${i}]`);
    fpCheck(d.footprint, `departments[${i}]`);
    const b = bmap.get(d.building);
    if (!b) {
      errors.push(`departments[${i}]: unknown building ${d.building}`);
      continue;
    }
    if (!d.id.startsWith(`${d.building}.`)) errors.push(`departments[${i}]: id ${d.id} must start with ${d.building}.`);
    // Containment is a plausibility check only: scaled values carry ±5-10 ft.
    const tol = 15;
    const fp = d.footprint;
    if (
      fp.X[0] < b.footprint.X[0] - tol || fp.X[1] > b.footprint.X[1] + tol ||
      fp.Y[0] < b.footprint.Y[0] - tol || fp.Y[1] > b.footprint.Y[1] + tol
    ) {
      warnings.push(`departments[${i}] ${d.id} extends beyond ${d.building} by more than ${tol} ft`);
    }
  }
  return { errors, warnings, counts };
}

export function loadPlant(raw: unknown): PlantLayout {
  const r = validatePlant(raw);
  if (r.errors.length) throw new Error(`plant.json invalid:\n  ${r.errors.join('\n  ')}`);
  return raw as PlantLayout;
}

export function building(layout: PlantLayout, id: string): BuildingRec {
  const b = layout.buildings.find((x) => x.id === id);
  if (!b) throw new Error(`no building ${id}`);
  return b;
}
