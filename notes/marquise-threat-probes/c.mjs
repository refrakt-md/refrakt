import { createRequire } from 'node:module';
const require = createRequire('/home/user/marquise/conformance/runner/');
const Markdoc = require('@markdoc/markdoc');
const [kind, N] = [process.argv[2], +process.argv[3]];
const src = { inl: n => 'x {% a %} '.repeat(n)+'\n', deep: n => 'before\n\n'+'> '.repeat(n)+'SECRET-TEXT\n\nafter\n',
  deeplist: n => { let s=''; for(let i=0;i<n;i++) s+=' '.repeat(i*2)+'- a\n'; return s+' '.repeat(n*2)+'SECRET-TEXT\n\nafter\n'; },
  tok: n => 'x {% a %} '.repeat(n)+'\n' }[kind](N);
if (kind==='tok') { const t=new Markdoc.Tokenizer({allowComments:true}); const s=performance.now(); const toks=t.tokenize(src); console.log('tokenize', N, (performance.now()-s).toFixed(0)+'ms', toks.length); process.exit(0); }
const s=performance.now(); const ast=Markdoc.parse(src); console.log(kind, N, 'parse', (performance.now()-s).toFixed(0)+'ms');
if (kind.startsWith('deep')) { const j=JSON.stringify(ast); console.log(' SECRET in AST:', j.includes('SECRET'), ' after in AST:', j.includes('"after"'), ' errors:', (j.match(/"errors":\[\{/g)||[]).length);
  const html=Markdoc.renderers.html(Markdoc.transform(ast)); console.log(' SECRET rendered:', html.includes('SECRET'), 'html bytes', html.length); }
