import { createRequire } from 'node:module';
const require = createRequire('/home/user/marquise/conformance/runner/');
const Markdoc = require('@markdoc/markdoc');
const [kind, N] = [process.argv[2], +process.argv[3]];
const gen = {
  inl: n => 'x {% a %} '.repeat(n)+'\n',
  inlclosed: n => 'x {% a /%} '.repeat(n)+'\n',
  refs: n => Array.from({length:n},(_, i)=>`[a${i}]: /u${i}`).join('\n')+'\n\n'+ Array.from({length:n},(_, i)=>`[a${i}]`).join(' ')+'\n',
  deep: n => '> '.repeat(n)+'SECRET-TEXT\n\nafter\n',
  tags: n => '{% a %}\n'.repeat(n)+'\nSECRET-TEXT\n',
  vars: n => '{% $a.b %} '.repeat(n)+'\n',
  annot: n => ('# h {% #id'+' .c'.repeat(n)+' %}\n'),
  tbl: n => '| a | b |\n|---|---|\n'+'| x | y |\n'.repeat(n),
  para: n => 'word '.repeat(n)+'\n',
}[kind](N);
const s=performance.now(); const ast=Markdoc.parse(gen); const ms=(performance.now()-s).toFixed(0);
let n=0,d=0,found=false; (function w(x,k){n++; if(k>d)d=k; if(x.attributes&&typeof x.attributes.content==='string'&&x.attributes.content.includes('SECRET'))found=true; for(const c of x.children||[]) w(c,k+1)})(ast,0);
const errs=[]; (function w(x){ for(const e of x.errors||[]) errs.push(e.id); for(const c of x.children||[]) w(c)})(ast);
console.log(kind, N, ms+'ms', `bytes=${gen.length} nodes=${n} depth=${d} secretInAst=${found} errors=${errs.length} ${[...new Set(errs)].join(',')}`);
