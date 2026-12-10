// On-device performance run (`?perf=1`, docs/qa/phone_run.md): for the owner's phone run, the
// one check 6 measurement this project cannot make itself. After the load completes, it flies
// the camera tour at 60x for `perfSeconds` (default 60) with the simulation running, collects
// every animation-frame interval, and shows the result on screen as a short code to read back
// or photograph. Nothing is sent anywhere. The figures use the definitions of check 6
// (docs/interfaces/scorer.md): median of the frame times, 1 % low = 1000 / mean of the slowest
// 1 % of frames. The code is HP6/2 (scorer v0.5, ui/src/phonecode.ts); the owner enters it with
// `npm run phone:record`.

import type { Actions } from "./actions";
import { S } from "./store";
import { deviceLine, formatPhoneCode } from "./phonecode";

export interface PerfRunDeps {
  actions: Actions;
  timing: { readyMs: number | null; firstFrameMs: number | null; builtMs: number | null };
  /** World load stage ("complete" once everything streamed and warmed up). */
  loadStage: () => string;
  /** Drawing-buffer size in device pixels. */
  canvasSize: () => [number, number];
}

export interface PerfRunResult {
  v: 2;
  /** Short commit (7 hex) the bundle was built from and whether tracked files were modified (build-time `define`). */
  commitShort: string;
  dirtyBuild: boolean;
  frames: number;
  /** Requested tour seconds (perfSeconds) and the measured ones (sum of the frame intervals). */
  seconds: number;
  durationS: number;
  medianFps: number;
  low1Fps: number;
  p99Fps: number;
  maxFrameMs: number;
  longFrames: number;
  readyS: number | null;
  firstFrameS: number | null;
  builtS: number | null;
  completeS: number | null;
  tier: string;
  backend: string;
  canvas: string;
  screen: string;
  device: string;
  /** The device line the code's `d` covers: "<w>x<h>@<dpr>; <userAgent>". */
  deviceLine: string;
  /** The HP6/2 result code. */
  code: string;
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function summarise(dts: number[]): { median: number; low1: number; p99: number; max: number; long: number } {
  const s = dts.filter((x) => x > 0).sort((a, b) => a - b);
  if (!s.length) return { median: 0, low1: 0, p99: 0, max: 0, long: 0 };
  const k = Math.max(1, Math.round(s.length * 0.01));
  const slow = s.slice(-k);
  return {
    median: s[Math.floor(s.length / 2)],
    low1: slow.reduce((a, b) => a + b, 0) / slow.length,
    p99: s[Math.min(s.length - 1, Math.floor(s.length * 0.99))],
    max: s[s.length - 1],
    long: s.filter((x) => x > 100).length,
  };
}

/** The HP6/2 result code of a run (scorer.md v0.5). */
export function resultCode(r: Omit<PerfRunResult, "code">): string {
  return formatPhoneCode(
    {
      commitShort: r.commitShort, dirtyBuild: r.dirtyBuild, durationS: r.durationS, requestedS: r.seconds, frames: r.frames, medianFps: r.medianFps, low1Fps: r.low1Fps,
      p99Fps: r.p99Fps, maxFrameMs: r.maxFrameMs, longFrames: r.longFrames, readyS: r.readyS, builtS: r.builtS, completeS: r.completeS, tier: r.tier, backend: r.backend, canvas: r.canvas,
    },
    r.deviceLine,
  );
}

export async function runPerf(deps: PerfRunDeps, seconds: number): Promise<PerfRunResult> {
  const panel = overlay("Performance run: loading…");
  // Load: ready, then the streaming stage (bodies, lightmaps, dressing, warm-up) up to 120 s.
  while (S.load.value.phase !== "ready" || deps.timing.firstFrameMs === null) await wait(100);
  const t0 = performance.now();
  let completeMs: number | null = null;
  while (performance.now() - t0 < 120000) {
    if (deps.loadStage() === "complete") {
      completeMs = performance.now();
      break;
    }
    await wait(100);
  }
  deps.actions.setCamera("tour");
  deps.actions.setSpeed(60);
  if (!S.time.value.running) deps.actions.togglePlay();
  panel.text(`Performance run: warming up (2 s)…`);
  await wait(2000);
  const dts: number[] = [];
  await new Promise<void>((done) => {
    let last = -1;
    const end = performance.now() + seconds * 1000;
    const step = (now: number) => {
      if (last >= 0) dts.push(now - last);
      last = now;
      if (dts.length % 60 === 0) panel.text(`Performance run: measuring, ${Math.max(0, Math.ceil((end - now) / 1000))} s left (keep the phone still, screen on)`);
      if (now < end) requestAnimationFrame(step);
      else done();
    };
    requestAnimationFrame(step);
  });
  if (S.time.value.running) deps.actions.togglePlay();
  const s = summarise(dts);
  const [cw, ch] = deps.canvasSize();
  const sec = (x: number | null) => (x === null ? null : +(x / 1000).toFixed(2));
  const dpr = window.devicePixelRatio || 1;
  const base = {
    v: 2 as const,
    commitShort: typeof __HP_BUILD_COMMIT__ === "string" ? __HP_BUILD_COMMIT__ : "0000000",
    dirtyBuild: typeof __HP_BUILD_DIRTY__ === "boolean" ? __HP_BUILD_DIRTY__ : true,
    frames: dts.length, seconds, durationS: dts.reduce((a, b) => a + b, 0) / 1000,
    medianFps: s.median ? 1000 / s.median : 0, low1Fps: s.low1 ? 1000 / s.low1 : 0, p99Fps: s.p99 ? 1000 / s.p99 : 0, maxFrameMs: s.max, longFrames: s.long,
    readyS: sec(deps.timing.readyMs), firstFrameS: sec(deps.timing.firstFrameMs), builtS: sec(deps.timing.builtMs), completeS: sec(completeMs),
    tier: S.quality.value.tier, backend: S.quality.value.renderer, canvas: `${cw}x${ch}`,
    screen: `${screen.width}x${screen.height}@${dpr}`, device: navigator.userAgent,
    deviceLine: deviceLine(screen.width, screen.height, dpr, navigator.userAgent),
  };
  const r: PerfRunResult = { ...base, code: resultCode(base) };
  panel.result(r);
  (window as unknown as { __hpPerfResult: PerfRunResult }).__hpPerfResult = r;
  return r;
}

function overlay(initial: string): { text(t: string): void; result(r: PerfRunResult): void } {
  const el = document.createElement("div");
  el.setAttribute("data-testid", "perf-run");
  el.style.cssText = "position:fixed;left:8px;right:8px;top:8px;z-index:1000;background:rgba(20,18,14,0.92);color:#f3ead8;font:14px/1.4 ui-monospace,Menlo,monospace;padding:10px 12px;border-radius:6px;white-space:pre-wrap;word-break:break-word;";
  el.textContent = initial;
  document.body.appendChild(el);
  return {
    text(t) {
      el.textContent = t;
    },
    result(r) {
      el.textContent = "";
      const h = document.createElement("div");
      h.textContent = "Performance run finished. Read back or photograph this code and the device line below:";
      const c = document.createElement("div");
      c.setAttribute("data-testid", "perf-code");
      c.style.cssText = "margin:8px 0;padding:8px;background:#000;color:#fff;font-size:15px;user-select:all;";
      c.textContent = r.code;
      const d = document.createElement("div");
      d.setAttribute("data-testid", "perf-device");
      d.style.cssText = "font-size:12px;opacity:0.85;user-select:all;";
      d.textContent = r.deviceLine;
      const info = document.createElement("div");
      info.style.cssText = "font-size:12px;opacity:0.7;margin-top:4px;";
      info.textContent = `Build ${r.commitShort}${r.dirtyBuild ? "+ (modified tree: not counted)" : ""}; ${r.frames} frames in ${r.durationS.toFixed(1)} s of ${r.seconds} s requested.`;
      const b = document.createElement("button");
      b.textContent = "Copy code and device line";
      b.style.cssText = "margin-top:8px;padding:6px 10px;";
      b.onclick = () => void navigator.clipboard?.writeText(`${r.code}\n${r.deviceLine}`);
      el.append(h, c, d, info, b);
    },
  };
}
