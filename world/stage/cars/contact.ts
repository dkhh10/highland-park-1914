// Where a tyre stands: the flat of the tread keeps the light from the floor, so the ground under it and just around it is
// dark. One small quad per wheel, near the visitor only; the wide shadow under the car belongs to the core's lighting.
import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";

const { uv, vec2, vec3, float, length, max, abs, smoothstep, positionView } = TSL as any;
/** Quad (m, along and across the wheel) and flat of the tyre in it; the flat follows from the give of the tyre (car.ts GIVE), its softness is an estimate. */
const LONG = 0.46, WIDE = 0.26, FLAT = [0.055, 0.036] as const, FAR = 28, MOST = 160;

export class Contacts {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private readonly m = new THREE.Matrix4();
  constructor() {
    const g = new THREE.PlaneGeometry(WIDE, LONG).rotateX(-Math.PI / 2), mat = new THREE.MeshStandardNodeMaterial({ name: "cars_contact", transparent: true, depthWrite: false });
    const p = uv().sub(0.5).mul(vec2(WIDE, LONG)), q = max(abs(p).sub(vec2(FLAT[1], FLAT[0])), 0), d = length(q);
    // full under the flat, half gone 1.5 cm away, a faint rest up to 9 cm
    const near = float(1).div(d.div(0.015).pow(2).add(1)), edge = smoothstep(0.09, 0.03, d);
    mat.colorNode = vec3(0.012, 0.011, 0.010); mat.roughnessNode = float(1); mat.metalnessNode = float(0);
    mat.opacityNode = near.mul(0.86).add(0.10).mul(edge).mul(smoothstep(FAR, FAR * 0.75, positionView.z.negate()));
    mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -4;
    this.mesh = new THREE.InstancedMesh(g, mat, MOST); this.mesh.name = "cars.contact"; this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.count = 0;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  begin(): void { this.n = 0; }
  /** Wheel standing with its middle at (x, y, z), turned to heading h, tyre radius r. */
  put(x: number, y: number, z: number, h: number, eye: THREE.Vector3): void {
    if (this.n >= MOST || Math.hypot(x - eye.x, z - eye.z) > FAR) return;
    this.mesh.setMatrixAt(this.n++, this.m.makeRotationY(h).setPosition(x, y + 0.002, z));
  }
  end(): void { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) this.mesh.instanceMatrix.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
