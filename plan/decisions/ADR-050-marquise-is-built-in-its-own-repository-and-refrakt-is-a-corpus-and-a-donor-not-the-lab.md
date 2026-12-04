{% decision id="ADR-050" status="accepted" date="2026-12-04" source="SPEC-199" tags="marquise, riviere, strategy, architecture, roadmap" %}

# Marquise is built in its own repository, and refrakt is a corpus and a donor, not the lab

## Context

{% ref "SPEC-199" /%} made refrakt the lab: "new ideas are tried there first, on real content", and a
feature moves into Marquise "only when its spec is implemented in refrakt". Its order builds the
content-model revision in refrakt, on refrakt's existing resolver, and then extracts the read path into
Marquise's repository, with refrakt depending on it at once.

That was right when Marquise existed only as a design and refrakt held the only working resolver. Since then
Marquise has gained what the lab stood in for: concept docs that are its specification, a conformance suite
of 124 decided cases, architecture gates already enforced in CI, two spikes (the write path, 42,760 edits
over refrakt's content; and CEL) and three cold authors. Rivière has the same, with 70 cases.

Building in refrakt first now costs more than it returns:

- **Everything is built twice.** Refrakt's resolver does not follow Marquise's module layout, findings
  catalogue or limits, so code written there is rewritten, not lifted out, when it moves.
- **Compatibility patching.** Each revision must keep refrakt's rune transforms, identity transform,
  plugins and plan tooling working: work for refrakt that Marquise gains nothing from.
- **The design bends toward the lab.** Built on refrakt's resolver, decisions are shaped to fit it.
  SPEC-199 lists "the lab drifting from the product" as a risk; this reverses it.

Refrakt has no outside users that we know of, so nothing is owed a migration path now.

## Options Considered

1. **Keep refrakt as the lab** (SPEC-199 as written). Real content and a real consumer from the first
   day, at the cost above.
2. **Build Marquise in its own repository, to its docs and conformance suite, with refrakt as a corpus
   and a donor.** Real content stays in the loop through CI; refrakt's code is not changed for Marquise.
3. **Build Marquise in its own repository and leave refrakt behind entirely.** Simplest, but it loses the
   largest body of real Markdoc content we have, which the fit measurement and the write-path spike both
   depended on.

## Decision

Option 2.

1. **Marquise is built in `marquise-md/marquise`, to its concept docs and conformance suite.** Nothing is
   built in refrakt first and extracted later. Rivière likewise in its own repository.
2. **Refrakt is a corpus.** Its runes (converted to shape files, starting from the fit measurement's
   readings), its site content and its `plan/` folder are read by Marquise and Rivière in their CI, from a
   pinned refrakt commit. Their findings and refusals are tracked. This is where real-world pressure
   comes from instead of the lab.
3. **Refrakt is a donor.** Ideas and tested behaviour (the parser's indentation tolerance, the plan CLI's
   design, `inspect`, `contracts`) are rewritten in Marquise or Rivière with their conformance cases, not
   extracted.
4. **Refrakt work is paused.** No new work is planned in refrakt; this includes the composition staging
   ({% ref "SPEC-181" /%} and the specs it depends on), the content-model revision there, v0.50.0's
   remaining items and the Markdoc bump. It resumes only if a reason is found.
5. **How refrakt ends stays open.** It may be retired, or kept as a demo until a component framework on
   Marquise and Rivière exists; that is decided once Marquise is stable. Once it is, refrakt's README and
   docs point new users to Marquise.

## Rationale

The lab's value was real content and a real consumer. Content survives as a corpus at no cost to refrakt.
The consumer moves: Rivière is built only on Marquise's public API, so it crosses a real boundary from its
first commit, and the Marquise docs site is the proof outside both. What is given up is refrakt switching
to Marquise, which was the expensive part and benefited neither project.

## Consequences

- **SPEC-199**'s "Marquise is the stable product; refrakt is the lab" and "Order" are superseded where they
  say to build in refrakt and extract (a dated note there points here).
- **Marquise's scope** (`docs/concepts/scope.md`): step 3 becomes "built in this repository, measured
  against refrakt's corpus"; the "built in refrakt" rows describe where an idea was tried, not where code
  comes from. 1.0's stability condition names Rivière and the proof project as the consumers, not refrakt;
  the exit tests that name refrakt run over the corpus.
- **Rivière's scope:** its second release builds plan's corpus definition and tooling in Rivière's
  repository, over refrakt's `plan/` folder as its corpus. Refrakt's own plan CLI is not changed.
- **A component framework** on Marquise and Rivière, if one is built, is a new project made from
  refrakt's parts worth carrying (runes as shapes and templates, Lumina's tokens and CSS, the plan plugin,
  the docs), not refrakt rebuilt.
- The decision log is `notes/marquise-foundation.md`, Q92.

{% /decision %}
