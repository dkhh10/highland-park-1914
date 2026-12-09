// Browser side of the parity subtest: runs the shared plan against the real simulation Web
// Worker (bundled by Vite from sim/worker/worker.ts) through the typed client the frontend uses.
// Exposes runParity() on the page for Playwright.

import type { SimEvent } from "../../sim/src/index";
import { spawnSimWorker } from "../../sim/worker/spawn";
import { runParityPlan, type ParityDriver, type ParityInput, type ParityOutput } from "../lib/parity_plan";

interface PageGlobals {
  runParity?: (input: ParityInput) => Promise<ParityOutput & { userAgent: string }>;
  parityReady?: boolean;
  navigator?: { userAgent: string };
}

function workerDriver(): ParityDriver & { close(): void } {
  const c = spawnSimWorker("parity");
  let listener: ((e: SimEvent) => void) | null = null;
  c.onEvents((evs) => {
    if (listener) for (const e of evs) listener(e);
  });
  return {
    async load(input, onEvent) {
      listener = onEvent;
      await c.load(input.scenario, input.params, input.seed, { events: { enabled: true } });
    },
    async step(t) {
      await c.step(t);
    },
    async apply(cmd) {
      await c.apply(cmd);
    },
    async hash() {
      return (await c.stateHash()).hash;
    },
    async kpisJson(w) {
      return JSON.stringify(await c.kpis(w));
    },
    snapshot: () => c.snapshot(),
    async stopEvents() {
      await c.setEvents({ enabled: false });
      listener = null;
    },
    async restore(s) {
      await c.restore(s);
    },
    close() {
      c.terminate();
    },
  };
}

const g = globalThis as unknown as PageGlobals;
g.runParity = async (input) => {
  const d = workerDriver();
  try {
    const out = await runParityPlan(d, input);
    return { ...out, userAgent: g.navigator?.userAgent ?? "unknown" };
  } finally {
    d.close();
  }
};
g.parityReady = true;
