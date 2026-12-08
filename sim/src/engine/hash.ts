import { fnv1a } from "./prng";

/** 64-bit (two independent 32-bit FNV-1a lanes) hex hash of a JSON-serialisable value. */
export function hashValue(v: unknown): string {
  const s = JSON.stringify(v);
  const a = fnv1a(s, 0x811c9dc5);
  const b = fnv1a(s, 0x01234567);
  return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
}

/** Deep copy of a JSON-serialisable value. */
export function cloneJson<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}
