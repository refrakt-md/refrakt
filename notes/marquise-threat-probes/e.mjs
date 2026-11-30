import { createRequire } from 'node:module';
const require = createRequire('/home/user/marquise/conformance/runner/');
const Markdoc = require('@markdoc/markdoc');
// does the runner-style fence escape / comments matter? try plain markdown-it nesting of inline: 101 nested links/emphasis is fine; isolate which rule loops
const src='{% a %}'.repeat(101)+'x\n';
const t=new Markdoc.Tokenizer(); let steps=0;
const inl=t.parser.inline; const orig=inl.tokenize.bind(inl);
inl.tokenize=function(state){ const end=state.posMax; const rules=this.ruler.getRules(''); const max=state.md.options.maxNesting; let guard=0;
  while(state.pos<end){ if(++guard>5000){ console.log('LOOP: pos',state.pos,'level',state.level,'char',JSON.stringify(state.src.slice(state.pos,state.pos+10)),'pending',state.pending.length); process.exit(0);} let ok=false; if(state.level<max){ for(const r of rules){ ok=r(state,false); if(ok)break; } } if(ok){ if(state.pos>=end)break; continue;} state.pending+=state.src[state.pos++]; } if(state.pending)state.pushPending(); };
t.tokenize(src); console.log('no loop in inline.tokenize');
