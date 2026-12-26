# Spec Criteria

Shared contract for the `Ready for Planning` -> `Ready for Development` gate in the `AI Harness` project for `benmvp/tools-app`.

Two skills reference this file:

- `.agents/skills/spec/SKILL.md` uses it to decide when a ticket is ready for a spec run.
- `.agents/skills/spec-validation/SKILL.md` uses it to decide whether a spec is good enough to move from `Planning` to `Ready for Development`.

Neither skill may restate or fork these criteria. Change them here only.

The operator-enforced single-agent prerequisite for all AI Harness stages is
defined in `.github/copilot-instructions.md#ai-harness-workflow-concurrency`.
It serializes sweep, directed, and recovery runs from selection through their
final transition. It is not a lock and does not prevent human edits or pushes.

## Column ownership

The board alternates between active columns, where work happens, and readiness columns, which hold certified work nobody has started.

One rule governs every forward transition:

> Validators promote. Producers claim. Failure moves nothing.

| Transition                                  | Who                               | Kind      |
| ------------------------------------------- | --------------------------------- | --------- |
| `Ready for Planning` -> `Planning`          | `spec`                            | claim     |
| `Planning` -> `Ready for Development`       | `spec-validation`                 | promotion |
| `Ready for Development` -> `In Development` | developer or implementation skill | claim     |

Consequences that all stages depend on:

- A readiness column is entered only by a validator, so its contents are always certified.
- A producer moves an item only to claim it out of a readiness column into the next active column.
- Failure is not a move. A rejected spec remains in `Planning`, where rework happens.
- A regression is when a valid item in `Ready for Development` or `Planning` later fails validation and is moved back to the preceding active column.

## Keeping PR branches current

Applies to `spec`, `development`, and both of their validators.

**Producers rebase before they start work.** After claiming or selecting the
item and checking out its existing PR branch, and before reading code or
editing:

1. Fetch, then record the remote PR head SHA and that commit's merge base with
   `origin/main`. Use the remote head even when resuming local work, so an
   interrupted run still reviews what changed.
2. Rebase onto `origin/main`, or run `gh stack rebase` if the branch is
   stack-managed. Skip this if the branch already contains `origin/main`. If
   `pnpm-lock.yaml` changed, run `pnpm install --frozen-lockfile`.
3. Review what changed on `main` since the recorded merge base
   (`git diff --name-only <merge-base> origin/main`). Recheck every spec claim
   those changes could affect, and update the spec where they do.
4. Push the rebase together with the run's other changes, even if there are
   none. Use `gh stack push` if stack-managed; otherwise use
   `git push --force-with-lease=<branch>:<recorded-head-sha>`, never `--force`.
   If the push is rejected, someone else updated the branch: stop and report.

Resolve a conflict only when the correct result is clear from the spec and both
sides. Otherwise abort the rebase and follow the skill's open question handling.

`development` rebases only after `Status` is `In Development`. A new head makes
a spec in `Ready for Development` stale.

**Validators never rebase or push.** A handoff and its verdict belong to one
exact head SHA. `spec-validation` fetches `origin/main` and checks the spec's
claims about existing code against it, not against the branch's older copy.
Being behind `main` is not a failure by itself; a spec claim that `main` now
contradicts is. `development-validation` evaluates the code at the PR head.

A rebase alone is not rework and does not address a rejection.

## Criteria

A spec is sufficient for `Ready for Development` when all of the following are true:

### Brief fidelity

The spec reflects the issue's problem statement, desired outcome, constraints, and scope without silently redefining them.

### Codebase verification

Every referenced file path, route, symbol, package, script, or configuration entry exists, and no claim is contradicted by the current repository state.

### Implementation decomposition

The work is split into concrete phases or steps with clear dependencies, an implementation order, and a clear done state for each phase.

### Test strategy

The spec names the validation approach for the work, including tests, manual checks, or verification steps where automation is insufficient.

### Knowledge-base handoff

The spec records every required knowledge-base or documentation update that must happen, including any call to `/living-docs-contract` or related docs maintenance work.

### Scope boundary

The spec clearly separates in-scope work from out-of-scope work, explicitly calls out deferred follow-ups, and does not broaden the issue without saying so.

## External blockers

An external blocker is a dependency on a third party, an upstream service, or a human decision that no amount of further spec writing can resolve.

External blockers do not fail the spec criteria. They are valid specs waiting on someone else.

