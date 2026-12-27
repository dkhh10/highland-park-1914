// A visitor without a browser: he makes a car his own and lets time run with the one key, from its first part until it has left the hall, and the page is read off at every step. The camera, the marks and the words are those of core/follow.ts.
import * as THREE from "three/webgpu";
import type { StageFrame, WalkBlocker, Year } from "../../contract";
import type { Visitor } from "../controls";
import { Follow } from "../follow";
import { reached, type Need } from "../need";
import { START } from "../plan";
import { FINEST } from "../ride";
import { sight, type Sight } from "../sight";
import { Plant } from "./helpers";

export interface Look { t: number; plant: number; need: Need | null; words: ReturnType<Follow["words"]>; offer: Follow["offer"]; own: number | null; rate: number; mode: string; sight: Sight | null; frame: StageFrame }
export class Guest {
  readonly plant: Plant; readonly follow: Follow; frame: StageFrame; t = 0;
  readonly v = { x: START.x as number, y: START.eye as number, z: START.z as number, yaw: 0, pitch: 0, fly: false, idle: 60, led(p: readonly number[] | null) { if (p) [this.x, this.y, this.z, this.yaw, this.pitch] = p; } };
  readonly camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.08, 420); private ahead = 0;
  constructor(readonly year: Year, at: number, blockers: readonly WalkBlocker[] = []) {
    this.plant = new Plant(year); this.frame = this.plant.seek(at);
    this.follow = new Follow({ visitor: this.v as unknown as Visitor, camera: this.camera, about: (u) => this.plant.director.about(u), blockers: () => blockers, hold() {}, reveal() {}, skip: (s) => { this.ahead = s; }, sign() {} });
    this.step(1 / 30);
  }
  key(k: "C" | "V" | "N"): void { if (k === "C") this.follow.car(); else if (k === "V") this.follow.toPart(); else this.follow.hurry(); }
  step(dt: number): Look {
    const F = this.follow; this.v.idle += dt; F.advance(dt, false, false); this.plant.director.guest = this.v.y < 2.2 ? { x: this.v.x, z: this.v.z } : null; /* as main.ts tells the hall where he is */
    if (this.ahead) { this.frame = this.plant.seek(this.plant.t + this.ahead); this.ahead = 0; } else this.frame = this.plant.step(dt * F.rate);
    this.plant.director.finest = F.rate > 1 ? FINEST : 0; this.t += dt; this.camera.position.set(this.v.x, this.v.y, this.v.z); this.camera.rotation.set(this.v.pitch, this.v.yaw, 0, "YXZ"); this.camera.updateMatrixWorld();
    F.update({ ...this.frame, dt, speed: F.rate } as StageFrame, dt, false); const n = F.need;
    return { t: this.t, plant: this.plant.t, need: n, words: F.words(), offer: F.offer, own: F.own[this.year], rate: F.rate, mode: F.mode, frame: this.frame, sight: n ? sight([this.v.x, this.v.y, this.v.z], n, n.unit, this.frame, this.v.yaw) : null };
  }
}
export { reached };
