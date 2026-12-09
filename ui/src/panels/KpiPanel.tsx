import { S, live } from "../store";
import { ctx } from "../context";
import { KPI_DEFS, UTILISATION_DEF, bottleneckLabel, fmt, longWindowLabel } from "../kpidefs";
import { heatCss } from "./heat";

export function KpiPanel() {
  const k = S.kpi.value;
  const r = k.report;
  const w = k.window;
  const heat = S.overlays.value.heatmap;
  const metric = heat === "off" ? "utilisation" : heat;
  const sel = S.selection.value;
  const layout = live.layout.value;
  const order = layout ? layout.stations.filter((s) => s.ordinal >= 0).sort((a, b) => a.ordinal - b.ordinal) : [];
  const src = w ?? r;
  const hist = k.history;
  const maxH = Math.max(1, ...hist.map((h) => h.perHour));
  return (
    <section class="panel kpi" data-testid="kpi-panel" aria-label="Key performance indicators">
      <h2>
        KPIs <span class="muted">simulated, {r ? `t = ${(r.windowMs[1] / 60000).toFixed(1)} min` : "waiting for the sim"}</span>
      </h2>
      <table>
        <thead>
          <tr>
            <th></th>
            <th title={`Rolling window of the last ${k.windowMin} simulated minutes`}>last {k.windowMin} min</th>
            <th title="Window from t = 0 to now; on long runs the sim keeps the last 3 h of KPI history (logRetainMs), and the column covers that">{longWindowLabel(r)}</th>
          </tr>
        </thead>
        <tbody>
          {KPI_DEFS.map((d) => {
            const wv = w ? d.value(w) : null;
            const rv = r ? d.value(r) : null;
            return (
              <tr data-testid={`kpi-${d.key}`} data-window={wv === null ? "" : String(wv)} data-total={rv === null ? "" : String(rv)} title={d.definition}>
                <th>
                  <span class="def" tabIndex={0} aria-label={`${d.label}: ${d.definition}`}>
                    {d.label}
                    <span class="tip" role="tooltip">{d.definition}</span>
                  </span>
                </th>
                <td class="num">{fmt(wv, d.digits)} {wv !== null && d.unit}</td>
                <td class="num">{fmt(rv, d.digits)} {rv !== null && d.unit}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {hist.length > 1 && (
        <svg class="spark" viewBox={`0 0 ${hist.length} 30`} preserveAspectRatio="none" aria-label="units per hour, rolling window, history">
          <polyline fill="none" stroke="currentColor" stroke-width="0.8" vector-effect="non-scaling-stroke" points={hist.map((h, i) => `${i},${30 - (h.perHour / maxH) * 28}`).join(" ")} />
        </svg>
      )}
      <h3>
        <span class="def" tabIndex={0}>
          Per station: {metric} ({w ? `last ${k.windowMin} min` : "since start"})
          <span class="tip" role="tooltip">{UTILISATION_DEF}</span>
        </span>
      </h3>
      <div class="bars" data-testid="kpi-utilisation">
        {order.map((st) => {
          const s = src?.stations.find((x) => x.id === st.id);
          const v = s ? (metric === "utilisation" ? s.utilisation : metric === "blocked" ? s.blockedShare : s.starvedShare) : undefined;
          const isB = src?.bottleneck.stationId === st.id;
          return (
            <button
              class={`bar ${isB ? "bottleneck" : ""} ${sel?.kind === "station" && sel.id === st.id ? "selected" : ""}`}
              data-testid={`kpi-station-${st.id}`}
              data-value={v === undefined ? "" : String(v)}
              title={`${st.id}: ${metric} ${v === undefined ? "n/a" : (v * 100).toFixed(1) + " %"}${isB ? " (bottleneck)" : ""}`}
              onClick={() => ctx.actions.select("station", st.id)}
            >
              <span class="fill" style={{ height: `${Math.round((v ?? 0) * 100)}%`, background: heatCss(v) }} />
              <span class="lbl">{st.ordinal + 1}</span>
            </button>
          );
        })}
      </div>
      <div class="legend">
        <span>0 %</span>
        <span class="ramp" />
        <span>100 %</span>
        <span class="muted"> outlined: bottleneck ({bottleneckLabel(src?.bottleneck)})</span>
      </div>
    </section>
  );
}
