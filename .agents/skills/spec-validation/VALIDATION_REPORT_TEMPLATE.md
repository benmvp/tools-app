# Spec Validation Report

Start every posted report with exactly one outcome marker: `<!-- agent:spec-validation-pass -->`, `<!-- agent:spec-validation-fail round=N pr=P sha=SHA -->`, or `<!-- agent:spec-validation-blocked -->`. Circuit-breaker escalations keep the fail marker first and also contain `<!-- agent:spec-validation-circuit-breaker -->`.

Use this template for pass, fail, or blocked review comments on the draft PR.

For a failure, first post an issue record with the same fail marker, PR number,
evaluated head SHA, failed criteria, and required fixes. This record prevents
the same revision from being selected again and allows a retry to finish an
interrupted transition. Post this report on the PR, apply status and label
updates, then post the matching `spec-validation-fail-settled` issue marker.

For a pass or criteria-met blocker, first record the issue verdict and prior
gate state as specified in `SPEC_CRITERIA.md`. It is not accepted until the
matching promotion settlement is posted after the review and gate updates.

## Decision

- **Status:** Pass / Fail / Blocked
- **Draft PR:** #<pr-number>
- **Evaluated SHA:** `<full-head-sha>`
- **Closed rejection:** <issue-comment-id-or-none>
- **Closed question:** <issue-comment-id-or-none>
- **Criteria verdict:**

## Summary

- **What the spec gets right:**
- **What remains unresolved:**
- **Relevant issue or PR links:**

## Criteria review

- **Brief fidelity:** Pass / Fail
- **Codebase verification:** Pass / Fail
- **Implementation decomposition:** Pass / Fail
- **Test strategy:** Pass / Fail
- **Knowledge-base handoff:** Pass / Fail
- **Scope boundary:** Pass / Fail

## Required follow-up

- **Fixes needed:**
- **Human decision needed:**
- **Next action:**
