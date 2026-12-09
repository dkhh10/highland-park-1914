// Build-time conversion of docs/sources.md into JSON, served as the virtual module
// "virtual:hp-sources". The ledger is the single truth for citations (guardrail 2); the
// inspector resolves every parameter's source id against it at run time.

import { readFileSync } from "node:fs";
import type { Plugin } from "vite";

export interface SourceEntry {
  id: string;
  title: string;
  body: string;
  section: string;
  confidence: string | null;
  rights: string | null;
}

/** Parses the ledger: one entry per top-level bullet that starts with a bold source id. */
export function parseSources(md: string): Record<string, SourceEntry> {
  const out: Record<string, SourceEntry> = {};
  const lines = md.split("\n");
  let section = "";
  let cur: { id: string; text: string[]; section: string } | null = null;
  const flush = () => {
    if (!cur) return;
    const text = cur.text.join(" ").replace(/\s+/g, " ").trim();
    const m = /^\*\*([^*]+)\*\*:?\s*(.*)$/.exec(text);
    const title = (m ? m[1] : text).replace(new RegExp("^" + cur.id + "\\s*"), "").trim();
    const body = m ? m[2] : "";
    const conf = /Confidence:\s*([^.]+(?:\.[^A-Z]*)?)/.exec(body);
    const rights = /(Public domain[^.]*\.|Copyright[^.]*\.|Copyrighted[^.]*\.|Reference only[^.]*\.|Rights:[^.]*\.)/i.exec(text);
    if (!out[cur.id]) {
      out[cur.id] = { id: cur.id, title, body, section: cur.section, confidence: conf ? conf[1].trim() : null, rights: rights ? rights[1].trim() : null };
    }
    cur = null;
  };
  for (const raw of lines) {
    if (/^#{1,6}\s/.test(raw)) {
      flush();
      section = raw.replace(/^#+\s*/, "").trim();
      continue;
    }
    const start = /^- \*\*(S\d+[a-z]?)\b/.exec(raw);
    if (start) {
      flush();
      cur = { id: start[1], text: [raw.slice(2)], section };
      continue;
    }
    if (cur) {
      if (/^\s{2,}\S/.test(raw)) cur.text.push(raw.trim());
      else flush();
    }
  }
  flush();
  return out;
}

export function sourcesPlugin(file: string): Plugin {
  const id = "virtual:hp-sources";
  const resolved = "\0" + id;
  return {
    name: "hp-sources",
    resolveId(s) {
      return s === id ? resolved : null;
    },
    load(s) {
      if (s !== resolved) return null;
      this.addWatchFile(file);
      const entries = parseSources(readFileSync(file, "utf8"));
      return `export default ${JSON.stringify(entries)};`;
    },
  };
}
