---
name: research
description: Research a question, an idea or a chunk of work the user hands over. Covers general research (product, markets, the team or anything else) and engineering research (how we could build a chunk of a feature, answered from internal sources).
---

# Research

> All paths are relative to the skill's base directory provided when you load the skill.

## Modes

- **General research**: product, markets, competitors, the team or any question answered mostly from outside sources. Read [general research](references/general-research.md).
- **Engineering research**: how we could build a chunk of a feature, answered from internal sources. The output comes before the work is specced. Read [engineering research](references/engineering-research.md).

Read the reference for your mode before doing any work. If it isn't clear which one the user wants, ask.

## Context

Use the context that already exists, such as meetings, Slack threads, docs or the codebase, to fill in what the user left out. It tells you why the question is being asked, what has already been discussed and any constraints to keep to. If no background is given and you can't find any, ask the user for it.

## Two researchers

Do your own research, and spawn one sub-agent to research the same question with the same context and the same mode reference. Don't share your findings with each other while you work. Once you're both done, compare notes and have a short discussion with the sub-agent about where you agree, where you differ and what only one of you found. Settle on what holds up before you write anything.

## Repetition

Don't repeat a point across sections unless it genuinely adds new information.

## When the output is ready

When the artifact or issue is created, reply with its link and at most three sentences. Don't list findings, recommendations or open decisions in chat, even if the request asked questions, because the note answers them.
