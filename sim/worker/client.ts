// Typed main-thread client of the simulation worker (sim_api.md section 8). Works with a real
// Web Worker (spawn.ts) or with any object of the same shape (loopback.ts for Node tests).
// One request in flight or many: replies are matched by id; event batches are delivered to
// the listeners in order, always before the reply of the request that produced them.

import type { Command, KpiReport, Layout, ParamTable, SimEvent, Snapshot, ViewState } from "../src/index";
import type { EventOptions, Op, Outgoing, Reply, RequestBody, Results } from "./protocol";

export interface WorkerLike {
  postMessage(m: unknown): void;
  addEventListener(type: "message", listener: (e: { data: unknown }) => void): void;
  removeEventListener?(type: "message", listener: (e: { data: unknown }) => void): void;
  terminate?(): void;
}

export class SimWorkerError extends Error {
  constructor(public readonly op: string | null, message: string) {
    super(message);
    this.name = "SimWorkerError";
  }
}

export class SimClient {
  private nextId = 1;
  private waiting: Record<string, { resolve: (r: unknown) => void; reject: (e: Error) => void }> = {};
  private listeners: ((events: SimEvent[]) => void)[] = [];
  private readonly onMessage = (e: { data: unknown }) => this.receive(e.data as Outgoing);

  constructor(private readonly worker: WorkerLike) {
    worker.addEventListener("message", this.onMessage);
  }

  /** Loads a scenario with its parameter tables (the same JSON the scorer reads) and a seed. */
  load(scenario: unknown, params: ParamTable[], seed: number, opts: { logRetainMs?: number; events?: EventOptions } = {}): Promise<Results["load"]> {
    return this.call({ op: "load", scenario, params, seed, ...opts });
  }
  /** Advances simulated time to untilMs; with view, returns the entity view at the new time. */
  step(untilMs: number, opts: { view?: boolean } = {}): Promise<Results["step"]> {
    return this.call({ op: "step", untilMs, ...opts });
  }
  apply(command: Command): Promise<Results["apply"]> {
    return this.call({ op: "apply", command });
  }
  async snapshot(): Promise<Snapshot> {
    return (await this.call({ op: "snapshot" })).snapshot;
  }
  restore(snapshot: Snapshot): Promise<Results["restore"]> {
    return this.call({ op: "restore", snapshot });
  }
  async kpis(window?: { fromMs: number; toMs: number }): Promise<KpiReport> {
    return (await this.call({ op: "kpis", window })).report;
  }
  stateHash(): Promise<Results["stateHash"]> {
    return this.call({ op: "stateHash" });
  }
  async view(): Promise<ViewState> {
    return (await this.call({ op: "view" })).view;
  }
  async layout(): Promise<Layout> {
    return (await this.call({ op: "layout" })).layout;
  }
  /** Turns the event stream on or off (and sets the type filter and batch size). */
  setEvents(options: EventOptions): Promise<Results["events"]> {
    return this.call({ op: "events", options });
  }
  /** Receives event batches; returns an unsubscribe function. */
  onEvents(listener: (events: SimEvent[]) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }
  dispose(): Promise<Results["dispose"]> {
    return this.call({ op: "dispose" });
  }
  /** Stops the worker; pending requests are rejected. */
  terminate(): void {
    this.worker.removeEventListener?.("message", this.onMessage);
    this.worker.terminate?.();
    for (const k of Object.keys(this.waiting)) this.waiting[k].reject(new SimWorkerError(null, "worker terminated"));
    this.waiting = {};
  }

  private call<B extends RequestBody>(body: B): Promise<Results[B["op"]]> {
    const id = this.nextId++;
    return new Promise<Results[B["op"]]>((resolve, reject) => {
      this.waiting[String(id)] = { resolve: resolve as (r: unknown) => void, reject };
      this.worker.postMessage({ ...body, id });
    });
  }

  private receive(m: Outgoing): void {
    if (m.kind === "events") {
      for (const l of this.listeners) l(m.events);
      return;
    }
    const r = m as Reply;
    const w = this.waiting[String(r.id)];
    if (!w) return;
    delete this.waiting[String(r.id)];
    if (r.ok) w.resolve(r.result);
    else w.reject(new SimWorkerError(r.op as Op | null, r.error));
  }
}
