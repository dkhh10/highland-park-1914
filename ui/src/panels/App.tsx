import { S, live, inspector } from "../store";
import { ctx } from "../context";
import { CompactTopBar, TopBar, ViewSettings } from "./TopBar";
import { TimeBar, TimeExtras } from "./TimeBar";
import { KpiPanel } from "./KpiPanel";
import { InspectorPanel } from "./InspectorPanel";
import { WhatIfPanel } from "./WhatIfPanel";
import { SHEETS, dispatchLayout, layout, toggleHidden, type SheetId } from "../layout";

const KEY_HELP_FLY = "drag to look · WASD/arrows · Q/E height · click to inspect · F walk";
const KEY_HELP_WALK = "click to look around · WASD/arrows · shift run · click again to inspect · Esc release · F fly";
const KEY_HELP_COMMON = "Space play · 1-5 speed · H heatmap · P 1914 photo · U hide interface";

export function App() {
  const l = layout.value;
  const cam = S.camera.value;
  if (l.hidden) {
    // Hidden interface: only the restore button. The sim keeps its play state and time.
    return (
      <div class="app hidden-ui">
        <button class="ui-restore" data-testid="ui-show" aria-label="Show the interface" title="Show the interface (U)" onClick={toggleHidden}>
          ☰
        </button>
        <Loading />
      </div>
    );
  }
  return (
    <div class={`app ${l.compact ? "compact" : ""}`}>
      {l.compact ? <CompactTopBar /> : <TopBar />}
      {!l.compact && (
        <div class="left">
          <KpiPanel />
        </div>
      )}
      {!l.compact && (
        <div class="right">
          <InspectorPanel />
          <WhatIfPanel />
        </div>
      )}
      {l.compact && l.sheet && <Sheet id={l.sheet} />}
      <TimeBar compact={l.compact} />
      {cam.mode === "walk" && <div class="crosshair" aria-hidden="true" />}
      {!l.touch && !l.compact && (
        <div class="help muted" data-testid="help">
          {cam.mode === "walk" ? KEY_HELP_WALK : KEY_HELP_FLY} · {KEY_HELP_COMMON}
        </div>
      )}
      {l.touch && l.touchHint && !l.sheet && <TouchHint />}
      <div class="notices" data-testid="notices" aria-live="polite">
        {live.notices.value.map((n) => (
          <div class={`notice ${n.level}`} data-testid={`notice-${n.level}`}>
            {n.text}
          </div>
        ))}
      </div>
      <Loading />
    </div>
  );
}

function Loading() {
  const load = S.load.value;
  if (load.phase === "ready") return null;
  return (
    <div class="loading" data-testid="load-status">
      <div>{load.phase}</div>
      <progress value={load.progress} max={1} />
      {load.errors.map((e) => (
        <div class="error">{e}</div>
      ))}
    </div>
  );
}

/** One bottom sheet (portrait) or side drawer (landscape) at a time, with tabs and a close button. */
function Sheet({ id }: { id: SheetId }) {
  const hasSel = !!inspector.value;
  const close = () => {
    if (id === "inspector") ctx.actions.clearSelection();
    dispatchLayout({ type: "close" });
  };
  return (
    <section class="sheet" data-testid="sheet" data-sheet={id} aria-label={SHEETS.find((s) => s.id === id)?.title}>
      <div class="sheet-head" role="tablist">
        {SHEETS.map((s) => (
          <button
            role="tab"
            class={`tab ${s.id === id ? "active" : ""}`}
            aria-selected={s.id === id}
            data-testid={`sheet-tab-${s.id}`}
            disabled={s.id === "inspector" && !hasSel && id !== "inspector"}
            title={s.id === "inspector" && !hasSel ? "Tap a station or worker in the view to inspect it" : s.title}
            onClick={() => dispatchLayout({ type: "open", sheet: s.id })}
          >
            {s.label}
          </button>
        ))}
        <button class="icon close-sheet" data-testid="sheet-close" aria-label="Close" onClick={close}>
          ×
        </button>
      </div>
      <div class="sheet-body" key={id}>
        {id === "kpi" && <KpiPanel />}
        {id === "whatif" && <WhatIfPanel />}
        {id === "inspector" && (hasSel ? <InspectorPanel /> : <p class="muted">Tap a station or a worker in the view to see its operation, time, source and live figures.</p>)}
        {id === "settings" && <SettingsSheet />}
      </div>
    </section>
  );
}

function SettingsSheet() {
  const l = layout.value;
  const cam = S.camera.value;
  return (
    <div class="panel settings" data-testid="settings-panel">
      <h3>View</h3>
      <div class="settings-grid">
        <ViewSettings />
      </div>
      <h3>Time</h3>
      <TimeExtras />
      <h3>Controls</h3>
      {l.touch ? (
        <p class="muted">{TOUCH_HELP}</p>
      ) : (
        <p class="muted">
          {cam.mode === "walk" ? KEY_HELP_WALK : KEY_HELP_FLY} · {KEY_HELP_COMMON}
        </p>
      )}
      <div class="row">
        {l.touch && (
          <button data-testid="touch-help-show" onClick={() => dispatchLayout({ type: "showHint" })}>
            Show touch help
          </button>
        )}
        <button data-testid="settings-hide-ui" onClick={toggleHidden}>
          Hide interface
        </button>
      </div>
    </div>
  );
}

const TOUCH_HELP = "Left thumb: drag to move. Right thumb: drag to look. Tap a station or worker to inspect it. Fly mode: two fingers together, drag up or down to change height. ⤢ hides the interface.";

function TouchHint() {
  return (
    <div class="touch-hint" data-testid="touch-hint" role="note">
      <div class="th-row">
        <div>
          <strong>Left thumb</strong>
          <br />
          drag to move
        </div>
        <div>
          <strong>Right thumb</strong>
          <br />
          drag to look
        </div>
      </div>
      <div class="muted">Tap a station or worker to inspect it. In fly mode, two fingers together drag the height. ☰ opens KPIs, what-if and settings; ⤢ hides everything.</div>
      <button data-testid="touch-hint-dismiss" onClick={() => dispatchLayout({ type: "dismissHint" })}>
        Got it
      </button>
    </div>
  );
}
