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

- A recorded `validation-transition-pending` failure or `spec-promotion-pending` pass/blocker needs idempotent recovery as defined in `SPEC_CRITERIA.md`. Recovery takes precedence over `blocked` and the rejection threshold.
- `Status=Planning`, it has `agent-specced` and no `validated-spec`, and `rework-pending`, `spec-question-pending`, `validation-transition-pending`, and `spec-promotion-pending` are all false; the rejection threshold has not been reached.
- `Status="Ready for Development"`, it is `stale-spec` according to `SPEC_CRITERIA.md`, no rework, question, or transition is pending, and the rejection threshold has not been reached.

Never evaluate a `rework-pending` or `spec-question-pending` item, even when asked for it by number. Report it as awaiting `/spec` rework. A directed run may recover a pending transition even while blocked; a fresh evaluation may bypass the rejection threshold only under the `directed-retry-approved` rules in `SPEC_CRITERIA.md`.

This skill must work from issue-backed project items only. It does not infer work from PRs or branch names. Always skip non-issue or draft items and note them as skipped.

Always skip items labeled `parked` and note them as skipped. Recorded-transition recovery and directed `blocked-clearance-eligible` checks are the only exceptions to the `blocked` exclusion.

Exclude `blocked` items from normal sweep selection. A human may clear the label after resolving an external dependency; the validator then re-evaluates the item before it proceeds.

## Workflow