Such an item may progress to `Ready for Development` while remaining `blocked`, and downstream stages exclude it via `-label:blocked`.

Do not use `blocked` for underspecified or low-quality specs. Those belong in `Planning`, which is where rework happens.

## Blocker removal and re-entry

When a blocker is resolved, the validator removes the `blocked` label and re-runs evaluation against the same issue and current spec.

A human may also clear `blocked` after resolving the external dependency or completing the external action themselves. This is an explicit human override for work that cannot be reliably verified by an agent, but the final gate remains validator-owned. In that case the human posts a note on the issue, removes `blocked`, and the validator re-checks the spec before continuing.

This is not a producer action. A human may clear `blocked` after resolving the external dependency, but only the validator may confirm that the dependency is resolved and that the spec still satisfies the gate before promotion or continued processing.

Resolution flow:

1. Human resolves the dependency or answer.
2. The issue is updated and any relevant comments are read.
3. The validator removes `blocked`.
4. The validator re-evaluates the issue against the spec criteria.
5. If the spec still passes, the item continues normally.
6. If the spec no longer passes, the item remains in `Planning` and `validated-spec` is removed.

For a scope question raised by `spec` while the item is in `Planning`, clearing
`blocked` does not make the spec ready for validation. The item stays in
`Planning`; `/spec` must incorporate the human answer into the existing spec
and linked PR and post a valid `spec-ready` handoff. Only then may
`spec-validation` evaluate it. A `spec-open-question` newer than the last valid
handoff keeps validation ineligible, even if someone clears `blocked` without
providing an answer.

## `parked` items

`parked` marks an item that a human deliberately excluded from automated processing. No stage adds or removes it.

Every stage excludes `parked` from selection and notes it as skipped.

## Label semantics

Labels fall on five independent axes. A label answers exactly one question.

| Axis          | Question                          | Removable       | Labels                                                                                 |
| ------------- | --------------------------------- | --------------- | -------------------------------------------------------------------------------------- |
| Type          | What kind of work is this?        | Reclassify only | `bug`, `enhancement`, `documentation`, `question`                                      |
| Area          | What part of the repo?            | Reclassify only | `codemata`, `moni`, `convertly`, `skills`, `infra`                                     |
| Gate state    | Which quality bars has it passed? | Yes             | `validated-spec`, `validated-refinement`                                               |
| Holding state | Is progression held, and by what? | Yes             | `blocked`, `parked`                                                                    |
| Provenance    | Who did each stage?               | Never           | `agent-specced`, `agent-validated-spec`, `agent-refined`, `agent-validated-refinement` |

Rules:

- Provenance labels are append-only.
- Only state labels are removed. A failed validation removes `validated-spec`.
- `parked` is human-owned. No stage adds or removes it.
- `Status = Planning AND no validated-spec` means the spec is awaiting validation.

### Consumer queries

```text
spec producer         -> -label:blocked AND -label:parked
                         AND NOT spec-promotion-pending AND (
                           (Status="Ready for Planning" AND label:validated-refinement)
                           OR (Status=Planning AND label:agent-specced
                               AND -label:validated-spec AND rework-pending
                               AND NOT validation-transition-pending
                               AND rejectionCount<2))
spec producer directed -> issue=N AND -label:blocked AND -label:parked
                          AND NOT spec-promotion-pending AND (
                            (Status="Ready for Planning" AND label:validated-refinement)
                            OR (Status=Planning AND label:agent-specced
                                AND -label:validated-spec AND rework-pending
                                AND NOT validation-transition-pending))
spec validation      -> -label:parked AND (
                           validation-transition-pending OR spec-promotion-pending
                           OR (-label:blocked AND rejectionCount<2 AND (
                           (Status=Planning AND label:agent-specced
                            AND -label:validated-spec AND NOT rework-pending
                            AND NOT spec-question-pending
                            AND NOT validation-transition-pending
                            AND NOT spec-promotion-pending)
                           OR (Status="Ready for Development" AND stale-spec
                               AND NOT rework-pending AND NOT spec-question-pending
                               AND NOT validation-transition-pending
                               AND NOT spec-promotion-pending))))
spec validation directed -> issue=N AND -label:parked AND (
                              validation-transition-pending OR spec-promotion-pending
                              OR blocked-clearance-eligible
                              OR (-label:blocked AND NOT rework-pending
                                  AND NOT spec-question-pending
                                  AND NOT validation-transition-pending
                                  AND NOT spec-promotion-pending
                                  AND normal status/label eligibility
                                  AND (rejectionCount<2 OR directed-retry-approved)))
next work item        -> Status="Ready for Development" AND label:validated-spec
                         AND -label:blocked AND -label:parked AND NOT stale-spec
```

