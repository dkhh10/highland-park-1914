// Where a tyre stands: the ground under the round of the tread sees little of the sky or the room. How much is worked out from the
// size of the tyre, not drawn by eye. One small quad per wheel, near the visitor only; the wide shadow under the car belongs to the
// core's lighting.
import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";

const { uv, vec2, vec3, float, max, abs, smoothstep, positionView, positionLocal, cameraPosition } = TSL as any;
/** Quad (m, along and across the wheel); radius of the wheel and half the width of the tyre (S131 Fig.2: 30 x 3 and 30 x 3 1/2 in); half the flat it stands on, from the give of the tyre (car.ts GIVE). */
const LONG = 0.9, WIDE = 0.36, R = 0.381, HALF = 0.041, FLAT = 0.055, FAR = 28, MOST = 160;

export class Contacts {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private readonly m = new THREE.Matrix4();
  constructor() {
    const g = new THREE.PlaneGeometry(WIDE, LONG).rotateX(-Math.PI / 2), mat = new THREE.MeshStandardNodeMaterial({ name: "cars_contact", transparent: true, depthWrite: false });
    const p = abs(uv().sub(0.5).mul(vec2(WIDE, LONG))), s = max(p.y.sub(FLAT), 0);
    // the tread at s from the flat hangs h over the ground; a long strip of that height and width hides this part of a clouded sky
    const h = s.mul(s).div(2 * R).add(0.004), side = (x: any) => x.div(x.mul(x).add(h.mul(h)).sqrt());
    const hid = side(float(HALF).sub(p.x)).add(side(float(HALF).add(p.x))).mul(0.5), edge = smoothstep(LONG / 2, LONG * 0.3, p.y).mul(smoothstep(WIDE / 2, WIDE * 0.25, p.x));
    // along the line of sight a little nearer: the same place in the picture, but in front of the street, whose triangles are hundreds of metres long and not exact to the millimetre
    const to = cameraPosition.sub(positionLocal); mat.positionNode = positionLocal.add(to.normalize().mul(0.025));
    mat.colorNode = vec3(0.012, 0.011, 0.010); mat.roughnessNode = float(1); mat.metalnessNode = float(0);
    mat.opacityNode = hid.mul(0.9).mul(edge).mul(smoothstep(FAR, FAR * 0.75, positionView.z.negate()));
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
