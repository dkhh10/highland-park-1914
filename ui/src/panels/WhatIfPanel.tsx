import { useState } from "preact/hooks";
import type { Layout, SegmentView } from "../../../sim/src/index";
import { S, live } from "../store";
import { ctx } from "../context";
import { SCENARIOS } from "../data/scenarios";
import { sliceWording } from "../kpidefs";

const IN_PER_MIN = 0.0254 / 60; // m/s per in/min (display conversion of the sim's speedMps)
/** Length units the sim accepts for addSegment (params_schema length units). */
const LENGTH_UNITS = ["ft", "in", "m"];

/** A new station id: transport prefix + ".new<k>", unused by the live layout and by any recorded command (removed ids stay reserved). */
export function newPositionId(layout: Layout, transport: string, k: number): string {
  const prefix = transport.replace(/\.[^.]+$/, "");
  const used = new Set<string>(layout.stations.map((s) => s.id));
  for (const c of S.whatIf.value.commands) if (c.type === "addSegment") for (const p of c.stations ?? []) used.add(p.id);
  let n = k;
  while (used.has(`${prefix}.new${n}`)) n++;
  return `${prefix}.new${n}`;
}

/** A new segment id "<transport>.seg<n>", unused by live segments and recorded commands. */
export function newSegmentId(layout: Layout, transport: string): string {
  const used = new Set<string>([...layout.segments.map((s) => s.id), ...(live.view.value?.segments ?? []).map((s) => s.id)]);
  for (const c of S.whatIf.value.commands) if (c.type === "addSegment" && c.id) used.add(c.id);
  let n = 1;
  while (used.has(`${transport}.seg${n}`)) n++;
  return `${transport}.seg${n}`;
}

/**
 * Conveyor segments (sim_api v0.4 §3a, CLAUDE.md capability 4): add a stretch of transport
 * (length on a chain, WIP places on a hand slide) after a position, optionally with a new work
 * position that takes over operations of an existing station; list the live segments with their
 * status (open, closing) and remove one. Every refusal is the sim's own message.
 */
