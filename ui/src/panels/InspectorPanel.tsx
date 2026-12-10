import { inspector } from "../store";
import { ctx } from "../context";
import type { InspectorParam } from "../inspector";

function Citation({ p }: { p: InspectorParam }) {
  const s = p.source;
  return (
    <div class={`cite ${s.resolved ? "" : "unresolved"}`} data-testid="inspector-citation" data-source={s.id} data-resolved={String(s.resolved)}>
      <div>
        <span class="srcid">{s.id}</span> {s.title}
      </div>
      {p.locator && <div class="muted">at {p.locator}</div>}
      {p.quote && <blockquote>“{p.quote}”</blockquote>}
      {(p.confidence || s.confidence) && <div class="muted">confidence: {p.confidence ?? s.confidence}</div>}
      {p.notes && <details><summary>notes</summary>{p.notes}</details>}
    </div>
  );
}

function Param({ p }: { p: InspectorParam }) {
  const flagged = p.kind === "estimate" || p.kind === "fitted" || p.kind === "missing" || p.kind === "gap";
  return (
    <div class="param" data-testid="inspector-param" data-param={p.id} data-kind={p.kind}>
      <div class="row">
        <span class="label">{p.label}</span>
        <span class="value">
          {p.value} {p.unit}
        </span>
        <span class={`kind kind-${p.kind} ${flagged ? "flag" : ""}`} data-testid="inspector-kind" title="Parameter kind (params_schema): sourced, derived, estimate or fitted">
          {p.kind}
        </span>
      </div>
      <Citation p={p} />
    </div>
  );
}

export function InspectorPanel() {
  const m = inspector.value;
  if (!m) return null;
  return (
    <section class="panel inspector" data-testid="inspector" data-kind={m.kind} data-id={m.id} aria-label="Inspector">
      <button class="close" aria-label="close" data-testid="inspector-close" onClick={() => ctx.actions.clearSelection()}>
        ×
      </button>
      <h2>{m.title}</h2>
      <div class="muted">{m.subtitle}</div>
      {m.why && (
        <div class="why" data-testid="inspector-why" data-state={m.why.state}>
          <div class="why-head">{m.why.headline}</div>
          <div class="why-cause" data-testid="inspector-why-cause">{m.why.cause}</div>
          {m.why.balance && <div class="why-balance muted">{m.why.balance}</div>}
          {m.why.shares.length > 0 && (
            <table class="live why-shares" data-testid="inspector-why-shares">
              <caption class="muted">{m.why.sharesLabel}</caption>
              <tbody>
                {m.why.shares.map((s) => (
                  <tr data-testid={`inspector-why-${s.key}`}>
                    <th>{s.label}</th>
                    <td>{s.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      {m.operations.length > 0 && <h3>Operation{m.operations.length > 1 ? "s" : ""}</h3>}
      {m.operations.map((o) => (
        <div class="op" data-testid="inspector-op" data-op={o.id}>
          <div>
            <strong>{o.name}</strong> <span class="muted">{o.id}</span>
          </div>
          {o.description && <div class="desc">{o.description}</div>}
          {o.time && <Param p={o.time} />}
          {o.workers && <Param p={o.workers} />}
        </div>
      ))}
      {m.provenance && (
        <table class="live" data-testid="inspector-provenance">
          <tbody>
            {m.provenance.map((s) => (
              <tr data-testid={`inspector-prov-${s.label.replace(/\s+/g, "-")}`}>
                <th>{s.label}</th>
                <td>{s.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {m.kind !== "background" && <h3>Live (from the simulation)</h3>}
      {m.kind !== "background" && <table class="live" data-testid="inspector-live">
        <tbody>
          {m.live.map((s) => (
            <tr data-testid={`inspector-live-${s.key}`}>
              <th>{s.label}</th>
              <td>{s.value}</td>
            </tr>
          ))}
        </tbody>
      </table>}
      {m.params.length > 0 && (
        <details open={m.kind !== "worker"}>
          <summary>Other inputs ({m.params.length})</summary>
          {m.params.map((p) => (
            <Param p={p} />
          ))}
        </details>
      )}
      {m.gaps.map((g) => (
        <div class="muted gap">{g}</div>
      ))}
    </section>
  );
}
