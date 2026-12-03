---
name: office-handoff
description: Compact the current conversation into a handoff document for another agent or session to pick up. Use when work is being passed to a fresh agent or session, or when the user asks for a handoff.
argument-hint: "What will the next session be used for?"
---

Adapted from the `handoff` skill by Matt Pocock (https://github.com/mattpocock/skills, MIT), so that agents can call it.

Write a handoff document summarising the current conversation so a fresh agent can continue the work. Save it to the temporary directory of the user's OS (`%TEMP%` on Windows, else `$TMPDIR` or `/tmp`), not the current workspace. The Office Lead cannot write there: the Lead saves it to `.claude/agent-memory/office-ceo/handoff.md`. Tell the user the full path.

Include a "suggested skills" section, naming which skills the next agent should call the Skill tool for.

Do not duplicate content already captured in other artifacts (specs, plans, ADRs, issues, commits, diffs). Reference them by path or URL instead.

Redact any sensitive information, such as API keys, passwords, or personally identifiable information.

If arguments were passed, treat them as a description of what the next session will focus on and tailor the document to it.
