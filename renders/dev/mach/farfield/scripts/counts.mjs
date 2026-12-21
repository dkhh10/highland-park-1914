// main vs branch per view from the render sidecars: camera-pass and all-pass draw calls and triangles, crowd
// background men, hash, commit, errors.   node counts.mjs <dir with main/ and branch/>
import { readFileSync, readdirSync } from 'node:fs';
const R = process.argv[2];
const side = (s, v) => { const f = readdirSync(`${R}/${s}`).find((x) => x.startsWith(v) && x.endsWith('.json')); return JSON.parse(readFileSync(`${R}/${s}/${f}`, 'utf8')); };
const n = (x) => (typeof x === 'number' ? x : Array.isArray(x) ? x.length : x && typeof x === 'object' ? JSON.stringify(x) : x);
for (const v of 'R001_A R002_B R003_B R004_B R108_A R110_B R111_B R112_B'.split(' ')) {
  const [a, b] = [side('main', v), side('branch', v)];
  console.log(`${v}: camera pass draws ${a.cameraPass.drawCalls} -> ${b.cameraPass.drawCalls}, tris ${a.cameraPass.triangles} -> ${b.cameraPass.triangles}; all passes draws ${a.renderer.drawCalls} -> ${b.renderer.drawCalls}, tris ${a.renderer.triangles} -> ${b.renderer.triangles}; crowd far ${n(a.crowd.far)} -> ${n(b.crowd.far)}, background ${n(a.crowd.background)} -> ${n(b.crowd.background)}; hash ${a.stateHash}/${b.stateHash}; commit ${a.commit.slice(0, 8)}/${b.commit.slice(0, 8)} clean ${a.treeClean}/${b.treeClean}; errors ${n(a.assetErrors) + n(a.pageErrors)}/${n(b.assetErrors) + n(b.pageErrors)}; gaps ${n(b.gaps)}`);
}
