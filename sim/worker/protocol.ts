// Message protocol between the main thread and the simulation Web Worker (sim_api.md section 8).
// Types only. Every message is plain data (structured-clone safe). Requests carry an id; each
// request gets exactly one reply with the same id. Event batches are unsolicited and are always
// posted before the reply of the request during which they were emitted, so when a reply
// arrives the client has every event up to the reply's `now`.

import type { Command, KpiReport, Layout, ParamTable, SimEvent, Snapshot, ViewState } from "../src/index";

export const PROTOCOL = "simworker/0.1";

export interface EventOptions {
  /** Stream events to the client. Off by default (the sim emits them either way; see sim_api.md). */
  enabled: boolean;
  /** Only these event types (exact match); omitted = all types. */
  types?: string[];
  /** Post a batch when this many events are pending (default 1000); pending events are always flushed before a reply. */
  batchSize?: number;
}

export interface LoadRequest {
  op: "load";
  scenario: unknown;
  params: ParamTable[];
  seed: number;
  logRetainMs?: number;
  events?: EventOptions;
}

export type RequestBody =
  | LoadRequest
  | { op: "step"; untilMs: number; view?: boolean }
  | { op: "apply"; command: Command }
  | { op: "snapshot" }
  | { op: "restore"; snapshot: Snapshot }
  | { op: "kpis"; window?: { fromMs: number; toMs: number } }
  | { op: "stateHash" }
  | { op: "view" }
  | { op: "layout" }
  | { op: "events"; options: EventOptions }
  | { op: "dispose" };

export type Request = RequestBody & { id: number };

export interface Results {
  load: { protocol: string; scenario: string; shiftMs: number; now: number; hash: string; layout: Layout };
  step: { now: number; view?: ViewState };
  apply: { now: number };
  snapshot: { snapshot: Snapshot };
  restore: { now: number; hash: string };
  kpis: { report: KpiReport };
  stateHash: { now: number; hash: string };
  view: { view: ViewState };
  layout: { layout: Layout };
  events: { enabled: boolean };
  dispose: Record<string, never>;
}

export type Op = keyof Results;

export type Reply =
  | { kind: "reply"; id: number; op: Op; ok: true; result: Results[Op] }
  | { kind: "reply"; id: number; op: Op | null; ok: false; error: string };

export interface EventBatch {
  kind: "events";
  /** Events in emission order (ascending seq). */
  events: SimEvent[];
}

export type Outgoing = Reply | EventBatch;
