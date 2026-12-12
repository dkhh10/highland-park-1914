// Environment pass 10: where is the leakage hit? Prints file, line, pattern kind and excerpt only.
//   npx tsx build/env10/leak_where.mts
import { readFileSync } from 'node:fs';
import { check7 } from '../../scorer/checks/check7_sourcing';
import { defaultContext } from '../../scorer/run';

const c = check7(defaultContext(process.cwd(), 'slice1'));
const d = c.details as { leakage: { hits: { file: string; line: number; kind: string; excerpt: string }[] } };
for (const h of d.leakage.hits) console.log(h.file, h.line, h.kind, h.excerpt);
void readFileSync;
