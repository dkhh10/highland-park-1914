// Puts assets/manifest.json entries back into the order of a reference manifest (an env-only rebuild
// appends the env entries after John R's; a full chain puts them first). Content is not changed.
import { readFileSync, writeFileSync } from 'node:fs';
const [ref, file] = process.argv.slice(2);
const R = JSON.parse(readFileSync(ref, 'utf8')), M = JSON.parse(readFileSync(file, 'utf8'));
const rt = JSON.stringify(R, null, 2) + '\n';
if (rt !== readFileSync(ref, 'utf8')) { console.error('format differs from JSON.stringify(_, null, 2)'); process.exit(2); }
const pos = new Map(R.assets.map((a, i) => [a.id, i]));
M.assets.sort((a, b) => (pos.get(a.id) ?? 1e9) - (pos.get(b.id) ?? 1e9));
writeFileSync(file, JSON.stringify(M, null, 2) + '\n');
console.log('reordered', M.assets.length);
