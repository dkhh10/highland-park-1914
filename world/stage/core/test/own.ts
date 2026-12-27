// A visitor without a browser: he makes a car his own and lets time run with the one key, from its first part until it has left the hall, and the page is read off at every step. The camera, the marks and the words are those of core/follow.ts.
import * as THREE from "three/webgpu";
import type { StageFrame, WalkBlocker, Year } from "../../contract";
import type { Visitor } from "../controls";
import { Follow } from "../follow";
import { reached, type Need } from "../need";
import { START } from "../plan";
import { Plant } from "./helpers";

export interface Look { t: number; plant: number; need: Need | null; words: ReturnType<Follow["words"]>; offer: Follow["offer"]; own: number | null; rate: number; mode: string; /** How the car lies in the picture (rad from its middle to the point of the frame between tank and motor, or to the middle of the car on the way out), how far away it is (m), and how near the next head is to his eye (m). */ sight: { off: number; far: number; head: number } | null; frame: StageFrame }
const AHEAD = 0.8;
export class Guest {
  readonly plant: Plant; readonly follow: Follow; frame: StageFrame; t = 0;
  readonly v = { x: START.x as number, y: START.eye as number, z: START.z as number, yaw: 0, pitch: 0, fly: false, idle: 60, led(p: readonly number[] | null) { if (p) [this.x, this.y, this.z, this.yaw, this.pitch] = p; } };
  readonly camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.08, 420);
  sign = ""; /** The way out that was left out: from which second of the plant, and what outside() says of it. */ cut: ({ from: number; /** so many seconds of the plant */ on: number } & ReturnType<Plant["leave"]>) | null = null;
  constructor(readonly year: Year, at: number, blockers: readonly WalkBlocker[] = [], cuts = true) {
    this.plant = new Plant(year); this.frame = this.plant.seek(at);
    this.follow = new Follow({ visitor: this.v as unknown as Visitor, camera: this.camera, about: (u) => this.plant.director.about(u), blockers: () => blockers, hold() {}, reveal() {}, sign: (s) => { this.sign = s; }, ...(cuts && { leave: (u: number) => { const from = this.plant.t, r = this.plant.leave(u); this.cut = { from, on: this.plant.t - from, ...r }; this.frame = this.plant.director.picture(); } }) });
    this.step(1 / 30);
  }
  key(k: "C" | "N"): void { if (k === "C") this.follow.car(); else this.follow.hurry(); }
  step(dt: number): Look {
    const F = this.follow; this.v.idle += dt; F.advance(dt, false, false); this.plant.director.guest = !F.leading && this.v.y < 2.2 ? { x: this.v.x, z: this.v.z } : null; /* as main.ts tells the hall where he is */
    this.plant.director.finest = F.finest; this.frame = F.rate > 1 ? this.plant.to(this.plant.t + dt * F.rate) : this.plant.step(dt);
    this.t += dt; const put = () => { this.camera.position.set(this.v.x, this.v.y, this.v.z); this.camera.rotation.set(this.v.pitch, this.v.yaw, 0, "YXZ"); this.camera.updateMatrixWorld(); }; put();
    F.update({ ...this.frame, dt, speed: F.rate } as StageFrame, dt, false); put(); const n = F.need;
    return { t: this.t, plant: this.plant.t, need: n, words: F.words(), offer: F.offer, own: F.own[this.year], rate: F.rate, mode: F.mode, frame: this.frame, sight: n && { off: this.camera.getWorldDirection(new THREE.Vector3()).angleTo(new THREE.Vector3(n.x + Math.sin(n.heading) * AHEAD - this.v.x, n.y + 0.7 - this.v.y, n.z + Math.cos(n.heading) * AHEAD - this.v.z)), far: Math.hypot(n.x - this.v.x, n.z - this.v.z), head: Math.min(...this.frame.men.map((m) => Math.hypot(m.x - this.v.x, m.y + (m.posture === "kneel" ? 1.1 : 1.62) - this.v.y, m.z - this.v.z))) } };
  }
}
export { reached };
