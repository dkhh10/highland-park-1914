/**
 * Size breakdown of the shipped worker glbs (animation against mesh data, shared samplers).
 * Usage: npx tsx world/tools/char_size_report.ts [assets/char/char.worker.b1.glb ...]
 */
import { readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO, type Accessor } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

async function main() {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const files = process.argv.slice(2).length
    ? process.argv.slice(2)
    : readdirSync(join(root, 'assets/char')).filter((f) => /^char\.worker\.b\d\.glb$/.test(f)).map((f) => join('assets/char', f));
  let total = 0;
  for (const f of files) {
    const path = join(root, f);
    const doc = await io.read(path);
    const r = doc.getRoot();
    const anim = new Set<Accessor>();
    const outs: Accessor[] = [];
    for (const a of r.listAnimations())
      for (const s of a.listSamplers()) {
        anim.add(s.getInput()!);
        anim.add(s.getOutput()!);
        outs.push(s.getOutput()!);
      }
    let ab = 0;
    let mb = 0;
    for (const acc of r.listAccessors()) (anim.has(acc) ? (ab += acc.getByteLength()) : (mb += acc.getByteLength()));
    const types: Record<string, number> = {};
    for (const o of outs) types[`${o.getComponentType()}:${o.getType()}`] = (types[`${o.getComponentType()}:${o.getType()}`] ?? 0) + 1;
    const size = statSync(path).size;
    total += size;
    console.log(
      `${f}: ${size} B on disk; decoded: animation ${ab} B, other ${mb} B; ${r.listAnimations().length} clips, ` +
        `${outs.length} samplers, ${new Set(outs).size} distinct outputs; ${JSON.stringify(types)}; textures ${r.listTextures().length}`,
    );
  }
  console.log(`total ${total} B`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
