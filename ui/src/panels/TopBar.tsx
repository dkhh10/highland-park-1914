import { signal } from "@preact/signals";
import { S, live } from "../store";
import { FLASH } from "../../../world/src/lit/lit";
import { ctx } from "../context";
import { SLICES, SCENARIOS } from "../data/scenarios";
import type { CameraMode, Heatmap, Tier } from "../store";
import { MATCHED_CAMERAS } from "../../../world/src/cameras";

/** Photo-mode flash toggle (view option; default shop_se.json flash.photoMode.default). */
const photoFlash = signal(FLASH.photoModeOn);

const STATE_LABEL = { A: "State A: September 1913 (hand-pushed line)", B: "State B: April 1914 (chain-driven line)" };

export function TopBar() {
  const sc = S.scenario.value;
  const cam = S.camera.value;
  const ov = S.overlays.value;
  const q = S.quality.value;
  const loading = S.load.value.phase !== "ready";
  const sl = SLICES[sc.slice];
  return (
    <header class="topbar">
      <div class="title">
        <strong>Highland Park 1914</strong> <span class="muted">flywheel-magneto line ({sc.scenarioId || "…"})</span>
      </div>
      <div class="group" role="group" aria-label="Historical state">
        <button
          data-testid="state-switch"
          data-state={sc.state}
          disabled={loading}
          title="Switch between State A and State B. The simulation reloads; what-if changes are cleared."
          onClick={() => void ctx.actions.setState(sc.state === "A" ? "B" : "A")}
        >
          {STATE_LABEL[sc.state]} <span class="muted">⇄ switch</span>
        </button>
      </div>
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
    </header>
  );
}
