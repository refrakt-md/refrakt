# Code structure for Marquise and Rivière: lessons measured in refrakt

*Review, 2026-11-29. Read only: no repository was edited. Measurements were taken on refrakt at `dc414dba`
(a shallow clone, one commit, so `git log --follow` returns no history; see §1.5 for the proxy used instead).
Scripts and raw outputs are in
`/tmp/claude-0/-home-user/cf410873-5e2d-50a6-8be5-ef05cd3e39d7/scratchpad/code-review/`:
`fnmetrics.js` + `report.js` (TypeScript compiler API), `report.txt`, `functions.json`, `files.json`,
`jscpd/` and `jscpd-default/` (jscpd 4), `biome.json.out` (Biome 2.6.9 with the limits proposed in §4),
and madge output reproduced below.*

Scope of measurement: every `.ts`/`.tsx` file under `packages/*` and `plugins/*`, excluding `node_modules`,
`dist`, `test(s)`, `fixtures`, `*.test.ts`, `*.d.ts`. That is 567 files, 4,523 functions, about 112,000
lines. Svelte, Vue and Astro components are not measured.

---

## Summary

- **refrakt's package boundaries are healthy; its insides are not.** There are no deep imports into another
  package's `src/` or `dist/` and only five import cycles, all inside a package. The damage is inside packages:
  25 functions over 200 lines (the longest 650), 39 with cyclomatic complexity over 30 (the highest 105), 41
  files over 500 lines, a 419-symbol public entry point for `@refrakt-md/runes`, and functions taking up to 14
  positional parameters.
- **Copy-paste is low (1.56% of lines at 10-line clones, 3.15% at jscpd's defaults). Semantic duplication is
  high and has diverged:** five slug functions with two different character rules, three different kebab-case
  regexes, five Levenshtein copies with thresholds of 2 in one tool and 3 in another, three frontmatter
  parsers, at least seven readers of `refrakt.config.json`, two `resolvePlanDir`s that disagree about
  `REFRAKT_PLAN_DIR`, nine `isTag`s, 16 finding interfaces with two severity vocabularies.
- **Root causes:** features added in place to the function that already handled the neighbouring feature
  (`transformRune`); a module written as one function with 31 inner closures sharing mutable state
  (`compileComposition`); one orchestration stage taking on every new cross-cutting job (`processContentTree`,
  `loadContent`, `config.ts`). Each is a missing seam, and each grew one spec at a time.
- **Both designs already name the right seams** (front end, content model, value types, findings catalogue,
  plugins, sources and sinks, generators, the write path, one slug, one path grammar, one digest). The
  recommendation is to make the module layout *be* those seams, enforce the dependency direction mechanically
  from the first commit, and put the "one X" primitives in one place each, with Rivière reusing Marquise's
  through a published extension entry point.
- **The danger is live already.** The conformance reference runners, written in the last weeks, have a
  507-line `load` (`marquise/conformance/runner/src/marquise.ts:721`) and a 273-line `loadSnapshot`
  (`riviere/conformance/runner/src/riviere.ts:61`), and Rivière's runner imports Marquise's runner through
  `../../../../marquise/conformance/runner/src/*.ts` (`riviere/conformance/runner/src/riviere.ts:5-7`). Without
  gates the new code repeats refrakt's shape within weeks.

---

## Part 1: refrakt, measured

### 1.1 The 25 longest functions

Lines are physical lines from signature to closing brace. CC is cyclomatic complexity of the function's own
body (nested functions counted separately): 1 + `if`, `?:`, `case`, loops, `catch`, `&&`, `||`, `??`.

| Lines | CC | Params | Function | Location |
|---:|---:|---:|---|---|
| 650 | 50 | 2 | `compileComposition` | `packages/runes/src/lib/composition.ts:687` |
| 363 | 10 | 1 | `startEditor` | `packages/editor/src/server.ts:113` |
| 358 | 62 | **13** | `transformRune` | `packages/transform/src/engine.ts:333` |
| 355 | 23 | 1 | `previewBehavior` | `packages/behaviors/src/behaviors/preview.ts:62` |
| 355 | 19 | 2 | `processContentTree` | `packages/content/src/site.ts:516` |
| 321 | 3 | 1 | `createCorePipelineHooks` | `packages/runes/src/config.ts:2514` |
| 308 | 56 | 1 | `createContentModelSchema` | `packages/runes/src/lib/index.ts:963` |
| 275 | 2 | 1 | `refrakt` (Vite plugin) | `packages/sveltekit/src/plugin.ts:27` |
| 267 | 38 | 0 | `run` | `packages/create-refrakt/src/bin.ts:203` |
| 258 | **105** | 1 | `validateConfig` | `packages/sveltekit/src/config.ts:27` |
| 252 | 75 | 5 | `validateRuneConfig` | `packages/transform/src/validate.ts:130` |
| 251 | 12 | 1 | `datatableBehavior` | `packages/behaviors/src/behaviors/datatable.ts:28` |
| 250 | 7 | 1 | `searchBehavior` | `packages/behaviors/src/behaviors/search.ts:17` |
| 249 | 30 | 0 | `build` | `packages/create-refrakt/template-html/build.ts:55` |
| 226 | 19 | 4 | `renderSvg` | `packages/behaviors/src/elements/chart.ts:125` |
| 223 | 42 | 4 | `mergePlugins` | `packages/runes/src/plugins.ts:320` |
| 222 | 54 | 4 | `generateRuneContract` | `packages/transform/src/contracts.ts:294` |
| 221 | 39 | 1 | `parseBlocks` | `packages/editor/app/src/lib/editor/block-parser.ts:154` |
| 221 | 23 | 3 | `transform` (nav) | `packages/runes/src/tags/nav.ts:319` |
| 215 | 3 | 1 | `scaffoldPlugin` | `packages/create-refrakt/src/scaffold.ts:1682` |
| 208 | 37 | 1 | `initLeaflet` | `packages/behaviors/src/elements/map.ts:107` |
| 206 | 26 | 2 | `resolvePlanHistory` | `plugins/plan/src/pipeline.ts:914` |
| 205 | 70 | 1 | `handleMigrate` | `plugins/plan/src/cli-plugin.ts:700` |
| 204 | 43 | 1 | `validatePlugin` | `packages/cli/src/commands/plugin-validate.ts:79` |
| 201 | 46 | 4 | `resolveAnchor` | `packages/runes/src/lib/anchor.ts:449` |

### 1.2 Highest cyclomatic complexity

| CC | Lines | Function | Location |
|---:|---:|---|---|
| 105 | 258 | `validateConfig` | `packages/sveltekit/src/config.ts:27` |
| 75 | 252 | `validateRuneConfig` | `packages/transform/src/validate.ts:130` |
| 70 | 205 | `handleMigrate` | `plugins/plan/src/cli-plugin.ts:700` |
| 68 | 171 | request handler (`createServer` callback) | `packages/editor/src/server.ts:242` |
| 65 | 147 | `validateEmits` | `packages/runes/src/lib/slots.ts:217` |
| 62 | 358 | `transformRune` | `packages/transform/src/engine.ts:333` |
| 56 | 308 | `createContentModelSchema` | `packages/runes/src/lib/index.ts:963` |
| 56 | 167 | `resolve` (bg facet) | `packages/transform/src/facets/bg.ts:134` |
| 54 | 222 | `generateRuneContract` | `packages/transform/src/contracts.ts:294` |
| 52 | 148 | `buildStructureElement` | `packages/transform/src/engine.ts:1101` |
| 50 | 650 | `compileComposition` | `packages/runes/src/lib/composition.ts:687` |
| 47 | 181 | `parseContentTree` | `packages/editor/app/src/lib/editor/block-parser.ts:414` |
| 46 | 201 | `resolveAnchor` | `packages/runes/src/lib/anchor.ts:449` |
| 45 | 118 | `takeField` | `packages/runes/src/lib/resolver.ts:208` |
| 44 | 147 | `parseCompositionDefinition` | `packages/runes/src/lib/composition.ts:1778` |
| 43 | 204 | `validatePlugin` | `packages/cli/src/commands/plugin-validate.ts:79` |
| 42 | 223 | `mergePlugins` | `packages/runes/src/plugins.ts:320` |
| 41 | 132 | `validateManifest` | `packages/transform/src/validate.ts:504` |
| 40 | 107 | `parseContentModel` | `packages/runes/src/lib/composition.ts:2324` |

Five of the top eight are **hand-written validators of plain data** (`validateConfig`, `validateRuneConfig`,
`validateEmits`, `validateManifest`, `validatePlugin`): JSON-shaped input checked by if-ladders. refrakt already
publishes `refrakt.config.schema.json`, so the config validator is a second, imperative statement of a schema
that exists declaratively. Lesson for Marquise: shape files, configuration, the kit manifest and plugin
objects are validated by **one JSON Schema validator over published schemas**, with findings mapped by a small
adapter, not by per-format code.

Parameter counts: `loadContent` 14 (`packages/content/src/site.ts:935`), `transformRune` 13, `transformContent`
9 (`site.ts:393`), `handlePreview` 8, `applyProjection` 8 (`engine.ts:994`), `applyBemClasses` 7
(`engine.ts:711`).

### 1.3 Distribution per package

| Package | Functions | Median | p90 | p99 | Max | >50 | >100 | >200 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| packages/runes | 1538 | 6 | 39 | 146 | 650 | 108 | 34 | 6 |
| packages/cli | 474 | 8 | 56 | 142 | 204 | 57 | 16 | 1 |
| packages/behaviors | 464 | 5 | 34 | 208 | 355 | 36 | 13 | 5 |
| packages/transform | 423 | 8 | 46 | 148 | 358 | 36 | 7 | 3 |
| plugins/plan | 359 | 8 | 51 | 173 | 206 | 36 | 11 | 2 |
| packages/editor | 241 | 10 | 42 | 181 | 363 | 18 | 4 | 2 |
| packages/content | 237 | 7 | 41 | 150 | 355 | 17 | 6 | 1 |
| plugins/docs | 120 | 15 | 48 | 108 | 132 | 7 | 3 | 0 |
| packages/create-refrakt | 106 | 14 | 46 | 249 | 267 | 7 | 6 | 3 |
| packages/language-server | 86 | 10 | 45 | 96 | 96 | 6 | 0 | 0 |
| plugins/design | 73 | 7 | 54 | 130 | 130 | 8 | 4 | 0 |
| plugins/marketing | 58 | 8 | 68 | 156 | 156 | 7 | 2 | 0 |
| packages/mcp | 57 | 10 | 45 | 96 | 96 | 3 | 0 | 0 |
| packages/sveltekit | 23 | 15 | 163 | 275 | 275 | 5 | 4 | 2 |
| (17 smaller packages) | 264 | | | | ≤175 | 23 | 9 | 0 |
| **All** | **4523** | **7** | **46** | **153** | **650** | **376** | **119** | **25** |

205 functions have CC > 15, 39 have CC > 30. The median is small (7 lines): most code is fine. The problem is
a long tail concentrated in the files that every feature touches.

What the limits proposed in §4 would flag today (Biome 2.6.9, non-blank lines, `biome.json.out`):

| Rule | Threshold | refrakt violations |
|---|---|---:|
| `noExcessiveLinesPerFunction` | 60 non-blank lines | 117 |
| `noExcessiveCognitiveComplexity` | 15 | 383 |
| `useMaxParams` | 4 | 77 |
| `noExcessiveLinesPerFile` | 500 non-blank lines | 22 |

### 1.4 Module structure

**Files over 500 lines:** 41 (13 over 1,000). The largest:

| Lines | File | What is in it |
|---:|---|---|
| 2847 | `packages/runes/src/config.ts` | lines 99-799 the core rune theme config (data); lines 804-2846 **the nav, breadcrumb, pagination, blog and sentinel pipeline** (`buildPageTree` 811, `levenshtein` 1172, `resolveNavSlugs` 1770, `resolveAutoPagination` 2067, `resolveBlogPosts` 2329, `createCorePipelineHooks` 2514). 68 work items in `plan/work/` mention this file |
| 2674 | `packages/runes/src/lib/composition.ts` | composition parse, compile, check, placement; 152 functions |
| 2052 | `packages/cli/src/bin.ts` | 34-branch `if (command === …)` ladder (lines 7-60) plus 91 functions of argument parsing and command bodies |
| 2018 | `packages/create-refrakt/src/scaffold.ts` | every template's scaffold |
| 1807 | `packages/transform/src/engine.ts` | the identity transform |
| 1326 | `packages/runes/src/index.ts` | the package's only entry: **419 exported symbols** |
| 1287 | `packages/editor/src/server.ts` | HTTP server, routing and handlers |
| 1271 | `packages/runes/src/lib/index.ts` | a barrel that also holds `createContentModelSchema` (308 lines) |
| 1177 | `packages/content/src/site.ts` | the site loader |
| 1105 | `packages/runes/src/lib/resolver.ts` | the content-model resolver (60 functions, mostly pure) |

**Import cycles** (madge, per package): `runes`: `lib/index.ts > lib/composition-placement.ts >
universal-attributes.ts`; `transform`: three through `types.ts > facets/prominence.ts`; `content`: `site.ts >
format.ts > pipeline.ts`; `types`: `config.ts > theme.ts`. None in `cli`, `plan`, `editor`, `behaviors`. Few and
small: cycles are not refrakt's problem.

**Cross-package internals:** no import reaches into another package's `src/` or `dist/`. But internals were
**promoted to public exports so a neighbour could reach them,** instead of a seam being made: `@refrakt-md/cli`
exports `./lib/plugins.js` and `./lib/levenshtein.js` (`packages/cli/package.json` `exports`), and
`packages/mcp/src/tools/plugins.ts:12-13` imports `@refrakt-md/cli/lib/plugins.js`. The MCP server's core tools
shell out to the CLI (`execFileSync`, `packages/mcp/src/tools/core.ts:11`) with hand-written JSON Schemas per
tool (15 `inputSchema`s), and plugin tools fall back to "argv-shimming" (`tools/plugins.ts:1-9`): the CLI and
MCP are two hand-maintained surfaces over one function set, which Marquise's API design (one operations table,
CLI and MCP generated from it; `marquise/docs/concepts/api.md` "The API") exists to prevent.

