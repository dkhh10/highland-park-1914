import { signal } from "@preact/signals";
import { useLayoutEffect, useRef } from "preact/hooks";
import { S, live } from "../store";
import { FLASH } from "../../../world/src/lit/lit";
import { ctx } from "../context";
import { SLICES, SCENARIOS } from "../data/scenarios";
import type { CameraMode, Heatmap, Tier } from "../store";
import { MATCHED_CAMERAS } from "../../../world/src/cameras";
import { dispatchLayout, layout, toggleHidden } from "../layout";
import { AREA_LABEL, activeArea, type AreaId } from "../area";

/** Photo-mode flash toggle (view option; default shop_se.json flash.photoMode.default). */
const photoFlash = signal(FLASH.photoModeOn);

const STATE_LABEL = { A: "State A: September 1913 (hand-pushed line)", B: "State B: April 1914 (chain-driven line)" };
const STATE_SHORT = { A: "A · Sep 1913", B: "B · Apr 1914" };

function StateSwitch({ short }: { short?: boolean }) {
  const sc = S.scenario.value;
  const loading = S.load.value.phase !== "ready";
  return (
    <button
      class="state-switch"
      data-testid="state-switch"
      data-state={sc.state}
      disabled={loading}
      aria-label={`${STATE_LABEL[sc.state]}: switch to State ${sc.state === "A" ? "B" : "A"}`}
      title="Switch between State A and State B. The simulation reloads; what-if changes are cleared."
      onClick={() => void ctx.actions.setState(sc.state === "A" ? "B" : "A")}
    >
      {short ? STATE_SHORT[sc.state] : STATE_LABEL[sc.state]} <span class="muted">{short ? "⇄" : "⇄ switch"}</span>
    </button>
  );
}

export function TopBar() {
  const sc = S.scenario.value;
  // The side panels start below the bar however many rows it wraps to (--topbar-h).
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => document.body.style.setProperty("--topbar-h", `${Math.ceil(el.getBoundingClientRect().height)}px`));
    ro.observe(el);
    return () => {
      ro.disconnect();
      document.body.style.removeProperty("--topbar-h");
    };
  }, []);
  return (
    <header class="topbar" ref={ref}>
      <div class="title">
        <strong>Highland Park 1914</strong>{" "}
        <span class="muted" data-testid="area-title" data-area={activeArea.value}>
          {activeArea.value === "johnR" ? "John R Final Assembly, chassis lines" : "flywheel-magneto line"} ({sc.scenarioId || "…"})
        </span>
      </div>
      <label class="group" title="Go to an area of the plant. The panels follow the area you are in; each area runs its own simulation.">
        Go to
        <select data-testid="area-goto" value={activeArea.value} onChange={(e) => void ctx.goTo?.((e.target as HTMLSelectElement).value as AreaId)}>
          {(Object.keys(AREA_LABEL) as AreaId[]).map((id) => (
            <option value={id}>{AREA_LABEL[id]}</option>
          ))}
        </select>
      </label>
      <div class="group" role="group" aria-label="Historical state">
        <StateSwitch />
      </div>
      <ViewSettings />
      <button class="ghost" data-testid="ui-hide" title="Hide the interface to see only the plant (U; ?ui=0 in the address). Play state and time stay as they are." onClick={toggleHidden}>
        hide UI
      </button>
    </header>
  );
}

/** Compact top bar (phones, narrow windows): title, state switch, hide button, menu button. */
export function CompactTopBar() {
  const l = layout.value;
  return (
    <header class="topbar compact-top">
      <div class="title">
        <strong>Highland Park 1914</strong>
      </div>
      <StateSwitch short />
      <button class="icon" data-testid="ui-hide" aria-label="Hide the interface" title="Hide the interface (U)" onClick={toggleHidden}>
        ⤢
      </button>
      <button class="icon" data-testid="ui-menu" aria-label={l.sheet ? "Close the panels" : "Open the panels"} aria-expanded={!!l.sheet} onClick={() => dispatchLayout({ type: "toggleMenu" })}>
        ☰
      </button>
    </header>
  );
}

