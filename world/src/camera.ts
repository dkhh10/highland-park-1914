// Camera rig (ui_state.md §6): walk (pointer lock, WASD/arrows, shift to run, collision,
// eye height 1.65 m), fly (free, Q/E for height, no collision), tour (fixed waypoints), touch
// sticks on coarse pointers. Clicks that are not drags are reported for picking.

import * as THREE from "three/webgpu";

export type RigMode = "walk" | "fly" | "matched" | "tour";

export const EYE_HEIGHT = 1.65;
const WALK_SPEED = 1.4; // m/s, ordinary walking pace (visual choice, not a sim input)
const RUN_SPEED = 3.5;
const FLY_SPEED = 6;
const BODY_RADIUS = 0.3;

export interface Waypoint {
  position: [number, number, number];
  yaw: number;
  pitch: number;
}

export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  mode: RigMode = "fly";
  readonly position = new THREE.Vector3(0, 6, 14);
  yaw = 0;
  pitch = -0.35;
  colliders: THREE.Box3[] = [];
  bounds: { min: [number, number]; max: [number, number] } | null = null;
  tour: Waypoint[] = [];
  tourTime = 0;
  tourSecondsPerLeg = 4;
  onPick: ((x: number, y: number) => void) | null = null;
  onModeRequest: ((m: RigMode) => void) | null = null;
  private keys: Record<string, boolean> = {};
  private drag: { x: number; y: number; moved: boolean; id: number } | null = null;
  private sticks: Record<number, { kind: "move" | "look"; x0: number; y0: number; x: number; y: number; t0: number }> = {};
  private readonly el: HTMLElement;
  private readonly off: (() => void)[] = [];

  constructor(el: HTMLElement, aspect: number) {
    this.el = el;
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.05, 2000);
    this.camera.rotation.order = "YXZ";
    const on = <K extends keyof WindowEventMap>(t: EventTarget, type: K, f: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions) => {
      t.addEventListener(type, f as EventListener, opts);
      this.off.push(() => t.removeEventListener(type, f as EventListener));
    };
    on(window, "keydown", (e) => {
      if (isTyping(e)) return;
      this.keys[e.code] = true;
    });
    on(window, "keyup", (e) => {
      this.keys[e.code] = false;
    });
    on(window, "blur", () => (this.keys = {}));
    on(el, "pointerdown", (e) => this.pointerDown(e));
    on(window, "pointermove", (e) => this.pointerMove(e));
    on(window, "pointerup", (e) => this.pointerUp(e));
    on(window, "pointercancel", (e) => this.pointerUp(e));
  }

  get locked(): boolean {
    return document.pointerLockElement === this.el;
  }

  setMode(m: RigMode): void {
    this.mode = m;
    if (m === "walk") {
      this.position.y = EYE_HEIGHT;
      this.pitch = Math.max(-0.6, Math.min(0.6, this.pitch));
      this.resolveCollisions();
    } else if (this.locked) document.exitPointerLock();
    if (m === "tour") this.tourTime = 0;
  }

  setPose(p: [number, number, number], yaw: number, pitch: number): void {
    this.position.set(p[0], p[1], p[2]);
    this.yaw = yaw;
    this.pitch = pitch;
    if (this.mode === "walk") {
      this.position.y = EYE_HEIGHT;
      this.resolveCollisions();
    }
    this.apply();
  }

  private pointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch") {
      const kind = e.clientX < window.innerWidth / 2 ? "move" : "look";
      this.sticks[e.pointerId] = { kind, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now() };
      return;
    }
    if (this.mode === "walk" && !this.locked) {
      // First click in walk mode takes the pointer; it does not pick.
      void this.el.requestPointerLock?.();
      return;
    }
    this.drag = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
  }

  private pointerMove(e: PointerEvent): void {
    const st = this.sticks[e.pointerId];
    if (st) {
      st.x = e.clientX;
      st.y = e.clientY;
      return;
    }
    if (this.locked) {
      this.look(e.movementX, e.movementY);
      return;
    }
    if (this.drag && this.drag.id === e.pointerId) {
      const dx = e.clientX - this.drag.x;
      const dy = e.clientY - this.drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) this.drag.moved = true;
      if (this.drag.moved) this.look(dx, dy);
      this.drag.x = e.clientX;
      this.drag.y = e.clientY;
    }
  }

  private pointerUp(e: PointerEvent): void {
    const st = this.sticks[e.pointerId];
    if (st) {
      delete this.sticks[e.pointerId];
      if (Math.hypot(st.x - st.x0, st.y - st.y0) < 8 && performance.now() - st.t0 < 300) this.onPick?.(e.clientX, e.clientY);
      return;
    }
    if (this.locked && e.target === this.el) {
      this.onPick?.(window.innerWidth / 2, window.innerHeight / 2);
      return;
    }
    if (this.drag && this.drag.id === e.pointerId) {
      if (!this.drag.moved && e.target === this.el) this.onPick?.(e.clientX, e.clientY);
      this.drag = null;
    }
  }

  private look(dx: number, dy: number): void {
    if (this.mode === "tour" || this.mode === "matched") return;
    this.yaw -= dx * 0.0025;
    this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch - dy * 0.0025));
    if (this.mode === "walk") this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch));
  }

  update(dt: number): void {
    dt = Math.min(dt, 0.1);
    if (this.mode === "tour") {
      this.updateTour(dt);
      this.apply();
      return;
    }
    if (this.mode === "matched") {
      this.apply();
      return;
    }
    let f = 0;
    let s = 0;
    let u = 0;
    const k = this.keys;
    if (k.KeyW || k.ArrowUp) f += 1;
    if (k.KeyS || k.ArrowDown) f -= 1;
    if (k.KeyD || k.ArrowRight) s += 1;
    if (k.KeyA || k.ArrowLeft) s -= 1;
    if (k.KeyE) u += 1;
    if (k.KeyQ) u -= 1;
    for (const st of Object.values(this.sticks)) {
      const dx = (st.x - st.x0) / 60;
      const dy = (st.y - st.y0) / 60;
      if (st.kind === "move") {
        f -= Math.max(-1, Math.min(1, dy));
        s += Math.max(-1, Math.min(1, dx));
      } else {
        this.look(dx * 6, dy * 6);
      }
    }
    const run = k.ShiftLeft || k.ShiftRight;
    const speed = this.mode === "walk" ? (run ? RUN_SPEED : WALK_SPEED) : FLY_SPEED * (run ? 3 : 1);
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    if (this.mode === "fly") {
      fwd.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
    }
    const len = Math.hypot(f, s) || 1;
    const move = fwd.multiplyScalar((f / len) * speed * dt).add(right.multiplyScalar((s / len) * speed * dt));
    if (this.mode === "walk") {
      this.position.x += move.x;
      this.resolveCollisions("x");
      this.position.z += move.z;
      this.resolveCollisions("z");
      this.position.y = EYE_HEIGHT;
    } else {
      this.position.add(move);
      this.position.y = Math.max(0.3, this.position.y + u * speed * dt);
    }
    this.apply();
  }

  private updateTour(dt: number): void {
    if (this.tour.length < 2) return;
    this.tourTime += dt;
    const legs = this.tour.length;
    const tt = (this.tourTime / this.tourSecondsPerLeg) % legs;
    const i = Math.floor(tt);
    const a = this.tour[i];
    const b = this.tour[(i + 1) % legs];
    const x = smooth(tt - i);
    this.position.set(lerp(a.position[0], b.position[0], x), lerp(a.position[1], b.position[1], x), lerp(a.position[2], b.position[2], x));
    let dy = b.yaw - a.yaw;
    while (dy > Math.PI) dy -= 2 * Math.PI;
    while (dy < -Math.PI) dy += 2 * Math.PI;
    this.yaw = a.yaw + dy * x;
    this.pitch = lerp(a.pitch, b.pitch, x);
  }

  /** Pushes the walker out of colliders (XZ, with the body radius) and keeps him inside the bounds. */
  private resolveCollisions(axis?: "x" | "z"): void {
    const p = this.position;
    if (this.bounds) {
      p.x = Math.max(this.bounds.min[0] + BODY_RADIUS, Math.min(this.bounds.max[0] - BODY_RADIUS, p.x));
      p.z = Math.max(this.bounds.min[1] + BODY_RADIUS, Math.min(this.bounds.max[1] - BODY_RADIUS, p.z));
    }
    for (const b of this.colliders) {
      if (b.max.y < 0.2 || b.min.y > EYE_HEIGHT) continue;
      const x0 = b.min.x - BODY_RADIUS;
      const x1 = b.max.x + BODY_RADIUS;
      const z0 = b.min.z - BODY_RADIUS;
      const z1 = b.max.z + BODY_RADIUS;
      if (p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1) {
        const pushX = p.x - x0 < x1 - p.x ? x0 - p.x : x1 - p.x;
        const pushZ = p.z - z0 < z1 - p.z ? z0 - p.z : z1 - p.z;
        if (axis === "x") p.x += pushX;
        else if (axis === "z") p.z += pushZ;
        else if (Math.abs(pushX) < Math.abs(pushZ)) p.x += pushX;
        else p.z += pushZ;
      }
    }
  }

  /** Horizontal field of view (deg) held in matched mode; null = the default 60 deg vertical. */
  hfovDeg: number | null = null;

  /** Matched camera (world_scene.md §10): fixed pose and horizontal field of view. */
  setMatched(p: [number, number, number], yaw: number, pitch: number, hfovDeg: number): void {
    this.mode = "matched";
    if (this.locked) document.exitPointerLock();
    this.hfovDeg = hfovDeg;
    this.position.set(p[0], p[1], p[2]);
    this.yaw = yaw;
    this.pitch = pitch;
    this.apply();
  }

  apply(): void {
    this.camera.position.copy(this.position);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    const vfov = this.mode === "matched" && this.hfovDeg ? (2 * Math.atan(Math.tan((this.hfovDeg * Math.PI) / 360) / this.camera.aspect) * 180) / Math.PI : 60;
    if (Math.abs(this.camera.fov - vfov) > 1e-6) {
      this.camera.fov = vfov;
      this.camera.updateProjectionMatrix();
    }
  }

  dispose(): void {
    for (const f of this.off) f();
  }
}

const lerp = (a: number, b: number, x: number) => a + (b - a) * x;
const smooth = (x: number) => x * x * (3 - 2 * x);

function isTyping(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA");
}
