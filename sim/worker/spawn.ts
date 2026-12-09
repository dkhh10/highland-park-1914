// Browser-only: starts the simulation worker. Kept in its own file so that Node code never
// imports it. Vite turns the `new Worker(new URL("./worker.ts", import.meta.url), ...)` form
// into a bundled worker chunk, in dev and in build.

import { SimClient, type WorkerLike } from "./client";

// Declared locally so this file type-checks without the DOM library; at run time it is the
// browser's Worker constructor.
declare const Worker: new (url: URL, options: { type: "module"; name?: string }) => WorkerLike;

export function spawnSimWorker(name = "sim"): SimClient {
  const w = new Worker(new URL("./worker.ts", import.meta.url), { type: "module", name });
  return new SimClient(w);
}
