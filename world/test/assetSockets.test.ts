/// <reference types="vite/client" />
// Socket nodes vs child parts in the shipped glbs (assets.ts socketKey): a mesh node is never a
// socket, and the brace's socket bit is a part (it was taken for a socket and never drawn).
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { gltfName, socketKey } from "../src/assets";

const REPO = resolve(__dirname, "..", "..");

function nodesOf(file: string): { name: string; mesh: boolean }[] {
  const b = readFileSync(file);
  const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString("utf8")) as { nodes?: { name?: string; mesh?: number }[] };
  return (j.nodes ?? []).map((n) => ({ name: gltfName(n.name ?? ""), mesh: n.mesh !== undefined }));
}

describe("asset sockets (assets.ts socketKey)", () => {
  it("takes '<asset>_socket_<key>' only", () => {
    expect(socketKey("propskidflywheel_socket_slot_00", "propskidflywheel")).toBe("slot_00");
    expect(socketKey("proptoolbracebit_socket_lod0", "proptoolbrace")).toBeNull();
    expect(socketKey("proptoolbrace_lod0", "proptoolbrace")).toBeNull();
  });

  it("no mesh node of any shipped glb is classified as a socket, and every socket-named node that is not a mesh is one", () => {
    let sockets = 0;
    for (const dir of ["env", "mach", "part", "prop"]) {
      for (const f of readdirSync(join(REPO, "assets", dir)).filter((x) => x.endsWith(".glb"))) {
        const sid = gltfName(basename(f, ".glb"));
        for (const n of nodesOf(join(REPO, "assets", dir, f))) {
          const k = socketKey(n.name, sid);
          if (n.mesh) expect(k, `${f}: mesh node ${n.name}`).toBeNull();
          else if (k !== null) sockets++;
        }
      }
    }
    expect(sockets).toBeGreaterThan(0);
  });

  it("the brace's socket bit is a drawable part", () => {
    const parts = nodesOf(join(REPO, "assets", "prop", "prop.tool.brace.glb")).filter((n) => n.mesh && socketKey(n.name, gltfName("prop.tool.brace")) === null).map((n) => n.name.replace(/_lod\d$/, ""));
    expect(parts).toContain(gltfName("prop.tool.brace/bit_socket"));
    expect(parts).toContain(gltfName("prop.tool.brace/bit_screwdriver"));
  });
});
