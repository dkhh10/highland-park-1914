// Platform-free request handler of the simulation worker. The Web Worker entry (worker.ts)
// forwards messages to it; Node tests drive it directly or through loopback.ts. It calls the
// same sim/src code as the headless scorer and adds no state of its own to the simulation:
// event batching depends only on event counts and request boundaries, never on wall time.

import { createSim, type Sim, type SimEvent } from "../src/index";
import { PROTOCOL, type EventOptions, type Op, type Outgoing, type Request, type Results } from "./protocol";

const DEFAULT_BATCH = 1000;

export class SimHost {
  private sim: Sim | null = null;
  private off: (() => void) | null = null;
  private pending: SimEvent[] = [];
  private opts: EventOptions = { enabled: false };

  constructor(private readonly post: (m: Outgoing) => void) {}

  handle(req: Request): void {
    const op = (req && typeof req === "object" ? req.op : null) as Op | null;
    const id = req && typeof req === "object" && typeof req.id === "number" ? req.id : -1;
    try {
      const result = this.run(req);
      this.flush();
      this.post({ kind: "reply", id, op: op as Op, ok: true, result });
    } catch (e) {
      this.flush();
      this.post({ kind: "reply", id, op, ok: false, error: e instanceof Error ? e.message : String(e) });
    }
  }

  private need(): Sim {
    if (!this.sim) throw new Error("no scenario loaded (send op \"load\" first)");
    return this.sim;
  }

  private run(req: Request): Results[Op] {
    switch (req.op) {
      case "load": {
        this.detach();
        this.sim = null;
        this.pending = [];
        const sim = createSim(req.scenario, req.params, { seed: req.seed, logRetainMs: req.logRetainMs });
        this.sim = sim;
        this.setEvents(req.events ?? { enabled: false });
        const layout = sim.layout();
        const r: Results["load"] = { protocol: PROTOCOL, scenario: layout.scenario, shiftMs: sim.shiftMs, now: sim.now, hash: sim.stateHash(), layout };
        return r;
      }
      case "step": {
        const sim = this.need();
        sim.step(req.untilMs);
        const r: Results["step"] = req.view ? { now: sim.now, view: sim.view() } : { now: sim.now };
        return r;
      }
      case "apply": {
        const sim = this.need();
        sim.apply(req.command);
        return { now: sim.now };
      }
      case "snapshot":
        return { snapshot: this.need().snapshot() };
      case "restore": {
        const sim = this.need();
        sim.restore(req.snapshot);
        return { now: sim.now, hash: sim.stateHash() };
      }
      case "kpis":
        return { report: this.need().kpis(req.window) };
      case "stateHash": {
        const sim = this.need();
        return { now: sim.now, hash: sim.stateHash() };
      }
      case "view":
        return { view: this.need().view() };
      case "layout":
        return { layout: this.need().layout() };
      case "events":
        this.need();
        this.setEvents(req.options);
        return { enabled: this.opts.enabled };
      case "dispose":
        this.detach();
        this.sim = null;
        this.pending = [];
        return {};
      default:
        throw new Error(`unknown op ${JSON.stringify((req as { op?: unknown }).op)}`);
    }
  }

  private setEvents(o: EventOptions): void {
    if (o.batchSize !== undefined && !(Number.isInteger(o.batchSize) && o.batchSize > 0)) throw new Error("events.batchSize must be a positive integer");
    this.flush();
    this.detach();
    this.opts = { enabled: !!o.enabled, types: o.types ? o.types.slice() : undefined, batchSize: o.batchSize };
    if (!this.opts.enabled || !this.sim) return;
    const types = this.opts.types;
    const size = this.opts.batchSize ?? DEFAULT_BATCH;
    this.off = this.sim.on((e) => {
      if (types && !types.includes(e.type)) return;
      this.pending.push(e);
      if (this.pending.length >= size) this.flush();
    });
  }

  private detach(): void {
    if (this.off) this.off();
    this.off = null;
  }

  private flush(): void {
    if (this.pending.length === 0) return;
    const events = this.pending;
    this.pending = [];
    this.post({ kind: "events", events });
  }
}
