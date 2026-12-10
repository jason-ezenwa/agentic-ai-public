# Engineering research

This comes before any spec. It lays out what a chunk of work requires, the real options, the position you recommend and the decisions that are not yours to make. The reader is technical and owns the codebase.

## What makes these notes useful

The useful findings are the constraints, mismatches and unanswered questions that change the decision, and they often come from the gap between what was intended and what shipped. Don't summarise everything you read.

## Grounding

The user names the chunk of work. If they haven't, ask instead of picking it from the roadmap.

Look for these before asking about any of them: the product brief or PRD, specs from earlier chunks (GitHub issues labelled `spec`), earlier research notes (issues labelled `research`), the PRs that shipped earlier chunks, the shipped code, and designs the user links. A spec only counts if it is part of the same feature. Follow its cross-references both ways, and leave out lookalikes that neither link to nor are linked from the chain. With no artifacts, ground the work in the repository's own patterns.

## Confirm before reading deeply

Show the user the artifacts you found, what each will answer, and anything you excluded or are treating as ground truth without being handed it. Then stop and wait for their answer. Don't skip this because the session is autonomous or the lineage looks obvious. The sub-agent for this mode is the senior tech lead agent, and it starts after this gate with the confirmed grounding.

## Reading

Read for the questions, not for coverage. Check that what the brief assumes exists really does exist, and fit recommendations to how the codebase already does things. Cite `file:line` for code claims, and use arithmetic where it settles a question. No browser is needed for this mode.

## Markers

Use these inline wherever the question comes up: **⟨RECOMMEND⟩** for your position, **⟨OPEN⟩** for something unresolved (say who owns it and what turns on it), and **⟨DECIDED⟩** for something settled, with who decided and why. When the user settles something, convert its marker in place.

## Publishing

Publish the note as a GitHub issue on the current repo. Create the `research` label if it's missing (`gh label create research --color bfd4f2 --description "Research note or initial planning note that grounds a chunk of work" 2>/dev/null || true`), then run `gh issue create --title "<Feature>-<Chunk> Research" --label research --body-file <file>`.

## Template

```markdown
# <Feature>-<Chunk> Research

**Author**: <agent or tool> (<model name>)
**Commissioned by**: <user> — who owns the decisions this note feeds into
**Status**: Research — *not a spec* | **Date**: <today>
```

The sections below are a menu, not a checklist. Include only the ones that carry a real finding, and add one if the research needs it.

- **Headline finding**: the sharpest constraint or mismatch.
- **Options and recommendation**: the real candidates, their trade-offs and your verdict. Put each constraining fact, with its source, under the option it rules in or out.
- **Design sketch or strawman contracts**: when design or a typed contract is the critical decision.
- **Lifecycle, persistence, failure, or cost and latency**: when these affect the decision.
- **Gaps and risks**: impact, likelihood and mitigation, with structural gaps marked as blockers.
- **Open decisions and deliberate exclusions**: what this note does not decide, and why.

When the user comes back with questions, answer from the note, give a verdict, and offer to write substantive answers back into the issue with `gh issue edit`.

Stop at the research note. Don't move into a spec, plan or issues unless asked.
