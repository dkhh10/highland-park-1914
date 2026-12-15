// Entry point: renderer, world, simulation worker, store wiring, panels and test hooks.

import { options, render } from "preact";
import { effect } from "@preact/signals";
import { spawnSimWorker } from "../../sim/worker/spawn";
import type { KpiReport, Layout } from "../../sim/src/index";
import { SimDriver } from "./simdriver";
import { S, live, notify, setInspectorBuilder, shiftClock } from "./store";
import { createActions, SPEED_PRESETS } from "./actions";
import { ctx } from "./context";
import { ParamIndex } from "./data/params";
import { PARAM_TABLES, SCENARIOS, scenarioFor } from "./data/scenarios";
import { buildInspector } from "./inspector";
import { bottleneckId } from "./kpidefs";
import { installHooks } from "./hooks";
import { readUrl, writeUrl } from "./url";
import { App } from "./panels/App";
import { createRenderer, defaultTier } from "../../world/src/renderer";
import { World, type FirstViewGateKind } from "../../world/src/world";
import { PostPass } from "../../world/src/photo1914";
import { Lighting } from "../../world/src/lit/lit";
import { buildGeometry } from "../../world/src/lineLayout";
import { FrameStats, prof } from "../../world/src/perf";
import { PassProfiler } from "../../world/src/passProfile";
import { MATCHED_CAMERAS } from "../../world/src/cameras";
import { Vector2 as THREE_Vector2 } from "three/webgpu";
import { runPerf } from "./perfrun";
import { installLayout } from "./layout";
import { createStickHints } from "./touchhints";
import { AreaController } from "./area";

// readyMs: sim loaded and UI interactive; builtMs: the first scenario's assets placed in the world.
const timing = { readyMs: null as number | null, firstFrameMs: null as number | null, builtMs: null as number | null };

// Panel re-renders (Preact batches them into a microtask after a store change) count in the
// frame profile as "ui.render": they run between frames, outside the animation callback.
options.debounceRendering = (cb: () => void) => queueMicrotask(() => prof.time("ui.render", cb));

/**
 * Diagnosis A/B switches of fe-first-draws (`preshow`, `shadowcolour`): the URL's value, else a
 * default from the build-time variable VITE_HP_DIAG_QUERY (a query string; unset in normal builds),
 * so a whole scripted check (npm run check:ui) can run on an A/B bundle without URL changes.
 */
function diagParam(name: "preshow" | "shadowcolour" | "longlog" | "fvgate"): string | null {
  const own = new URLSearchParams(location.search).get(name);
  if (own !== null) return own;
  const env = (import.meta.env as Record<string, string | undefined>).VITE_HP_DIAG_QUERY;
  return env ? new URLSearchParams(env).get(name) : null;
}