1. Read `.agents/workflow-criteria/SPEC_CRITERIA.md`.
2. Discover project and field IDs.
3. Find the selected item. If it has `validation-transition-pending` or `spec-promotion-pending`, do not evaluate the spec again. Verify record trust, issue-to-PR linkage, revision, and intervening gate changes as required by `SPEC_CRITERIA.md`. Replay a recorded failure idempotently; only a pending promotion is cancelled and restored when its head or issue snapshot changed. If verification or safe restoration fails, stop for human review. Return a recovery summary. For a directed `blocked-clearance-eligible` item, verify the recorded dependency first; clear `blocked` only if independently confirmed resolved, then reselect for directed evaluation.
4. Capture the issue edit timestamp and complete comment snapshot, gather issue context, PR context, and comment history, then verify the issue snapshot did not change during the read.
5. Capture the full linked PR head SHA and read the spec file at that exact revision. For unresolved rework, verify the latest `spec-ready` marker identifies the current issue, linked PR, captured SHA, and latest unresolved rejection/question IDs; verify its author has repository `write`, `maintain`, or `admin` permission (or is the repository owner). If it cites a rejection, verify that the spec content at the captured SHA passes the failure comparison in `SPEC_CRITERIA.md`; question-only rework has no failure comparison. Verify every unresolved gap and authorized question answer through those IDs is reflected in the spec and handoff.
6. Evaluate every criterion and record the verdict. Check claims about existing code against the latest `origin/main`, and never rebase or push the branch; see [Keeping PR branches current](../../workflow-criteria/SPEC_CRITERIA.md#keeping-pr-branches-current).
7. Decide among pass, fail, or external blocker. Recheck the live PR head and issue snapshot before publishing the verdict; if either changed, stop without publishing. For a pass or blocked verdict, also verify the snapshot and intervening gate changes before each update and settlement; if the head or snapshot changed after recording the verdict, cancel through promotion recovery. A recorded failure instead follows failure recovery.
8. Return a compact summary.

## Outcome paths

### Pass

When all criteria pass:

1. Post a trusted issue verdict before changing labels or status. Include a unique promotion ID, the prior status and gate-label state, and the details required by the promotion recovery rules in `SPEC_CRITERIA.md`:

   ```markdown
   <!-- agent:spec-validation-pass -->
   <!-- agent:spec-validation-promotion issue=N pr=P sha=SHA run=ID verdict=pass prior_status=STATUS prior_validated=yes-or-no prior_blocked=yes-or-no fail=ID-or-none question=ID-or-none issue_edited=TIMESTAMP-or-none comment_cursor=ID-or-none -->
   ## Spec validated

   - **Draft PR:** #<pr-number>
   - **Evaluated SHA:** `<full-head-sha>`
   - **Closed rejection:** <issue-comment-id-or-none>
   - **Closed question:** <issue-comment-id-or-none>
   - **Promotion:** <unique-id>
   - **Prior status:** <status>
   - **Prior validated-spec:** <present-or-absent>
   - **Prior blocked:** <present-or-absent>
   - **Issue snapshot:** <lastEditedAt and complete comment ID/updated_at list>
   - **Verdict:** Pass
   - **Status:** Promotion pending settlement.
   ```
2. Post the pass review comment on the draft PR using `VALIDATION_REPORT_TEMPLATE.md`.
3. Add `validated-spec` and `agent-validated-spec` to the issue and set `Status` to `Ready for Development`, checking the PR head, issue snapshot, and gate history before each update.
4. Verify the head, snapshot, and gate history again, then post the matching `spec-validation-promotion-settled` marker with `result=applied`. If interrupted or the head or snapshot changes, use promotion recovery instead.
5. Keep `Priority` unchanged.

### Fail

Any criterion unmet in an eligible evaluation, including a directed evaluation at or above the threshold:

1. Record the rejection on the issue **before** changing project status or labels. Use one issue comment beginning with `<!-- agent:spec-validation-fail round=N pr=P sha=SHA -->`, where `SHA` is the evaluated PR head. Include the prior status, whether `validated-spec` and `blocked` were present, the failed criteria, the resolution for each, and the circuit-breaker marker for the second or later rejection. This is the recovery payload and immediately prevents another validation run on that revision.
2. Post a fail review comment on the draft PR beginning with the same marker. Name every failed criterion and what would resolve it.
3. Set `Status` to `Planning`. This is a no-op for initial validation and returns a stale item from `Ready for Development` to the rework column. Before each status or gate-label change, including recovery, check for intervening human changes as required by `SPEC_CRITERIA.md`.
4. Remove `validated-spec` if present. For the second or later rejection, also apply `blocked`.
5. After the PR review, status, labels, and any `blocked` state have all been updated, post `<!-- agent:spec-validation-fail-settled issue=N round=N pr=P sha=SHA -->` on the issue. This makes the item eligible for `/spec` rework.
6. If interrupted before the settled marker, the next validator run finishes these same recorded updates idempotently without re-evaluating the spec or recording another rejection.
7. The issue comment begins as follows; include the same failed criteria and resolutions as the PR review so an interrupted run can reconstruct the review:

   ```markdown
   <!-- agent:spec-validation-fail round=N pr=P sha=SHA -->
   ## Spec validation failed (Round N)

   - **Draft PR:** #<pr-number>
   - **Prior status:** <status>
   - **Prior validated-spec:** <present-or-absent>
   - **Prior blocked:** <present-or-absent>
   - **Verdict:** Fail
   - **Status:** In `Planning` for rework. See PR review comments for details.
   ```
8. Never remove provenance labels.

### Circuit breaker

The failure path above also applies the circuit breaker. Its single issue comment starts with `<!-- agent:spec-validation-fail round=N pr=P sha=SHA -->` and contains `<!-- agent:spec-validation-circuit-breaker -->`, so it counts once. Legacy standalone circuit-breaker comments count as rejections too. Ordinary PR review comments do not count.

### External blocker

Criteria are met but a dependency on a human or external system remains unresolved:

1. Post a trusted `<!-- agent:spec-validation-blocked -->` issue verdict before changing labels or status. State that all criteria were met, include the blocker detail and the same PR, SHA, trigger IDs, unique promotion ID, issue snapshot, and prior gate state required for a pass.
2. Post the blocked review on the PR, add `validated-spec` and `agent-validated-spec`, apply `blocked`, and set `Status` to `Ready for Development`. Check the PR head, issue snapshot, and gate history before each gate change.
3. Verify the head, snapshot, and gate history again and post the matching `spec-validation-promotion-settled` marker with `result=applied`. If interrupted or the head or snapshot changes, use promotion recovery instead.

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
