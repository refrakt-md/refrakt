globalThis.k=0;
import { createRequire } from 'node:module';
const require = createRequire('/home/user/marquise/conformance/runner/');
const Markdoc = require('@markdoc/markdoc');
function t(name, src){ const s=performance.now(); let r; try{ const ast=Markdoc.parse(src); let d=0,n=0; (function w(x,k){n++; if(k>d)d=k; for(const c of x.children||[]) w(c,k+1)})(ast,0); r=`nodes=${n} depth=${d} errors=${(ast.errors||[]).length}`;}catch(e){r='THROW '+e.constructor.name+': '+String(e.message).slice(0,80)} console.log(name.padEnd(34), (performance.now()-s).toFixed(0)+'ms', r);}
if (process.argv[2]==String(++globalThis.k||(globalThis.k=1))) for (const n of [100,1000,10000,50000]) t('blockquote depth '+n, '> '.repeat(n)+'x\n');
if (process.argv[2]==String(++globalThis.k||(globalThis.k=1))) for (const n of [100,1000,5000]) { let s=''; for(let i=0;i<n;i++) s+=' '.repeat(i*2)+'- a\n'; t('nested list depth '+n, s); }
if (process.argv[2]==String(++globalThis.k||(globalThis.k=1))) for (const n of [1000,10000,50000]) { let s=''; for(let i=0;i<n;i++) s+='{% a %}\n'; t('unclosed tags '+n, s); }
if (process.argv[2]==String(++globalThis.k||(globalThis.k=1))) for (const n of [1000,20000,100000]) t('emphasis openers '+n, '*a '.repeat(n)+'\n');
if (process.argv[2]==String(++globalThis.k||(globalThis.k=1))) for (const n of [1000,20000]) t('brackets '+n, '['.repeat(n)+'\n');
if (process.argv[2]==String(++globalThis.k||(globalThis.k=1))) for (const n of [1000,10000,50000]) t('inline tags unclosed '+n, 'x {% a %} '.repeat(n)+'\n');
if (process.argv[2]==String(++globalThis.k||(globalThis.k=1))) for (const n of [5000,50000]) t('link refs '+n, Array.from({length:n},(_, i)=>`[a${i}]: /u${i}`).join('\n')+'\n\n'+ Array.from({length:n},(_, i)=>`[a${i}]`).join(' ')+'\n');