async function main(): Promise<void> {
  const url = readUrl();
  const canvas = document.getElementById("world") as HTMLCanvasElement;
  const params = new ParamIndex(PARAM_TABLES);
  ctx.params = params;
  S.scenario.value = { ...S.scenario.value, state: url.state, slice: url.slice, seed: url.seed };
  installLayout(url.uiHidden);
  render(<App />, document.getElementById("ui")!);

  S.load.value = { phase: "starting renderer", progress: 0.1, errors: [] };
  // Diagnosis only (?diag=perf&passes=1): CPU and GPU time per render pass (world/src/passProfile.ts).
  const diagPasses = new URLSearchParams(location.search).get("diag") === "perf" && new URLSearchParams(location.search).get("passes") === "1";
  const { renderer, backend, note } = await createRenderer(canvas, url.forceWebGL, { trackTimestamp: diagPasses, shadowColourKeep: diagParam("shadowcolour") === "keep" });
  const passProf = diagPasses ? new PassProfiler(renderer) : null;
  if (passProf) Object.assign(window, { __hpPasses: () => passProf.dump(), __hpPassesReset: () => passProf.reset() });
  if (note) console.info(`[renderer] ${note}`);
  const tier = url.tier ?? defaultTier(backend);
  S.quality.value = { tier, renderer: backend };
  // ?lightmaps=unverified (debugging the lighting data only): draw a bake that fails its check.
  if (new URLSearchParams(location.search).get("lightmaps") === "unverified") Lighting.forceUnverified = true;
  if (new URLSearchParams(location.search).get("warm") === "0") World.warmOff = true; // diagnosis A/B only
  if (new URLSearchParams(location.search).get("warmdefer") === "0") World.warmDeferOff = true; // diagnosis A/B only
  if (diagParam("preshow") === "0") World.preShowOff = true; // diagnosis A/B only (fe-first-draws)
  {
    // Diagnosis A/B only (fe-first-view): which second-stage downloads wait for the first view.
    const g = diagParam("fvgate");
    if (g !== null) World.firstViewGate = new Set(g === "none" ? [] : (g.split(",").filter((k) => ["crowd", "bodies", "stages", "fulllm", "dress", "bg"].includes(k)) as FirstViewGateKind[]));
  }
  // Diagnosis (VITE_HP_DIAG_QUERY longlog=1): every frame over 100 ms with its profile rows, sent to the preview server.
  const longLogOn = diagParam("longlog") === "1";
  {
    // Diagnosis only (tools/fe_checks/warm_hidden.ts): a shorter pre-show deadline, ms after navigation.
    const ms = Number(new URLSearchParams(location.search).get("preshowms"));
    if (Number.isFinite(ms) && ms > 0) World.preShowDeadlineMs = Math.min(ms, World.PRESHOW_DEADLINE_MS);
    // Diagnosis only (tools/fe_checks/warm_hidden.ts): hold pre-show open until window.__hpReleasePreShow().
    if (new URLSearchParams(location.search).get("preshowhold") === "1") {
      World.preShowHeld = true;
      (window as unknown as { __hpReleasePreShow?: () => void }).__hpReleasePreShow = () => World.releasePreShowHold();
    }
  }
  if (new URLSearchParams(location.search).get("matshare") === "0") Lighting.shareOff = true; // diagnosis A/B only (frontend r09)
  if (new URLSearchParams(location.search).get("diag") === "perf" && new URLSearchParams(location.search).get("msaa") === "0") World.diagNoMsaa = true;
  if (new URLSearchParams(location.search).get("diag") === "perf" && new URLSearchParams(location.search).get("ao") === "full") PostPass.diagFullDepthAO = true;
  {
    // Diagnosis A/B only (fe-hitch-ab, D141 ruling 1): GTAO off, key shadow map size, near-rig count. Need ?diag=perf,
    // in the URL or (for scripted renders of an A/B bundle) in the build-time VITE_HP_DIAG_QUERY, unset in normal builds.
    const env = (import.meta.env as Record<string, string | undefined>).VITE_HP_DIAG_QUERY;
    const q = new URLSearchParams(new URLSearchParams(location.search).get("diag") === "perf" ? location.search : env ?? "");
    if (q.get("diag") === "perf") {
      if (q.get("gtao") === "0") World.diagNoGtao = true;
      const px = Number(q.get("shadowpx"));
      if (q.get("shadowpx") !== null && Number.isInteger(px) && px >= 256 && px <= 4096) Lighting.diagShadowPx = px;
      const near = Number(q.get("near"));
      if (q.get("near") !== null && Number.isInteger(near) && near >= 0 && near <= 64) World.diagNearWorkers = near;
      // D150 ruling 2: exposure-key readback cadence in frames (0 = none after the first two).
      const rb = Number(q.get("rbevery"));
      if (q.get("rbevery") !== null && Number.isInteger(rb) && rb >= 0 && rb <= 4096) PostPass.diagReadbackEvery = rb;
    }
  }
  const world = new World(renderer, canvas, tier);
  world.applyTier(tier);
  // Background layer (D014): on by default, ?bg=0 turns it off (before the layer streams in).
  world.setBackgroundVisible(url.background);
  S.overlays.value = { ...S.overlays.value, background: url.background };
  if (import.meta.env.DEV) (window as unknown as { __hpWorld: World }).__hpWorld = world; // dev server only (debugging)
  // Diagnosis (?diag=perf, scorer/ui/perf_passes.ts): GPU pass toggles by difference.
  if (new URLSearchParams(location.search).get("diag") === "perf")
    Object.assign(window, {
      __hpDiag: (o: Parameters<World["diag"]>[0]) => world.diag(o),
      __hpDiagRenderer: renderer,
      // TEMP r28 diagnosis (not shipped): what lies under a screen point (fractions, y down): every hit with its mesh, face vertices, region and piece
      __hpR28Pick: async (fx: number, fy: number): Promise<any> => {
        const T = await import("three");
        const rc = new T.Raycaster();
        rc.setFromCamera(new T.Vector2(fx * 2 - 1, 1 - fy * 2), world.rig.camera);
        const vis = (o: any) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
        const hits = rc.intersectObjects(world.scene.children, true).filter((h: any) => vis(h.object)).slice(0, 6);
        return hits.map((h) => {
          const o = h.object as any;
          const chain: string[] = [];
          for (let p: any = o; p; p = p.parent) chain.push(`${p.name}${p.userData.lookRow !== undefined ? `[row ${p.userData.lookRow}]` : ""}`);
          const g = o.geometry as any;
          const uv = g?.getAttribute("uv"), u1 = g?.getAttribute("uv1");
          const f = h.face;
          const vs = f ? [f.a, f.b, f.c] : [];
          return { d: +h.distance.toFixed(4), geom: g?.name, chain: chain.slice(0, 5), verts: vs, region: vs.map((v) => (uv ? Math.floor(uv.getX(v) * 16) : null)), piece: vs.map((v) => (u1 ? Math.round(u1.getY(v)) : null)), point: h.point.toArray().map((x) => +x.toFixed(4)) };
        });
      },
      __hpR28FlashBias: (b: number, nb: number, px: number) => { const sh = world.lit.flashShadow.shadow; sh.bias = b; sh.normalBias = nb; if (px > 0 && sh.mapSize.x !== px) { sh.mapSize.set(px, px); sh.map?.dispose(); (sh as { map: unknown }).map = null; } return [sh.bias, sh.normalBias, sh.mapSize.x]; },
      // TEMP r28 diagnosis (not shipped): key and flash PCF radius
      __hpR28Radius: (k: number, f: number) => { world.lit.key.shadow.radius = k; world.lit.flashShadow.shadow.radius = f; return [world.lit.key.shadow.radius, world.lit.flashShadow.shadow.radius]; },
      // D150 ruling 2: readback cadence switched mid-run (null = default, 0 = none: exposure holds).
      __hpReadbackEvery: (n: number | null) => (PostPass.diagReadbackEvery = n),
    });
  const frames = new FrameStats();
  // Long-frame log (diagnosis of check 5's frames over 100 ms): read-only, outside the __hp API.
  (window as unknown as { __hpLongLog: FrameStats["longLog"] }).__hpLongLog = frames.longLog;
  (window as unknown as { __hpNote: (s: string) => void }).__hpNote = (s) => frames.note(s);
  // Diagnosis (check 6 cap test): frame intervals timed at the start of the frame callback
  // (performance.now()), beside __hp.frameTimes() (rAF timestamps since QA round 07).
  (window as unknown as { __hpCallbackTimes: () => number[] }).__hpCallbackTimes = () => frames.rafTimes();
  (window as unknown as { __hpDiagWorld: { buildTimes: World["buildTimes"] } }).__hpDiagWorld = { buildTimes: world.buildTimes };
  const resize = () => world.resize(window.innerWidth, window.innerHeight);
  resize();
  window.addEventListener("resize", resize);

  S.load.value = { ...S.load.value, phase: "starting simulation worker", progress: 0.3 };
  const client = spawnSimWorker("sim");
  let viewWall = performance.now();
  let firstLoad = true;
  /** Set once a camera mode or pose was applied by the URL, a test hook or the visitor. */
  let cameraChosen = false;
  // The layout as loaded (geometry version 0): the world maps the layout file's places through
  // the live segments relative to it (sim_api v0.4 §3a).
  let loadedLayout: Layout | null = null;
  const clockOf = (t: number) => shiftClock(t, live.layout.value?.shiftMs ?? 0, live.layout.value?.shiftStartClockMs ?? null);
  // Slice 2: the magneto listener is gated by the area controller (ui/src/area.ts): it writes the
  // store while the visitor is in the magneto area, which is always the case on the default load.
  const area = new AreaController(world);
  const magListener: import("./simdriver").DriverListener = {
    onLoaded(layout, scenarioId) {
      live.layout.value = layout;
      live.segmentLog.value = [];
      loadedLayout = layout;
      const geom = buildGeometry(layout, params, layout);
      if (geom.estimates.length) console.info(`[world] ${scenarioId}: placeholder placement\n- ${geom.estimates.join("\n- ")}`);
      frames.quietUntil = performance.now() + 500;
      frames.note(`scenario loaded: ${scenarioId}`);
      world.setDressingState(S.scenario.value.state);
      void world.setGeometry(geom, layout).then(() => {
        frames.note(`world built: ${scenarioId}`);
        if (timing.builtMs === null && world.built) timing.builtMs = performance.now();
        if (firstLoad) {
          firstLoad = false;
          // The default pose only when nobody chose a camera yet: setGeometry resolves after the
          // scenario promise, so a matched camera from the URL (or a user's move) may already be
          // applied, and must not be overridden (QA round 04, C1: renders used the default pose).
          if (!cameraChosen && !url.matched) {
            const p = world.defaultPose();
            actions.teleport(p.position, p.yaw, p.pitch);
            if (url.cam) actions.setCamera(url.cam);
          } else if (url.matched && !cameraChosen) actions.setCamera("matched", url.matched);
        }
      });
    },
    onGeometry(layout) {
      // A segment was added, began closing or was removed (or a restore crossed one): the world
      // redraws line length, stations, men and the props that follow them from the new layout.
      live.layout.value = layout;
      const geom = buildGeometry(layout, params, loadedLayout ?? layout);
      frames.quietUntil = performance.now() + 500;
      frames.note("geometry rebuild (segment)");
      void world.setGeometry(geom, layout).then(() => frames.note("geometry rebuilt (segment)"));
    },
    onSegment(e) {
      live.segmentLog.value = [...live.segmentLog.value.filter((x) => x.t <= e.t), { t: e.t, segment: e.segment, status: e.status }].slice(-50);
      if (e.fresh && e.status !== "open") notify(e.status === "closing" ? `Segment ${e.segment} is closing: no new units enter it; it goes once the units on it have passed.` : `Segment ${e.segment} removed at ${(e.t / 60000).toFixed(1)} min; the line is redrawn.`, "info");
    },
    onView(view, now) {
      const t0 = performance.now();
      live.view.value = view;
      viewWall = performance.now();
      S.time.value = { ...S.time.value, simMs: now, clock: clockOf(now) };
      prof.add("msg.view", performance.now() - t0);
      prof.add("msg.n", 1);
    },
    onTime(now, furthest, minMs) {
      const t0 = performance.now();
      S.time.value = { ...S.time.value, simMs: now, clock: clockOf(now), scrub: { minMs, maxMs: furthest } };
      prof.add("msg.time", performance.now() - t0);
    },
    onKpis(report, window) {
      const t0 = performance.now();
      try {
        onKpis(report, window);
      } finally {
        prof.add("msg.kpis", performance.now() - t0);
        prof.add("msg.n", 1);
      }
    },
    onCommands(commands) {
      S.whatIf.value = { ...S.whatIf.value, commands: [...commands], dirty: commands.length > 0 };
    },
    onError(where, message) {
      notify(`${where}: ${message}`, "error");
    },
    onWarmup(doneMs, totalMs) {
      // D021: the worker runs the warm-up shift from the empty line while the world loads.
      const f = totalMs > 0 ? doneMs / totalMs : 1;
      S.load.value = { ...S.load.value, phase: `running the line through the warm-up shift (${Math.round(f * 100)} %)`, progress: 0.5 + 0.4 * f };
    },
  };
  const driver = new SimDriver(client, area.setMagListener(magListener));
  function onKpis(report: KpiReport | null, window: KpiReport | null): void {
      const k = S.kpi.value;
      const src = window ?? report;
      if (!src) {
        S.kpi.value = { ...k, report: null, window: null, history: [] };
        return;
      }
      const last = k.history[k.history.length - 1];
      const history = !last || src.windowMs[1] - last.t >= 60000 || src.windowMs[1] < last.t
        ? [...(src.windowMs[1] < (last?.t ?? 0) ? [] : k.history), { t: src.windowMs[1], perHour: src.throughput.perHour, wip: src.wip.mean, labourMinPerUnit: src.labourMinPerUnit, bottleneck: bottleneckId(src.bottleneck) }].slice(-240)
        : k.history;
      S.kpi.value = { ...k, report, window, history };
  }
  driver.windowMin = S.kpi.value.windowMin;

  const worldPort: import("./actions").WorldPort = {
    setCameraMode: (mode, id) => {
      const c = mode === "matched" ? MATCHED_CAMERAS[id ?? ""] ?? Object.values(MATCHED_CAMERAS)[0] : null;
      world.matchedId = c ? c.id : null;
      if (c) cameraChosen = true;
      if (c) world.rig.setMatched(c.position, c.yaw, c.pitch, c.hfovDeg);
      else {
        world.rig.hfovDeg = null;
        world.rig.setMode(mode === "matched" ? "fly" : mode);
        world.rig.apply();
      }
    },
    setCameraPose: (p, yaw, pitch) => {
      cameraChosen = true;
      world.matchedId = null;
      world.rig.setPose(p, yaw, pitch);
    },
    setTier: (t) => world.applyTier(t),
    firstViewReady: () => world.whenFirstViewWarmed(),
    setPhoto: (on) => world.setPhoto(on),
    setPhotoFlash: (on) => world.setPhotoFlash(on),
    setBackground: (on) => world.setBackgroundVisible(on),
  };
  const magActions = createActions(driver, worldPort, { start: url.start, firstUntilMs: url.t !== null && url.t >= 0 ? url.t * 1000 : null });
  // ctx.actions routes time and what-if to the active area's simulation (the magneto line's on the default load).
  const actions = area.setMag(driver, magActions, worldPort);
  ctx.actions = actions;
  ctx.goTo = (id) => area.goTo(id);
  (window as unknown as { __hpArea: unknown }).__hpArea = {
    goTo: (id: "magneto" | "johnR") => area.goTo(id),
    stats: () => area.stats(),
    active: () => area.active,
    screenOf: (kind: string, id: string) => area.area?.screenOf(kind, id, world.rig.camera, window.innerWidth, window.innerHeight) ?? null,
    view: () => area.chassisView,
    apply: (cmd: import("../../sim/src/index").Command) => area.apply(cmd),
    // test scripts (tools/fe_checks/johnr_slice2b.ts): slice 1 west-face sash on/off, a unit's drawn position, the walker's pose
    westSash: (hide: boolean) => area.setHideWestSash(hide),
    unitPos: (id: number) => area.area?.unitPos.get(id)?.toArray() ?? null,
    pose: () => ({ position: world.rig.position.toArray(), yaw: world.rig.yaw, mode: world.rig.mode, walkArea: !!world.rig.walkArea }),
  };
  world.rig.onTouch = createStickHints();
  world.rig.onPick = (x, y) => {
    const hit = world.pick(x, y, window.innerWidth, window.innerHeight);
    if (hit) actions.select(hit.kind, hit.id);
    else actions.clearSelection();
  };

  setInspectorBuilder(() => {
    const sel = S.selection.value;
    const layout = live.layout.value;
    const sc = SCENARIOS[S.scenario.value.scenarioId];
    if (!sel || !layout || !sc) return null;
    return buildInspector({
      selection: sel, layout, view: live.view.value, report: S.kpi.value.report, window: S.kpi.value.window,
      windowMin: S.kpi.value.windowMin, scenario: sc, params, originMs: S.time.value.start.originMs,
    });
  });

  effect(() => {
    const ov = S.overlays.value;
    const k = S.kpi.value;
    world.heat = ov.heatmap;
    world.labelsOn = ov.labels;
    const src = k.window ?? k.report;
    const vals: Record<string, number> = {};
    if (src && ov.heatmap !== "off") for (const s of src.stations) vals[s.id] = ov.heatmap === "utilisation" ? s.utilisation : ov.heatmap === "blocked" ? s.blockedShare : s.starvedShare;
    world.heatValues = vals;
  });
  effect(() => {
    world.selection = S.selection.value;
  });

  window.addEventListener("keydown", (e) => {
    const t = e.target as HTMLElement;
    if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA")) return;
    if (e.code === "Space") {
      e.preventDefault();
      actions.togglePlay();
    } else if (e.code === "KeyF") actions.setCamera(S.camera.value.mode === "walk" ? "fly" : "walk");
    else if (e.code === "KeyH") {
      const order = ["off", "utilisation", "blocked", "starved"] as const;
      actions.setOverlay("heatmap", order[(order.indexOf(S.overlays.value.heatmap) + 1) % order.length]);
    } else if (e.code === "KeyP") actions.setOverlay("photo1914", !S.overlays.value.photo1914);
    else if (/^Digit[1-5]$/.test(e.code)) actions.setSpeed(SPEED_PRESETS[Number(e.code.slice(5)) - 1]);
  });

  installHooks({
    driver, actions, frames,
    screenOf: (kind, id) => world.screenOf(kind, id, window.innerWidth, window.innerHeight),
    renderInfo: () => world.stats,
    timing,
    scene: () => world.sceneInfo(),
    drawnViewT: () => world.lastViewTime,
    drawList: () => world.drawList(),
    cameraPose: () => {
      const p = world.rig.position;
      const id = S.camera.value.matchedId ?? url.matched ?? null;
      const c = world.rig.mode === "matched" && id ? MATCHED_CAMERAS[id] : undefined;
      return {
        mode: world.rig.mode, position: [p.x, p.y, p.z], yaw: world.rig.yaw, pitch: world.rig.pitch, hfovDeg: world.rig.hfovDeg,
        matched: c ? { id: c.id, position: c.position, yaw: c.yaw, pitch: c.pitch, hfovDeg: c.hfovDeg } : null,
      };
    },
    setPoseFov: (position, yaw, pitch, hfovDeg) => {
      world.rig.setMatched(position, yaw, pitch, hfovDeg);
      S.camera.value = { ...S.camera.value, mode: "matched", matchedId: undefined, position, yaw, pitch };
    },
    lighting: () => world.exposureInfo(),
    photoTest: (o) => world.photoTest(o),
    lightTest: (o) => world.lightTest(o),
    rectProbe: (o) => world.rectProbe(o),
    lightPoints: (o) => world.lightPoints(o),
  });

  // --------------------------------------------------------------- frame loop
  let last = performance.now();
  let lastCamSync = 0;
  let lastUrl = 0;
  // Streaming indicator: later content (bodies, lightmaps, dressing, the load-time warm-up of
  // materials) still arriving after the first view; the frame rate is not representative yet.
  const streamEl = document.createElement("div");
  streamEl.setAttribute("data-testid", "load-streaming");
  streamEl.className = "load-streaming";
  streamEl.textContent = "Loading detail…";
  streamEl.style.display = "none";
  document.body.appendChild(streamEl);
  let lastStream = 0;
  const pipes = (renderer as unknown as { _pipelines?: { caches: Map<unknown, unknown>; programs: { vertex: Map<unknown, unknown>; fragment: Map<unknown, unknown> } } })._pipelines;
  const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
  let lastPipes = 0;
  /** Frames rendered so far (diagnosis: the frame a first draw fell in, window.__firstDraws). */
  let diagFrameNo = 0;
  // Diagnosis (?diag=pipes): which object made each new pipeline, and when (window.__pipeLog).
  if (pipes && (new URLSearchParams(location.search).get("diag") === "pipes" || longLogOn)) {
    // Material counts in the scene (fe-first-draws): meshes, distinct material objects, names and
    // program cache keys (customProgramCacheKey), and the node builder cache size (window.__matStats).
    (window as unknown as { __matStats: () => unknown }).__matStats = () => {
      const objs = new Set<unknown>();
      const names = new Set<string>();
      const keys = new Map<string, number>();
      let meshes = 0;
      world.scene.traverse((o) => {
        const m = o as unknown as { isMesh?: boolean; material?: unknown };
        if (!m.isMesh || !m.material) return;
        meshes++;
        for (const mat of (Array.isArray(m.material) ? m.material : [m.material]) as { name?: string; type?: string; customProgramCacheKey?: () => string }[]) {
          if (objs.has(mat)) continue;
          objs.add(mat);
          names.add(`${mat.type}:${mat.name ?? ""}`);
          const k = `${mat.type}|${mat.customProgramCacheKey?.() ?? ""}`;
          keys.set(k, (keys.get(k) ?? 0) + 1);
        }
      });
      const nm = (renderer as unknown as { _nodes?: { nodeBuilderCache?: Map<unknown, unknown> } })._nodes;
      return { meshes, materialObjects: objs.size, materialNames: names.size, programKeys: keys.size, nodeBuilderCache: nm?.nodeBuilderCache?.size ?? null };
    };
    const p = pipes as unknown as { getForRender: (ro: { object?: { name?: string; parent?: { name?: string } | null }; material?: { type?: string; name?: string } }, ...a: unknown[]) => unknown; caches: Map<unknown, unknown> };
    const orig = p.getForRender.bind(p);
    const log: { t: number; sim: number; frame: number; afterReady: boolean; programs: number; object: string; material: string; parent: string }[] = ((window as unknown as { __pipeLog: unknown[] }).__pipeLog = []) as never;
    p.getForRender = (ro, ...a) => {
      const n = p.caches.size;
      const r = orig(ro, ...a);
      if (p.caches.size > n) {
        const keys = [...p.caches.keys()];
        const o = ro.object as { name?: string; parent?: { name?: string } | null; id?: number; matrixWorld?: { determinant(): number } } | undefined;
        log.push({ t: Math.round(performance.now()), sim: driver.now, frame: diagFrameNo, afterReady: timing.readyMs !== null, programs: pipes.programs.vertex.size + pipes.programs.fragment.size, object: `${o?.name ?? "?"}#${o?.id ?? ""}${o?.matrixWorld && o.matrixWorld.determinant() < 0 ? " mirrored" : ""}${(o as { instanceMatrix?: { count: number } } | undefined)?.instanceMatrix ? ` cap ${(o as unknown as { instanceMatrix: { count: number } }).instanceMatrix.count}` : ""}`, material: `${ro.material?.type}:${ro.material?.name ?? ""}`, parent: `${o?.parent?.name ?? ""} key ${String(keys[keys.length - 1]).slice(0, 24)}` });
      }
      return r;
    };
    // Node builds (JS shader generation, no new pipeline needed): calls over 2 ms (window.__nodeLog).
    const nm = (renderer as unknown as { _nodes?: { getForRender: (ro: { object?: { name?: string; id?: number }; material?: { type?: string; name?: string } }, ...a: unknown[]) => unknown } })._nodes;
    if (nm) {
      // Node builder states created, how many object-specific (never cached), cache size
      // (window.__nbStats; perf hunt after QA round 08: 490 built, 0 object-specific, 477 keys).
      {
        const nmx = nm as unknown as { _createNodeBuilderState: (b: { objectSpecific: boolean; object?: { name?: string }; material?: { name?: string } }) => unknown; nodeBuilderCache: Map<unknown, unknown> };
        const st = ((window as unknown as { __nbStats: unknown }).__nbStats = { built: 0, objectSpecific: 0, names: [] as string[], all: [] as unknown[], cache: () => nmx.nodeBuilderCache.size }) as { built: number; objectSpecific: number; names: string[]; all: unknown[] };
        const o2 = nmx._createNodeBuilderState.bind(nmx);
        nmx._createNodeBuilderState = (b) => {
          st.built++;
          // Every build: material, its type, the object kind and when (node build sharing, FE r09).
          const bo = b.object as { name?: string; isInstancedMesh?: boolean; isSkinnedMesh?: boolean } | undefined;
          const bm = b.material as { name?: string; type?: string; userData?: { slot?: string } } | undefined;
          // fe-first-draws: what made this build distinct (geometry layout, shadow receipt, side) and
          // a hash of the generated code, to count builds whose code another build already made.
          const bx = b as unknown as { vertexShader?: string; fragmentShader?: string; computeShader?: string; object?: { geometry?: { attributes?: Record<string, { itemSize?: number }> }; receiveShadow?: boolean }; material?: { side?: number; id?: number } };
          const code = `${bx.vertexShader ?? ""}\n${bx.fragmentShader ?? ""}${bx.computeShader ?? ""}`;
          let hc = 2166136261;
          for (let i = 0; i < code.length; i++) hc = Math.imul(hc ^ code.charCodeAt(i), 16777619);
          const attrs = Object.entries(bx.object?.geometry?.attributes ?? {}).map(([k, a]) => `${k}${a.itemSize ?? ""}`).sort().join(",");
          if (st.all.length < 4000) st.all.push({ t: Math.round(performance.now()), mat: bm?.name ?? "", type: bm?.type ?? "", slot: bm?.userData?.slot ?? "", obj: bo?.name ?? "", inst: !!bo?.isInstancedMesh, skin: !!bo?.isSkinnedMesh, code: (hc >>> 0).toString(16) + ":" + code.length, attrs, recv: !!bx.object?.receiveShadow, side: bx.material?.side ?? -1, matId: bx.material?.id ?? -1 });
          if (b.objectSpecific) {
            st.objectSpecific++;
            if (st.names.length < 400) st.names.push(`${b.object?.name}|${b.material?.name}`);
          }
          return o2(b);
        };
      }
      const nlog: { t: number; ms: number; object: string; material: string }[] = ((window as unknown as { __nodeLog: unknown[] }).__nodeLog = []) as never;
      // First draws (fe-first-draws): every getForRender call that created a node builder state,
      // with its frame number, whether "ready" had passed, and its cost (window.__firstDraws).
      const nbs = (window as unknown as { __nbStats: { built: number } }).__nbStats;
      const fdlog: { t: number; ms: number; frame: number; afterReady: boolean; mat: string; obj: string; pass: string }[] = ((window as unknown as { __firstDraws: unknown[] }).__firstDraws = []) as never;
      const origN = nm.getForRender.bind(nm);
      nm.getForRender = (ro, ...a) => {
        const t0 = performance.now();
        const b0 = nbs.built;
        const r = origN(ro, ...a);
        const ms = performance.now() - t0;
        if (nbs.built > b0) prof.add("nodes.built", nbs.built - b0);
        if (nbs.built > b0 && fdlog.length < 8000) {
          const rx = ro as unknown as { scene?: { overrideMaterial?: unknown } };
          fdlog.push({ t: Math.round(t0), ms: +ms.toFixed(2), frame: diagFrameNo, afterReady: timing.readyMs !== null, mat: ro.material?.name ?? "", obj: ro.object?.name ?? "", pass: rx.scene?.overrideMaterial ? "override" : "colour" });
        }
        if (ms > 2) {
          prof.add("nodes.ms", ms);
          if (nlog.length < 2000) nlog.push({ t: Math.round(t0), ms: +ms.toFixed(1), object: `${ro.object?.name ?? "?"}#${ro.object?.id ?? ""}`, material: `${ro.material?.type}:${ro.material?.name ?? ""}` });
        }
        return r;
      };
    }
  }
  // D037 item 5 (QA round 07 N7): the default warm open runs at 1x as soon as the first view is
  // up, without a key press (D021: "the viewer opens on a running line"). It opens paused for a
  // render (?render=1 or a matched camera), on the explicit empty-line start (?t0=cold, the
  // analysis entry every check-5 capability run uses), with ?paused=1, and when the visitor asks
  // the system for reduced motion.
  const reducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const openPaused = url.render || !!url.matched || url.start === "cold" || url.paused || reducedMotion || new URLSearchParams(location.search).get("perf") === "1";
  let autoplayDue = !openPaused;
  if (reducedMotion && !url.render && !url.matched) notify("Opened paused (reduced motion). Press Space or the play button to run the line.", "info", 10000);
  let lastProgs = 0;
  let lastHeap = 0;
  let lastTex = 0;
  let lastGeo = 0;
  const frameLoop = (rafTs?: number) => {
    const now = performance.now();
    // Frame intervals from the requestAnimationFrame timestamp (the frame's vsync-aligned begin
    // time), not from performance.now() at the start of the callback: the callback starts late
    // whenever a worker message or a panel render runs first, and the next interval then reads
    // short (QA round 07 N6: 1.6 to 2.3 % of frames "faster than the cap" were this jitter; the
    // rAF series of the same frames has none). The callback-start series stays as a diagnosis
    // (window.__hpCallbackTimes).
    const frameTs = typeof rafTs === "number" ? rafTs : now;
    frames.markRaf(now);
    const dt = (now - last) / 1000;
    last = now;
    const fdt = frames.mark(frameTs);
    prof.commit(now, fdt);
    if (longLogOn && fdt > 100) {
      // Diagnosis (fe-first-draws long-frame attribution): the frame that just ended and the one
      // before it, with the last noted event, to the preview server (ui/vite.config.ts).
      const d = prof.dump(2);
      const ll = frames.longLog[frames.longLog.length - 1];
      try {
        navigator.sendBeacon("/__hp_longlog", JSON.stringify({ href: location.search, ready: S.load.value.phase === "ready", dt: +fdt.toFixed(1), note: ll?.note ?? "", sinceNoteMs: ll?.sinceNoteMs ?? null, quiet: now <= frames.quietUntil, cols: d.cols, rows: d.rows }));
      } catch {
        /* diagnosis only */
      }
    }
    prof.time("sim.tick", () => driver.tick(dt));
    // The line is drawn from the magneto simulation whatever area the panels show (ui/src/area.ts).
    const magOn = area.active === "magneto";
    const view = magOn ? live.view.value : area.magView;
    const running = magOn ? S.time.value.running : driver.running;
    const speed = magOn ? S.time.value.speed : driver.speed;
    const vt = view ? view.t : 0;
    const T = running ? Math.min(Math.max(driver.target, vt), vt + (now - (magOn ? viewWall : area.magViewWall)) * speed) : vt;
    prof.time("rig", () => world.rig.update(dt));
    area.frame(dt, now);
    world.update({ view, t: T, speed, running, dt, unitOps: driver.unitOps, lastEnd: driver.lastEnd });
    world.render();
    diagFrameNo++;
    passProf?.endFrame();
    prof.time("labels", () => world.updateLabels(window.innerWidth, window.innerHeight));
    const work = performance.now() - now;
    frames.markWork(work);
    prof.add("work", work);
    if (pipes) {
      const p = pipes.caches.size;
      const g = pipes.programs.vertex.size + pipes.programs.fragment.size;
      prof.add("new.pipelines", p - lastPipes);
      prof.add("new.programs", g - lastProgs);
      lastPipes = p;
      lastProgs = g;
    }
    {
      // Textures and geometries the renderer holds: a rise is an upload in this frame (diagnosis).
      const mi = (renderer.info as unknown as { memory?: { textures?: number; geometries?: number } }).memory;
      const tx = mi?.textures ?? 0;
      const gm = mi?.geometries ?? 0;
      if (tx > lastTex) prof.add("new.textures", tx - lastTex);
      if (gm > lastGeo) prof.add("new.geometries", gm - lastGeo);
      lastTex = tx;
      lastGeo = gm;
    }
    if (mem) {
      const h = mem.usedJSHeapSize;
      prof.add("heapMB", h / 2 ** 20);
      if (h < lastHeap) prof.add("heap.dropMB", (lastHeap - h) / 2 ** 20);
      lastHeap = h;
    }
    if (timing.firstFrameMs === null && S.load.value.phase === "ready" && view) timing.firstFrameMs = now;
    if (autoplayDue && timing.readyMs !== null && world.built && view) {
      autoplayDue = false;
      if (!S.time.value.running) actions.play();
    }
    if (now - lastCamSync > 150) {
      lastCamSync = now;
      const p = world.rig.position;
      S.camera.value = { ...S.camera.value, mode: world.rig.mode, position: [+p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3)], yaw: +world.rig.yaw.toFixed(4), pitch: +world.rig.pitch.toFixed(4) };
    }
    if (now - lastStream > 250) {
      lastStream = now;
      const show = S.load.value.phase === "ready" && world.loadStage === "streaming" && !document.body.classList.contains("render-mode");
      if ((streamEl.style.display !== "none") !== show) streamEl.style.display = show ? "block" : "none";
    }
    if (now - lastUrl > 2000 && S.load.value.phase === "ready" && magOn) {
      lastUrl = now;
      const sc = S.scenario.value;
      writeUrl({ state: sc.state, slice: sc.slice, seed: sc.seed, tSec: driver.now / 1000, cam: S.camera.value.mode, tier: S.quality.value.tier, background: S.overlays.value.background, start: S.time.value.start.mode });
    }
  };
  renderer.setAnimationLoop(frameLoop);
  // Diagnosis only (?diag=perf&passes=1, frontend performance review): renders n frames of the
  // current view back to back outside requestAnimationFrame (camera and sim held), then waits for
  // the GPU. Wall ms per frame = max(CPU submit, GPU) per frame, without the 60 Hz cap; with
  // __hpDiag toggles it measures what a feature costs. The animation loop is restored after.
  if (passProf) {
    Object.assign(window, {
      __hpBench: async (n = 60) => {
        renderer.setAnimationLoop(null);
        try {
          const view = live.view.value;
          const T = view ? view.t : 0;
          // As three's animation loop does per frame (common/Animation.js): without a new node
          // frame the scene pass (a FRAME-updated PassNode) is not drawn again.
          const r3 = renderer as unknown as { info: { autoReset: boolean; reset(): void; frame: number }; _nodes: { nodeFrame: { update(): void; frameId: number } } };
          const f = () => {
            if (r3.info.autoReset) r3.info.reset();
            r3._nodes.nodeFrame.update();
            r3.info.frame = r3._nodes.nodeFrame.frameId;
            world.update({ view, t: T, speed: S.time.value.speed, running: false, dt: 1 / 60, unitOps: driver.unitOps, lastEnd: driver.lastEnd });
            world.render();
          };
          const be = renderer.backend as unknown as { device?: { queue: { onSubmittedWorkDone(): Promise<void> } }; gl?: { finish(): void } };
          const done = async () => (be.device ? be.device.queue.onSubmittedWorkDone() : be.gl?.finish());
          for (let i = 0; i < 5; i++) f();
          await done();
          let cpu = 0;
          const t0 = performance.now();
          for (let i = 0; i < n; i++) {
            const c0 = performance.now();
            f();
            cpu += performance.now() - c0;
          }
          await done();
          const ms = (performance.now() - t0) / n;
          return { frames: n, msPerFrame: +ms.toFixed(3), cpuMsPerFrame: +(cpu / n).toFixed(3) };
        } finally {
          last = performance.now();
          renderer.setAnimationLoop(frameLoop);
        }
      },
    });
  }

  // --------------------------------------------------------------- first scenario
  const first = url.scenario && SCENARIOS[url.scenario] ? url.scenario : scenarioFor(url.slice, url.state);
  try {
    // Render and photo set-up before the first load (fe-first-draws): the flash light and the photo
    // pass change the lighting and post state every material is built against, so set after the
    // load they rebuilt every material in the frames right after ready, where pre-show had already
    // left the load stage "complete" and the exposure "settled" (an intermittent matched render
    // drawn a few frames after about 100 rebuilds). Set here, pre-show builds them once.
    if (url.render) {
      document.body.classList.add("render-mode");
      world.freezePhotoGrain(url.seed);
      world.crowd.fadeMs = 0; // frozen frames: a loaded body's men show at once
      // The photographer's flash belongs to the photograph, so only matched renders carry it.
      if (url.matched) world.setFlash(url.matched);
      world.roots.dbg.visible = false; // dbg is never in QA renders (world_scene.md §5)
    }
    if (url.photo) actions.setOverlay("photo1914", true);
    if (first === scenarioFor(url.slice, url.state)) await actions.setState(url.state);
    else await actions.setScenario(first);
    // ?t is absolute simulated time from the empty line (the run opened cold when it is earlier than the warm-up's end).
    if (url.t && url.t > 0 && url.t * 1000 > driver.now) await actions.stepBy(url.t * 1000 - driver.now);
    if (url.matched) actions.setCamera("matched", url.matched);
    timing.readyMs = performance.now();
    // On-device performance run (docs/qa/phone_run.md): ?perf=1[&perfSeconds=60].
    const q = new URLSearchParams(location.search);
    // Slice 2: ?area=johnR opens in the John R Final Assembly room (State B chassis lines).
    if (q.get("area") === "johnR") {
      cameraChosen = true;
      void area.goTo("johnR");
    }
    if (q.get("perf") === "1") {
      const secs = Number(q.get("perfSeconds"));
      const size = new THREE_Vector2();
      void runPerf(
        { actions, timing, loadStage: () => world.loadStage, canvasSize: () => (renderer.getDrawingBufferSize(size), [size.x, size.y]) },
        Number.isFinite(secs) && secs >= 5 ? Math.min(secs, 300) : 60,
      );
    }
  } catch (e) {
    S.load.value = { ...S.load.value, phase: "failed", errors: [...S.load.value.errors, (e as Error).message] };
    console.error(e);
  }
}

void main().catch((e: unknown) => {
  S.load.value = { phase: "failed", progress: 0, errors: [String((e as Error)?.message ?? e)] };
  console.error(e);
});
