// Screen layout state (view only, not part of the serialisable UI state of ui_state.md §3):
// compact (phone / coarse pointer / narrow window) or desktop, which bottom sheet is open in
// compact mode (one at a time), whether the interface is hidden (button, `U`, `?ui=0`), and
// whether the visitor uses touch (touch hint instead of the keyboard help line).
// The reducer is pure (tested in ui/test/layout.test.ts); installLayout wires it to the page.

import { effect, signal } from "@preact/signals";
import { S } from "./store";

export type SheetId = "kpi" | "whatif" | "inspector" | "settings";
export const SHEETS: { id: SheetId; label: string; title: string }[] = [
  { id: "kpi", label: "KPIs", title: "Key performance indicators (simulated)" },
  { id: "whatif", label: "What-if", title: "What-if controls" },
  { id: "inspector", label: "Inspect", title: "Inspector: tap a station or worker" },
  { id: "settings", label: "Settings", title: "View, camera and time settings" },
];

export interface LayoutState {
  /** Phone / tablet / narrow window: full-screen view, compact bars, panels in sheets. */
  compact: boolean;
  /** The visitor uses touch: touch hint and stick hints instead of the keyboard help line. */
  touch: boolean;
  /** Everything hidden except the restore button. Play state and time are not touched. */
  hidden: boolean;
  /** The open sheet in compact mode (null: clean view). Always null on desktop. */
  sheet: SheetId | null;
  /** The sheet the menu button reopens. */
  lastSheet: SheetId;
  /** The one-time touch hint is showing. */
  touchHint: boolean;
  /** The touch hint was dismissed before (persisted by the caller). */
  touchHintSeen: boolean;
}

export type LayoutAction =
  | { type: "viewport"; width: number; height: number; coarse: boolean }
  | { type: "open"; sheet: SheetId }
  | { type: "toggleMenu" }
  | { type: "close" }
  | { type: "selection"; selected: boolean; changed: boolean }
  | { type: "hide"; hidden: boolean }
  | { type: "touch" }
  | { type: "dismissHint" }
  | { type: "showHint" };

/** Below these sizes (CSS px) or on a coarse pointer the compact layout is used. */
export const COMPACT_MAX_WIDTH = 820;
export const COMPACT_MAX_HEIGHT = 560;

export function isCompact(width: number, height: number, coarse: boolean): boolean {
  return coarse || width < COMPACT_MAX_WIDTH || height < COMPACT_MAX_HEIGHT;
}

export function initialLayout(o: { width: number; height: number; coarse: boolean; touch: boolean; hidden: boolean; touchHintSeen: boolean }): LayoutState {
  return {
    compact: isCompact(o.width, o.height, o.coarse),
    touch: o.touch,
    hidden: o.hidden,
    sheet: null,
    lastSheet: "kpi",
    touchHint: o.touch && !o.touchHintSeen,
    touchHintSeen: o.touchHintSeen,
  };
}

export function reduceLayout(s: LayoutState, a: LayoutAction): LayoutState {
  switch (a.type) {
    case "viewport": {
      const compact = isCompact(a.width, a.height, a.coarse);
      if (compact === s.compact) return s;
      return { ...s, compact, sheet: null };
    }
    case "open":
      if (!s.compact || s.hidden) return s;
      return { ...s, sheet: a.sheet, lastSheet: a.sheet };
    case "toggleMenu":
      if (!s.compact || s.hidden) return s;
      return s.sheet ? { ...s, sheet: null } : { ...s, sheet: s.lastSheet };
    case "close":
      return s.sheet ? { ...s, sheet: null } : s;
    case "selection":
      // A new pick opens the inspector; clearing the selection closes it (and only it).
      if (a.selected && a.changed && s.compact && !s.hidden) return { ...s, sheet: "inspector", lastSheet: "inspector" };
      if (!a.selected && s.sheet === "inspector") return { ...s, sheet: null, lastSheet: s.lastSheet === "inspector" ? "kpi" : s.lastSheet };
      return s;
    case "hide":
      if (a.hidden === s.hidden) return s;
      return { ...s, hidden: a.hidden, sheet: null };
    case "touch":
      if (s.touch) return s;
      return { ...s, touch: true, touchHint: !s.touchHintSeen };
    case "dismissHint":
      return { ...s, touchHint: false, touchHintSeen: true };
    case "showHint":
      return { ...s, touchHint: true, sheet: null };
  }
}

