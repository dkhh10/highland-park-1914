// Unit conversion from the source units used in sim/params/*.json to SI.
// Dimensions: length m, time s, speed m/s, mass kg, count (dimensionless integer-like),
// ratio (dimensionless share or factor). Non-numeric units (date, enum, text) are rejected
// wherever a number is needed.

export type Dimension = "length" | "time" | "speed" | "mass" | "count" | "ratio";

const TABLE: Record<string, { dim: Dimension; factor: number }> = {
  // length
  in: { dim: "length", factor: 0.0254 },
  ft: { dim: "length", factor: 0.3048 },
  m: { dim: "length", factor: 1 },
  mm: { dim: "length", factor: 0.001 },
  // time
  ms: { dim: "time", factor: 0.001 },
  s: { dim: "time", factor: 1 },
  min: { dim: "time", factor: 60 },
  h: { dim: "time", factor: 3600 },
  // speed
  "in/min": { dim: "speed", factor: 0.0254 / 60 },
  "ft/min": { dim: "speed", factor: 0.3048 / 60 },
  "m/min": { dim: "speed", factor: 1 / 60 },
  "m/s": { dim: "speed", factor: 1 },
  // mass
  lb: { dim: "mass", factor: 0.45359237 },
  kg: { dim: "mass", factor: 1 },
  // counts
  men: { dim: "count", factor: 1 },
  workers: { dim: "count", factor: 1 },
  lines: { dim: "count", factor: 1 },
  locations: { dim: "count", factor: 1 },
  operations: { dim: "count", factor: 1 },
  shifts: { dim: "count", factor: 1 },
  units: { dim: "count", factor: 1 },
  pieces: { dim: "count", factor: 1 },
  count: { dim: "count", factor: 1 },
  presses: { dim: "count", factor: 1 },
  braces: { dim: "count", factor: 1 },
  stations: { dim: "count", factor: 1 },
  flywheels: { dim: "count", factor: 1 },
  // descriptive count units used verbatim in the magneto tables
  "flywheels between adjacent men": { dim: "count", factor: 1 },
  // a trough compartment counted in sets: one set = what one flywheel takes from it (magneto_stocks)
  "flywheel sets per compartment": { dim: "count", factor: 1 },
  // descriptive count unit used verbatim in the chassis tables (S001: motors per truck load)
  "motors/truck": { dim: "count", factor: 1 },
  // dimensionless ratios
  factor: { dim: "ratio", factor: 1 },
  share: { dim: "ratio", factor: 1 },
  ratio: { dim: "ratio", factor: 1 },
  "%": { dim: "ratio", factor: 0.01 },
};

export function unitInfo(unit: string): { dim: Dimension; factor: number } | undefined {
  return Object.prototype.hasOwnProperty.call(TABLE, unit) ? TABLE[unit] : undefined;
}

/** Converts a value in `unit` to SI for the expected dimension; throws a readable error. */
export function toSI(value: number, unit: string, expected: Dimension): number {
  const info = unitInfo(unit);
  if (!info) throw new Error(`unknown unit "${unit}" (expected a ${expected} unit)`);
  if (info.dim !== expected) throw new Error(`unit "${unit}" is a ${info.dim}, expected a ${expected}`);
  return value * info.factor;
}

export const KNOWN_UNITS = Object.keys(TABLE);