**Dumping grounds and god objects:**

- `packages/runes/src/config.ts`: a config file that became the cross-page pipeline (above).
- `packages/runes/src/util.ts` (`generateIdIfMissing`, `headingSlug`, `renderableText`, `extractHeadings`,
  `firstH1`, `headingsToList`), `packages/transform/src/helpers.ts` (19 exports from `toKebabCase` to
  `parsePlacement`), `packages/cli/src/lib/` (12 unrelated modules). Each is "the nearest file", so the next
  helper lands there too, and the one in the other package is not found (see 1.6).
- `RuneConfig` (`packages/transform/src/types.ts:176`): 43 members, every theme feature added as an optional
  field on one interface.
- `@refrakt-md/runes` has one entry point with 419 exports; `transform` 177, `types` 87, `content` 75.

### 1.5 Why it happened: the three worst cases

The clone is shallow (`git rev-parse --is-shallow-repository` is `true`, one commit), so `git log --follow -p`
shows nothing. The proxy used: the spec and work-item ids cited inside each function's body (the code cites
the decision behind each block), and how many `plan/work/*.md` items name the file.

**1. `transformRune`, `packages/transform/src/engine.ts:333`: features added in place.** 358 lines, CC 62, 13
positional parameters. Its body cites 17 distinct decisions (SPEC-080, 082, 084, 086, 087, 090, 091, 101,
104, 145, 156, 160; WORK-313, 321, 322, 337, 583), and 48 work items mention `engine.ts`. Its comments are a
numbered procedure that was extended by insertion: `// 2. Store modifier values`, `// 3. Build the class
string`, `// 4. Auto-label`, `// 4b. SPEC-145 D7`, `// 5. SPEC-080`, `// 5b. Prepend facet-supplied layers`,
`// 5c. … (WORK-583)`, `// 6. Apply BEM element classes`. Each new axis needed one more lookup table, so the
parameter list grew to `icons, tints, backgrounds, frames, allRunes, runeKeyMap, recurse, locale, warnings,
parentRune`. The seam arrived late and half-way: the facet registry (`packages/transform/src/facets/`, 18 files
of 41-339 lines, the healthiest part of the package) took over some axes, and the function still says
"Currently `elevation` and `prominence`; the remaining axes above and below still resolve inline". **Pressure:
a pipeline stage with no registry for its sub-steps; each spec's author (often an agent) extended the function
that already handled the neighbouring axis.**

**2. `compileComposition`, `packages/runes/src/lib/composition.ts:687`: a module written as one function.**
650 lines, CC 50, **31 inner functions** (`checkVariables`, `outlineOf`, `check`, `checkNode`, `checkGroup`,
`checkSlot`, `checkMetablock`, `covered`, `directiveTarget`, `place`, `transform`, `filledAttributes`,
`overriddenFills`, `rootAttributes`, …) sharing a mutable `let current: Node | undefined` and a `fail`
closure. Each new decision (ADR-047; SPEC-156 D12, D14, D31, D33, D34; SPEC-182 D2, D5, D11; SPEC-186 D2.2)
became another closure in the same scope, because that is where `current` and `fail` were. None of those
checks can be tested, reused or read alone. **Pressure: shared mutable context with no object to hold it;
error reporting (`fail`) tied to a closure instead of a findings sink.**

