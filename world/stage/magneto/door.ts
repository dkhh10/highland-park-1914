// The way into the magneto room and back, for the visitor's page (main.ts): the picture goes dark, the other place is loaded when it is wanted for the first
// time, and comes up again. The plant of the hall stands still meanwhile and goes on when he is back.
import type * as THREE from "three/webgpu";
import type { StageContext, WalkBlocker, Year } from "../contract";
import type { Pipeline } from "../core/pipeline";
import type { Visitor } from "../core/controls";
import type { Crowd } from "../men/crowd";
import type { Room } from "./index";
import { START, START_LOOK } from "../core/plan";
import { Cast } from "./wheel";

export interface DoorHost {
  pipe: Pipeline; scene: THREE.Scene; ctx(): StageContext; crowd(): Crowd; visitor: Visitor;
  /** How dark the picture is, 0..1. */ dark(v: number): void; /** The page waits for this, and draws nothing meanwhile. */ wait(work: Promise<unknown>): void;
  /** One picture, unseen. */ draw(): Promise<unknown>; /** The page is of this year now. */ year(y: Year): void; words(big: string, small: string, seconds: number): void; sign(text: string): void;
}
/** Seconds to dark and out of it; the change of year; how fast time runs with N, and for how many seconds of the plant (estimates). */
const DIM = 0.45, FADE = 1.1, FAST = 8, HURRY = 75;
const SAYS: Record<Year, [string, string]> = {
  "1913": ["1913", "Flywheel magnetos. Each man does a little and pushes the wheel to the next. The place of this line in the plant is an estimate."],
  "1914": ["1914", "The same work on a moving chain, eight inches higher. The place of this line in the plant is an estimate."],
};
export class Door {
  room: Room | null = null; inside = false; rate = 1;
  private busy: { t: number; back: boolean; work: () => Promise<void>; done: boolean } | null = null; private fade = -1; private hurry = 0; private warmed = false; private away: [number, number, number, number, number] | null = null; private last = 0;
  constructor(private readonly h: DoorHost) {}
  /** Something is under way: no key, no walk. */
  get moves(): boolean { return this.coming || this.busy !== null || this.fade >= 0; }
  private through(work: () => Promise<void>): void { if (!this.busy) this.busy = { t: 0, back: false, work, done: false }; }
  private coming = false; private loading: Promise<void> | null = null; private ahead: Promise<unknown> | null = null;
  private load(y: Year): Promise<void> { return (this.loading ??= import("./index").then(async (m) => { this.room = await m.Room.open(this.h.ctx(), this.h.pipe.sunLight, this.h.crowd(), y); }).catch((e) => { this.loading = null; throw e; })); }
  /** Lets the page draw when a piece of work behind the picture has taken 8 ms; 40 ms when he has chosen the room and waits for it. */
  private since = 0; private readonly rest = async (): Promise<void> => { if (performance.now() - this.since < (this.coming ? 40 : 8)) return; await new Promise((r) => setTimeout(r)); this.since = performance.now(); };
  /** The map is open, he may go there: the room is loaded behind the picture, and its shaders are made. */
  prepare(y: Year): void { if (this.loading) return; this.ahead = this.load(y).then(async () => { await this.room!.ready(); await this.h.pipe.prepare(this.room!.scene, this.room!.all); await this.room!.rehearse(this.rest); }).catch(() => undefined); }
  /** The story shows the room (story/scenes.ts, `room`): everything of it is made ready behind its title or its first scenes, in pieces. `men` are the ones of its three pictures. */
  readonly cast = new Cast(); private told: Promise<void> | null = null;
  /** `still`: does these pieces of work, one between two pictures, while the picture that is shown does not move. */
  forStory(still: (pieces: (() => void)[]) => Promise<void>): Promise<void> {
    return (this.told ??= (async () => {
      await this.load("1913"); const r = this.room!; await r.ready(); await this.h.pipe.prepare(r.scene, r.all); await this.cast.prepare(r, this.rest);
      await still(this.pieces(r)); r.led = null; r.set("1913"); this.warmed = true;
    })().catch((e) => { if (e) console.error("magneto room for the story", e); else this.told = null; }));
  }
  /** Everything of the room is drawn once, a few things at a time: only then the graphics chip has it. In one go that was a picture of half a second. */
  private pieces(r: Room): (() => void)[] {
    const { pipe, scene, draw } = this.h, things: THREE.Object3D[] = [], N = 8, part = (f: (o: THREE.Object3D, i: number) => boolean) => { const undo = r.all(); things.forEach((o, i) => { o.visible = f(o, i); }); pipe.enter(r.scene); void draw(); undo(); pipe.enter(scene); };
    r.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) things.push(o); });
    return [...(["push", "chain"] as const).map((k) => () => { r.set(k === "push" ? "1913" : "1914"); this.cast.lead(r, k, 0, 0, 0); r.update(0, 0); }), ...Array.from({ length: N }, (_, n) => () => part((_o, i) => i % N === n))];
  }
  get told_(): boolean { return this.warmed && this.cast.done; }
  /** The story goes into the room, to this year of it, or back to the hall. At once: the picture held belongs to the story. */
  tell(y: Year | null): void { const { pipe, scene } = this.h; if (y) { this.inside = true; this.away ??= [START.x, START.eye, START.z, START_LOOK.yaw, START_LOOK.pitch]; this.room!.set(y); pipe.enter(this.room!.scene); } else { this.inside = false; pipe.enter(scene); } }
  /** To the room, in this year. */
  go(y: Year, at?: { x: number; z: number; yaw: number; pitch: number }): void {
    if (this.warmed) return this.through(() => this.enter(y, at));
    // the picture goes dark only when the room is ready behind it; until then the hall goes on
    this.h.words("", "To the flywheel magneto line", 30); this.prepare(y); this.coming = true; void (this.ahead ?? Promise.resolve()).then(() => { this.coming = false; this.through(() => this.enter(y, at)); });
  }
  async enter(y: Year, at?: { x: number; z: number; yaw: number; pitch: number }): Promise<void> {
    const { pipe, visitor: v } = this.h; await this.load(y); await this.ahead; await this.room!.turn(y);
    if (!this.inside) this.away = [v.x, v.y, v.z, v.yaw, v.pitch]; this.inside = true; this.h.year(y); await this.room!.turn(y); /* after the hall, which sets sun and place for itself */ v.fly = false; const e = at ?? this.room!.entry(y); v.set(e.x, 1.66, e.z, e.yaw, e.pitch); pipe.enter(this.room!.scene); if (!this.warmed) { this.warmed = true; await this.room!.warm(this.h.draw); pipe.cut(); } this.h.words(...SAYS[y], 8);
  }
  /** Back to the hall: to the place he left, or to another one. */
  leave(after?: () => void): void { this.through(async () => { const { pipe, scene, visitor: v } = this.h; this.inside = false; this.fast(false); if (this.away) v.set(...this.away); pipe.enter(scene); this.h.year(this.room!.year); after?.(); pipe.cut(); }); }
  /** The same place in the other year: one picture goes over into the other. */
  turn(y: Year): void {
    if (this.moves || !this.room || y === this.room.year) return; const { pipe } = this.h, r = this.room; this.fast(false);
    this.h.wait(r.ready().then(async () => { if (pipe.full) { pipe.hold(); pipe.pinned = true; } this.h.year(y); await r.turn(y); pipe.enter(r.scene); this.fade = 0; this.h.words(...SAYS[y], 7); }));
  }
  /** The other year at once, behind a picture that somebody else holds (wheel.ts). */
  async swap(y: Year): Promise<void> { const r = this.room!; await r.ready(); this.h.year(y); await r.turn(y); this.h.pipe.enter(r.scene); }
  /** N: time runs faster for a while. */
  fast(on = this.hurry <= 0): void { this.hurry = on ? HURRY : 0; this.h.sign(on ? "time runs faster" : ""); }
  /** Before every picture. */
  advance(dt: number): void {
    const b = this.busy;
    if (b) {
      b.t += dt; if (!b.back) { this.h.dark(Math.min(1, b.t / DIM)); if (b.t >= DIM && !b.done) { b.done = true; this.h.wait(b.work().catch((e) => { console.error("magneto room", e); this.h.words("", "This way is closed just now.", 6); }).then(() => { b.back = true; b.t = 0; })); } }
      else { this.h.dark(Math.max(0, 1 - b.t / DIM / 1.6)); if (b.t >= DIM * 1.6) this.busy = null; }
    }
    if (this.fade >= 0) { this.fade += dt / FADE; const { pipe } = this.h; if (this.fade >= 1) { this.fade = -1; pipe.release(); pipe.pinned = false; } else pipe.reveal(this.fade * this.fade * (3 - 2 * this.fade), 0); }
  }
  /** The room in this frame: men, wheels and parts at their moment. `speed`: of the visitor's clock. */
  update(dt: number, speed: number): void {
    const r = this.room!, rate = speed * (this.hurry > 0 ? FAST : 1); if (this.hurry > 0 && (this.hurry -= dt * rate) <= 0) this.fast(false); this.last = rate; r.update(dt, rate); if (r.jumped) this.h.pipe.cut();
  }
  get pace(): number { return this.last; }
  blockers(): readonly WalkBlocker[] { return this.room!.blockers(); }
}
