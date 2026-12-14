import { S, live } from "../store";
import { ctx } from "../context";
import { KPI_DEFS, UTILISATION_DEF, bottleneckLabel, fmt, kpiDefinition, longWindowLabel, measuringLeftMs, mmss, sliceWording } from "../kpidefs";
import { heatCss } from "./heat";

export function KpiPanel() {
  const k = S.kpi.value;
  const r = k.report;
  const w = k.window;
  const heat = S.overlays.value.heatmap;
  const metric = heat === "off" ? "utilisation" : heat;
  const sel = S.selection.value;
  const slice = S.scenario.value.slice;
  const layout = live.layout.value;
  const src = w ?? r;
  // Live stations in line order (layout/0.2), then stations the report still lists as removed
  // with their segment (StationKpi.active false: their worker-minutes count, sim_api v0.4).
  const live0 = layout ? layout.stations.filter((s) => s.ordinal >= 0).sort((a, b) => a.ordinal - b.ordinal).map((s) => ({ id: s.id, label: String(s.ordinal + 1), active: true })) : [];
  const removed = (src?.stations ?? []).filter((s) => !s.active && !live0.some((x) => x.id === s.id)).map((s) => ({ id: s.id, label: "×", active: false }));
  const order = [...live0, ...removed];
  const origin = S.time.value.start.originMs;
  const simMs = S.time.value.simMs;
  // A column shows figures once its window holds a minute of simulated time (MIN_SHOWN_WINDOW_MS);
  // before that it says "measuring…" and how long, instead of n/a (after load, reset, state switch).
  const wLeft = measuringLeftMs(w, Math.max(0, simMs - k.windowMin * 60000), simMs);
  const rLeft = measuringLeftMs(r, origin, simMs);
  const wShow = !!w && wLeft === 0;
  const rShow = !!r && rLeft === 0;
  const wLabel = w && w.windowMs[0] < origin ? `last ${k.windowMin} min (with warm-up)` : `last ${k.windowMin} min`;
  const measuring = (left: number) => `measuring… ${mmss(left)}`;
  const hist = k.history;
  const maxH = Math.max(1, ...hist.map((h) => h.perHour));
  return (
    <section class="panel kpi" data-testid="kpi-panel" aria-label="Key performance indicators">
      <h2>
        KPIs <span class="muted">simulated, {r ?? w ? `t = ${(((r ?? w)!.windowMs[1]) / 60000).toFixed(1)} min` : `measuring, first figures in ${mmss(Math.max(wLeft, 0))} simulated`}</span>
      </h2>
      <table>
        <thead>
          <tr>
            <th></th>
            <th data-testid="kpi-window-head" data-measuring={wShow ? "" : String(wLeft)} title={`Rolling window of the last ${k.windowMin} simulated minutes; while the run is less than ${k.windowMin} min past its origin it reaches back into the warm-up shift (the same run, same seed)`}>{wLabel}</th>
            <th data-testid="kpi-total-head" data-measuring={rShow ? "" : String(rLeft)} title={`Window from ${origin > 0 ? "the end of the warm-up shift (excluded, as in the scorer; D006, D021)" : "t = 0"} to now; on long runs the sim keeps the last 3 h of KPI history (logRetainMs), and the column covers that. Figures show once the window holds one simulated minute.`}>
              {longWindowLabel(r, origin)}
              {!rShow && <span class="muted measuring"> (first figures in {mmss(rLeft)} simulated)</span>}
            </th>
          </tr>
        </thead>
        <tbody>
          {KPI_DEFS.map((d) => {
            const wv = w ? d.value(w) : null;
            const rv = r ? d.value(r) : null;
            return (
              <tr data-testid={`kpi-${d.key}`} data-window={wv === null ? "" : String(wv)} data-total={rv === null ? "" : String(rv)} title={kpiDefinition(d, slice)}>
                <th>
                  <span class="def" tabIndex={0} aria-label={`${d.label}: ${kpiDefinition(d, slice)}`}>
                    {d.label}
                    <span class="tip" role="tooltip">{kpiDefinition(d, slice)}</span>
                  </span>
                </th>
                <td class="num">{wShow ? <>{fmt(wv, d.digits)} {wv !== null && d.unit}</> : <span class="muted">{measuring(wLeft)}</span>}</td>
                <td class="num">{rShow ? <>{fmt(rv, d.digits)} {rv !== null && d.unit}</> : <span class="muted">{measuring(rLeft)}</span>}</td>
              </tr>
            );
          })}
          {/* The sim's parts ledger (KpiReport.conservation.parts): where parts delivery and buffer size act first. */}
          {(r?.conservation.parts ?? []).flatMap((p) => {
            const wp = w?.conservation.parts.find((x) => x.buffer === p.buffer);
            const rows: [string, string, string, number | null, number][] = [
              ["stock", `${p.part} in stock`, `Parts of ${p.part} in ${p.buffer} at the end of the window (sim parts ledger, KpiReport.conservation.parts.inBuffers).`, wp ? wp.inBuffers : null, p.inBuffers],
              ["arrived", `${p.part} delivered`, `Parts of ${p.part} delivered into ${p.buffer} (sim parts ledger, KpiReport.conservation.parts.arrived).`, wp ? wp.arrived : null, p.arrived],
            ];
            return rows.map(([kind, label, def, wv, rv]) => (
              <tr data-testid={`kpi-parts-${kind}-${p.buffer}`} data-window={wv === null ? "" : String(wv)} data-total={String(rv)} title={def}>
                <th>
                  <span class="def" tabIndex={0} aria-label={`${label}: ${def}`}>
                    {label}
                    <span class="tip" role="tooltip">{def}</span>
                  </span>
                </th>
                <td class="num">{wv === null ? "–" : wv}</td>
                <td class="num">{rv}</td>
              </tr>
            ));
          })}
          {/* Wait for parts (sim v0.5, KpiReport.waitPartMin): worker-minutes lost to empty troughs and trays. */}
          {r && (
            <tr data-testid="kpi-waitPartMin" data-window={w ? String(w.waitPartMin) : ""} data-total={String(r.waitPartMin)} title="Worker-minutes spent waiting for a part, all stations (sim KpiReport.waitPartMin)">
              <th>
                <span class="def" tabIndex={0} aria-label="Waiting for parts: worker-minutes spent waiting for a part, all stations (sim KpiReport.waitPartMin)">
                  Waiting for parts
                  <span class="tip" role="tooltip">Worker-minutes spent waiting for a part, all stations (sim KpiReport.waitPartMin). {sliceWording(slice).waitPartTip}</span>
                </span>
              </th>
              <td class="num">{w ? `${w.waitPartMin.toFixed(1)} man-min` : "–"}</td>
              <td class="num">{r.waitPartMin.toFixed(1)} man-min</td>
            </tr>
          )}
        </tbody>
      </table>
      {/* Line-side stocks (sim v0.5, KpiReport.stocks): level now, mean, empty share and waiting, per buffer. */}
      {(src?.stocks?.length ?? 0) > 0 && (
        <details class="stocks" data-testid="kpi-stocks">
          <summary>
            <span class="def" tabIndex={0}>
              Line-side stocks ({src!.stocks.length}, {w ? wLabel : longWindowLabel(r, origin)})
              <span class="tip" role="tooltip">Every parts buffer from the sim (KpiReport.stocks): level now / capacity, mean level, share of the time empty, and worker-minutes waiting for it. Click a row to inspect the buffer.</span>
            </span>
          </summary>
          <table>
            <thead>
              <tr>
                <th>buffer</th>
                <th>level</th>
                <th>mean</th>
                <th>empty</th>
                <th>wait</th>
              </tr>
            </thead>
            <tbody>
              {src!.stocks.map((s) => (
                <tr data-testid={`kpi-stock-${s.buffer}`} data-level={String(s.level)} data-empty={String(s.emptyShare)} data-wait={String(s.waitMin)} title={`${s.buffer}: ${s.part} (${s.role}); supply ${s.supply ? `${s.supply.id} (${s.supply.kind}, ${s.supply.orders} orders, ${s.supply.onOrder} on order)` : "none"}`} onClick={() => ctx.actions.select("buffer", s.buffer)} class={sel?.kind === "buffer" && sel.id === s.buffer ? "selected" : ""}>
                  <th>{s.buffer.split(".").slice(2).join(".")}</th>
                  <td class="num">
                    {s.level}/{s.capacity}
                  </td>
                  <td class="num">{s.levelMean.toFixed(0)}</td>
                  <td class="num">{(s.emptyShare * 100).toFixed(0)} %</td>
                  <td class="num">{s.waitMin.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
      {hist.length > 1 && (
        <svg class="spark" viewBox={`0 0 ${hist.length} 30`} preserveAspectRatio="none" aria-label="units per hour, rolling window, history">
          <polyline fill="none" stroke="currentColor" stroke-width="0.8" vector-effect="non-scaling-stroke" points={hist.map((h, i) => `${i},${30 - (h.perHour / maxH) * 28}`).join(" ")} />
        </svg>
      )}
      <h3>
        <span class="def" tabIndex={0}>
          Per station: {metric} ({w ? wLabel : longWindowLabel(r, origin)})
          <span class="tip" role="tooltip">{UTILISATION_DEF}</span>
        </span>
      </h3>
      <div class="bars" data-testid="kpi-utilisation">
        {order.map((st) => {
          const s = src?.stations.find((x) => x.id === st.id);
          const v = s ? (metric === "utilisation" ? s.utilisation : metric === "blocked" ? s.blockedShare : s.starvedShare) : undefined;
          const isB = src?.bottleneck.stationId === st.id;
          // rule v0.2: the other members of a binding set (co-bottlenecks) get their own outline
          const isCo = !isB && (src?.bottleneck.stations ?? []).includes(st.id);
          return (
            <button
              class={`bar ${isB ? "bottleneck" : ""} ${isCo ? "cobottleneck" : ""} ${st.active ? "" : "inactive"} ${sel?.kind === "station" && sel.id === st.id ? "selected" : ""}`}
              data-testid={`kpi-station-${st.id}`}
              data-value={v === undefined ? "" : String(v)}
              data-active={String(st.active)}
              title={`${st.id}: ${metric} ${v === undefined ? "n/a" : (v * 100).toFixed(1) + " %"}${isB ? " (bottleneck)" : isCo ? " (co-bottleneck)" : ""}${st.active ? "" : " (removed with its segment; its worker-minutes still count)"}`}
              onClick={() => st.active && ctx.actions.select("station", st.id)}
            >
              <span class="fill" style={{ height: `${Math.round((v ?? 0) * 100)}%`, background: heatCss(v) }} />
              <span class="lbl">{st.label}</span>
            </button>
          );
        })}
      </div>
      <div class="legend">
        <span>0 %</span>
        <span class="ramp" />
        <span>100 %</span>
        <span class="muted"> outlined: bottleneck, dashed: co-bottleneck ({bottleneckLabel(src?.bottleneck)})</span>
      </div>
    </section>
  );
}