/** View options: camera, heatmap, labels, photo mode, surrounding shop, quality, dev menu. */
export function ViewSettings() {
  const sc = S.scenario.value;
  const cam = S.camera.value;
  const ov = S.overlays.value;
  const q = S.quality.value;
  const sl = SLICES[sc.slice];
  return (
    <>
      <label class="group">
        Camera
        <select
          data-testid="camera-mode"
          value={cam.mode === "matched" ? `matched:${cam.matchedId ?? ""}` : cam.mode}
          onChange={(e) => {
            const v = (e.target as HTMLSelectElement).value;
            if (v.startsWith("matched:")) ctx.actions.setCamera("matched", v.slice(8));
            else ctx.actions.setCamera(v as CameraMode);
          }}
        >
          <option value="fly">fly</option>
          <option value="walk">walk</option>
          <option value="tour">tour</option>
          {Object.values(MATCHED_CAMERAS).map((c) => (
            <option value={`matched:${c.id}`} title={`photo ${c.id}, state ${c.state}, confidence ${c.confidence}`}>
              matched {c.id} (state {c.state})
            </option>
          ))}
        </select>
      </label>
      <label class="group">
        Heatmap
        <select data-testid="overlay-heatmap" value={ov.heatmap} onChange={(e) => ctx.actions.setOverlay("heatmap", (e.target as HTMLSelectElement).value as Heatmap)}>
          <option value="off">off</option>
          <option value="utilisation">utilisation</option>
          <option value="blocked">blocked</option>
          <option value="starved">starved</option>
        </select>
      </label>
      <label class="group">
        <input type="checkbox" data-testid="overlay-labels" checked={ov.labels} onChange={(e) => ctx.actions.setOverlay("labels", (e.target as HTMLInputElement).checked)} /> labels
      </label>
      <label class="group">
        <input type="checkbox" data-testid="overlay-photo" checked={ov.photo1914} onChange={(e) => ctx.actions.setOverlay("photo1914", (e.target as HTMLInputElement).checked)} /> 1914 photo
      </label>
      {ov.photo1914 && (
        <label class="group" title="Magnesium flash at the camera, as many period photographs were taken (strength: the matched photograph's, else shop_se.json flash.photoMode)">
          <input type="checkbox" data-testid="overlay-flash" checked={photoFlash.value} onChange={(e) => (photoFlash.value = ctx.actions.setPhotoFlash((e.target as HTMLInputElement).checked))} /> flash
        </label>
      )}
      <label class="group" title="Machines, benches, stock and men around the line taken from the period photographs (decision D014). Not simulated: no effect on any KPI, not in utilisation or the heatmap.">
        <input type="checkbox" data-testid="overlay-background" checked={ov.background} onChange={(e) => ctx.actions.setOverlay("background", (e.target as HTMLInputElement).checked)} /> Surrounding shop (not simulated)
      </label>
      <label class="group">
        Quality
        <select data-testid="quality-tier" value={q.tier} onChange={(e) => ctx.actions.setTier((e.target as HTMLSelectElement).value as Tier)}>
          <option value="high">high</option>
          <option value="medium">medium</option>
          <option value="low">low</option>
        </select>
        <span class="muted" data-testid="renderer-backend">{q.renderer}</span>
      </label>
      <button class="ghost" data-testid="dev-toggle" onClick={() => (live.devMenu.value = !live.devMenu.value)}>dev</button>
      {live.devMenu.value && (
        <div class="devmenu" data-testid="dev-menu">
          <label>
            Scenario
            <select data-testid="dev-scenario" value={sc.scenarioId} onChange={(e) => void ctx.actions.setScenario((e.target as HTMLSelectElement).value)}>
              {[sl.A, sl.B, ...sl.dev].filter((id) => SCENARIOS[id]).map((id) => (
                <option value={id}>{id}</option>
              ))}
            </select>
          </label>
          <span class="muted">seed {sc.seed}</span>
        </div>
      )}
    </>
  );
}
