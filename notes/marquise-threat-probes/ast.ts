import { createRequire } from 'node:module'; const Markdoc: any = createRequire('/home/user/marquise/conformance/runner/src/x.js')('@markdoc/markdoc');
import { readFileSync } from 'node:fs';
for (const f of process.argv.slice(2)) {
  const src = readFileSync(f, 'utf8');
  const tk = new (Markdoc as any).Tokenizer({ allowComments: true });
  const ast = Markdoc.parse(tk.tokenize(src));
  const tags: Record<string, number> = {}; const errs: string[] = [];
  for (const n of ast.walk()) {
    if (n.type === 'tag') tags[n.tag!] = (tags[n.tag!] ?? 0) + 1;
    if (n.type === 'error' || n.errors?.length) errs.push(`${n.lines?.[0]}: ${n.type} ${n.errors.map((e: any) => e.message).join('; ')}`);
  }
  console.log(f, JSON.stringify(tags), errs.length ? '\n  ' + errs.join('\n  ') : '');
}
