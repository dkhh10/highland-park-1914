// The visitor: walks at eye height, slides along what he cannot walk through, looks with the
// mouse or a finger, can fly. Head motion is small and tied to the steps, never to time.

import * as THREE from "three/webgpu";
import type { WalkBlocker } from "../contract";
import { HALL, START } from "./plan";

const R = 0.28; // visitor's radius (m)
const WALK = 1.5, FAST = 3.6;

export class Visitor {
  x: number = START.x; y: number = START.eye; z: number = START.z;
  yaw = 0; pitch = 0;
  fly = false;
  enabled = false;
  /** Feet still, head free: while the year changes. */
  rooted = false;
  moved = 0;
  private readonly keys = new Set<string>();
  private vx = 0; private vz = 0; private vy = 0;
  private stride = 0; private bob = 0;
  private stick: { id: number; x0: number; y0: number; x: number; y: number } | null = null;
  private look: { id: number; x: number; y: number } | null = null;
  private dYaw = 0; private dPitch = 0;
  onKey: (code: string, e: KeyboardEvent) => void = () => {};

  constructor(private readonly dom: HTMLElement) {
    addEventListener("keydown", (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey) return;
      this.keys.add(e.code);
      this.onKey(e.code, e);
    });
    addEventListener("keyup", (e) => this.keys.delete(e.code));
    addEventListener("blur", () => this.keys.clear());
    dom.addEventListener("click", () => {
      if (this.enabled && !matchMedia("(pointer: coarse)").matches && document.pointerLockElement !== dom) void (dom.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => undefined);
    });
    addEventListener("mousemove", (e) => {
      if (!this.enabled) return;
      if (document.pointerLockElement === dom || (e.buttons & 1 && e.target === dom.querySelector("canvas"))) this.turn(e.movementX * 0.0021, e.movementY * 0.0021);
    });
    dom.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "touch" || !this.enabled) return;
      if (e.clientX < innerWidth * 0.45 && !this.stick) this.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 };
      else if (!this.look) this.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    addEventListener("pointermove", (e) => {
      if (this.stick?.id === e.pointerId) {
        const s = this.stick, dx = (e.clientX - s.x0) / 60, dy = (e.clientY - s.y0) / 60, L = Math.max(1, Math.hypot(dx, dy));
        s.x = dx / L; s.y = dy / L;
      } else if (this.look?.id === e.pointerId) {
        this.turn((e.clientX - this.look.x) * 0.0045, (e.clientY - this.look.y) * 0.0045);
        this.look.x = e.clientX; this.look.y = e.clientY;
      }
    });
    const up = (e: PointerEvent) => {
      if (this.stick?.id === e.pointerId) this.stick = null;
      if (this.look?.id === e.pointerId) this.look = null;
    };
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
  }

  turn(dx: number, dy: number): void {
    this.dYaw -= dx;
    this.dPitch -= dy;
  }
  set(x: number, y: number, z: number, yaw: number, pitch: number): void {
    Object.assign(this, { x, y, z, yaw, pitch, dYaw: 0, dPitch: 0, vx: 0, vz: 0, vy: 0, bob: 0 });
  }

  update(dt: number, camera: THREE.PerspectiveCamera, blockers: readonly WalkBlocker[]): void {
    // a trace of smoothing takes the steps out of the mouse without a feeling of lag
    const k = 1 - Math.exp(-dt * 38);
    this.yaw += this.dYaw * k; this.dYaw *= 1 - k;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch + this.dPitch * k)); this.dPitch *= 1 - k;

    let f = 0, r = 0, u = 0;
    if (this.enabled && !this.rooted) {
      const K = this.keys;
      f = (K.has("KeyW") || K.has("ArrowUp") ? 1 : 0) - (K.has("KeyS") || K.has("ArrowDown") ? 1 : 0);
      r = (K.has("KeyD") || K.has("ArrowRight") ? 1 : 0) - (K.has("KeyA") || K.has("ArrowLeft") ? 1 : 0);
      u = (K.has("KeyE") ? 1 : 0) - (K.has("KeyQ") ? 1 : 0);
      if (this.stick) { f -= this.stick.y; r += this.stick.x; }
    }
    const L = Math.max(1, Math.hypot(f, r));
    const v = (this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") ? FAST : WALK) * (this.fly ? 2.6 : 1);
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = this.fly ? Math.cos(this.pitch) : 1;
    const wx = ((-sy * f * cp + cy * r) / L) * v, wz = ((-cy * f * cp - sy * r) / L) * v, wy = this.fly ? (Math.sin(this.pitch) * f + u) * v : 0;
    const a = 1 - Math.exp(-dt * (f || r || u ? 7 : 10));
    this.vx += (wx - this.vx) * a; this.vz += (wz - this.vz) * a; this.vy += (wy - this.vy) * a;
    const x0 = this.x, z0 = this.z;
    const steps = Math.max(1, Math.ceil((Math.hypot(this.vx, this.vz) * dt) / 0.12));
    for (let i = 0; i < steps; i++) {
      this.x += (this.vx * dt) / steps;
      this.z += (this.vz * dt) / steps;
      if (!this.fly && (f || r || Math.hypot(this.vx, this.vz) > 0.05)) this.collide(blockers);
    }
    if (this.fly) this.y = Math.max(0.3, this.y + this.vy * dt);
    else this.y += (START.eye - this.y) * (1 - Math.exp(-dt * 6));
    const moved = Math.hypot(this.x - x0, this.z - z0);
    this.moved += moved;
    this.stride += moved / 1.5; // one full gait cycle in 1.5 m
    const amp = Math.min(1, moved / Math.max(dt, 1e-3) / WALK);
    this.bob += (amp - this.bob) * (1 - Math.exp(-dt * 6));
    const p = this.stride * Math.PI * 2, on = this.fly ? 0 : this.bob;
    const side = Math.sin(p) * 0.012 * on, rise = -Math.abs(Math.sin(p)) * 0.022 * on + 0.011 * on;
    camera.position.set(this.x + cy * side, this.y + rise, this.z - sy * side);
    camera.rotation.set(this.pitch + rise * 0.05, this.yaw, Math.sin(p) * 0.0016 * on, "YXZ");
    camera.updateMatrixWorld();
  }

  private collide(blockers: readonly WalkBlocker[]): void {
    for (let it = 0; it < 2; it++) for (const b of blockers) {
      if (this.x <= b.minX - R || this.x >= b.maxX + R || this.z <= b.minZ - R || this.z >= b.maxZ + R) continue;
      // closest point of the box: round corners let him slip past
      const cx = Math.max(b.minX, Math.min(b.maxX, this.x)), cz = Math.max(b.minZ, Math.min(b.maxZ, this.z));
      const dx = this.x - cx, dz = this.z - cz, d = Math.hypot(dx, dz);
      if (d >= R) continue;
      if (d > 1e-5) {
        this.x = cx + (dx / d) * R; this.z = cz + (dz / d) * R;
      } else {
        const m = [this.x - b.minX, b.maxX - this.x, this.z - b.minZ, b.maxZ - this.z], i = m.indexOf(Math.min(...m));
        if (i === 0) this.x = b.minX - R; else if (i === 1) this.x = b.maxX + R; else if (i === 2) this.z = b.minZ - R; else this.z = b.maxZ + R;
      }
    }
    if (this.x > HALL.maxX + 0.6) return; // outside through door D
    this.z = Math.max(HALL.northZ + 0.6, Math.min(HALL.southZ - 0.6, this.z));
    this.x = Math.max(HALL.minX + 0.35, this.x);
    const atDoor = Math.abs(this.z - HALL.door.z) < HALL.door.halfW - R;
    if (!atDoor) this.x = Math.min(HALL.maxX - 0.35, this.x);
  }
}
