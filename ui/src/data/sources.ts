// Citation resolution against docs/sources.md (converted at build time, ui/build/sources_plugin.ts).

import ledger from "virtual:hp-sources";

export interface ResolvedSource {
  id: string;
  resolved: boolean;
  title: string;
  body: string;
  confidence: string | null;
  rights: string | null;
}

/** Ids that are not ledger entries but are defined elsewhere in docs/ (decisions, calibration). */
function special(id: string): ResolvedSource | null {
  if (/^CAL-\d+$/.test(id)) {
    return {
      id, resolved: true,
      title: `Calibration run ${id} (fitted on the magneto line; D004 d, D007 d, D008)`,
      body: "Generic worker-performance parameter fitted by scorer/calibrate on slice 1 and carried unchanged to every line. See docs/decisions.md D008 on the convergence status of this fit.",
      confidence: null, rights: null,
    };
  }
  if (id === "estimate") {
    return { id, resolved: true, title: "Estimate (no source; reasoning in the parameter notes)", body: "", confidence: "low", rights: null };
  }
  return null;
}

export function resolveSource(id: string | null): ResolvedSource {
  if (!id) return { id: "(none)", resolved: false, title: "No source id", body: "", confidence: null, rights: null };
  // A field may list several ids ("S001; S135").
  const parts = id.split(/[;,]\s*/).filter(Boolean);
  if (parts.length > 1) {
    const rs = parts.map(resolveSource);
    return {
      id, resolved: rs.every((r) => r.resolved),
      title: rs.map((r) => `${r.id}: ${r.title}`).join(" | "),
      body: rs.map((r) => r.body).filter(Boolean).join(" | "),
      confidence: rs.map((r) => r.confidence).filter(Boolean).join(" | ") || null,
      rights: null,
    };
  }
  const sp = special(id);
  if (sp) return sp;
  const e = ledger[id];
  if (!e) return { id, resolved: false, title: `Unresolved: ${id} is not in docs/sources.md`, body: "", confidence: null, rights: null };
  return { id, resolved: true, title: e.title, body: e.body, confidence: e.confidence, rights: e.rights };
}

export function sourceCount(): number {
  return Object.keys(ledger).length;
}
