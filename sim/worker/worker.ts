// Web Worker entry of the simulation. Bundled by Vite (spawn.ts uses the
// `new Worker(new URL(...), {type: "module"})` form that Vite recognises). All logic is in
// host.ts so that Node runs exactly the same code; this file only wires the worker's message
// port to it.

import { SimHost } from "./host";
import type { Request } from "./protocol";

interface WorkerScope {
  onmessage: ((e: { data: unknown }) => void) | null;
  postMessage(m: unknown): void;
}

const scope = globalThis as unknown as WorkerScope;
const host = new SimHost((m) => scope.postMessage(m));
scope.onmessage = (e) => host.handle(e.data as Request);
