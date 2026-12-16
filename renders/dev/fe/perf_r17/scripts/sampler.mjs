// Part 4 sampler (diagnosis only): every 5 s, from outside the app, records free memory, swap,
// load, thermal pressure, MTLCompilerService CPU (delta of cumulative time), the CPU of every
// Chrome GPU process of the playwright browser, and their footprint (IOAccelerator = GPU memory).
// vmmap --summary on the GPU process every 60 s. Writes JSON lines. Stops when the stop file appears.
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync } from "node:fs";

const [out, stopFile, markerFile] = process.argv.slice(2);
const sh = (cmd, args) => { try { return execFileSync(cmd, args, { encoding: "utf8", timeout: 20000, maxBuffer: 64 << 20 }); } catch (e) { return String(e.stdout ?? ""); } };
const secs = (t) => { // ps TIME: [[dd-]hh:]mm:ss.cc
  let d = 0; if (t.includes("-")) { const [a, b] = t.split("-"); d = +a; t = b; }
  const p = t.split(":").map(Number); let s = 0; for (const x of p) s = s * 60 + x; return d * 86400 + s;
};
let prev = new Map(); let prevT = Date.now(); let n = 0;
const t0 = Date.now();
while (!existsSync(stopFile)) {
  const now = Date.now();
  const ps = sh("ps", ["-Ao", "pid=,ppid=,time=,command="]).split("\n").filter(Boolean);
  const cur = new Map(); const rows = [];
  for (const line of ps) {
    const m = line.trim().match(/^(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/); if (!m) continue;
    const pid = +m[1]; const c = secs(m[3]); cur.set(pid, c);
    rows.push({ pid, ppid: +m[2], cpu: c, cmd: m[4] });
  }
  const dt = (now - prevT) / 1000;
  const rate = (pid) => (prev.has(pid) ? +((cur.get(pid) - prev.get(pid)) / dt).toFixed(2) : null);
  const mtl = rows.filter((r) => r.cmd.includes("MTLCompilerService")).map((r) => ({ pid: r.pid, cores: rate(r.pid) }));
  const gpu = rows.filter((r) => r.cmd.includes("--type=gpu-process") && r.cmd.includes("Google Chrome")).map((r) => ({ pid: r.pid, cores: rate(r.pid) }));
  const renderers = rows.filter((r) => r.cmd.includes("--type=renderer") && r.cmd.includes("Google Chrome") && r.cmd.includes("playwright")).map((r) => ({ pid: r.pid, cores: rate(r.pid) }));
  const fp = gpu.map((g) => {
    const t = sh("footprint", ["-p", String(g.pid)]);
    const tot = t.match(/Footprint:\s+([\d.]+\s+\w+)/)?.[1] ?? null;
    const acc = t.match(/^\s*([\d.]+\s+\w+)\s+[\d.]+ \w+\s+[\d.]+ \w+\s+\d+\s+IOAccelerator \(graphics\)/m)?.[1] ?? null;
    const ios = t.match(/^\s*([\d.]+\s+\w+)\s+[\d.]+ \w+\s+[\d.]+ \w+\s+\d+\s+IOSurface/m)?.[1] ?? null;
    return { pid: g.pid, footprint: tot, ioAccelerator: acc, ioSurface: ios };
  });
  let vmmap = null;
  if (n % 12 === 6 && gpu.length) {
    const v = sh("vmmap", ["--summary", String(gpu[0].pid)]);
    vmmap = { pid: gpu[0].pid, physFootprint: v.match(/Physical footprint:\s+(\S+)/)?.[1] ?? null, physPeak: v.match(/Physical footprint \(peak\):\s+(\S+)/)?.[1] ?? null, ioAccel: v.match(/^IOAccelerator \(graphics\)\s+(.*)$/m)?.[1]?.trim() ?? null };
  }
  const vm = sh("vm_stat", []);
  const page = 16384;
  const pg = (k) => +(vm.match(new RegExp(k + ":\\s+(\\d+)"))?.[1] ?? 0);
  const swap = sh("sysctl", ["-n", "vm.swapusage"]).match(/used = ([\d.]+)M/)?.[1];
  const load = sh("sysctl", ["-n", "vm.loadavg"]).trim();
  const therm = sh("notifyutil", ["-g", "com.apple.system.thermalpressurelevel"]).trim().split(" ").pop();
  const marker = existsSync(markerFile) ? readFileSync(markerFile, "utf8").trim() : "";
  appendFileSync(out, JSON.stringify({ t: +((now - t0) / 1000).toFixed(1), iso: new Date(now).toISOString(), run: marker, freeMB: Math.round(pg("Pages free") * page / 2 ** 20), inactiveMB: Math.round(pg("Pages inactive") * page / 2 ** 20), compressedMB: Math.round(pg("Pages occupied by compressor") * page / 2 ** 20), swapoutsTotal: pg("Swapouts"), swapUsedMB: swap ? +swap : null, load, thermalPressure: therm, mtl, chromeGpu: gpu, chromeRenderers: renderers, footprint: fp, vmmap }) + "\n");
  prev = cur; prevT = now; n++;
  const wait = 5000 - (Date.now() - now);
  if (wait > 0) execFileSync("/bin/sleep", [String(wait / 1000)]);
}