Match the complete HTML marker name `agent:spec-validation-fail`, followed by
whitespace or `-->`, not a prefix such as `agent:spec-validation-fail-settled`.
The shared rejection matcher accepts an issue comment that starts with that
exact fail marker, including the legacy `<!-- agent:spec-validation-fail round=N -->`
form, or starts with the exact legacy standalone
`<!-- agent:spec-validation-circuit-breaker -->` marker.
`rejectionCount` counts unique trusted issue comments matching that rule;
a comment containing both markers counts once. `latestRejection` is the newest
such comment. Count and order issue comments only by `(created_at, comment ID)`.

Failure, settlement, pass, criteria-met blocked, and promotion settlement records are trusted only
when authored by the repository owner or an account explicitly approved by
the owner to run spec validation. An owner-authored issue comment naming the
account is sufficient approval for that issue. Verify the author against that
approved set before counting a
rejection, closing a trigger, accepting a settlement, or recovering a
transition. The repository owner is the default trusted validator; do not infer
validator approval merely from a marker or a contributor's write permission.
Before posting any such record, verify the current account is trusted; otherwise
stop and request owner approval. Ignore untrusted records, report them, and do
not replay their payloads.
Before recovery, verify the recorded PR is the issue's linked PR and the
recorded SHA is a commit on that PR's history, using GitHub PR commit/review
history when the current branch has moved. If the identity, linkage, or
revision cannot be verified, stop and request human review; do not settle it.
Legacy failures lacking PR/SHA remain countable but are not replayed.

New failure comments include `pr=N sha=<full-head-sha>` and record the prior
project status and whether `validated-spec` and `blocked` were present. The
validator writes the issue failure comment before changing project status or
labels, immediately making that PR revision ineligible for another evaluation.
Before each failure status or gate-label change, including recovery, apply the
same intervening-human-change and uncertain-provenance checks as promotion
recovery below. If a human changed a gate or its origin cannot be established,
stop for human review rather than overwriting it. For older recorded failures
with PR and SHA but no prior gate state, require human confirmation of the
intended transition before replaying it. After the PR review, status, labels,
and any `blocked` state have all been updated, the validator posts
`<!-- agent:spec-validation-fail-settled issue=N round=N pr=P sha=SHA -->`.
`validation-transition-pending` is true while the latest new-format failure
lacks a matching settled marker. During that state the validator may only
complete the already-recorded transition; it must not evaluate the spec again.
Recovery takes precedence and is allowed even if `blocked` has already been
applied. Legacy failures without `pr` and `sha` are treated as settled for
transition recovery.

For a pass or criteria-met external blocker, the validator first posts a trusted
issue verdict record before changing status or labels. In addition to the PR,
evaluated SHA, issue snapshot, and trigger IDs, it contains a second
machine-readable marker:

```text
<!-- agent:spec-validation-promotion issue=N pr=P sha=SHA run=ID verdict=pass-or-blocked prior_status=STATUS prior_validated=yes-or-no prior_blocked=yes-or-no fail=ID-or-none question=ID-or-none issue_edited=TIMESTAMP-or-none comment_cursor=ID-or-none -->
```

