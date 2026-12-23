---
description: "Use when running any gh CLI command in this repository. Enforce non-interactive gh usage via explicit command flags without inline environment variable prefixes."
name: "GitHub CLI Non-Interactive Usage"
---

# GitHub CLI Non-Interactive Usage

- This rule applies to all `gh` commands in this repository.
- Use explicit non-interactive command flags (`--json`, `--body`, `--body-file`, `--title`, `--yes`, etc.) so `gh` never prompts, opens an editor, or invokes a pager.
- Do not prepend inline environment variable prefixes (such as `GH_PROMPT_DISABLED=1 GH_PAGER=cat PAGER=cat`) to `gh` commands; standalone or automated runners should configure those in their environment rather than per-command.
- Prefer command flags that keep behavior deterministic and script-friendly.
- Summarize key command results for the user.

Examples:

- `gh pr checks 37`
- `gh issue view 42 --json number,title,body,labels`
- `gh issue comment 42 --body-file /tmp/comment.md`