function SegmentControls() {
  const layout = live.layout.value;
  const view = live.view.value;
  const sel = S.selection.value;
  const lines = (layout?.transports ?? []).filter((t) => t.kind === "paced_chain" || t.kind === "hand_slide");
  const [trId, setTrId] = useState("");
  const [after, setAfter] = useState<string | null>(null);
  const [len, setLen] = useState("3");
  const [unit, setUnit] = useState("ft");
  const [places, setPlaces] = useState("1");
  const [withPos, setWithPos] = useState(false);
  const [from, setFrom] = useState("");
  const [ops, setOps] = useState<string[]>([]);
  const [men, setMen] = useState("1");
  const [remId, setRemId] = useState("");
  const [take, setTake] = useState("");
  if (!layout || lines.length === 0) {
    return (
      <div class="ctl" data-testid="whatif-add-segment">
        <div class="ctl-title">Conveyor segments</div>
        <div class="muted hint">This line has no chain or slide: the sim has no segments for it.</div>
      </div>
    );
  }
  const tr = lines.find((t) => t.id === trId) ?? lines[0];
  const chain = tr.kind === "paced_chain";
  const order = tr.stations;
  const segs: SegmentView[] = (view?.segments ?? layout.segments).filter((s) => s.transport === tr.id);
  // "after": entry (null), a station, or (chain) an added segment's end.
  const afterOpts: { value: string; label: string }[] = [
    { value: "", label: "the entry" },
    ...order.map((s, i) => ({ value: s, label: `station ${i + 1}: ${s}` })),
    ...(chain ? segs.filter((s) => s.origin === "added").map((s) => ({ value: s.id, label: `added segment ${s.id}` })) : []),
  ];
  const defAfter = sel?.kind === "station" && order.includes(sel.id) ? sel.id : order[Math.floor(order.length / 2)] ?? "";
  const aft = after === null ? defAfter : after;
  const fromSt = from && order.includes(from) ? from : order.includes(aft) ? aft : order[0];
  const fromOps = layout.stations.find((s) => s.id === fromSt)?.ops ?? [];
  const takeOps = ops.filter((o) => fromOps.includes(o));
  const posOps = takeOps.length ? takeOps : fromOps.slice(-1);
  const closing = segs.find((s) => s.status === "closing");
  const submit = () => {
    // Always an explicit segment id (the sim's own pattern): the request is what gets recorded and replayed.
    const spec: Parameters<typeof ctx.actions.addSegment>[0] = { transport: tr.id, after: aft === "" ? null : aft, id: newSegmentId(layout, tr.id) };
    if (chain) {
      spec.length = Number(len);
      spec.unit = unit;
    } else if (Number(places) > 0) spec.places = Math.round(Number(places));
    if (withPos) spec.stations = [{ id: newPositionId(layout, tr.id, 1), ops: posOps, from: fromSt, workers: Math.max(0, Math.round(Number(men))) }];
    void ctx.actions.addSegment(spec);
  };
  const remove = (id: string, takeOver?: string) => void ctx.actions.removeSegment(id, takeOver || undefined);
  const others = (s: SegmentView) => order.filter((x) => !s.stations.includes(x));
  return (
    <>
      <div class="ctl seg" data-testid="whatif-add-segment">
        <div class="ctl-title">
          Conveyor segment: add a stretch {chain ? "of chain" : "to the slide"}
        </div>
        <label class="wide">
          line{" "}
          <select data-testid="whatif-add-segment-transport" value={tr.id} onChange={(e) => setTrId((e.target as HTMLSelectElement).value)}>
            {lines.map((t) => (
              <option value={t.id}>
                {t.id} ({t.kind})
              </option>
            ))}
          </select>
        </label>
        <label class="wide">
          after{" "}
          <select data-testid="whatif-add-segment-after" value={aft} onChange={(e) => setAfter((e.target as HTMLSelectElement).value)}>
            {afterOpts.map((o) => (
              <option value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
        {chain ? (
          <label class="wide">
            length{" "}
            <input data-testid="whatif-add-segment-length" type="number" min={0} step={0.5} value={len} onInput={(e) => setLen((e.target as HTMLInputElement).value)} />
            <select data-testid="whatif-add-segment-unit" value={unit} onChange={(e) => setUnit((e.target as HTMLSelectElement).value)}>
              {LENGTH_UNITS.map((u) => (
                <option value={u}>{u}</option>
              ))}
            </select>
          </label>
        ) : (
          <label class="wide">
            WIP places{" "}
            <input data-testid="whatif-add-segment-places" type="number" min={0} step={1} value={places} onInput={(e) => setPlaces((e.target as HTMLInputElement).value)} />
          </label>
        )}
        <label class="wide">
          <input data-testid="whatif-add-segment-position" type="checkbox" checked={withPos} onChange={(e) => setWithPos((e.target as HTMLInputElement).checked)} /> with a new work position
        </label>
        {withPos && (
          <div class="wide newpos">
            <label>
              taking over from{" "}
              <select data-testid="whatif-add-segment-from" value={fromSt} onChange={(e) => { setFrom((e.target as HTMLSelectElement).value); setOps([]); }}>
                {order.map((s) => (
                  <option value={s}>{s}</option>
                ))}
              </select>
            </label>
            <div class="muted hint">operations it takes over (whole operations; the line's work content is unchanged):</div>
            {fromOps.map((o) => (
              <label class="op">
                <input type="checkbox" data-testid="whatif-add-segment-op" value={o} checked={posOps.includes(o)} onChange={(e) => setOps((e.target as HTMLInputElement).checked ? [...posOps.filter((x) => x !== o), o] : posOps.filter((x) => x !== o))} /> {o}
              </label>
            ))}
            <label>
              men{" "}
              <input data-testid="whatif-add-segment-workers" type="number" min={0} step={1} value={men} onInput={(e) => setMen((e.target as HTMLInputElement).value)} />
            </label>
          </div>
        )}
        <button data-testid="whatif-add-segment-apply" class="wide" onClick={submit} title={closing ? `${closing.id} is closing: the sim allows one closing per line at a time` : undefined}>
          add segment
        </button>
      </div>
      <div class="ctl seg" data-testid="whatif-remove-segment">
        <div class="ctl-title">Segments of {tr.id} ({segs.length}){closing ? `: ${closing.id} closing since ${(Number(closing.closingT) / 60000).toFixed(1)} min` : ""}</div>
        <table class="segs wide" data-testid="whatif-segments">
          <tbody>
            {segs.map((s) => (
              <tr data-testid="whatif-segment-row" data-id={s.id} data-status={s.status} data-origin={s.origin} class={`${s.status} ${s.origin}`}>
                <td title={s.stations.join(", ")}>{s.id}</td>
                <td class="muted">{s.startM !== null && s.endM !== null ? `${s.startM.toFixed(1)}–${s.endM.toFixed(1)} m` : `${s.places ?? 0} pl.`}</td>
                <td class={`status ${s.status}`}>{s.status}</td>
                <td>
                  <button data-testid="whatif-segment-remove" data-id={s.id} disabled={s.status === "closing"} onClick={() => { setRemId(s.id); remove(s.id, s.origin === "original" && s.stations.length ? take || others(s)[0] : undefined); }} title={s.origin === "original" && s.stations.length ? "an original zone carries operations: a station of the same line takes them over" : "close and remove"}>
                    ×
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <input data-testid="whatif-remove-segment-id" placeholder="segment id" value={remId} onInput={(e) => setRemId((e.target as HTMLInputElement).value)} />
        <select data-testid="whatif-remove-segment-takeover" value={take} onChange={(e) => setTake((e.target as HTMLSelectElement).value)} title="station that takes over the operations of an original zone">
          <option value="">no take-over</option>
          {order.map((s) => (
            <option value={s}>{s}</option>
          ))}
        </select>
        <button data-testid="whatif-remove-segment-apply" disabled={!remId} onClick={() => remove(remId, take)}>
          remove
        </button>
        <div class="muted hint wide">A segment closes before it goes: the chain entry closes (empty slots pass) or the slide admits no new unit until the stretch is empty; then it is removed and the world redraws.</div>
      </div>
    </>
  );
}

type SupplyField = "batch" | "intervalS" | "reorderPoint" | "deliveryDelayS";
const SUPPLY_FIELDS: Record<string, { field: SupplyField; label: string; step: number }[]> = {
  periodic: [
    { field: "batch", label: "batch size (0 cuts supply)", step: 1 },
    { field: "intervalS", label: "interval (s)", step: 10 },
  ],
  removal: [
    { field: "intervalS", label: "removal interval (s)", step: 10 },
    { field: "batch", label: "units taken per round (0: never cleared)", step: 1 },
  ],
  reorder: [
    { field: "deliveryDelayS", label: "delivery delay (s)", step: 30 },
    { field: "reorderPoint", label: "reorder point", step: 1 },
    { field: "batch", label: "lot size (0 cuts supply)", step: 1 },
  ],
};

/**
 * Parts delivery (sim v0.5 supplies): flywheel deliveries (periodic), trough and tray
 * replenishment (reorder: lot, reorder point, delivery delay) and rack removal. The fields shown
 * follow the supply's kind; the sim refuses a field its kind does not take.
 */
function SupplyCtl(props: { supplies: { id: string; kind: string }[] }) {
  const [target, setTarget] = useState(props.supplies[0]?.id ?? "");
  const [field, setField] = useState<SupplyField | "">("");
  const [val, setVal] = useState("");
  const t = props.supplies.find((s) => s.id === target) ?? props.supplies[0];
  const fields = SUPPLY_FIELDS[t?.kind ?? "periodic"] ?? SUPPLY_FIELDS.periodic;
  const f = fields.find((x) => x.field === field) ?? fields[0];
  const apply = () => {
    if (!t || val === "") return;
    const v = Number(val);
    void ctx.actions.setSupply(t.id, { [f.field]: f.field === "batch" || f.field === "reorderPoint" ? Math.round(v) : v });
  };
  return (
    <div class="ctl" data-testid="whatif-supply">
      <div class="ctl-title">Parts delivery</div>
      <select data-testid="whatif-supply-target" value={t?.id ?? ""} disabled={!t} onChange={(e) => setTarget((e.target as HTMLSelectElement).value)}>
        {props.supplies.map((s) => (
          <option value={s.id}>
            {s.id} ({s.kind})
          </option>
        ))}
      </select>
      <select data-testid="whatif-supply-field" value={f.field} disabled={!t} onChange={(e) => setField((e.target as HTMLSelectElement).value as SupplyField)}>
        {fields.map((x) => (
          <option value={x.field}>{x.label}</option>
        ))}
      </select>
      <input data-testid="whatif-supply-value" type="number" min={0} step={f.step} value={val} disabled={!t} onInput={(e) => setVal((e.target as HTMLInputElement).value)} />
      <button data-testid="whatif-supply-apply" disabled={!t || val === ""} onClick={apply}>
        apply
      </button>
      {props.supplies.length === 0 && <div class="muted hint">This scenario has no parts supply.</div>}
    </div>
  );
}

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
  if (!layout || !sc) return null;
  const a = ctx.actions;
  const stations = layout.stations.slice().sort((x, y) => (x.ordinal < 0 ? 1e9 : x.ordinal) - (y.ordinal < 0 ? 1e9 : y.ordinal));
  const stOpts = stations.map((s) => ({ value: s.id, label: `${s.ordinal >= 0 ? s.ordinal + 1 : "R"}: ${s.id}` }));
  const ops = stations.flatMap((s) => s.ops.map((o) => ({ value: o, label: o })));
  for (const t of layout.transports) if (t.pushOp) ops.push({ value: t.pushOp, label: `${t.pushOp} (push)` });
  const chains = layout.transports.filter((t) => t.kind === "paced_chain");
  const buffers = layout.buffers.map((b) => ({ value: b.id, label: `${b.id} (${b.kind})` }));
  // Supply kind from the live view (BufferView.supply, sim v0.5), else the scenario file.
  const kindOf = new Map((view?.buffers ?? []).filter((b) => b.supply).map((b) => [b.supply!.id, b.supply!.kind as string]));
  const supplies = (sc.supply ?? []).map((s) => ({ id: s.id, kind: kindOf.get(s.id) ?? s.kind ?? "periodic" }));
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
      <Ctl id="whatif-buffer" title={sliceWording(S.scenario.value.slice).bufferTitle} options={buffers} value={bufCap} onApply={(t, v) => void a.setBufferCapacity(t, Math.round(v))} />
      <SupplyCtl supplies={supplies} />
      <SegmentControls />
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
