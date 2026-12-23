---
name: spec-validation
description: |
  Validates a draft spec in Planning and promotes the issue to Ready for
  Development only when the spec satisfies the shared spec criteria.
---

# Spec Validation

Use this skill as the quality gate that promotes `benmvp/tools-app` issues out of `Planning` in the `AI Harness` GitHub Project.

This skill owns the `Planning` -> `Ready for Development` transition. Nothing else moves items into `Ready for Development`.

## When to use

- After `/spec` has written a draft spec and opened a reviewable PR.
- On a specific issue in `Planning` that needs validation.
- After `/spec` has reworked a spec that failed validation.

## Mandate: validation only

This skill never improves a spec. It does not:

- rewrite the issue or the plan
- fill in missing requirements from speculation
- claim the item into implementation
- bypass the issue/PR split

It validates the spec and either promotes it or explains the gaps clearly.

## Fixed scope

- Repository: `benmvp/tools-app`.
- Project owner: `benmvp` (user project scope).
- Project title: `AI Harness`.

Do not prompt for repo, project, field, or column names.

## Criteria source

Read `.agents/workflow-criteria/SPEC_CRITERIA.md` at the start of every run.

Do not restate or fork the criteria here.

## Runtime discovery (required)

Resolve IDs dynamically with `gh` each run:

1. Resolve the project by title.
2. Resolve `Status` field IDs.
3. Resolve the option IDs for `Planning` and `Ready for Development`.
4. Fail fast if a required project/field/option name is missing.

## Selection

In sweep mode, process an item when either is true:

- A recorded `validation-transition-pending` failure needs idempotent recovery. This recovery only completes the already-recorded PR review, status, label, and settled-marker updates; it never re-evaluates the spec and takes precedence over `blocked`.
- `Status=Planning`, it has `agent-specced` and no `validated-spec`, and `rework-pending`, `spec-question-pending`, and `validation-transition-pending` are all false; the rejection threshold has not been reached.
- `Status="Ready for Development"`, it is `stale-spec` according to `SPEC_CRITERIA.md`, no rework, question, or transition is pending, and the rejection threshold has not been reached.

Never evaluate a `rework-pending` or `spec-question-pending` item, even when asked for it by number. Report it as awaiting `/spec` rework. A directed run may recover a pending transition even while blocked; a fresh evaluation may bypass the rejection threshold only under the `directed-retry-approved` rules in `SPEC_CRITERIA.md`.

This skill must work from issue-backed project items only. It does not infer work from PRs or branch names. Always skip non-issue or draft items and note them as skipped.

Always skip items labeled `parked` and note them as skipped. The recorded-failure recovery path is the sole exception to the `blocked` exclusion: it may run while blocked to finish that already-recorded transition, but may not evaluate or publish a new outcome.

Exclude `blocked` items from normal sweep selection. A human may clear the label after resolving an external dependency; the validator then re-evaluates the item before it proceeds.

## Workflow

1. Read `.agents/workflow-criteria/SPEC_CRITERIA.md`.
2. Discover project and field IDs.
3. Find the selected item. If it has `validation-transition-pending`, do not read/evaluate the spec again. Verify the failure and any settlement record are trusted, the recorded PR is linked to the issue, and the recorded SHA belongs to that PR as required by `SPEC_CRITERIA.md`. If verification fails, stop for human review. Otherwise read the recorded failure payload, check whether the matching PR fail review already exists at the recorded SHA (post it only if missing), idempotently apply its planned status and label updates, then post the matching settled marker. Return a recovery summary.
4. Gather issue context, PR context, and comment history.
5. Capture the full linked PR head SHA and read the spec file at that exact revision. For unresolved rework, verify the latest `spec-ready` marker identifies the current issue, linked PR, captured SHA, and latest unresolved rejection/question IDs; verify its author has repository `write`, `maintain`, or `admin` permission (or is the repository owner). If it cites a rejection, verify the head is a different descendant of the evaluated failure revision; question-only rework has no ancestry check. When it cites a question, verify a later answer from the repository owner or an authorized maintainer exists before the handoff.
6. Evaluate every criterion and record the verdict.
7. Decide among pass, fail, or external blocker. Recheck that the live PR head still equals the evaluated SHA before publishing the verdict and again before adding the gate label or changing status. If it changed, stop without promotion and reselect on a later run.
8. Return a compact summary.

## Outcome paths

### Pass

