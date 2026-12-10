import { useEffect, useState } from "preact/hooks";
import { S } from "../store";
import { ctx } from "../context";
import { SPEEDS } from "../actions";

const fmtT = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * The scrub bar works in whole milliseconds (step 1): a coarser step makes the browser snap the
 * value to min + k * step, so "the end" (furthest simulated time, any ms) was unreachable and a
 * scrub to the end landed up to a step short (the C5 hash mismatch). A release within 1 s of
 * either end goes exactly to that end.
 */
export function scrubTarget(v: number, minMs: number, maxMs: number): number {
  if (v >= maxMs - 1000) return maxMs;
  if (v <= minMs + 1000) return minMs;
  return Math.round(v);
}

export function TimeBar({ compact = false }: { compact?: boolean }) {
  const t = S.time.value;
  const loading = S.load.value.phase !== "ready";
  // While the thumb is dragged the bar shows the drag position; the sim is moved on release.
  const [drag, setDrag] = useState<number | null>(null);
  useEffect(() => setDrag(null), [t.scrub.maxMs === 0]);
  const val = drag ?? t.simMs;
  return (
    <footer class={`timebar ${compact ? "compact-bar" : ""}`}>
      <button class="play" data-testid="time-play" disabled={loading} aria-pressed={t.running} aria-label={t.running ? "pause" : "play"} onClick={() => ctx.actions.togglePlay()} title="Play / pause (Space)">
        {compact ? (t.running ? "❚❚" : "▶") : t.running ? "❚❚ pause" : "▶ play"}
      </button>
      <label class="speed">
        {!compact && "speed"}
        <select data-testid="time-speed" aria-label="speed" value={String(t.speed)} onChange={(e) => ctx.actions.setSpeed(Number((e.target as HTMLSelectElement).value))} title="Time scale, 1x to 1000x (keys 1 to 5)">
          {(SPEEDS.includes(t.speed) ? SPEEDS : [...SPEEDS, t.speed].sort((a, b) => a - b)).map((s) => (
            <option value={String(s)}>{s}x</option>
          ))}
        </select>
      </label>
      {!compact && <StepButton />}
      <input
        data-testid="time-scrub"
        type="range"
        aria-label="scrub simulated time"
        min={t.scrub.minMs}
        max={Math.max(t.scrub.maxMs, t.scrub.minMs + 1)}
        step={1}
        value={val}
        disabled={loading}
        title="Scrub within the last 2 simulated hours (snapshots every 5 min)"
        onInput={(e) => setDrag(Number((e.target as HTMLInputElement).value))}
        onChange={(e) => {
          const v = scrubTarget(Number((e.target as HTMLInputElement).value), t.scrub.minMs, t.scrub.maxMs);
          setDrag(null);
          void ctx.actions.scrubTo(v);
        }}
      />
      <span class="clock" data-testid="time-clock" title={t.clock}>
        {compact ? fmtT(val) : <>t = {fmtT(t.simMs)} <span class="muted">({t.clock})</span></>}
      </span>
      {!compact && <TimeRange />}
      {!compact && <ResetButton />}
    </footer>
  );
}

function StepButton() {
  const loading = S.load.value.phase !== "ready";
  return (
    <button data-testid="time-step" disabled={loading} onClick={() => void ctx.actions.stepBy(60000)} title="Advance one simulated minute">
      +1 min
    </button>
  );
}

function ResetButton() {
  const loading = S.load.value.phase !== "ready";
  return (
    <button data-testid="time-reset" disabled={loading} onClick={() => void ctx.actions.reset()} title="Restore the initial state (what-if changes stay recorded and replay at their times)">
      ⟲ reset
    </button>
  );
}

function TimeRange() {
  const t = S.time.value;
  return <span class="muted" data-testid="time-range">scrub {fmtT(t.scrub.minMs)} to {fmtT(t.scrub.maxMs)}</span>;
}

/** The time controls the compact bar leaves out (they live in the settings sheet on phones). */
export function TimeExtras() {
  const t = S.time.value;
  return (
    <div class="time-extras">
      <div>
        t = {fmtT(t.simMs)} <span class="muted">({t.clock})</span>
      </div>
      <div class="row">
        <StepButton />
        <ResetButton />
      </div>
      <TimeRange />
    </div>
  );
}
