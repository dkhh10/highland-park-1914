import { useState } from "preact/hooks";
import { S, live } from "../store";
import { ctx } from "../context";
import { SCENARIOS } from "../data/scenarios";

const IN_PER_MIN = 0.0254 / 60; // m/s per in/min (display conversion of the sim's speedMps)

function Ctl(props: { id: string; title: string; options: { value: string; label: string }[]; value: number; step?: number; min?: number; hint?: string; disabled?: boolean; onApply: (target: string, v: number) => void; children?: preact.ComponentChildren }) {
  const [target, setTarget] = useState<string>(props.options[0]?.value ?? "");
  const [val, setVal] = useState<string>("");
  const t = props.options.some((o) => o.value === target) ? target : props.options[0]?.value ?? "";
  return (
    <div class="ctl" data-testid={props.id}>
      <div class="ctl-title">{props.title}</div>
      <select data-testid={`${props.id}-target`} value={t} onChange={(e) => setTarget((e.target as HTMLSelectElement).value)} disabled={props.disabled}>
        {props.options.map((o) => (
          <option value={o.value}>{o.label}</option>
        ))}
      </select>
      <input
        data-testid={`${props.id}-value`}
        type="number"
        step={props.step ?? 1}
        min={props.min ?? 0}
        placeholder={String(props.value)}
        value={val}
        disabled={props.disabled}
        onInput={(e) => setVal((e.target as HTMLInputElement).value)}
      />
      <button data-testid={`${props.id}-apply`} disabled={props.disabled || !t} onClick={() => props.onApply(t, val === "" ? props.value : Number(val))}>
        apply
      </button>
      {props.hint && <div class="muted hint">{props.hint}</div>}
      {props.children}
    </div>
  );
}

export function WhatIfPanel() {
  const layout = live.layout.value;
  const view = live.view.value;
  const wi = S.whatIf.value;
  const sc = SCENARIOS[S.scenario.value.scenarioId];
  const [segLen, setSegLen] = useState("3");
  const [segId, setSegId] = useState("");
  if (!layout || !sc) return null;
  const a = ctx.actions;
  const stations = layout.stations.slice().sort((x, y) => (x.ordinal < 0 ? 1e9 : x.ordinal) - (y.ordinal < 0 ? 1e9 : y.ordinal));
  const stOpts = stations.map((s) => ({ value: s.id, label: `${s.ordinal >= 0 ? s.ordinal + 1 : "R"}: ${s.id}` }));
  const ops = stations.flatMap((s) => s.ops.map((o) => ({ value: o, label: o })));
  for (const t of layout.transports) if (t.pushOp) ops.push({ value: t.pushOp, label: `${t.pushOp} (push)` });
  const chains = layout.transports.filter((t) => t.kind === "paced_chain");
  const buffers = layout.buffers.map((b) => ({ value: b.id, label: `${b.id} (${b.kind})` }));
  const supplies = (sc.supply ?? []).map((s) => ({ value: s.id, label: s.id }));
  const sel = S.selection.value;
  const selStation = sel?.kind === "station" ? sel.id : null;
  const curWorkers = view?.stations.find((s) => s.id === (selStation ?? stations[0]?.id))?.target ?? 1;
  const chainSpeed = chains.length ? view?.transports.find((t) => t.id === chains[0].id)?.speedMps ?? chains[0].speedMps ?? 0 : 0;
  const bufCap = view?.buffers.find((b) => b.id === layout.buffers[0]?.id)?.capacity ?? 1;
  const fmtT = (ms: number) => `${(ms / 60000).toFixed(1)} min`;
  return (
    <section class="panel whatif" data-testid="whatif-panel" aria-label="What-if controls">
      <h2>What if…</h2>
      <Ctl key={`w-${selStation ?? ""}`} id="whatif-workers" title="Men at a station" options={selStation ? [stOpts.find((o) => o.value === selStation)!, ...stOpts.filter((o) => o.value !== selStation)] : stOpts} value={curWorkers} onApply={(t, v) => void a.setWorkers(t, Math.round(v))} />
      <Ctl id="whatif-optime" title="Operation time factor" options={ops} value={1.5} step={0.05} min={0.05} hint="multiplies the operation's time for operations started from now" onApply={(t, v) => void a.setOpTimeFactor(t, v)} />
      <Ctl
        id="whatif-speed"
        title="Chain speed (in/min)"
        options={chains.map((t) => ({ value: t.id, label: t.id }))}
        value={+(chainSpeed / IN_PER_MIN).toFixed(2)}
        step={1}
        disabled={chains.length === 0}
        hint={chains.length === 0 ? "This state's line is pushed by hand: it has no chain speed." : undefined}
        onApply={(t, v) => void a.setLineSpeed(t, v, "in/min")}
      />
      <Ctl id="whatif-buffer" title="Buffer capacity" options={buffers} value={bufCap} onApply={(t, v) => void a.setBufferCapacity(t, Math.round(v))} />
      <Ctl id="whatif-supply" title="Parts delivery: batch size (0 cuts supply)" options={supplies} value={10} disabled={supplies.length === 0} onApply={(t, v) => void a.setSupply(t, { batch: Math.round(v) })} />
      <div class="ctl" data-testid="whatif-add-segment">
        <div class="ctl-title">Conveyor segment</div>
        <input data-testid="whatif-add-segment-length" type="number" step={0.5} value={segLen} onInput={(e) => setSegLen((e.target as HTMLInputElement).value)} /> m
        <button data-testid="whatif-add-segment-apply" onClick={() => void a.addSegment({ transport: layout.transports[0]?.id, lengthM: Number(segLen), at: "end" })}>
          add
        </button>
      </div>
      <div class="ctl" data-testid="whatif-remove-segment">
        <input data-testid="whatif-remove-segment-id" placeholder="segment id" value={segId} onInput={(e) => setSegId((e.target as HTMLInputElement).value)} />
        <button data-testid="whatif-remove-segment-apply" onClick={() => void a.removeSegment(segId || `${layout.transports[0]?.id}.seg1`)}>
          remove
        </button>
      </div>
      {wi.lastError && (
        <div class="error" data-testid="whatif-error" role="alert">
          {wi.lastError}
        </div>
      )}
      <h3>Applied changes ({wi.commands.length})</h3>
      <ol class="cmds" data-testid="whatif-commands">
        {wi.commands.map((c) => {
          const { atMs, type, ...rest } = c;
          return (
            <li>
              <span class="muted">{fmtT(atMs)}</span> {type} {JSON.stringify(rest)}
            </li>
          );
        })}
      </ol>
      <button data-testid="whatif-undo" disabled={wi.commands.length === 0} onClick={() => void a.undoWhatIf()}>
        undo last
      </button>
      <button data-testid="whatif-clear" disabled={wi.commands.length === 0} onClick={() => void a.clearWhatIf()}>
        clear all
      </button>
    </section>
  );
}
