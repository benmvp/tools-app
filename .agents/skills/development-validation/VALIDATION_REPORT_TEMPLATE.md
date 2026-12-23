# Development Validation Report

Start every posted report with exactly one outcome marker:
`<!-- agent:development-validation-pass sha=<head-sha> -->`,
`<!-- agent:development-validation-fail round=N -->`, or
`<!-- agent:development-validation-blocked -->`. Circuit-breaker escalations
use `<!-- agent:development-validation-circuit-breaker -->` instead of an
outcome marker.

Use this template for pass, fail, or blocked review comments on the PR.

## Decision

- **Status:** Pass / Fail / Blocked
- **Criteria verdict:**

## Summary

- **What the implementation gets right:**
- **What remains unresolved:**
- **Relevant issue or PR links:**

## Criteria review

- **Spec fidelity:** Pass / Fail
- **Deviation transparency:** Pass / Fail
- **Spec file integrity:** Pass / Fail
- **Test strategy fulfillment:** Pass / Fail
- **Documentation currency:** Pass / Fail
- **Repo health:** Pass / Fail

## Required follow-up

- **Fixes needed:**
- **Human decision needed:**
- **Next action:**
