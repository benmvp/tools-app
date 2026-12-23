# Owner-approved development test waivers

## Context

- **Issue:** [#65 - Development validation cannot honor owner-approved test waivers](https://github.com/benmvp/tools-app/issues/65).
- **Problem statement:** The development gate requires every referenced automated test to pass. In the validation of [#57](https://github.com/benmvp/tools-app/pull/57), the Moni failures were reported and the owner agreed to track fixes in #64, but the gate had no way to distinguish the recorded deferral from an ordinary test failure.
- **Desired outcome:** A current, explicit owner approval can satisfy the test criterion for matching, unrelated, pre-existing failures only. Raw results still say **Failed**, and reports identify the approved exception and remaining risk.
- **Why now:** The workflow needs to handle this decision without weakening the default gate or treating an informal historical approval as an active waiver.

## Scope

- **In scope:** Define the approval and revocation records, baseline evidence, exact failure matching, validator and producer handoff, revalidation, and audit reporting. Add focused offline checks for the decision rules.
- **Out of scope:** Fixing Moni tests or adding Moni CI (#64), applying a waiver retroactively to #44, skipping tests, overriding required GitHub checks, or waiving any other development criterion.
- **Deferred follow-ups:** Support for other approval authorities or independently attested human provenance, if required later. Do not add a service, GitHub App, or new project field for this issue.

## Constraints

- **Area ownership:** `skills`.
- **Technical constraints:** Approval is opt-in and fail-closed. A missing, skipped, unexecuted, or otherwise unverifiable check cannot be waived. Test strategy fulfillment is the only criterion that can accept an exception; repo health, other criteria, and existing transition and rejection rules remain unchanged.
- **Dependency constraints:** Use GitHub issue comments and metadata, the existing issue-linked PR and ephemeral spec, and runner output for the baseline and evaluated head. No live GitHub writes are needed for verification fixtures.
- **Human decisions required:** The owner decides whether to approve an individual waiver; no waiver is needed to implement this issue. Approval authority for this repository is the AI Harness user-project owner, verified against GitHub's comment author account and project owner metadata, not body text, assignment, or a generic collaborator role. GitHub authenticates the account, not who operated it. Agents must never publish an approval or revocation, including under the owner's credentials.

## Codebase touchpoints

- **Canonical policy:** `.agents/workflow-criteria/DEVELOPMENT_CRITERIA.md` owns Test strategy fulfillment, outcome markers, and `stale-development`. Put the rules there once.
- **Producer and spec:** `.agents/skills/development/SKILL.md` already runs spec checks and records deviations. `.agents/skills/spec/SPEC_TEMPLATE.md` supplies the verification-plan structure for the spec committed with the implementation.
- **Validator and report:** `.agents/skills/development-validation/SKILL.md` gathers issue comments, validates the detached PR head, and rechecks the head before publishing. `.agents/skills/development-validation/VALIDATION_REPORT_TEMPLATE.md` records criterion outcomes.
- **Existing checks:** Root `package.json` exposes `pnpm lint:agents` and `pnpm type-check`; no runtime app change or new dependency is required.

## Implementation plan

1. **Define the waiver contract and evidence format.**
   - Add an optional waiver proposal to the spec verification plan before the approval: exact check command and working directory, enumerated test case identities, baseline evidence, why each failure is unrelated, risk, and an open follow-up issue. The committed proposal is context, not approval.
   - Define an approval issue comment beginning `<!-- owner:development-test-waiver -->` with one strict JSON record: PR number, full PR head SHA, spec path, check command and working directory, baseline SHA and evidence, enumerated failures, rationale/risk, and follow-up issue number. The issue containing the comment is the work item. Treat the comment ID as the approval ID. Require all fields and reject wildcard, ambiguous or duplicate failure entries. Match the approval to the committed proposal field for field; link the approval in the report rather than changing the approved commit.
   - Identify each test with runner-native coordinates (for Playwright: project, repository-relative spec file and full title path) plus its assertion or error type and normalized diagnostic. Normalize only explicitly documented nondeterministic text such as workspace roots or timing, not expected/actual values or error types. Require the exact same check and diagnostic on the evaluated head and a reproducible baseline at the PR merge base; separately examine the diff to confirm the implementation did not cause or materially affect the failure. Do not grant waivers for unidentified failures, infrastructure errors, or command-wide globs.
   - Define a separate owner-authenticated issue comment beginning `<!-- owner:development-test-waiver-revoked -->` with the approval comment ID. Order records by creation time and numeric comment ID as in the existing workflow. Use one approval record for the whole proposal: the newest owner approval governs, with no fallback to older approvals if it cannot be used. A revocation applies to its named ID; a fresh approval needs a new comment ID. Reject approvals that are edited, missing, revoked, or whose head, merge-base evidence, spec scope, or open follow-up no longer matches. Ask the owner to append records rather than edit or delete them.
   - **Done when** the shared criteria alone describe how a validator accepts or rejects a record, including the distinction between an accountable owner account and proof of a human action.
2. **Wire the contract into the workflow.**
   - The producer runs all checks, keeps raw failures in verification evidence, and records the proposal/deviation and follow-up before requesting the owner's decision. It does not publish an approval. Keep the spec template optional for ordinary work.
   - The validator independently reads GitHub author and comment metadata and the live follow-up status, evaluates the check results and baseline evidence, and subtracts only approved exact matches from the set of failures when determining the test criterion. Implement record matching and the resulting covered/uncovered partition in a small pure, dependency-free helper alongside the validation skill; keep GitHub reads and unrelatedness assessment in the existing workflow. Where evidence is unavailable or incomplete, retain uncovered failures and state why.
   - Add an explicit **Pass with approved test waiver** criterion result to the report template. It satisfies only the test criterion; retain overall pass/fail behavior. On any outcome, report failed tests as failed, show covered and uncovered cases, and cite the approval ID/link, baseline and head evidence, residual risk, and follow-up. Include the approval ID/link in the issue pass record when relied on, so revalidation can find it.
   - Recheck active approval records, follow-up state, and PR head immediately before publishing a waiver-dependent pass. Treat invalidated, edited, missing, or revoked approvals and closed follow-ups referenced by the latest pass as stale even if the head has not changed. Re-evaluate against current runs: if all checks now pass, the ordinary pass path applies; if failures are still uncovered, use existing failure and regression paths.
   - **Done when** ordinary passing work is unaffected and the documented validator never promotes a waiver-dependent item on evidence that has changed since evaluation.
3. **Verify and document.**
   - Add dependency-free Node test fixtures for the matcher and decision output using synthetic comments and evidence. Walk through the existing promotion/regression paths with mock inputs; do not mutate a real project or create a real waiver to test this issue.
   - **Done when** the focused fixtures and applicable repository checks pass and the canonical policy includes a maintainer example covering approval and revocation.

## Verification plan

- **Automated checks:** Run the new focused helper tests with `node --test` (document their exact invocation alongside the helper) and `pnpm lint:agents`. Use the usual `pnpm lint` and `pnpm type-check` development gate checks before handoff.
- **Fixture cases:**
  - All checks pass with no waiver: ordinary pass. One matching baseline failure and a current owner record: the test criterion is satisfied with an exception; the raw failure is unchanged.
  - The same valid approval plus a second, unlisted failure: fail and name the uncovered test. Same test identity but different assertion/diagnostic: fail. Missing required check or unresolved baseline: fail even with an approval.
  - Reject records with a non-owner or bot author, malformed/edited approval, wildcard or duplicate entries, wrong PR/head/spec/command, closed follow-up, or a matching revocation. A revocation from someone other than the owner does not revoke a valid record.
  - An approval disappears or is revoked while the head is unchanged: revalidate a previously promoted item; if the failure remains, the existing regression path returns it to `In Development` and removes `validated-development`.
- **Manual checks:** Compare #57's recorded result with the fixture outcomes: it remains 40 passed and 9 failed, and the historical deferral is not a valid structured approval. Review the report and issue handoff for raw results, explicit criterion result, and traceable evidence without calling the failed tests passed.
- **Success signal:** Only a current owner-approved, independently supported set of exact pre-existing failures can satisfy the exception. Uncovered failures still block promotion, and the report makes the difference visible.

## Knowledge-base and documentation update

- **Docs or knowledge updates required:** Add the maintainer record examples and authority limits in `DEVELOPMENT_CRITERIA.md`; update both development skills and the spec and validation-report templates to point to that contract.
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
