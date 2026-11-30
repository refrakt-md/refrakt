import { readFileSync, readdirSync } from 'node:fs';
import { createMarquise, load } from '/home/user/marquise/conformance/runner/src/marquise.ts';
const dir = '/home/user/marquise/site/shapes/';
const mq = createMarquise(readdirSync(dir).map((f) => ({ file: 'shapes/' + f, text: readFileSync(dir + f, 'utf8') })));
const src = readFileSync(process.argv[2], 'utf8');
const d = load(mq, src, { path: 'x.md', documentShape: process.argv[3] });
console.log(JSON.stringify(d, (k, v) => (['source', 'inline', 'markers', 'nested', 'refFields'].includes(k) ? undefined : v), 1));
