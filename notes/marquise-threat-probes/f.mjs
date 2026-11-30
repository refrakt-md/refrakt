import { createRequire } from 'node:module';
const require = createRequire('/home/user/marquise/conformance/runner/');
const Markdoc = require('@markdoc/markdoc');
function probe(name, src){ const ast=Markdoc.parse(src); const j=JSON.stringify(ast); let errs=0; (function w(x){errs+=(x.errors||[]).length; for(const c of x.children||[])w(c)})(ast);
  const html=Markdoc.renderers.html(Markdoc.transform(ast));
  console.log(name.padEnd(26),'bytes',String(src.length).padStart(5),'| HIDDEN in AST:',j.includes('HIDDEN'),'| TAIL in AST:',j.includes('TAIL'),'| rendered HIDDEN:',html.includes('HIDDEN'),'| errors',errs); }
const list = n => { let s=''; for(let i=0;i<n;i++) s+=' '.repeat(i*2)+'- a\n'; return s; };
probe('list 49 + item text', list(49)+' '.repeat(98)+'- HIDDEN\n\nTAIL\n');
probe('list 50 + item text', list(50)+' '.repeat(100)+'- HIDDEN\n\nTAIL\n');
probe('list 51 + item text', list(51)+' '.repeat(102)+'- HIDDEN\n\nTAIL\n');
probe('quote 100', '> '.repeat(100)+'HIDDEN\n\nTAIL\n');
probe('quote 101', '> '.repeat(101)+'HIDDEN\n\nTAIL\n');
probe('quote 101 w/ status', '> '.repeat(101)+'**Decided** (2026-11-30). HIDDEN {% ref "SPEC-1" /%} [x](javascript:alert(1))\n\nTAIL\n');
probe('tag-wrapped quote 99', '{% callout %}\n'+'> '.repeat(99)+'HIDDEN\n{% /callout %}\n\nTAIL\n');
probe('tag-wrapped quote 98', '{% callout %}\n'+'> '.repeat(98)+'HIDDEN\n{% /callout %}\n\nTAIL\n');
