import { S, live } from "../store";
import { TopBar } from "./TopBar";
import { TimeBar } from "./TimeBar";
import { KpiPanel } from "./KpiPanel";
import { InspectorPanel } from "./InspectorPanel";
import { WhatIfPanel } from "./WhatIfPanel";

export function App() {
  const load = S.load.value;
  const cam = S.camera.value;
  return (
    <div class="app">
      <TopBar />
      <div class="left">
        <KpiPanel />
      </div>
      <div class="right">
        <InspectorPanel />
        <WhatIfPanel />
      </div>
      <TimeBar />
      {cam.mode === "walk" && <div class="crosshair" aria-hidden="true" />}
      <div class="help muted" data-testid="help">
        {cam.mode === "walk" ? "click to look around · WASD/arrows · shift run · click again to inspect · Esc release · F fly" : "drag to look · WASD/arrows · Q/E height · click to inspect · F walk"} · Space play · 1-5 speed · H heatmap · P 1914 photo
      </div>
      <div class="notices" data-testid="notices" aria-live="polite">
        {live.notices.value.map((n) => (
          <div class={`notice ${n.level}`} data-testid={`notice-${n.level}`}>
            {n.text}
          </div>
        ))}
      </div>
      {load.phase !== "ready" && (
        <div class="loading" data-testid="load-status">
          <div>{load.phase}</div>
          <progress value={load.progress} max={1} />
          {load.errors.map((e) => (
            <div class="error">{e}</div>
          ))}
        </div>
      )}
    </div>
  );
}
