// The story as a visitor sees it, without the page: the same scenes, the same steps of both plants as a capture of the page takes (main.ts, simhost.ts), and what of it is shown.
import type { StageFrame, Year } from "../../contract";
import { Beats } from "../../core/beat";
import { Plant } from "../../core/test/helpers";
import { tooNear } from "../../core/near";
import { FINEST } from "../../core/ride";
import { BEATS, HEADING, HERO, LAST, SCENES } from "../scenes";
import { Story } from "../story";
import type { Pose, Scene } from "../scene";
import { WAY } from "../way";

export interface Shot { /** Seconds of the film and of the scene. */ t: number; s: number; scene: string; year: Year; at: Pose; fov: number; f: StageFrame; plant: number; rate: number; /** The picture before still lies over this one, wholly or in part. */ covered: boolean }
/** `only`: scenes to look at; all others are run through, for what is shown depends on what was before. */
export function film(each: (q: Shot) => void, fps = 30, scenes: readonly Scene[] = SCENES, only?: ReadonlySet<string>): void {
  const plants: Partial<Record<Year, Plant>> = {}, dt = 1 / fps; let year: Year | null = null, covered = 0;
  const last = Math.max(...scenes.map((q, i) => (!only || only.has(q.id) ? i : -1)));
  const s = new Story(scenes, { keep: () => undefined, kept: () => true, beside: () => undefined, hold: () => { covered = 1; }, reveal: (a) => { covered = 1 - a; }, release: () => { covered = 0; }, cut: () => undefined, words: () => undefined, fast: () => undefined, dark: () => undefined, over: () => undefined, ready: () => true, room: () => undefined,
    place: (q, at) => { year = q.year; if (plants[year]) return; const p = (plants[year] = new Plant(year)); if (year === "1913") { p.seekPage(at, 30, 0.1); p.beats(new Beats(BEATS, p.origin)); } else p.seek(at, 30, 0.1); p.director.finest = FINEST; } });
  s.heroes = { "1913": HERO["1913"], "1914": HERO["1914"] }; s.start();
  let was: { at: Pose; fov: number } | null = null; let yaw: number = HEADING[0]; const pitch: number = HEADING[1];
  for (let n = 0; ; n++) {
    if (n) s.advance(dt); if (!s.running || s.i > last) break; if (s.inRoom) continue; const p = plants[s.scene.year]!, q = s.scene; p.director.finest = s.finest; const off = p.t > BEATS[BEATS.length - 1].to - 1e-3;
    if (q.plant.shots) while (s.plant - p.t > 0.5) p.to(p.t + (s.plant - p.t > 10 ? 2 : 0.5)); // as takesOf has it
    else if (q.year !== "1913" || off) while (s.plant - p.t > 2.05) p.to(p.t + 2); // and what is passed over in a cut
    const g = q.year === "1913" && !off ? p.toBeat(s.plant) : p.to(s.plant), f: StageFrame = { ...g, dt, speed: Math.max(0.02, s.rate) };
    let pose: { at: Pose; fov: number } | null = null;
    if (q.camera === null) { const k = Math.max(1, WAY.findIndex((w) => w[0] >= s.s)), a = WAY[k - 1], b = WAY[k], u = Math.max(0, Math.min(1, (s.s - a[0]) / (b[0] - a[0]))), x = a[1] + (b[1] - a[1]) * u, z = a[2] + (b[2] - a[2]) * u, m = f.men.find((w) => w.id === HERO["1913"])!; const to = Math.atan2(-(m.x - x), -(m.z - z)), turn = ((((to - yaw + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI; if (s.s > 0.4) yaw += turn * (1 - Math.exp(-dt * 2)); pose = { at: [x, 1.66, z, yaw, s.s < 1.5 ? pitch : -0.2], fov: 58 }; }
    const v: { at: Pose; fov: number } = s.pose(f, pose ?? undefined) ?? pose ?? was! /* a cut out of a walked scene: its last eye stays until the next is seen */, e = { x: v.at[0], y: v.at[1], z: v.at[2] }, seen = s.view({ ...f, men: f.men.filter((m) => !tooNear(m, f, e)) }), held = s.still(seen), shown = held ? held.f : seen; was = v;
    if (only && !only.has(q.id)) continue; if (s.unseen || q.dark) continue; // of a scene in the dark, or in a place of its own, nothing of the hall is seen
    each({ t: s.t, s: s.s, scene: q.id, year: q.year, at: v.at, fov: v.fov, f: shown, plant: s.plant, rate: s.rate, covered: covered > 0.5 });
  }
}
export { LAST };
