# Owner-approved development test waivers

## Context

- **Issue:** [#65 - Development validation cannot honor owner-approved test waivers](https://github.com/benmvp/tools-app/issues/65).
- **Problem statement:** The development gate requires every referenced automated test to pass. In the validation of [#57](https://github.com/benmvp/tools-app/pull/57), the Moni failures were reported and the owner agreed to track fixes in #64, but the gate had no way to distinguish the recorded deferral from an ordinary test failure.
- **Desired outcome:** A current, explicit owner approval can satisfy the test criterion for matching, unrelated, pre-existing failures only. Raw results still say **Failed**, and reports identify the approved exception and remaining risk.
- **Why now:** The workflow needs to handle this decision without weakening the default gate or treating an informal historical approval as an active waiver.

## Scope

- **In scope:** Define the approval and revocation records, baseline evidence, exact failure matching, the waiting state and re-entry, validator and producer handoff, revalidation, and audit reporting. Add focused offline checks for the decision rules.
- **Out of scope:** Fixing Moni tests or adding Moni CI (#64), applying a waiver retroactively to #44, skipping tests, overriding required GitHub checks, or waiving any other development criterion.
- **Deferred follow-ups:** Support for other approval authorities or independently attested human provenance, if required later. Do not add a service, GitHub App, or new project field for this issue.

## Constraints

- **Area ownership:** `skills`.
- **Technical constraints:** Approval is opt-in and fail-closed. A missing, skipped, unexecuted, or otherwise unverifiable check cannot be waived. Test strategy fulfillment is the only criterion that can accept an exception; repo health and other criteria remain unchanged. Selection queries, the lease, column transitions, and rejection counting also remain unchanged: waiting reuses `blocked` and withholds `development-ready`.
- **Dependency constraints:** Use GitHub issue comments and metadata, the existing issue-linked PR and ephemeral spec, and runner output for the baseline and evaluated head. No live GitHub writes are needed for verification fixtures.
- **Human decisions required:** The owner decides whether to approve an individual waiver; no waiver is needed to implement this issue. Approval authority for this repository is the AI Harness user-project owner, verified against GitHub's comment author account and project owner metadata, not body text, assignment, or a generic collaborator role. GitHub authenticates the account, not who operated it. Agents must never publish an approval or revocation, including under the owner's credentials.

## Codebase touchpoints

- **Canonical policy:** `.agents/workflow-criteria/DEVELOPMENT_CRITERIA.md` owns Test strategy fulfillment, external blockers, comment markers, and `stale-development`. Put the rules there once.
- **Producer and spec:** `.agents/skills/development/SKILL.md` already runs spec checks, records deviations, and applies `blocked` for open human questions. `.agents/skills/spec/SPEC_TEMPLATE.md` supplies the verification-plan structure for the spec committed with the implementation.
- **New helper:** `.agents/skills/development-validation/test-waiver.mjs`, with tests in `test-waiver.test.mjs` beside it.
- **Validator and report:** `.agents/skills/development-validation/SKILL.md` gathers issue comments, validates the detached PR head, and rechecks the head before publishing. `.agents/skills/development-validation/VALIDATION_REPORT_TEMPLATE.md` records criterion outcomes.
- **Existing checks:** Root `package.json` exposes `pnpm lint:agents` and `pnpm type-check`; no runtime app change or new dependency is required.

## Implementation plan

1. **Define the waiver contract and evidence format** in `DEVELOPMENT_CRITERIA.md`.
   - Add an optional waiver proposal to the spec verification plan before the approval, as one JSON block with these keys: `command`, `workingDirectory`, `baselineSha`, `baselineEvidence`, `failures`, `rationale` (why each failure is unrelated), `risk`, and `followUpIssue` (an open issue). The committed proposal is context, not approval.
   - Define an approval issue comment beginning `<!-- owner:development-test-waiver -->` with one strict JSON record: every proposal key, plus `pr`, `headSha` (full), and `specPath`. The issue containing the comment is the work item. Treat the comment ID as the approval ID. Require all fields and reject wildcard, ambiguous or duplicate failure entries.
   - Check the fields in two groups. The eight proposal keys must equal the proposal committed at `headSha` (`failures` compares as a set; everything else is exact). The other three are absent from the proposal and are checked against live state: `pr` is the issue's linked PR, `headSha` is its current head, and `specPath` is the spec file holding the proposal. Link the approval in the report rather than changing the approved commit.
   - Match owner markers by the complete marker name followed by whitespace or `-->`, so the approval marker never matches the revocation marker.
   - Identify each test with runner-native coordinates (for Playwright: project, repository-relative spec file and full title path) plus its assertion or error type and normalized diagnostic. Normalize only explicitly documented nondeterministic text such as workspace roots or timing, not expected/actual values or error types. Require the exact same check and diagnostic on the evaluated head and a reproducible baseline at the PR merge base; separately examine the diff to confirm the implementation did not cause or materially affect the failure. Do not grant waivers for unidentified failures, infrastructure errors, or command-wide globs.
   - Define a separate owner-authenticated issue comment beginning `<!-- owner:development-test-waiver-revoked -->` with the approval comment ID. Order records by creation time and numeric comment ID as in the existing workflow. Use one approval record for the whole proposal: the newest owner approval governs, with no fallback to older approvals if it cannot be used. A revocation applies to its named ID; a fresh approval needs a new comment ID. Reject approvals that are edited, missing, revoked, or whose head, merge-base evidence, spec scope, or open follow-up no longer matches. Ask the owner to append records rather than edit or delete them.
   - **Done when** the shared criteria alone describe how a validator accepts or rejects a record, including the distinction between an accountable owner account and proof of a human action.
2. **Define the waiting state and re-entry** in `DEVELOPMENT_CRITERIA.md` (depends on phase 1).
   - **Order:** the producer posts `development-ready` only _after_ the owner decides. It first fixes every other gap, including any cited by a validation failure, then commits and pushes everything, including the proposal. Any rebase onto `origin/main` happens before the checks run, so the baseline and the requested head stay valid.
   - **Waiting:** while holding the lease, the producer posts an issue comment beginning `<!-- agent:development-waiver-requested issue=N pr=P sha=SHA run=ID -->` containing the filled approval JSON, applies `blocked`, then posts `development-released` without `development-ready`. `Status` stays `In Development`. The request is never an approval. Both sweeps skip the item because of `blocked`, and no rejection round is used.
   - A pending request is not the validator's external-blocker case: it never satisfies the test criterion or permits a move to `Code Review`. Until a `development-ready` marker newer than the latest request exists, validation publishes no verdict, including in a directed run.
   - **Re-entry:** the owner copies the JSON into a new approval comment and removes `blocked`. `implementation-pending` is then already true (the latest run has no ready marker), so `/development` claims the item, whether its rejection count is 0 or 1.
   - **Handoff-only resume:** if a valid approval matches the live head and no other gap is open, the producer makes no file change, commit, rebase, or push (including no `pnpm format`), even if `main` has moved. This check runs before any routine rebase onto `origin/main`, because a rebase would change the approved head and void the approval. It posts `development-ready`, which is newer than any earlier failure marker, then `development-released`. Validation selects it under the existing query.
   - **No valid approval** (`blocked` cleared early, owner declines, or head changed): the normal gate applies and the producer does not post `development-ready` for uncovered failures. It fixes them, or issues a new request for the current head, or records why it is still held, reapplies `blocked`, and releases.
   - An approval does not reset the rejection count or clear a circuit breaker.
   - **Done when** every state from request to verdict has one eligible stage or an explicit hold, using only the existing selection queries.
3. **Wire the contract into the workflow** (depends on phases 1 and 2).
   - `.agents/skills/development/SKILL.md`: run all checks and keep raw failures in verification evidence; record the proposal, deviation, and follow-up; add the request-and-hold and handoff-only resume paths. It never publishes an approval or revocation.
   - `.agents/skills/development-validation/SKILL.md`: independently read GitHub author and comment metadata and the live follow-up status, evaluate check results and baseline evidence, and subtract only approved exact matches from the failures. Refuse to evaluate a pending request. Recheck approval records, follow-up state, and PR head immediately before publishing a waiver-dependent pass, and record the approval ID/link in the issue pass comment so revalidation can find it.
   - `.agents/skills/development-validation/test-waiver.mjs`: pure, dependency-free record matching and covered/uncovered partition. Keep GitHub reads and unrelatedness assessment in the skill. Where evidence is unavailable or incomplete, retain uncovered failures and state why.
   - `.agents/skills/development-validation/VALIDATION_REPORT_TEMPLATE.md`: add a **Pass with approved test waiver** result for Test strategy fulfillment only; overall pass/fail behavior is unchanged. On any outcome, report failed tests as failed, show covered and uncovered cases, and cite the approval ID/link, baseline and head evidence, residual risk, and follow-up.
   - `.agents/skills/spec/SPEC_TEMPLATE.md`: add the proposal as an optional part of the verification plan.
   - `DEVELOPMENT_CRITERIA.md`: add the three new markers and the waiver staleness rule. Invalidated, edited, missing, or revoked approvals, and closed follow-ups, referenced by the latest pass make it stale even if the head has not changed. Re-evaluate against current runs: if all checks now pass, the ordinary pass path applies; if failures are still uncovered, use existing failure and regression paths.
   - **Done when** ordinary passing work is unaffected and the documented validator never promotes a waiver-dependent item on evidence that has changed since evaluation.
4. **Verify and document** (depends on phase 3).
   - Add dependency-free Node test fixtures for the matcher and decision output using synthetic comments and evidence. Walk through the waiting, re-entry, promotion, and regression paths with mock inputs; do not mutate a real project or create a real waiver to test this issue.
   - **Done when** the focused fixtures and applicable repository checks pass and the canonical policy includes a maintainer example covering request, approval, and revocation.

## Verification plan

- **Automated checks:** Run `node --test .agents/skills/development-validation/test-waiver.test.mjs` and `pnpm lint:agents`. Use the usual `pnpm lint` and `pnpm type-check` development gate checks before handoff.
- **Fixture cases:**
  - All checks pass with no waiver: ordinary pass. One matching baseline failure and a current owner record: the test criterion is satisfied with an exception; the raw failure is unchanged.
  - The same valid approval plus a second, unlisted failure: fail and name the uncovered test. Same test identity but different assertion/diagnostic: fail. Missing required check or unresolved baseline: fail even with an approval.
  - Reject records with a non-owner or bot author, malformed/edited approval, wildcard or duplicate entries, wrong PR/head/spec/command, closed follow-up, or a matching revocation. A revocation from someone other than the owner does not revoke a valid record.
  - An approval disappears or is revoked while the head is unchanged: revalidate a previously promoted item; if the failure remains, the existing regression path returns it to `In Development` and removes `validated-development`.
  - A record whose proposal keys differ from the committed proposal fails, naming the field.
- **Lifecycle fixtures:** Each is an ordered timeline of comments, labels, status, and head SHA. The Node tests assert the matcher result; walk each step against the criteria's selection queries by hand, so the queries are not duplicated in code.
  - **Approval before first validation:** request, `blocked`, release (neither stage selects it); owner approves and clears `blocked`; development posts ready without a push; validation passes with the waiver. Rejection count stays 0 and the head SHA never changes after the request, including when `main` moves while waiting.
  - **Approval after a round 1 failure:** a test-only failure; development claims the rework, commits the proposal, and requests; the owner approves and clears `blocked`; development posts ready, newer than the failure, without a push; validation passes. Rejection count stays 1 and no circuit breaker trips while waiting.
- **Manual checks:** Compare #57's recorded result with the fixture outcomes: it remains 40 passed and 9 failed, and the historical deferral is not a valid structured approval. Review the report and issue handoff for raw results, explicit criterion result, and traceable evidence without calling the failed tests passed.
- **Success signal:** Only a current owner-approved, independently supported set of exact pre-existing failures can satisfy the exception. Uncovered failures still block promotion, and the report makes the difference visible.

## Knowledge-base and documentation update

- **Docs or knowledge updates required:** Add the maintainer record examples, approval steps (post the record, then remove `blocked`), and authority limits in `DEVELOPMENT_CRITERIA.md`; update both development skills and the spec and validation-report templates to point to that contract.
- **Owner / task:** The implementer maintains the canonical criteria and examples in the same change; the validator checks the handoff against them.
- **Required follow-up via `/living-docs-contract`:** No. This changes the harness workflow, not an app's current state or architecture contracts.

## Risks and assumptions

- Exact SHA binding intentionally requires a new approval after a push, even for an unrelated edit. This avoids inferring consent for an unreviewed revision.
- The owner account is a trust boundary. The validator cannot distinguish manual input from automation using the same account; the workflow relies on agents never posting owner records and does not advertise independent human attestation.
- If comparable baseline or sufficient case-level evidence cannot be produced, the existing gate remains in force. A waiver is not a mechanism to relabel an inconclusive run.

## Open questions

No unresolved scope decision blocks development. Individual waiver decisions remain with the owner and are outside this implementation.

## Ready-for-development checklist

- [x] brief fidelity confirmed
- [x] codebase verification complete
- [x] implementation phases defined
- [x] verification strategy defined
- [x] docs/knowledge updates called out
- [x] scope boundary explicit
