---
name: spec
description: |
  Claims a validated issue from Ready for Planning, writes a draft spec in an
  agent-owned planning folder, and opens a draft PR to review the specification
  before implementation begins. Also reworks specs that failed validation.
---

# Spec

Use this skill to turn a validated backlog item into a concrete implementation plan and a reviewable draft PR. This stage owns the `Ready for Planning` -> `Planning` transition, and the rework of specs that fail validation while in `Planning`.

## When to use

- After `/refinement-validation` has promoted an issue to `Ready for Planning`.
- For a single issue that is already validated and ready to spec.
- When an issue needs a concrete implementation plan and a reviewable PR before development starts.
- After `/spec-validation` has failed a spec.

## Mandate: spec creation

This skill creates the spec artifact and the draft PR, but it does not implement the feature itself. It does not:

- write production code
- change the issue body
- claim or rework more than one item in a single run
- move an item into `Ready for Development` without validator approval

It does claim the item into `Planning` by creating a PR-backed working artifact.

## Fixed scope

- Repository: `benmvp/tools-app`.
- Project owner: `benmvp` (user project scope).
- Project title: `AI Harness`.

Do not prompt for repo, project, field, or column names.

## Criteria source

Read `.agents/workflow-criteria/SPEC_CRITERIA.md` at the start of every run.

Do not restate or fork the criteria here.

## Runtime discovery (required)

Resolve project and field IDs dynamically with `gh` each run:

1. Resolve the project by title.
2. Resolve the field IDs for `Status`.
3. Resolve option IDs for `Ready for Planning` and `Planning`.
4. Resolve the field ID and option values for `Priority` so eligible issues can be ordered deterministically.
5. Fail fast if a required project, field, or option name is missing.

## Selection

Process one `benmvp/tools-app` item that has neither `blocked` nor `parked`, has no `spec-promotion-pending` transition, and is one of:

- **New spec:** `Status="Ready for Planning"` and `validated-refinement` is present.
- **Rework:** `Status="Planning"`, `agent-specced` is present, `validated-spec` is absent, `rework-pending` is true, and no validation failure transition is pending. This includes answered human questions raised by `spec`. Skip items at the rejection threshold in sweep mode; a human may explicitly invoke `/spec <issue-number>` after clearing `blocked`. See `SPEC_CRITERIA.md` for these terms.

This skill must work from issue-backed project items only. It never starts from a branch, PR, or review thread. If a project item is not issue-backed, it is not eligible.

If multiple items qualify, of either kind, pick the one with the highest `Priority` value, then the oldest `createdAt`. An explicit issue number selects only that issue and never overrides `blocked` or `parked`.

## Issue-to-PR linkage

For a new spec, the producer must map the issue to a single draft PR for that issue:

- find the issue-backed project item by `Status="Ready for Planning"`
- ensure the local base is fresh from `origin/main` before creating the branch (`git fetch origin main && git checkout -b <type>/<issue-number>-<slug> origin/main`)
- create the draft PR and link it back to the issue in the PR body
- include `Refs #<issue-number>` rather than a closing keyword during the planning stage
- include `<!-- agent:spec-pr issue=<number> -->` at the top of the PR body
- post an official linkage comment on the issue noting the draft PR and spec artifact
- apply relevant area and type labels from the issue to the draft PR

The issue remains the canonical tracker. The PR is the review artifact for the spec.

## Workflow

