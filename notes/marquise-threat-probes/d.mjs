import { createRequire } from 'node:module';
const require = createRequire('/home/user/marquise/conformance/runner/');
const Markdoc = require('@markdoc/markdoc');
const [kind, N] = [process.argv[2], +process.argv[3]];
const src = { open: n => 'x {% a %} '.repeat(n)+'\n', pair: n => 'x {% a %}y{% /a %} '.repeat(n)+'\n', lines: n => 'x {% a %}\n\n'.repeat(n),
  block: n => '{% a %}\n\n'.repeat(n)+'x\n'+'\n{% /a %}\n'.repeat(n), openclose: n => '{% a %}'.repeat(n)+'x'+'{% /a %}'.repeat(n)+'\n' }[kind](N);
const s=performance.now(); const ast=Markdoc.parse(src); console.log(kind, N, 'bytes', src.length, 'parse', (performance.now()-s).toFixed(0)+'ms');