**3. `processContentTree` and `loadContent`, `packages/content/src/site.ts:516` and `:935`: one stage doing
every job.** `processContentTree` (355 lines) pre-parses partials, builds hook sets, runs the entity-routes
adapter (SPEC-069), registers typed pages (SPEC-092), runs preprocess (SPEC-062), the expand phase (SPEC-066),
per-page Markdoc validation (SPEC-132), provenance, plugin-contributed pages and the reporter (SPEC-135): nine
decisions. `loadContent` takes 14 positional parameters, and its own comment records the pressure: "The
positional signature had already reached fourteen parameters, so `reporter` arrives as a field rather than a
fifteenth argument. Both forms are supported" (`site.ts:950-954`). 32 work items mention `site.ts`. The same
pattern produced `config.ts`: 2,000 lines of pipeline in a config file, because `createCorePipelineHooks` was
there. **Pressure: an orchestrator with no stage list, so every cross-cutting feature is a new block in it;
and the positional API made adding the 15th thing cheaper than introducing an options object.**

A fourth, smaller pattern matters for extraction: **hidden side channels.** The resolver, otherwise pure,
reports missing fields and unmatched nodes through module-level `WeakMap`s keyed by the sink
(`packages/runes/src/lib/resolver.ts:80-95`: "Kept beside the sink rather than threaded through every
resolver"). It also extracts refrakt's theme tags `tint` and `bg` before resolving (`resolver.ts:47-67`), a
theme concern inside the content-model engine.

### 1.6 Duplication

**Copy-paste (jscpd 4, TypeScript, same exclusions):**

| Setting | Clones | Duplicated lines | Rate (lines) | Rate (tokens) |
|---|---:|---:|---:|---:|
| min 10 lines / 70 tokens | 101 | 1,746 | **1.56%** | 1.85% |
| jscpd default (5 lines / 50 tokens) | 291 | 3,542 | **3.15%** | 3.82% |

21 of the 101 larger clones (384 lines) cross package boundaries. The largest:

| Lines | Clone | Note |
|---:|---|---|
| 78 | `packages/types/src/config.ts:91-168` ↔ `:281-332` | site config fields repeated as deprecated flat shorthands |
| 44 | `packages/astro/src/integration.ts:48-91` ↔ `packages/nuxt/src/module.ts:46-83` | adapter bootstrap, copied per framework |
| 39+28 | `packages/runes/src/attributes.ts` ↔ `plugins/media/src/attributes.ts` | custom attribute types copied into a plugin, with the explanatory comment shortened to "see the longer note in …" |
| 24 | `packages/runes/src/serialize.ts` ↔ `packages/transform/src/serialize.ts` | the whole file, identical, in two packages |
| 27 ×2 | `plugins/plan/src/tags/bug.ts:58-84` ↔ `decision.ts:43-69`, `work.ts:71-97` | plan entity tags |
| 21 ×2 | `packages/runes/src/aggregate-resolve.ts:29-49` ↔ `file-ref-resolve.ts:26-46`, `relationships-resolve.ts:30-50` | the resolve-pass prelude (`isTag`, `metaContent`, sentinel check) |
| 20, 19 | `packages/ai/src/providers/anthropic.ts:48-67` ↔ `gemini.ts:56-75`, `ollama.ts:46-64` | provider plumbing |
| 22, 18, 17 | `plugins/learning/src/tags/recipe.ts:81-124` ↔ `plugins/marketing/src/tags/feature.ts:156-198`, `plugins/media/src/tags/playlist.ts:121-139` | header/body split in rune schemas |
| 17 | `packages/cli/src/lib/levenshtein.ts:7-23` ↔ `packages/transform/src/config-normalize.ts:428-444` | edit distance |

**Semantic duplication (the same job, implemented more than once; found by reading):**

| Job | Implementations | Divergence |
|---|---|---|
| **Heading/text slug** | `headingSlug` `packages/runes/src/util.ts:70` (Unicode `\p{L}\p{N}`); `slugifyCanonical` `packages/runes/src/lib/resolver.ts:526` (`\w`, keeps `_`); `slugify` `packages/runes/src/lib/slots.ts:396` (ASCII `[^a-z0-9]`); `sectionSlug` `packages/runes/src/reference.ts:1063` (ASCII); title slug inline in `plugins/plan/src/commands/create.ts:89-92` (ASCII); `pathToSlug` `packages/runes/src/drawer-pipeline.ts:505` | **Two rules:** `Crêpes` is `crêpes` in `headingSlug` and `cr-pes` in the ASCII ones; `snake_case` keeps `_` in `slugifyCanonical` and loses it in `slugify`. Resolver's comment says it "matches the plan `slugify` semantics", a coupling held by a comment |
| **camelCase → kebab-case** | `toKebabCase` `packages/transform/src/helpers.ts:4`; inline `([a-z0-9])([A-Z])` in `runes/src/lib/registers.ts:389`, `schema-table.ts:330`, `composition.ts:1771`, `cli/src/lib/schema-row.ts:145`; inline `([A-Z])→-$1` in `transform/src/engine.ts:431`, `transform/src/facets/modifiers.ts:114`; inline copy of `toKebabCase` in `runes/src/config.ts:77-79`; `toSlug` `plugins/docs/src/extract/symbol-generator.ts:17` | **Three regexes, three answers:** `XMLHttp` → `xml-http` (helper), `xmlhttp` (`[a-z0-9]` form), `-x-m-l-http` (engine/modifiers form); `h2Title` differs between the first two |
| **Edit distance / close match** | `runes/src/config.ts:1172`; `language-server/src/providers/diagnostics.ts:109`; `language-server/src/registry/loader.ts:343`; `transform/src/config-normalize.ts:428` + `closestMatch:416`; `cli/src/lib/levenshtein.ts:7` + `closestMatch:27` | Threshold **2** in the CLI and nav (`levenshtein.ts:36`, `config.ts:1227`), **3** in the language server (`loader.ts:378`, `diagnostics.ts:88`): the editor suggests names the CLI will not. The CLI exports its copy; nothing outside the CLI imports it |
| **Frontmatter parsing** | `parseFrontmatter` `packages/content/src/frontmatter.ts:87`; `parseFrontmatterClient` `packages/editor/app/src/lib/utils/frontmatter.ts:21`; `FRONTMATTER_RE` `packages/runes/src/fixtures.ts:52` (same regex, three files); `parseFrontMatter` `packages/mcp/src/resources.ts:181`, which is not frontmatter at all but a regex over `{% work id="…" %}` attributes | The MCP resource reads plan entities with a regex instead of the parser the plan plugin uses (`plugins/plan/src/scanner-core.ts`) |
| **Config loading** | `loadRefraktConfig` `packages/sveltekit/src/config.ts:5` (with the CC-105 validator); `loadRefraktConfig` `packages/transform/src/adapter-node.ts:60`, `loadRefraktConfigWithRaw:89`; `loadRefraktConfigFile` `packages/cli/src/config-file.ts:48`; `findConfigFile` `packages/language-server/src/registry/loader.ts:175`; plus direct reads in `content/src/refract-loader.ts:270`, `content/src/edges/exclude.ts:96`, `cli/src/lib/plugins.ts:137`, `cli/src/commands/validate-core.ts:92`, `cli/src/commands/config.ts:305`, `mcp/src/resources.ts:237`, `plugins/plan/src/plan-config.ts:37` | Two exported functions with the same name and different validation |
| **Plan directory resolution** | `resolvePlanDir` `plugins/plan/src/plan-config.ts:24` (flag, `REFRAKT_PLAN_DIR`, config, default); `resolvePlanDir` `packages/mcp/src/resources.ts:236` (config, default) | The MCP resources ignore `REFRAKT_PLAN_DIR`, so the MCP server and the CLI can read different plan directories |
| **URL/path normalisation** | `normaliseNavUrl` `runes/src/config.ts:1150` (trims, strips `/index`, lower-cases); `normalizePageUrl` `content/src/registry.ts:196` (trailing slash only); `normaliseFolderPath` `runes/src/config.ts:2244` (adds slashes) | Three answers to "are these the same page?" |
| **Tree walking / tag test** | `isTag` defined 9 times (`runes/src/{relationships,xref-preview,data,collection,aggregate,file-ref}-resolve.ts`, `lib/registers.ts:295`, `lib/schema-table.ts:305`, `transform/src/helpers.ts:12`); identical `walkTags` in `runes/src/registers-pipeline.ts:64` and `plugins/plan/src/pipeline.ts:45`, `walkBlogTags` in `runes/src/config.ts:2222`; 123 top-level `walk*/visit*/find*/collect*` functions | No shared visitor |
| **Field/meta reading** | `metaContent` 4× (`runes/src/{relationships,collection,aggregate,file-ref}-resolve.ts`); `findMeta`, `readMeta`, `readField` in `transform/src/helpers.ts:31,78,111`; `readField` `transform/src/engine.ts:228`; `readFieldValue` `transform/src/facets/modifiers.ts:10`; `readField` `plugins/plan/src/pipeline.ts:66` | SPEC-082 made the `data-rune-fields` bag the preferred channel; the four `metaContent` copies read only the legacy `<meta data-field>` children |
| **Findings / errors** | 16 exported finding-like interfaces: `PipelineWarning` (`types/src/pipeline.ts:161`), `FixtureIssue`, `ProjectRuneFinding`, `SchemaTableIssue`, `DetailedFinding` and `ContentFinding` (two in `content`), `ValidationError` + `ValidationWarning` (`transform/src/validate.ts:12,17`), `TokenValidationError`, `FacetWarning`, `SectionRoleFinding`, `TokenFinding`, `ReviewFinding`, `ConfigFinding`, `ValidationIssue` (plan), `Warning` (plan status) | Severity vocabularies: `'error'\|'warning'\|'info'` (most), `'warn'\|'error'` (one), `level: 'critical'` (the attribute types until SPEC-132 D11 found "the identical failure was reported at two severities", `runes/src/attributes.ts:4-16`) |
| **Attribute coercion** | `packages/runes/src/attributes.ts` and `plugins/media/src/attributes.ts` | copy (above) |
| **Tree serialisation** | `packages/runes/src/serialize.ts`, `packages/transform/src/serialize.ts` | identical today |

**Reading of the numbers:** jscpd's 1.6-3.2% says copy-paste is under control. The semantic list says the
opposite about *primitives*: whenever a small job had no obvious home, it was re-written locally, and the copies
drifted (slug character classes, kebab regexes, edit-distance thresholds, the plan directory's env variable,
severity names). Marquise's docs already turn several of these into public contracts ("one slug rule",
`content-models.md#the-slug-rule`; "a close match … is fixed, never tuned per tool", `extending.md`; "one
digest", "one path grammar", `api.md` and `extending.md`; the frozen finding object, `validation.md`). A
contract implemented twice is a contract broken once, so each must exist as exactly one function that
everything imports.

---

## Part 2: the seams the designs already define

The code layout should be these seams; most are already decided.

| Seam (doc) | What it is | Consequence for code |
|---|---|---|
| Syntax front end (`marquise/docs/concepts/syntax.md` "Markdoc inside core") | reader (1.0), locator and printer (with the write path); "one internal module, and a rule checked in CI keeps the rest of core from importing Markdoc" | one module owns `@markdoc/markdoc`; everything else sees Marquise's tree |
| Content model (`content-models.md`) | fields in order, `split`, sections, items, templates, written forms, recognisers; a load-time **analysis** using matchers' "real relations" | match names must be data the matcher and the analysis both read |
| Value types (`records.md` "Value types and their JSON forms") | each with one JSON form, one JSON Schema `format`, one TS type; a registry after 1.0 | one file per value type, a registry from day one |
| Findings (`validation.md`, `findings.md`) | frozen object, ids never reused, parameters only grow, one parameter vocabulary, SARIF region, GNU line format | a catalogue as data; one constructor; formatters separate |
| Plugins (`api.md` "Plugins"; `riviere/docs/concepts/plugins.md`) | one object per package for both layers; capabilities, namespaces, CEL names, vocabulary, formats, checks, directives; nothing registers at import time; collisions are errors | a registry module that collects members; core holds interfaces only |
| Host callbacks (`api.md` "Host callbacks", "When host code fails") | `files`, `resolveLink`, `resolveAsset`, …; a throw becomes `host-code-failed` | one wrapper that calls host code with limits and turns throws into findings |
| Preprocess, computed, deferred, shape loading, resolution (`extending.md` "The seams") | ordered hooks around the content model | the document pipeline is a stage list with named hook points |
| Renderers (`rendering.md`) | shape node is Marquise's contract; plain presentation; bindings; middleware | shape node in core; renderers depend only on the public entry |
| Operations table (`api.md` "The API", `commands.md`) | one table of input schema, result schema, function; CLI and MCP generated | no hand-written argv ladder; no second schema per MCP tool |
| Rivière sources and sinks (`riviere/docs/concepts/corpus.md` "Sources and sinks") | core uses no filesystem and no git; declared capabilities; in-memory pair through the same suite | interfaces in core, implementations in `@riviere-md/node` and an in-memory module |
| Generators (`corpus.md` "The generator contract") | registered host code producing entities from what a source can read, cached by content id | a registry; each generator a plugin |
| Write path (`marquise/.../writing.md`, `riviere/.../writing.md`) | operations at addresses → changeset (LSP `WorkspaceEdit`) → sink; the write policy is a safety boundary in core | writers syntax-neutral, locator/printer behind the front end, policy in Rivière core |
| One-of primitives | one slug rule, one digest (SHA-256 over LF-normalised UTF-8; JCS for `mq.hash`), one path grammar, one close-match rule, one duration parser, NFC comparison | a `primitives` module in Marquise, exported once for Rivière |

The reference runners already show the right decomposition in miniature: `paths.ts` "the one path grammar",
`durations.ts` "the one duration parser and units table", `conformance.ts` "the case format … Rivière's runner
imports it" (`marquise/conformance/runner/README.md`). Keep that decomposition; do not keep the runners' function
sizes (`load` 507 lines) or their cross-repository relative imports.

---

## Part 3: recommendations

### 3.1 Package layout

**Marquise** (as planned in `marquise/README.md` "Packages"; nothing new except two entries and one dev package):

| Package | Role | May depend on |
|---|---|---|
| `marquise` | core: front end (internal), tree, content model, shapes, values, findings, records, validation, plugins registry, instance/document, operations table, shape node, plain presentation description, trust | `@markdoc/markdoc`, `yaml`; no `node:*` |
| `marquise` entry `marquise/extend` | **the extension API**, public and API-reported: `finding`/`defineFindings`, `slug`, `contentHash`/`digest`, `parsePath`/`formatAddress`, `closeMatch`, `template`, `walk`, `step`/`builtin`, value-type and plugin types | (same package) |
| `@marquise-md/node` | loading shapes and config from disk, document discovery, file writes | `marquise` |
| `@marquise-md/write`, `cel`, `selectors`, `extends`, `migrations`, `regex`, `deferred`, `compose` | capabilities as plugins | `marquise` (+ `marquise/extend`) only |
| `@marquise-md/cli`, `language-server`, MCP | thin clients generated from the operations table | `marquise`, `@marquise-md/node` |
| renderers, `@marquise-md/vite` | shape node to framework | `marquise` |
| `@marquise-md/conformance` (private, dev) | the case format, comparison and doc-link checker (today's `runner/src/conformance.ts`) | none; used by both repos' runners and by the real implementation's test |

**Rivière** (as planned in `riviere/README.md` "Packages"):

| Package | Role | May depend on |
|---|---|---|
| `@riviere-md/core` | snapshot, collections, identity, references and mentions, rules, changesets, write policy, source/sink interfaces, in-memory source and sink, `ref` shape, data files, plugin registry | `marquise`, `marquise/extend`, `@marquise-md/selectors`, `@marquise-md/write` (type-only until the second release); no `node:*`, no `yaml` |
| `@riviere-md/node` | filesystem source and sink, git CLI, lock and journal | `@riviere-md/core`, `marquise` |
| `@riviere-md/tree`, `shapes`, `views`, `marquise`, `workflow`, `site`, `formats`, `git`, … | plugins | `@riviere-md/core` public entry, `marquise/extend` |
| `@riviere-md/cli`, `mcp`, `astro` | clients | public entries only |

Repositories: the docs lean to satellites in their own repositories and leave "separate repositories, or one
repository with enforced boundaries" open (`extending.md` "Satellites"). For agents, **one repository per
project with enforced boundaries is the better start** (one CI, one CLAUDE.md, atomic changes across a seam
while it is still moving), provided dependency-cruiser enforces "a satellite imports only public entries", which
gives the same proof the separate repository gives. Move a satellite out when it gets its own release cadence.

### 3.2 Marquise core: modules and the dependency rule

`marquise/src/` (one directory per module; each has an `index.ts`, and other modules import only that index):

| Layer | Module | Owns (design concept) | Main files (indicative) |
|---|---|---|---|
| 0 | `primitives/` | the one slug rule, digest (SHA-256, JCS), LF/NFC normalisation, close match (Damerau–Levenshtein ≤ 2, case- and hyphen-insensitive), duration parser and units | `slug.ts`, `digest.ts`, `jcs.ts`, `text.ts`, `close-match.ts`, `duration.ts` |
| 0 | `address/` | the one path grammar: parse, format, read over raw data | `parse.ts`, `format.ts`, `read.ts` |
| 1 | `findings/` | the catalogue (data), the constructor, sinks, GNU and SARIF formatting | `catalogue.yaml` → generated `catalogue.ts`, `finding.ts`, `sink.ts`, `format-gnu.ts`, `sarif.ts` |
| 1 | `tree/` | Marquise's syntax-neutral document tree: node types, the one `walk`/visitor, node predicates, regions | `nodes.ts`, `walk.ts`, `region.ts` |
| 1 | `data/` | the one YAML/JSON reader with line maps (frontmatter, data files, shape files) | `read.ts`, `line-map.ts` |
| 2 | `values/` | value types: one file each, a registry, the JSON form and JSON Schema `format` | `string.ts`, `date.ts`, `url.ts`, `duration.ts`, `ref.ts`, `registry.ts` |
| 2 | `syntax/markdoc/` | the reader (later locator, printer); indentation tolerance; fence escaping; `{% slot %}`, `#id`, examples | `reader.ts`, `to-tree.ts`, `attributes.ts`, `conditionals.ts` |
| 3 | `shapes/` | shape-file grammar: loading, schema validation, namespaces, `shape-key-unknown` via `closeMatch` | `load.ts`, `grammar.schema.json`, `namespaces.ts` |
| 3 | `model/match/` | the match-name registry: each name's test, start types and overlap relation | `registry.ts`, one file per family (`block.ts`, `heading.ts`, `list.ts`, `tag.ts`, `inline.ts`) |
| 3 | `model/compile/` | shape content model → a small program (data) | `compile.ts`, `program.ts` (the op types) |
| 3 | `model/analysis/` | start sets, `field-unreachable`, `field-shadowed`, `recognise-overlap` | `start-sets.ts`, `shadowing.ts` |
| 3 | `model/interpret/` | the interpreter: one handler per op | `run.ts`, `ops/sequence.ts`, `ops/split.ts`, `ops/sections.ts`, `ops/items.ts`, `ops/written.ts`, `ops/recognise.ts` |
| 3 | `model/template/` | paragraph, item and heading templates; `template(source)` | `parse.ts`, `read.ts`, `fill.ts` |
| 4 | `attributes/` | attribute coercion against declared types, dimensions' acceptance | `coerce.ts`, `dimensions.ts` |
| 4 | `records/` | records, ids and refs, rich text values | `build.ts`, `rich-text.ts` |
| 4 | `schema-out/` | the record and input JSON Schemas (`doc.schema`, `mq.validateData`) | `record-schema.ts`, `input-schema.ts` |
| 4 | `trust/` | untrusted mode: URL allowlist, limits (a safety boundary, so core) | `policy.ts`, `limits.ts` |
| 5 | `pipeline/` | the document load as an ordered stage list with hook points (preprocess, conditionals, resolution, computed) | `stages.ts`, one file per stage |
| 5 | `plugins/` | the plugin registry: collecting members, collision and peer checks, capability interfaces, host-code wrapper (`host-code-failed`, `-limit`, `-slow`) | `registry.ts`, `capabilities.ts`, `host-call.ts` |
| 5 | `shape-node/` | the shape node and the plain presentation description | `node.ts`, `plain.ts` |
| 6 | `instance/`, `document/` | `createMarquise`, `mq.hash`, `reload`, `restore`; the document handle, memoised `records()`, `toJSON` | `create.ts`, `hash.ts`, `handle.ts` |
| 6 | `operations/` | the operations table (input schema, result schema, function) | `table.ts`, one file per operation |
| 7 | `index.ts`, `extend.ts` | the two public entries | |

**Dependency rule** (checked by dependency-cruiser, §3.5):

| Module | May import | Must not import |
|---|---|---|
| `primitives`, `address` | nothing in `src/` | any package (no `yaml`, no Markdoc), any `node:*` |
| `findings` | `primitives`, `address` | anything above layer 1 |
| `tree`, `data` | `primitives`, `address`, `findings`; `data` alone may import `yaml` | `@markdoc/markdoc` |
| `values` | layers 0-1 | `syntax`, `model`, `shapes` |
| `syntax/markdoc` | layers 0-2; **the only importer of `@markdoc/markdoc`** | `model`, `shapes`, `records` (a front end knows syntax, not shapes) |
| `shapes` | layers 0-2 | `syntax` (a shape file's body examples go through `pipeline`, not by importing the reader) |
| `model/*` | layers 0-2, `shapes` (types only), siblings only through `model/<x>/index.ts` | `syntax`, `records`, `instance`, `plugins` (capabilities arrive as arguments) |
| `attributes`, `records`, `schema-out`, `trust` | layers 0-3 | `instance`, `document`, `operations` |
| `pipeline`, `plugins`, `shape-node` | layers 0-4 | `instance`, `document`, `operations` |
| `instance`, `document`, `operations` | everything below | each other only `operations → instance/document` |
| `index.ts`, `extend.ts` | re-exports only | (no logic) |
| everything in core | | `node:*`, `@marquise-md/*`, `process`, `fs` globals |

Two module-level rules: **no module-level mutable state** (no `WeakMap` side channels as in
`resolver.ts:80-95`; findings go through the sink in the stage context), and **types shared across modules live
with the module that owns the concept** (`tree/nodes.ts`, `findings/finding.ts`), never in a `types.ts` that
everything imports (refrakt's `transform/src/types.ts` is 956 lines and sits in three of the five cycles).

**Where shared primitives live, once.** Every "one X" decision in the docs gets exactly one implementation in
`primitives/` or `address/`, exported through `marquise/extend`:

| Primitive | Decided in | refrakt's copies it replaces |
|---|---|---|
| `slug(text)` | `content-models.md#the-slug-rule` (NFC, Unicode lower case, runs of non-`L`/`Nd` → `-`, trim) | six slug functions (1.6) |
| `githubSlug` (link anchors) | same section: `github-slugger`, used only for `link-anchor-missing` | (a dependency, wrapped in one place) |
| `closeMatch(input, candidates)` | `extending.md` (Damerau–Levenshtein ≤ 2, case and hyphens ignored; "fixed, never tuned per tool") | five Levenshteins, thresholds 2 and 3 |
| `contentHash(text)`, `digest`, `jcs` | `api.md` "One digest, SHA-256"; `mq.hash` over RFC 8785 | (Rivière's `c.hash`, its generators' fingerprints, the anchoring review hash) |
| `parsePath`, `formatAddress`, `readPath` | `writing.md#addresses`; `extending.md` "A mapping path is the one path grammar" | (runner's `paths.ts`, Rivière's foreign maps) |
| `parseDuration` | `records.md` "Durations" | (runner's `durations.ts`, Rivière's date shifts) |
| `kebab`/`camel` name mapping | source names vs record names (`validation.md` parameter `name`) | eight kebab regexes |
| `finding(id, params, at)` | `validation.md` frozen object | 16 finding interfaces |
| `readData(text, format)` | data files and frontmatter, with lines for findings (`api.md` "Validating data") | three frontmatter parsers |
| `walk(tree, visitor)` | (implied by the tree) | 9 `isTag`s, 14+ walkers |

**How Rivière reuses them.** Rivière imports these from `marquise/extend`, never re-implements them, and a lint
rule (§3.5) forbids a local function named `slug*`, `kebab*`, `levenshtein*`, `hash*`, `parsePath*` in
Rivière's source. Where Rivière needs something Marquise does not export, that is a missing seam to add to
`marquise/extend` (with an API report diff), exactly as the scope rule says ("An extension that needs a private
import gets a new seam, not a deep import", `principles.md`). Concretely, two seams Rivière's design already
implies and should get on day one:

- **`readData(text, { format })`** returning `{ value, lines }`: `mq.validateData(shape, value, { source })`
  needs the value and the text (`api.md` "Validating data"; `corpus.md` line 162), so without a shared reader
  Rivière parses YAML itself, adds `yaml` as a dependency and re-implements line mapping. Rivière core then has
  no `yaml` dependency.
- **`defineFindings(prefix, catalogue)`**: Rivière and its plugins add finding ids "prefixed with the plugin's
  name" (`plugins.md` item 7). The same constructor and catalogue format serve both layers, so the frozen
  object, GNU line and SARIF output are written once.

### 3.3 Rivière core: modules and the dependency rule

`@riviere-md/core/src/`:

| Layer | Module | Owns |
|---|---|---|
| 0 | `findings/` | Rivière's catalogue (data) through `marquise/extend`'s `defineFindings`; no constructor of its own |
| 1 | `config/` | `riviere.config.json` schema, `extends` of corpus definitions, `definition-conflict` checks (one JSON Schema validator, not an if-ladder) |
| 1 | `source/`, `sink/` | the interfaces with declared capabilities (`versions`, `history`, `dates`, `watch`; `atomic`, `commit`, `push`, `propose`, `binary`), `capability-unavailable` |
| 1 | `memory/` | the in-memory source and sink, run through the same suite as `@riviere-md/node` |
| 2 | `collections/` | include globs, path two-way templates (Marquise's `template`), id patterns and the id-generator registry (`{n}` in core) |
| 2 | `data-files/` | YAML and JSON data files via `readData` + `mq.validateData` |
| 2 | `generators/` | the generator contract and registry; the built-in `files` generator |
| 3 | `identity/` | `(collection, id)`, the resolution rule for bare ids, former ids, names |
| 3 | `references/` | typed references, inverses, `inverseOf`, mentions, graph operations, `acyclic` |
| 3 | `vocabulary/` | Rivière's selector vocabulary (`backrefs()`, `$` built-ins) registered through `step`/`builtin` |
| 4 | `snapshot/` | the snapshot, cache, clock, `c.hash`, derived members with declared dependencies |
| 4 | `rules/` | rules across entities; checks over the snapshot and over a change (`--against`) |
| 5 | `changesets/` | operations → `WorkspaceEdit`, compose, rebase by value, expected hashes |
| 5 | `policy/` | the write policy (`allow`, `confirm`, `deny`), fail-closed `where` |
| 5 | `plugins/` | Rivière members of plugins; passing Marquise members on; creating the instance |
| 6 | `corpus/`, `operations/` | `createRiviere`, `rv.load`, `rv.apply`; the operations table for CLI and MCP |
| 7 | `index.ts` | the public entry |

| Rule | Detail |
|---|---|
| Downward only | a module imports only lower layers, and siblings only through their `index.ts` |
| Marquise through public entries | `marquise`, `marquise/extend`, `@marquise-md/selectors`, `@marquise-md/write`; never `marquise/dist/*` or a relative path into another repository |
| No I/O in core | no `node:*`, no `child_process`, no `yaml`; files and git only through `source`/`sink` |
| Policy is not bypassable | only `corpus/` calls `sink.apply`, and only through `policy/` (a dependency-cruiser rule: `sink` is imported for its types everywhere else) |
| Plugins see the host object | plugin packages import `@riviere-md/core`'s public entry; no plugin imports another plugin |

### 3.4 Function and file shape

**Limits** (non-blank lines; see §3.5 for how each is enforced):

| Measure | Limit | Why this number |
|---|---|---|
| Function length | **40 lines target, 60 hard** | refrakt's p90 is 46; above 60 it has 117 functions and those are the ones every feature touched. 60 fits one screen and one agent read |
| Cognitive complexity | **15** (Biome's default) | refrakt: 383 functions over it |
| Cyclomatic complexity | **15** (reported by the metrics script) | refrakt: 205 over it, all its worst functions far above |
| Parameters | **4**, then an options/context object | refrakt: `loadContent` 14, `transformRune` 13 |
| Nesting of functions | no inner function over **20 lines**, at most **3 inner functions** per function | `compileComposition`'s 31 closures |
| File length | **400 lines** (hard), data tables in `*.data.ts` or JSON exempt | refrakt: 41 files over 500 |
| Exports per module `index.ts` | **≤ 20** | forces modules to stay about one concept |
| Public entry `marquise` | **≤ 40 exports in 0.x**, every change visible in the API report | "Small on purpose" (`api.md` design point 8); refrakt's runes entry has 419 |

**Patterns that keep the pipeline small:**

1. **Stages are small pure functions over typed data,** listed in one place. A document load is an array, not
   a function body:
   ```ts
   // pipeline/stages.ts
   export const loadStages = [
     read,            // syntax/markdoc: source → tree
     preprocess,      // directives (plugins' preprocess hooks)
     conditionals,    // `if` with host values, before content models
     bindShapes,      // tags → shapes (shape-unknown, shape-invalid)
     resolveForms,    // resolution hooks (migrations' old forms)
     interpret,       // content model program per shape node
     coerce,          // attributes and field values through value types
     compute,         // computed hooks (prepare; computes with cel())
     buildRecords,
     checkRules,      // selectors(), when installed
   ] as const satisfies readonly Stage[];

   type Stage = (doc: Draft, ctx: StageContext) => Draft;
   interface StageContext { findings: FindingSink; host: HostCalls; plugins: Registry; limits: Limits }
   ```
   A new cross-cutting feature is a new stage or a hook point, with its own file and test, never a block in an
   orchestrator. Contrast `processContentTree` (§1.5 case 3).
2. **One context object, not positional lookups.** `StageContext` and `MatchContext` carry the sink, registries
   and limits. Adding the next registry is a field, not parameter 14.
3. **Tables over switch ladders, with exhaustive types.** Dispatch is `Record<Op['kind'], Handler>` checked with
   `satisfies`, so adding an op without a handler fails to compile. refrakt's `matchesType`
   (`resolver.ts:136-171`) parses the match string (`heading:`, `tag:`, `|`) on every call with an if-chain;
   Marquise needs the same facts for the analysis (start sets, the overlap table in `content-models.md` "A
   shape's analysis"), so the match name must be data:
   ```ts
   // model/match/registry.ts
   interface MatchName {
     name: string;                       // 'heading', 'heading:2', 'list:ordered', 'tag:<name>' …
     test(node: TreeNode): boolean;
     startTypes: readonly NodeType[];    // for start sets
     overlaps(other: MatchName): boolean; // the "real relations" table, in one place
   }
   ```
   The matcher and the analysis read the same table, so `field-shadowed` cannot disagree with matching.
4. **The content model is data plus a small interpreter.** `model/compile` turns a shape's `content:` into a
   program of a handful of op kinds (`sequence`, `field`, `alt`, `split`, `sections`, `items`, `written`,
   `recognise`); `model/interpret` runs it with one handler file per op, each ≤ 150 lines. New grammar is a new
   op, handler, analysis rule and conformance case. Nobody edits `sequence.ts` to add `sections`.
5. **Registries for everything that varies by kind:** match names, value types, ops, directives, formats,
   generators, id generators, sources, sinks. "Extend by registering, not by editing the matcher": the first-party
   capabilities register like third parties (`extending.md`: "the seams are proven by their first users").
6. **Findings through a catalogue.** `findings/catalogue.yaml` lists each id with severity, parameters (typed,
   from the shared vocabulary `name`, `value`, `expected`, `allowed`, `shape`, `target`, `count`, `min`, `max`),
   message template and docs anchor. A generator emits `FindingParams` types, so
   `finding('attribute-value-invalid', { name, value, allowed }, at)` type-checks the parameters and an unknown id
   is a compile error. The catalogue is snapshotted (ids never reused, parameters only grow: a test diffs it
   against the last release). Rivière and plugins use the same constructor with their prefix. No other code
   builds an object with `severity:`.
7. **One walker.** `tree/walk.ts` offers `walk(tree, visitor)` and `map(tree, visitor)` with per-type callbacks;
   ad-hoc recursive walkers are refused in review and by the "no local `isTag`/`walk*`" lint.
8. **Validators are schemas.** Shape-file grammar, configuration, the kit manifest, plugin objects and operation
   inputs are JSON Schema documents (they are published anyway, `schema.md`); one validator plus a mapping to
   findings replaces refrakt's CC-75/105 if-ladders.
9. **No closure-modules.** When a function needs more than three helpers sharing state, the state becomes a
   value (a context object) and the helpers become top-level functions in their own file.
10. **Host code through one door.** `plugins/host-call.ts` wraps every call to host code (resolvers, checks,
    format readers, generators, sinks) with the time limit, output limit, `host-code-failed`/`-limit`/`-slow` and
    the never-cache rule (`api.md` "When host code fails"). Nowhere else calls host code directly.

### 3.5 Enforcement in CI

**Adopt from day one** (both repositories, before the first feature commit, so there is no baseline to
grandfather):

| Tool | Rule | Threshold / setting |
|---|---|---|
| Biome 2.x `complexity/noExcessiveLinesPerFunction` | function length | `maxLines: 60`, `skipBlankLines: true`, error |
| Biome `complexity/noExcessiveCognitiveComplexity` | complexity | `maxAllowedComplexity: 15`, error |
| Biome `complexity/useMaxParams` | parameters | `max: 4`, error |
| Biome `style/noExcessiveLinesPerFile` | file length | `maxLines: 400`, `skipBlankLines: true`, error; override off for `**/*.data.ts` and generated files |
| Biome `complexity/noExcessiveNestedBlocks` | nesting | default, error |
| Biome `suspicious/noExplicitAny` | typed core | error (refrakt turned it off over "~1650 sites", `biome.jsonc`; the new code has no Markdoc `Renderable` to excuse it, since only `syntax/markdoc` touches Markdoc types) |
| Biome `style/noRestrictedImports` with `overrides` | `@markdoc/markdoc` forbidden except in `src/syntax/markdoc/**`; `yaml` except in `src/data/**`; `node:*` in all of core | error |
| dependency-cruiser | the module tables in §3.2 and §3.3 as `forbidden` rules (layer direction; siblings only via `index.ts`; no `node:*` in core; only `corpus/` imports `sink` at runtime); `no-circular` error; `not-to-dev-dep`; `no-orphans` warn; no import of another package's non-exported path | error on any violation |
| jscpd | `--format typescript --min-lines 6 --min-tokens 50 --threshold 1` on `src/` | fail above 1% (refrakt: 3.15% at these settings; a new code base holds 1% easily, and the number matters less than the semantic rule below) |
| API Extractor | reports for `marquise`, `marquise/extend` and every satellite/plugin entry; CI fails when the committed `.api.md` differs | `ae-forgotten-export` and `ae-missing-release-tag` as errors |
| Export budget | a test counting exports of each entry | `marquise` ≤ 40 in 0.x; module `index.ts` ≤ 20 |
| Conformance | decided cases must pass, guesses reported; each repository runs the other's suite (`scope.md` step 1; `api.md` "Compatibility") | gate from the first implementation commit; delete the reference runner when the implementation passes everything it passes |
| Type checks | `tsc --strict` with `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`; type tests (`expect-type` or `tsd`) for `Marquise<{}>` having no `edit` and `Marquise<{ writer }>` having it, for `finding()` rejecting wrong params, and for exhaustive op handlers | error |
| Architecture tests | refrakt's precedent: a test fails on a direct `Markdoc.parse` in source (`packages/runes/test/parse.test.ts:100`). Add: no object literal with a `severity` key outside `findings/`; no local function named `slug*`, `kebab*`, `*levenshtein*`, `*Hash`, `parsePath*`, `isTag`, `walk*` outside `primitives/`, `address/`, `tree/`; every catalogue id has a docs anchor and at least one conformance case; every registered match name and op has a case | error |
| Metrics script | `fnmetrics.js` (this review's scratch directory) as a gate: CC ≤ 15, inner functions ≤ 20 lines and ≤ 3 per function; prints the top 10 every run; any `biome-ignore` for a size rule must carry a reason and be listed in `size-exemptions.json`, whose length may only go down | error |

**Add once the first package is published:** the browser size budget (`api.md` design point 9, set by the first
measurement and held), `knip` for unused exports and files, and the hostile-content and write-law property tests
(`principles.md` "Enforcement").

**Not recommended as gates:** coverage percentages (they reward testing large functions, not splitting them);
maintainability-index scores (opaque); per-PR line-count limits (they push agents to split commits, not code).

### 3.6 Working with AI agents

What the evidence says about agents specifically: the code agents wrote in this effort is already large where no
gate stopped it (the runners' `load` at 507 lines, `loadSnapshot` at 273), and refrakt's worst functions grew
by one spec at a time, the pattern of an agent asked to "add D14" that edits the function where D13 lives.
Agents follow the local example and the nearest file. So:

1. **A short CLAUDE.md (and CONTRIBUTING.md, the same text) per repository** with the module table, the
   dependency rule, the limits and "where does new code go" (drafts in the appendices). Keep it under 150
   lines; refrakt's CLAUDE.md is long and mostly workflow, and has no module map, so an agent cannot tell where a
   helper belongs.
2. **A three-line `README.md` per module:** what it owns, what it may import, which finding ids it emits. An
   agent reads it before editing; review checks it is still true.
3. **Extend by registering, not by editing.** Every variation point is a registry (§3.4 pattern 5), and the
   guide says the change for a new match name, op, value type, directive, generator or finding is "a new file
   plus a registration plus a conformance case". A diff that edits an existing handler's branches to add a kind
   is sent back.
4. **Refuse to grow past limits.** The rule for agents: if a change would take a function past 60 lines or CC 15,
   or add a fifth parameter, first make a behaviour-preserving split in its own commit (tests green), then add
   the feature. No `biome-ignore` for size rules without a reviewer's agreement and an entry in
   `size-exemptions.json`.
5. **Search before writing a helper.** The guide lists the primitives by name (`slug`, `closeMatch`,
   `contentHash`, `parsePath`, `readData`, `walk`, `finding`) and says: if you are about to write one of these,
   import it; if it is missing, add it to `primitives/` and export it, never inline. The architecture test makes
   this mechanical.
6. **Small seams with tests at the seam.** Each stage, op handler and registry entry has a unit test on plain
   serialised input; agents can run one file's tests in seconds and see the whole module in one read.
7. **Work items name the module.** A work item says which module it changes and which conformance cases it adds;
   an agent that needs to touch a module outside that list stops and says why (that is a missing seam).
8. **Reviews check placement, not just correctness.** The PR template asks: which module, why there; does it
   import only downward; new primitive or reuse; new finding in the catalogue with a case; did any function
   cross a limit. Correctness is what tests check; placement is what only review catches, and it is what decays.
9. **Generated surfaces stay generated.** CLI commands and MCP tools come from the operations table; an agent
   adding a command adds a table row and a function, never an `if (command === …)` branch or a hand-written
   schema.

### 3.7 Extraction from refrakt

The design already says how the read path moves: built in refrakt against the conformance suite, moved as 0.x,
refrakt depends on it at once (`scope.md` "How it gets there", step 3). The structural advice is about **what
crosses in what shape.**

**Map of refrakt's read path:**

| refrakt | State | Marquise destination | Treatment |
|---|---|---|---|
| `packages/runes/src/parse.ts`, `fence-escape.ts` (indent-tolerant parse, tag escaping in fences) | small, tested (`test/parse.test.ts`) | `syntax/markdoc/reader.ts` | **port as is**, then add `to-tree.ts` converting Markdoc's AST to Marquise's tree, so nothing else sees Markdoc nodes |
| `packages/runes/src/lib/resolver.ts` (1,105 lines, 60 functions, mostly pure) | the core of the reading engine; `takeField` CC 45, `resolveSections` 130 lines, a 109-line `listItems.map` callback at `:845`; Markdoc `Node` types throughout; theme tags extracted at `:47-67`; WeakMap side channels at `:80-95` | `model/match`, `model/interpret/ops/*` | **split first, in refrakt, then move** (below) |
| `packages/runes/src/lib/index.ts` `createContentModelSchema` (308 lines, CC 56) | the glue: Markdoc schema, attribute handling, resolution, audits, `emitTag` | `pipeline/` stages + `attributes/` | **rewrite**: it is refrakt's Markdoc-schema integration, not Marquise's pipeline; keep its audits as stage functions |
| `packages/runes/src/lib/slots.ts` `validateEmits` (147 lines, CC 65) | output-contract validation for `emitTag` | `model/analysis` + catalogue findings | **rewrite** against the written-forms cases |
| `packages/runes/src/attributes.ts` (custom attribute types) | duplicated in `plugins/media` | `values/` (one file per type) | **port the logic**, re-shaped into the registry; severities from the catalogue |
| `packages/content/src/frontmatter.ts` | 12-line regex parser | `data/read.ts` | **rewrite** on the `yaml` package with a line map (findings need lines; `validation.md` "Lines for what has no node") |
| `packages/content/src/validate.ts`, `validate-content.ts`, `types/src/pipeline.ts` `PipelineWarning` | three finding types | `findings/` | **rewrite**: map each refrakt finding id to the catalogue; keep refrakt's ids where Marquise's catalogue already uses them (`attribute-type-invalid`, …) |
| `packages/runes/src/lib/composition.ts` (`compileComposition`, 650 lines) | templates (SPEC-145) | `@marquise-md/compose`, after 1.0 | **do not port now**; when compose is built, rewrite against its cases, with the checks as separate functions over a context object |
| `packages/transform/src/engine.ts`, `runes/src/config.ts`, `content/src/site.ts` | theme layer, site pipeline, loader | none (refrakt's own; Marquise "never owns the chain") | **leave in refrakt** |
| `packages/cli/src/bin.ts`, `packages/mcp/src/tools/*` | hand-written surfaces | `operations/` table + generated CLI and MCP | **rewrite** |
| `packages/language-server` | built on runes internals | `@marquise-md/language-server` over the public API | **port features, rewrite wiring** |
| `plugins/plan` (`pipeline.ts` `resolvePlanHistory` 206 lines; `cli-plugin.ts` `handleMigrate` CC 70; `commands/validate.ts` 770 lines) | Rivière's acceptance test | `@refrakt-md/plan-corpus` (a corpus definition) on Rivière | **do not port code**; port the *rules* as Rivière conformance cases (the duplicate-id `--against` semantics and `migrate ids` refusal rule from refrakt's CLAUDE.md "Duplicate IDs" are already Rivière's `write-ref-ambiguous` rule and its `conformance/against/`) |
| `packages/content/src/registry.ts` (`EntityRegistryImpl`) | site-wide entity index | Rivière `identity/` + `snapshot/` | **ideas only**; rewrite against Rivière's cases |

**Split first, in refrakt, under refrakt's tests (behaviour-preserving, each a small PR):**

1. Move `tint`/`bg` extraction (`resolver.ts:47-67`) out of the resolver into refrakt's preprocessing, so the
   resolver knows nothing about themes.
2. Replace the module-level WeakMaps (`resolver.ts:80-95`) with an explicit `ResolveContext { unmatched,
   missing, insideOf }` passed to every resolver: the side channel becomes the stage context Marquise needs.
3. Turn `matchesType` into a match-name registry (§3.4 pattern 3) and make `takeField` dispatch on it; split
   `takeField` per matcher family until each piece is under CC 15.
4. Extract the `listItems.map` callback (`resolver.ts:845`, 109 lines) into named item-field readers, one per
   item-model feature.
5. Put an adapter between Markdoc's `Node` and the resolver (a minimal `TreeNode` interface), so the resolver
   compiles without importing Markdoc. This is the front-end seam, built where the tests already are.
6. Give the six slug functions one implementation with the decided rule and fix the callers' expectations in
   refrakt's tests (this is a visible behaviour change for non-ASCII headings and `_`; record it, as the SEO
   baseline practice does).

**Then move,** and on arrival the moved code must already pass Marquise's day-one gates (no size exemptions for
ported code; if a function does not pass, it is split before the move, not after). refrakt then imports
Marquise's resolver and **deletes its own copy in the same release**: no fork is kept, so the semantic drift of
§1.6 cannot reappear between the lab and the product.

**Rewrite against the conformance suite** what is new or was never settled: `split` and zones, sections by heading
with templates, written forms read at a position, block recognisers, templates, the analysis, records and
addresses, `validateData`, the plugin registry, `mq.hash`, the shape-file loader (refrakt's composition
definitions are a different grammar). The 79 decided cases (`marquise/conformance/**/case.md`) are the
specification; write each op handler with its cases in the same PR.

**Hold equivalence while both exist:** a differential test runs refrakt's corpus (the 1,474 files the locator
spike used, `syntax.md` "Positions, measured") through refrakt's old resolver and Marquise's, and reports every
record that differs; each difference is either a decided change (with a case) or a bug. Delete the test with the
old resolver.

**The reference runners:** do not promote them into the implementation. Extract only `conformance.ts` (the case
format) into `@marquise-md/conformance` and make Rivière's runner depend on it as a package, replacing the
`../../../../marquise/...` imports (`riviere/conformance/runner/src/riviere.ts:5-7`, `run.ts:6`). `paths.ts` and
`durations.ts` are good reference behaviour for `address/` and `primitives/duration.ts`, to be rewritten under
the limits.

---

## Appendix A: draft CLAUDE.md / CONTRIBUTING.md for Marquise

```markdown
# Working in Marquise

Marquise is a library; the CLI, MCP server, language server and renderers are thin clients of it.
The concept docs (docs/concepts/) are the specification; conformance/ holds its cases.

## Where code goes

| You are adding | It goes in | Also add |
|---|---|---|
| a slug, hash, edit distance, duration, text normalisation | nowhere: import it from `src/primitives/` | if it is missing, add it there and export it from `src/extend.ts` |
| an address or path operation | `src/address/` | |
| a finding | an entry in `src/findings/catalogue.yaml` | a conformance case; the docs anchor |
| a match name (`match:`) | a file in `src/model/match/`, registered in `registry.ts` | its overlap relation; an analysis case |
| content-model grammar | a new op in `src/model/compile/program.ts` and a handler in `src/model/interpret/ops/` | analysis rule, cases |
| a value type | a file in `src/values/`, registered | JSON form, JSON Schema `format`, TS type, cases |
| anything about Markdoc syntax | `src/syntax/markdoc/` only | |
| a new processing step over a document | a stage in `src/pipeline/`, listed in `stages.ts` | a unit test on serialised input |
| an optional capability (write, CEL, selectors…) | its own package, as a plugin | core gets an interface in `src/plugins/capabilities.ts`, never an import |
| a command or MCP tool | a row in `src/operations/table.ts` and one function | nothing else: CLI and MCP are generated |
| filesystem access | `@marquise-md/node`, never core | |

If none fits, stop and ask: a change that does not fit the table is a missing seam, and seams are designed,
not improvised.

## The dependency rule

Modules import downward only, and other modules only through their `index.ts`:
primitives, address → findings → tree, data → values → syntax/markdoc, shapes → model/* →
attributes, records, schema-out, trust → pipeline, plugins, shape-node → instance, document, operations →
index.ts, extend.ts.
`@markdoc/markdoc` only in `src/syntax/markdoc/`. `yaml` only in `src/data/`. No `node:*` anywhere in core.
dependency-cruiser enforces this; do not add exceptions.

## Limits (CI fails above them)

- function ≤ 60 non-blank lines (aim for 40); cognitive complexity ≤ 15; ≤ 4 parameters, then a context object
- no inner function over 20 lines, at most 3 per function: state goes in a value, helpers at top level
- file ≤ 400 lines; module index ≤ 20 exports; `marquise` entry ≤ 40 exports
- jscpd ≤ 1%; no `any`; no module-level mutable state

If your change would cross a limit: first split the code in a separate commit that changes no behaviour and
keeps tests green, then make the change. Do not add `biome-ignore` for a size rule.

## Rules

- Extend by registering, not by editing: a new kind is a new file plus a registration, never a new branch in
  an existing handler.
- Content problems are findings, built with `finding(id, params, at)` from the catalogue. Never build a finding
  object by hand; only programming errors throw.
- Host code is called only through `src/plugins/host-call.ts`.
- Every decided rule you implement has a conformance case; run `npm run conformance` before you finish.
- Public API changes show in `api/*.api.md`; update the report and say why in the PR.

## Review checklist

Which module and why there? Downward imports only? Reused primitives, or added one to `primitives/`? New
findings in the catalogue, with cases? Any function near a limit? API report changed?
```

## Appendix B: draft CLAUDE.md / CONTRIBUTING.md for Rivière

```markdown
# Working in Rivière

Rivière is the corpus layer on Marquise, built only on Marquise's public API (`marquise`,
`marquise/extend`, `@marquise-md/selectors`, `@marquise-md/write`). The concept docs are the specification;
conformance/ holds its cases, and CI also runs Marquise's.

## Where code goes

| You are adding | It goes in | Also add |
|---|---|---|
| a slug, hash, path, duration, close match, YAML/JSON read, finding constructor | nothing: import from `marquise/extend` | if missing, it is a Marquise seam: open an issue there, do not write a local copy |
| a finding | `src/findings/catalogue.yaml` (core) or the plugin's catalogue, prefixed with the plugin's name | a conformance case |
| a collection key or id generator | `src/collections/` (core keys) or a plugin's registration | config schema entry |
| a generator | a plugin, registered through the generator contract | cases with an in-memory source |
| selector vocabulary | `src/vocabulary/` (core) or a plugin, via `step`/`builtin` | a query-catalogue case |
| a rule or check over a change | `src/rules/` | `--against` case |
| anything that writes | `src/changesets/` produces; only `src/corpus/` applies, through `src/policy/` | policy case |
| file or git access | `@riviere-md/node` (a source or sink), never core | the same test in the in-memory suite |
| a domain's keys (routes, trees, workflows) | that domain's plugin namespace, never core | |
| one project's conventions | a corpus definition, never a plugin | |
| a command or MCP tool | a row in `src/operations/table.ts` | nothing else |

## The dependency rule

findings → config, source, sink, memory → collections, data-files, generators → identity, references,
vocabulary → snapshot, rules → changesets, policy, plugins → corpus, operations → index.ts.
Downward only; siblings through `index.ts`; no `node:*`, `yaml` or `child_process` in core; only `corpus/`
calls `sink.apply`, through `policy/`. Plugins import only `@riviere-md/core`'s public entry and
`marquise/extend`, never another plugin. Never import Marquise by a relative path or from `dist/`.

## Limits

The same as Marquise's: function ≤ 60 non-blank lines (aim 40), cognitive complexity ≤ 15, ≤ 4 parameters,
inner functions ≤ 20 lines and ≤ 3 per function, file ≤ 400 lines, jscpd ≤ 1%, no `any`, no module-level
mutable state. Split before you extend, in a separate commit.

## Rules

- Refuse when it cannot be proved: a write that cannot show what a reference meant returns findings, never a guess.
- Sources and sinks declare capabilities; a missing one is `capability-unavailable`, never a fallback.
- Host code (generators, sinks, resolvers) runs through Marquise's host-call wrapper.
- A plugin that needs a private import has found a missing seam: add the seam to core's public entry, with its
  API report diff, or ask.

## Review checklist

Which module, and why? Core or plugin, by the scope rule? Primitives from `marquise/extend`? Findings prefixed
and catalogued, with cases? Writes only through policy? Limits respected? API report changed?
```

## Appendix C: method and reproduction

```sh
S=/tmp/claude-0/-home-user/cf410873-5e2d-50a6-8be5-ef05cd3e39d7/scratchpad/code-review
cd $S && node fnmetrics.js /home/user/refrakt && node report.js     # functions, CC, params, files
npx jscpd /home/user/refrakt/packages /home/user/refrakt/plugins --format typescript \
  --min-lines 10 --min-tokens 70 --ignore "**/node_modules/**,**/dist/**,**/test/**,**/*.test.ts,**/*.d.ts" \
  --reporters json --output $S/jscpd
npx madge --circular --extensions ts --ts-config /home/user/refrakt/tsconfig.json /home/user/refrakt/packages/<pkg>/src
npx biome lint --config-path=$S/biomecfg --reporter=json /home/user/refrakt/packages /home/user/refrakt/plugins
```

Caveats: CC is counted per function body; nested functions are separate entries, which understates
`compileComposition`'s total. Line counts include comments, which in refrakt are extensive and cite specs; the
Biome figures use non-blank lines and differ accordingly. Svelte, Vue and Astro files are not measured. Git
history could not be read (shallow clone), so root causes rest on in-code citations and work-item mentions.
