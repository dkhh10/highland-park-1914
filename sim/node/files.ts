// Node-only helpers to read scenarios and parameter tables from disk. Kept outside sim/src
// so the core stays free of Node APIs; the Web Worker host will fetch the same JSON instead.

import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { ParamTable } from "../src/load/params";

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const SCENARIO_DIR = join(REPO_ROOT, "sim", "scenarios");
export const PARAM_DIR = join(REPO_ROOT, "sim", "params");

export interface ScenarioFiles {
  id: string;
  scenario: unknown;
  tables: ParamTable[];
  /** Problems reading files (missing table, bad JSON); the loader adds its own. */
  fileErrors: string[];
}

export function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}

export function readParamTable(dir: string, file: string): ParamTable {
  const t = readJson(join(dir, file)) as ParamTable;
  t.file = file;
  return t;
}

export function loadScenarioFiles(id: string, scenarioDir = SCENARIO_DIR, paramDir = PARAM_DIR): ScenarioFiles {
  const fileErrors: string[] = [];
  const path = join(scenarioDir, `${id}.json`);
  if (!existsSync(path)) return { id, scenario: null, tables: [], fileErrors: [`scenario file ${path} does not exist`] };
  let scenario: unknown;
  try {
    scenario = readJson(path);
  } catch (e) {
    return { id, scenario: null, tables: [], fileErrors: [`scenario file ${path}: ${(e as Error).message}`] };
  }
  const tables: ParamTable[] = [];
  const names = (scenario as { paramTables?: unknown }).paramTables;
  if (Array.isArray(names)) {
    for (const n of names) {
      if (typeof n !== "string") continue;
      try {
        tables.push(readParamTable(paramDir, n));
      } catch (e) {
        fileErrors.push(`parameter table ${n}: ${(e as Error).message}`);
      }
    }
  }
  return { id, scenario, tables, fileErrors };
}

export function listScenarioIds(scenarioDir = SCENARIO_DIR): string[] {
  if (!existsSync(scenarioDir)) return [];
  return readdirSync(scenarioDir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -5))
    .sort();
}

export function listParamTables(paramDir = PARAM_DIR): ParamTable[] {
  return readdirSync(paramDir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => readParamTable(paramDir, f));
}