When all criteria pass:

1. Post the pass review comment on the draft PR using the template in `VALIDATION_REPORT_TEMPLATE.md`.
2. Post a confirmation comment on the issue:

   ```markdown
   <!-- agent:spec-validation-pass -->
   ## Spec validated

   - **Draft PR:** #<pr-number>
   - **Evaluated SHA:** `<full-head-sha>`
   - **Closed rejection:** <issue-comment-id-or-none>
   - **Closed question:** <issue-comment-id-or-none>
   - **Verdict:** Pass
   - **Status:** Promoted to `Ready for Development`
   ```
3. Add `validated-spec` and `agent-validated-spec` to the issue.
4. Set `Status` to `Ready for Development`.
5. Keep `Priority` unchanged.

### Fail

Any criterion unmet in an eligible evaluation, including a directed evaluation at or above the threshold:

1. Record the rejection on the issue **before** changing project status or labels. Use one issue comment beginning with `<!-- agent:spec-validation-fail round=N pr=P sha=SHA -->`, where `SHA` is the evaluated PR head. Include the failed criteria, the resolution for each, and the circuit-breaker marker for the second or later rejection. This is the recovery payload and immediately prevents another validation run on that revision.
2. Post a fail review comment on the draft PR beginning with the same marker. Name every failed criterion and what would resolve it.
3. Set `Status` to `Planning`. This is a no-op for initial validation and returns a stale item from `Ready for Development` to the rework column.
4. Remove `validated-spec` if present. For the second or later rejection, also apply `blocked`.
5. After the PR review, status, labels, and any `blocked` state have all been updated, post `<!-- agent:spec-validation-fail-settled issue=N round=N pr=P sha=SHA -->` on the issue. This makes the item eligible for `/spec` rework.
6. If interrupted before the settled marker, the next validator run finishes these same recorded updates idempotently without re-evaluating the spec or recording another rejection.
7. The issue comment begins as follows; include the same failed criteria and resolutions as the PR review so an interrupted run can reconstruct the review:

   ```markdown
   <!-- agent:spec-validation-fail round=N pr=P sha=SHA -->
   ## Spec validation failed (Round N)

   - **Draft PR:** #<pr-number>
   - **Verdict:** Fail
   - **Status:** In `Planning` for rework. See PR review comments for details.
   ```
8. Never remove provenance labels.

### Circuit breaker

The failure path above also applies the circuit breaker. Its single issue comment starts with `<!-- agent:spec-validation-fail round=N pr=P sha=SHA -->` and contains `<!-- agent:spec-validation-circuit-breaker -->`, so it counts once. Legacy standalone circuit-breaker comments count as rejections too. Ordinary PR review comments do not count.

### External blocker

Criteria are met but a dependency on a human or external system remains unresolved:

1. Post `<!-- agent:spec-validation-blocked -->` on the PR and the issue. The trusted issue record states that all criteria were met and includes the linked PR, evaluated full SHA, and closed rejection and question IDs (or `none`), just like a pass.
2. Add `validated-spec` and `agent-validated-spec`.
3. Apply `blocked`.
4. Set `Status` to `Ready for Development`.

When the blocker is later resolved, either a human clears `blocked` after completing the external action or the validator clears it after re-checking the dependency. The validator then re-runs the evaluation and either continues the normal promotion flow or leaves the item in `Planning` if the spec no longer passes. A scope question raised while the spec is in `Planning` is different: after the human answers and clears `blocked`, route the issue through `/spec` first. Validation resumes only after the updated spec is pushed and a valid `spec-ready` handoff is posted.

## Open questions and human decisions

When the spec needs a human decision on scope or requirements, the producer should post an issue comment with the open-question marker. The validator should judge whether that question blocks the spec, and if so, treat it as an external blocker instead of a validation failure.

## PR review conventions

- Use inline comments on the draft PR for spec-review findings.
- Keep issue comments for scope questions and blocker escalation.
- Use the review body to summarize the pass/fail outcome.
- Never use a self-approval or self-request-changes flow for the same author.

## Non-code implementation work

For operational or platform work, validation still applies. If the work is complete and no mergeable code PR is useful, the PR may be closed without merge after the operational result is complete.

## Output format

Return a compact report containing:

- total items reviewed
- pass/fail/block summaries
- criteria verdicts per item
- promoted items to `Ready for Development`
- blocked items awaiting human input
- labels added or removed
- follow-up actions