`run` is unique; `prior_status` is `Planning` or `ReadyForDevelopment`.
The prior label fields record whether `validated-spec` and `blocked` were
present. The record also includes the complete issue comment snapshot described
under [Staleness](#staleness), and enough criteria and blocker detail to
recreate the PR review if interrupted. A verdict carrying this marker is not
yet a completed validation. Legacy verdicts without it retain their prior semantics.

`spec-promotion-pending` is true while such a record lacks a matching trusted
`<!-- agent:spec-validation-promotion-settled issue=N record=COMMENT_ID result=applied -->`
or `result=cancelled` issue marker. Match the exact issue and verdict comment
ID; a settlement for another record does not count. Recovery takes precedence
over normal evaluation, including in directed runs, and may run while
`blocked` or above the rejection threshold. It must not re-evaluate or publish
a second verdict. If a retry finds an existing matching settlement, it does
not post another; the first trusted matching settlement is final. While pending, `/spec` cannot claim the issue and downstream
selection treats it as stale, regardless of its status or labels.

For recovery, verify the record author, linked PR, and recorded PR revision as
for failure recovery. Before resuming any forward status or gate-label update,
inspect the current status and labels and available project and issue history
against the recorded prior state and this promotion's intended updates.
If a human changed a status or gate label since the verdict, or the origin of
a change cannot be established, do not overwrite it or settle; stop for human
review and leave the item in recovery. The same check applies before each
forward update and to normal uninterrupted promotion, not only to rollback.
Current values alone cannot prove that no human changed and restored a value;
if the necessary history is unavailable, require human confirmation.

If the live head and issue snapshot still match and the gate-state check passes,
finish the recorded PR review and intended label and status updates idempotently,
rechecking the head and issue snapshot before each gate change and before
settling. Post an `applied` settlement only after all updates are complete and
the head and snapshot still match. If the head or issue snapshot changed, do
not promote: restore only status and gate-label changes made by this promotion
to their recorded prior values, then post a `cancelled` settlement. Never remove
provenance labels. If intervening human changes or incomplete evidence make
ownership of a change uncertain, do not overwrite it or settle; stop for human
review and leave the item in recovery. A new validation may be selected only
after the cancellation is settled.

Each trusted successful validation, including a criteria-met external blocker,
closes the unresolved rejection and question triggers it evaluated. Record
their comment IDs (or `none`) in the issue pass or criteria-met blocked comment
along with the linked PR and evaluated full SHA. A verdict with a promotion marker
closes triggers only after its matching `applied` settlement; a cancelled or
pending verdict does not and is excluded from accepted-verdict staleness checks.
A trigger newer than an accepted record is unresolved.

The latest unresolved rejection and question IDs in a handoff are watermarks,
not the only triggers addressed. The producer must read every unresolved
rejection and question through those IDs, address every cited gap, and obtain
an authorized answer for each question. The handoff lists how each was
addressed. The validator verifies all of them before accepting the handoff;
an incomplete handoff is not valid. A successful validation then closes all
verified triggers through each watermark. Later triggers remain unresolved.

A legacy trusted pass without trigger IDs closes only
earlier triggers covered by a handoff that was valid at the time of that pass;
if this cannot be established, stop for human review rather than silently
reopening it in `Ready for Development`.

`spec-question-pending` is true when an unresolved `spec-open-question` is not
covered by a valid handoff. `rework-pending` is true when an unresolved
rejection or question is not covered by a valid handoff. A handoff for an
unresolved trigger must match the live PR head. A later PR update does not
reopen triggers already closed by a successful validation; it makes that
validation stale instead. Rework handoffs are authored by the repository
owner or a user whose GitHub repository permission is `write`, `maintain`, or
`admin`. The marker identifies the current issue, linked PR, current full PR
head SHA, and latest unresolved rejection and question comment IDs (or `none`
when there is no corresponding trigger). The validator verifies the comment
author's repository permission, issue-to-PR linkage, and that the live PR head
equals the handoff SHA. When a rejection is cited, the issue's spec file under
`.agents/plans/` must differ in content between its evaluated failure SHA and
the handoff SHA. Compare content, not commit ancestry: a rebase, amend, or
squash does not invalidate a handoff, and rewriting history alone is not rework.
Read the spec at the failure SHA from GitHub if a rewrite removed that commit
from the branch. Recover a legacy failure SHA from its associated PR review; if
the SHA or its spec cannot be verified, stop for human review.
Question-only handoffs have no failure comparison requirement. A legacy
`spec-ready` marker is accepted only if its comment
identifies this issue, its body records the linked PR and full head SHA, and
the same author, head, and applicable content checks pass. Otherwise `/spec`
must post a replacement handoff.

When a scope question is pending, `/spec` must verify a later answer from the
repository owner or a user with repository `write`, `maintain`, or `admin`
permission before incorporating it and posting the handoff. `spec-validation`
independently verifies that the qualifying answer comment exists after the
question and before the handoff, for every unresolved question.

Sweep evaluations exclude items at the rejection threshold, including stale
specs. Recovery is exempt. After a human clears `blocked`, an explicit
`/spec <issue-number>` may resume rework at or above that threshold.
`directed-retry-approved` requires a recorded human clearance after the latest
circuit breaker and either a valid handoff for all unresolved triggers or a
prior successful validation that already closed those triggers. Directed
validation never bypasses unresolved handoffs. A later stale spec at the
threshold still requires directed validation.

`blocked-clearance-eligible` applies only to a directed validator run for a
`Ready for Development` issue with `blocked`, whose latest accepted verdict is
a criteria-met external blocker, with no pending transition or rework. The
validator verifies that the current `blocked` label belongs to that external
blocker and was not subsequently applied for a circuit breaker or another
reason. If provenance is unclear, it leaves `blocked` and asks a human. It
checks the recorded dependency first; only if independently confirmed resolved
does it remove `blocked` and re-evaluate under the normal directed eligibility
and threshold rules. It never uses this path to clear a circuit breaker or an
unanswered scope question.

## Comment markers

Every machine-authored comment starts with an HTML marker so other skills can locate it without parsing prose.

| Marker                                                                                           | Author            | Meaning                                                                               |
| ------------------------------------------------------------------------------------------------ | ----------------- | ------------------------------------------------------------------------------------- |
| `<!-- agent:spec-pr issue=N -->`                                                                 | `spec`            | Draft PR metadata and link back to the issue                                          |
| `<!-- agent:spec-created pr=N -->`                                                               | `spec`            | Official issue comment linking draft PR and spec artifact                             |
| `<!-- agent:spec-open-question -->`                                                              | `spec`            | Human answer needed to resolve scope uncertainty                                      |
| `<!-- agent:spec-ready issue=N pr=P sha=SHA fail=ID question=ID -->`                             | `spec`            | A failed or question-blocked spec has been reworked and is ready for validation again |
| `<!-- agent:spec-validation-pass -->`                                                            | `spec-validation` | Spec passed and item is ready for `Ready for Development`                             |
| `<!-- agent:spec-validation-fail round=N pr=P sha=SHA -->`                                       | `spec-validation` | Spec failed; `N` is the 1-based rejection count and `sha` is the evaluated PR head    |
| `<!-- agent:spec-validation-fail-settled issue=N round=N pr=P sha=SHA -->`                       | `spec-validation` | The recorded failure's PR review and project-state transition are complete            |
| `<!-- agent:spec-validation-blocked -->`                                                         | `spec-validation` | External blocker found; item promoted or held while waiting                           |
| `<!-- agent:spec-validation-promotion issue=N ... -->`                                           | `spec-validation` | Machine-readable promotion identity, outcome, and prior gate state                    |
| `<!-- agent:spec-validation-promotion-settled issue=N record=ID result=applied-or-cancelled -->` | `spec-validation` | Recorded pass or blocked promotion completed or was rolled back                       |
| `<!-- agent:spec-validation-circuit-breaker -->`                                                 | `spec-validation` | Rejection threshold reached; human input is required before rework continues          |

Never match on comment prose.

## Ephemeral spec lifecycle

Spec files created under `.agents/plans/` are temporary planning artifacts for
review during `Planning`, but their full lifecycle (when they must stay
current, when they may finally be deleted, and who deletes them) is a
development-stage concern, not a spec-quality one. See
`.agents/workflow-criteria/DEVELOPMENT_CRITERIA.md#ephemeral-spec-lifecycle`
for the canonical rules.

PR description evolution:

- In `Planning`: PR description serves as the spec review header (`<!-- agent:spec-pr issue=N -->`, `Refs #N`, link to spec plan).
- In `Development` / `Code Review`: The developer updates the PR description with the actual changes implemented, testing evidence, changes `Refs #N` to `Closes #N` or `Fixes #N`, and marks the PR ready for review.

## Staleness

A `validated-spec` label goes stale when the underlying spec or issue context changes after validation.

`stale-spec` is a derived predicate evaluated from the staleness rules below; it is not a GitHub label or literal query filter.

A validated item is stale when any of the following is true:

- A `validation-transition-pending` or `spec-promotion-pending` record exists.
- The latest accepted verdict is a criteria-met blocked verdict and `blocked`
  is absent. A fresh pass is required after blocker clearance, even when the
  person clearing it also authored the blocked verdict.
- The issue edit timestamp or relevant comment snapshot differs from the
  snapshot recorded in the latest accepted verdict.
- The linked PR's current head differs from the full SHA recorded by the latest
  trusted pass or criteria-met blocked comment. A legacy record without a SHA is
  stale unless its evaluated SHA can be verified from its corresponding PR review.

The validator captures the issue's `lastEditedAt` (including `null`) and relevant
issue comments' numeric IDs and `updated_at` values before reading the issue
context. After reading, it captures them again and stops without a verdict if
they changed. The `comment_cursor` is the ID of the latest relevant comment ordered by
`(updated_at, numeric ID)`, or `none` when there are no comments. Store the full
list of `(ID, updated_at)` pairs in the promotion verdict, not only the cursor,
so edits or deletions of older comments are detectable.

For snapshot capture and comparison, exclude the promotion's own trusted issue
verdict and its exact matching trusted settlement, even if a different approved
validator authored the settlement. Also exclude pure development lease
bookkeeping comments containing only an exact `development-started`,
`development-lease-renewed`, or `development-released` marker for this issue
and a run ID, when authored by the repository owner or a user with verified
`write`, `maintain`, or `admin` permission. A comment with any other content is
not pure bookkeeping and remains relevant. Apply the same exclusion to stored
snapshots when comparing them. Do not ignore other comments based on author:
a human may use the same account as a validator. Any other new, edited, or
deleted issue comment changes the snapshot. For a legacy accepted verdict without an
issue snapshot, use the verdict timestamp: a later issue edit or any issue
comment created or edited later makes it stale, subject to the same exclusions.
If the necessary history or bookkeeping author cannot be verified, treat it as stale.

The validator evaluates the spec at a captured full PR head SHA and rechecks
the live head and issue snapshot before publishing a verdict. If either changed,
stop without publishing it. For a pass or blocked verdict, also recheck before
each gate label or status change and before settlement; if either changed after
recording the verdict, cancel through promotion recovery rather than leaving a
partial promotion. A recorded failure instead follows the failure recovery
procedure above. Downstream selection checks `stale-spec` against the recorded
snapshot and live head. These checks are not an atomic lock against human changes.

## Rejection loop protection

To guarantee the spec/reject cycle terminates:

1. If there is an unresolved rejection, `spec` must read its latest comment (including a legacy standalone circuit-breaker comment) and explicitly address every cited gap on the same branch and PR.
2. The validator records a failure on the issue before changing status or labels. Until it posts a matching settled marker, another validator run only resumes that transition; it does not re-evaluate the same PR revision.
3. `spec` posts a `spec-ready` handoff only after all unresolved gaps and answered questions are reflected in the spec, pushed to the linked PR, and the live PR head matches the handoff SHA. The marker identifies the issue, PR, latest unresolved rejection and question comment IDs, using `none` when a trigger does not exist. The author must be the repository owner or have verified repository `write`, `maintain`, or `admin` permission. `spec-validation` rejects missing, unauthorized, stale, mismatched, or (when a rejection exists) unchanged-spec handoffs. A human who reworks a spec manually follows the same handoff requirements.
4. `spec-validation` counts each trusted issue comment matching the exact shared rejection matcher once. Routine PR comments and settled markers do not count.
5. On the second rejection it applies `blocked`, leaves the item in `Planning`, and escalates for human input. The issue comment begins with `<!-- agent:spec-validation-fail round=2 pr=P sha=SHA -->` and also contains `<!-- agent:spec-validation-circuit-breaker -->`; this is one counted rejection.
6. Once the count reaches 2, both stages skip the item in sweep mode. After a human clears `blocked`, they may explicitly invoke `/spec <issue-number>` to rework it. Validation remains ineligible until unresolved triggers have a valid handoff; previously closed triggers do not require rework again.

## Comment formatting rules

- Use the issue for scope and human decisions.
- Use the PR for inline review of spec correctness.
- Inline code with backticks for file paths, commands, symbols, and other non-plain-text tokens.
- Fenced code blocks for multi-line code or command snippets.
- Bold bullet labels so labels are distinct from values.
- Never edit the issue body. All output goes into comments unless the workflow explicitly says otherwise.

## Non-code implementation work

Work that is operational rather than code-based still follows the same planning and validation pattern, but it does not necessarily produce a mergeable code PR.

Examples include:

- GitHub settings
- domain or DNS configuration
- Firebase or auth setup
- deployment or platform configuration
- other admin or infrastructure tasks

For these cases:

- the same draft-PR planning flow still applies
- the PR is closed without merge when the work is complete
- the issue remains the canonical tracker and is moved to a final state as the operational result is complete
- the spec is still considered temporary and should be cleaned up before final archival or merge of any subsequent code PR

## Output format

Return a compact report containing:

- Total items reviewed.
- Items claimed into `Planning`.
- Items validated and promoted to `Ready for Development`.
- Items left in `Planning` after failing validation.
- Items blocked by unresolved dependency or human decision.
- Labels added or removed, per issue.
- Open questions that required a human answer.
- Follow-up actions.
