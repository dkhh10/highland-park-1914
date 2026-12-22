// GPU time per pass: three names every render context through its inspector hook.
import * as THREE from "three/webgpu";
const Base = (THREE as any).InspectorBase as { new (): any };
export class PassNames extends Base {
  readonly names = new Map<string, string>();
  label: string | null = null;
  beginRender(uid: string, scene: any): void {
    const n = scene?.isScene ? (/^Shadow/.test(scene.name) ? "sun shadow" : "scene") : scene?.name || "quad";
    this.names.set(uid, this.label ?? n);
    if (this.names.size > 4000) for (const k of [...this.names.keys()].slice(0, 2000)) this.names.delete(k);
  }
}