// ------------------------------------------------------------------ page wiring

export const layout = signal<LayoutState>(initialLayout({ width: 1600, height: 900, coarse: false, touch: false, hidden: false, touchHintSeen: true }));

export function dispatchLayout(a: LayoutAction): void {
  const prev = layout.value;
  const next = reduceLayout(prev, a);
  if (next === prev) return;
  layout.value = next;
  if (next.touchHintSeen && !prev.touchHintSeen) storeSet(HINT_KEY, "1");
  if (next.hidden !== prev.hidden) writeUiParam(next.hidden);
}

const HINT_KEY = "hp.touchHint.v1";
function storeGet(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function storeSet(k: string, v: string): void {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* private mode: the hint shows again next visit */
  }
}

/** Keeps `?ui=0` in the address while the interface is hidden, so a reload or a shared link keeps it. */
function writeUiParam(hidden: boolean): void {
  const q = new URLSearchParams(location.search);
  if (hidden) q.set("ui", "0");
  else q.delete("ui");
  const s = q.toString();
  history.replaceState(null, "", `${location.pathname}${s ? `?${s}` : ""}`);
}

/** Toggles the hidden interface (the `U` key and the hide / show buttons). */
export function toggleHidden(): void {
  dispatchLayout({ type: "hide", hidden: !layout.value.hidden });
}

/**
 * Installs the layout on the page: initial state from the screen and `?ui=0`, body classes for
 * the CSS, viewport and pointer listeners, the `U` key, the selection → inspector sheet rule
 * and the page-zoom guards (the page itself never scrolls or zooms; the canvas takes the touches).
 */
export function installLayout(hiddenFromUrl: boolean): void {
  const coarseQ = matchMedia("(pointer: coarse)");
  const hoverQ = matchMedia("(hover: hover)");
  const coarse = () => coarseQ.matches;
  const touchCapable = coarse() || (navigator.maxTouchPoints > 0 && !hoverQ.matches);
  layout.value = initialLayout({
    width: window.innerWidth, height: window.innerHeight, coarse: coarse(), touch: touchCapable,
    hidden: hiddenFromUrl, touchHintSeen: storeGet(HINT_KEY) === "1",
  });
  const onSize = () => dispatchLayout({ type: "viewport", width: window.innerWidth, height: window.innerHeight, coarse: coarse() });
  window.addEventListener("resize", onSize);
  coarseQ.addEventListener?.("change", onSize);
  // The first real touch marks a touch visitor (hybrid laptops, emulators without coarse pointer).
  window.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") dispatchLayout({ type: "touch" });
  }, { capture: true, passive: true });
  window.addEventListener("keydown", (e) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA")) return;
    if (e.code === "KeyU" && !e.metaKey && !e.ctrlKey && !e.altKey) toggleHidden();
    else if (e.code === "Escape" && layout.value.sheet) dispatchLayout({ type: "close" });
  });
  // iOS Safari ignores user-scalable=no: block pinch and double-tap zoom of the page itself.
  const stop = (e: Event) => e.preventDefault();
  document.addEventListener("gesturestart", stop, { passive: false } as AddEventListenerOptions);
  document.addEventListener("gesturechange", stop, { passive: false } as AddEventListenerOptions);
  document.addEventListener("touchmove", (e) => {
    if ((e as TouchEvent).touches.length > 1) e.preventDefault();
  }, { passive: false });
  let lastSel: string | null = null;
  effect(() => {
    const sel = S.selection.value;
    const key = sel ? `${sel.kind}:${sel.id}` : null;
    const changed = key !== lastSel;
    lastSel = key;
    if (changed) dispatchLayout({ type: "selection", selected: !!sel, changed });
  });
  effect(() => {
    const l = layout.value;
    const b = document.body.classList;
    b.toggle("layout-compact", l.compact);
    b.toggle("ui-hidden", l.hidden);
    b.toggle("touch", l.touch);
    b.toggle("sheet-open", !!l.sheet);
  });
}