1. Read `.agents/workflow-criteria/SPEC_CRITERIA.md`.
2. Discover the project and field IDs.
3. Select the highest-priority eligible issue-backed item. If it is a rework item, follow [Rework](#rework) instead of the remaining steps.
4. Fetch `origin/main` and create or reuse the issue-linked branch: `<type>/<issue-number>-<slug>`. Bring a reused branch up to date as described in [Keeping PR branches current](../../workflow-criteria/SPEC_CRITERIA.md#keeping-pr-branches-current).
5. Create the ephemeral spec file under `.agents/plans/`.
6. Push the spec commit with `[skip ci]` to avoid unnecessary CI during planning.
7. Create the draft PR with matching type prefix (e.g., `chore: ...` for `chore/` branch, `feat: ...` for `feat/` branch) and link the spec file in the PR body.
8. Add labels matching the issue's type and area to the draft PR.
9. Post an issue comment notifying that the draft PR was created:

   ```markdown
   <!-- agent:spec-created pr=<pr-number> -->
   ## Spec created & draft PR opened

   - **Draft PR:** #<pr-number>
   - **Branch:** `<branch-name>`
   - **Spec Artifact:** [.agents/plans/<issue-number>-<slug>.md](.agents/plans/<issue-number>-<slug>.md)
   - **Status:** Moved to `Planning` for validation review.
   ```
10. Post an issue comment when the spec requires human answer on scope, not for routine review chatter.
11. Move the project item from `Ready for Planning` to `Planning` only after the PR and issue comment exist.
12. Add `agent-specced` label to the issue.
13. Return a compact summary.

## Rework

Reuse the issue's existing branch and draft PR. Do not create new ones, and leave `Status` in `Planning`.

1. Record the original branch and verify the working tree is clean. Fetch and check out the linked PR branch without discarding local work. If a previous interrupted run left a local WIP commit on that branch, inspect and continue it. If the remote branch was rebased, move the local branch to the remote head and replay any unpushed WIP commits onto it. Stop and report if a replay conflicts, or if `git cherry origin/<branch> <branch> origin/main` shows any other local commit that is missing from the remote head. Then rebase onto `origin/main` as described in [Keeping PR branches current](../../workflow-criteria/SPEC_CRITERIA.md#keeping-pr-branches-current).
2. Read all unresolved rejection comments using the trusted exact-marker matcher in `SPEC_CRITERIA.md`, their associated failing PR reviews and inline comments (`gh api repos/benmvp/tools-app/pulls/<pr-number>/reviews` and `.../comments`), all unresolved `spec-open-question` comments, and their later answers from the repository owner or a user with verified `write`, `maintain`, or `admin` permission. Either kind of trigger may be absent.
3. Revise the spec to address every cited gap, checking claims against current `origin/main`.
4. If a gap needs a human decision or any unresolved scope question has not been answered, follow [Open question handling](#open-question-handling) and stop without posting `spec-ready`.
5. If edits are needed, commit with `[skip ci]`. Push the edits and any rebase to the same branch using the push rules in [Keeping PR branches current](../../workflow-criteria/SPEC_CRITERIA.md#keeping-pr-branches-current). On retry, if all gaps and answers are already reflected in the linked PR and the rebase changed nothing, verify the existing remote head instead; do not require an empty commit. If a rejection exists, verify that the spec content at the remote head passes the failure comparison in `SPEC_CRITERIA.md`. Question-only rework has no failure comparison.
6. Verify the GitHub identity used to post the handoff has repository `write`, `maintain`, or `admin` permission (the repository owner is accepted). Post this issue comment only after every cited gap and answered question is reflected in the spec, and the live PR head equals the full SHA in the marker:

   ```markdown
   <!-- agent:spec-ready issue=<number> pr=<pr-number> sha=<full-head-sha> fail=<latest-unresolved-rejection-id-or-none> question=<latest-unresolved-question-id-or-none> -->
   ## Spec reworked

   - **Draft PR:** #<pr-number>
   - **Head SHA:** `<head-sha>`
   - **Addressed:** <every unresolved rejection gap and question answer through the marker IDs, or `none` where absent>
   ```
7. Run cleanup on every exit after checkout. On success, restore the original branch after verifying the push. If stopping for a human answer after editing, commit the partial edits locally as an unpushed WIP commit on the PR branch, record its SHA, then restore the original branch. On the next run, continue that local commit; do not reset it. If preservation or branch restoration fails, stop and report the current branch and saved work instead of discarding changes.
8. Return a compact summary.

## File layout

Use a flat, area-agnostic directory for ephemeral specs:

```text
.agents/plans/
  54-regex-tester.md
  123-firebase-auth-setup.md
```

Do not place ephemeral specs under app-level `specs/` folders; they are intentionally temporary artifacts.

## Spec template

Use `.agents/skills/spec/SPEC_TEMPLATE.md` as the starting point for the draft spec.

The spec must include:

- problem statement and scope summary
- desired outcome
- out-of-scope items
- technical constraints
- implementation phases
- verification strategy
- doc/knowledge-base tasks
- open questions or blocker notes

## PR conventions and lifecycle

- Use a draft PR from the selected issue's branch.
- PR title prefix must match the branch type (e.g., `chore: remove iphone 13 e2e tests` for `chore/44-remove-iphone-13-e2e-tests`).
- Apply relevant type and area labels from the issue to the PR.
- PR body structure for Planning stage:

  ```markdown
  <!-- agent:spec-pr issue=<number> -->

  ## Plan stage

  Refs #<number>

  Spec: [.agents/plans/<issue-number>-<slug>.md](.agents/plans/<issue-number>-<slug>.md)

  ## Initial summary

  <1-2 sentence overview of proposed approach>
  ```
- Avoid redundant adjacent issue citations in the PR body.
- Do not use closing keywords such as `Closes #<number>` while the issue is still in `Planning`.

### PR Lifecycle across stages:

1. **Planning Stage (`/spec`):** PR is draft, containing only the spec file in `.agents/plans/` and referencing the issue with `Refs #<number>`.
2. **Development Stage:** The developer or implementation skill writes code, adds unit/integration tests, removes draft status, updates the PR title and description with the full implementation details, and uses `Closes #<number>` / `Fixes #<number>`.
3. **Pre-Merge Cleanup:** The spec file's deletion timing and ownership are defined in `.agents/workflow-criteria/DEVELOPMENT_CRITERIA.md#ephemeral-spec-lifecycle`, not here — it is not deleted during `/spec` or by this skill.

## Open question handling

If a human answer is required before the spec can be trusted, post an issue comment beginning with `<!-- agent:spec-open-question -->`, identify the question and owner, and apply `blocked`. Leave the issue in `Planning`. After the repository owner or an authorized maintainer answers and clears `blocked`, `/spec` incorporates the answer into the spec and linked PR and posts a valid `spec-ready` handoff. `/spec-validation` must not evaluate the issue before that handoff.

This is not a validation failure. It is a genuine scope or decision dependency.

For external blockers unrelated to a scope question in `Planning`, the existing validator-owned blocker-removal flow in `SPEC_CRITERIA.md` still applies. The producer never removes `blocked`.

## PR review comment handling

The producer must read both issue comments and PR review comments before reworking the spec:

- issue comments carry scope and human decision inputs
- PR review comments carry spec correctness and implementation-feedback inputs
- routine PR comments do not count toward the spec rejection breaker
- only machine-authored validation fail markers count for the rejection threshold

## Non-code implementation work

For operational work, still create the planning artifact and draft PR, but do not assume a mergeable code PR is required. When the task is complete, the PR may be closed without merge.

## Output format

Return a compact report containing:

- selected issue number and title
- branch name
- PR URL or draft PR status
- spec file path
- project item status change (none for rework)
- for rework, the gaps addressed
- any open question or blocker captured on the issue
- follow-up actions
