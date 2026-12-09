// The browser-parity plan: one fixed sequence of steps, commands, hash checkpoints, a KPI
// report, an event-stream digest and a snapshot/restore replay. The SAME function runs in
// Node against the sim directly and in the browser against the Web Worker (through the typed
// client), so the two outputs can be compared field by field. No Node or DOM API here: this
// file is bundled into the browser page.

import { fnv1a, type Command, type ParamTable, type SimEvent, type Snapshot } from "../../sim/src/index";

export interface ParityInput {
  scenario: unknown;
  params: ParamTable[];
  seed: number;
  /** Times (ms, ascending) at which the state hash is recorded. */
  checkpoints: number[];
  /** Commands applied at the given times (each time is also a checkpoint). */
  commands: { atMs: number; command: Command }[];
  /** KPI window compared at the end. */
  window: { fromMs: number; toMs: number };
  /** Checkpoint time at which a snapshot is taken and later restored and replayed to the end. */
  snapshotAtMs: number;
}

export interface ParityOutput {
  hashes: { t: number; hash: string }[];
  kpisJson: string;
  events: { count: number; digest: string };
  /** Hash after restoring the snapshot and replaying to the last checkpoint (must equal the last hash). */
  replayHash: string;
  /** Wall-clock run time is deliberately not recorded here (not deterministic). */
}

/** What the plan needs from a sim, whichever side of the port it runs on. */
export interface ParityDriver {
  load(input: ParityInput, onEvent: (e: SimEvent) => void): Promise<void>;
  step(untilMs: number): Promise<void>;
  apply(c: Command): Promise<void>;
  hash(): Promise<string>;
  kpisJson(w: { fromMs: number; toMs: number }): Promise<string>;
  snapshot(): Promise<Snapshot>;
  /** Stops delivering events to onEvent (before the replay). */
  stopEvents(): Promise<void>;
  restore(s: Snapshot): Promise<void>;
}

class Digest {
  count = 0;
  private a = 0x811c9dc5;
  private b = 0x01234567;
  add(e: SimEvent): void {
    const s = JSON.stringify(e);
    this.a = fnv1a(s, this.a);
    this.b = fnv1a(s, this.b);
    this.count++;
  }
  hex(): string {
    return this.a.toString(16).padStart(8, "0") + this.b.toString(16).padStart(8, "0");
  }
}

export async function runParityPlan(d: ParityDriver, input: ParityInput): Promise<ParityOutput> {
  const digest = new Digest();
  await d.load(input, (e) => digest.add(e));
  const times = [...new Set([...input.checkpoints, ...input.commands.map((c) => c.atMs), input.snapshotAtMs])].sort((x, y) => x - y);
  const hashes: { t: number; hash: string }[] = [];
  let snap: Snapshot | null = null;
  for (const t of times) {
    await d.step(t);
    for (const c of input.commands) if (c.atMs === t) await d.apply(c.command);
    hashes.push({ t, hash: await d.hash() });
    if (t === input.snapshotAtMs) snap = await d.snapshot();
  }
  const kpisJson = await d.kpisJson(input.window);
  const events = { count: digest.count, digest: digest.hex() };
  await d.stopEvents();
  let replayHash = "no snapshot";
  if (snap) {
    await d.restore(snap);
    // commands after the snapshot are part of the determinism input: replay them too
    for (const t of times.filter((x) => x > input.snapshotAtMs)) {
      await d.step(t);
      for (const c of input.commands) if (c.atMs === t) await d.apply(c.command);
    }
    replayHash = await d.hash();
  }
  return { hashes, kpisJson, events, replayHash };
}

export interface ParityComparison {
  ok: boolean;
  checkpoints: { t: number; node: string; browser: string | null; equal: boolean }[];
  kpisEqual: boolean;
  eventsEqual: boolean;
  replayEqual: boolean;
  problems: string[];
}

/** Field-by-field comparison of the Node and browser outputs of the same plan. */
export function compareParity(node: ParityOutput, browser: ParityOutput): ParityComparison {
  const problems: string[] = [];
  const checkpoints = node.hashes.map((h, i) => {
    const b = browser.hashes[i];
    const equal = !!b && b.t === h.t && b.hash === h.hash;
    if (!equal) problems.push(`t = ${h.t} ms: Node hash ${h.hash}, browser ${b ? `${b.hash} (t = ${b.t})` : "missing"}`);
    return { t: h.t, node: h.hash, browser: b ? b.hash : null, equal };
  });
  if (browser.hashes.length !== node.hashes.length) problems.push(`checkpoint count: Node ${node.hashes.length}, browser ${browser.hashes.length}`);
  const kpisEqual = node.kpisJson === browser.kpisJson;
  if (!kpisEqual) problems.push("final KPI reports differ");
  const eventsEqual = node.events.count === browser.events.count && node.events.digest === browser.events.digest;
  if (!eventsEqual) problems.push(`event streams differ: Node ${node.events.count} events (${node.events.digest}), browser ${browser.events.count} (${browser.events.digest})`);
  const last = node.hashes[node.hashes.length - 1]?.hash;
  const replayEqual = browser.replayHash === last && node.replayHash === last;
  if (!replayEqual) problems.push(`snapshot/restore replay: browser ends at ${browser.replayHash}, Node at ${node.replayHash}, uninterrupted run at ${last}`);
  return { ok: problems.length === 0, checkpoints, kpisEqual, eventsEqual, replayEqual, problems };
}
