// An in-process stand-in for a Web Worker: same host code, messages passed asynchronously and
// through structuredClone, as postMessage does. For Node tests and for a UI fallback without
// workers. It is NOT a browser and does not count as browser parity.

import { SimHost } from "./host";
import type { Request } from "./protocol";
import type { WorkerLike } from "./client";

export function loopbackWorker(): WorkerLike & { readonly host: SimHost } {
  const listeners: ((e: { data: unknown }) => void)[] = [];
  let alive = true;
  const deliver = (m: unknown) => {
    const data = structuredClone(m);
    setTimeout(() => {
      if (alive) for (const l of listeners.slice()) l({ data });
    }, 0);
  };
  const host = new SimHost(deliver);
  return {
    host,
    postMessage(m: unknown) {
      const data = structuredClone(m) as Request;
      setTimeout(() => {
        if (alive) host.handle(data);
      }, 0);
    },
    addEventListener(_type: "message", l: (e: { data: unknown }) => void) {
      listeners.push(l);
    },
    removeEventListener(_type: "message", l: (e: { data: unknown }) => void) {
      const k = listeners.indexOf(l);
      if (k >= 0) listeners.splice(k, 1);
    },
    terminate() {
      alive = false;
    },
  };
}
