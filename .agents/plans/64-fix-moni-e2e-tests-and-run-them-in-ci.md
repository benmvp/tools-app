## Context

- **Issue:** [#64 - Fix Moni E2E tests and run them in CI](https://github.com/benmvp/tools-app/issues/64)
- **Problem statement:** Moni's desktop Playwright suite is not run in CI. Current local runs include stale Codemata-specific expectations and at least one calculator input selector that no longer matches current Moni UI.
- **Desired outcome:** Repair the Moni desktop E2E suite so it validates current Moni behavior, then build and run that suite in CI against a production Moni build with useful failure artifacts.
- **Why now:** Moni regression coverage is currently absent from the CI gate, and local desktop failures were discovered during #44. Mobile coverage is explicitly separate work.

## Scope

- **In scope:**
  - Run the Moni production build and desktop Firefox Playwright suite, then classify and repair every failure. Do not skip or delete coverage to make the suite pass.
  - Update stale selectors and expectations in `apps/moni/tests/e2e/`, including navigation, keyboard, command-menu, accessibility, SEO, and calculator coverage where behavior is incorrect.
  - Preserve desktop-only Firefox coverage and keep mobile-only suites excluded from the new CI gate.
  - Build Moni for production testing in CI and download or reuse the build for a dependent Moni desktop E2E job.
  - Install Playwright browsers for Moni CI and upload the Playwright HTML report on failure.
- **Out of scope:**
  - Rebuilding the iPhone 13/mobile Playwright suite or adding new mobile coverage, as called out in #64.
  - Fixing unrelated application behavior unless it is required to make a valid existing test reflect the intended Moni product behavior.
  - Expanding the issue into #65's test-waiver workflow or changing development-validation behavior.
- **Deferred follow-ups:** Moni mobile coverage and any unrelated product defects discovered outside the existing desktop suite remain separate issues. Other content copied from Codemata in the Moni docs, including CI claims unrelated to E2E, is also out of scope.

## Constraints

- **Area ownership:** `moni`
- **Technical constraints:**
  - Moni's production test build is `pnpm build:test` in `apps/moni/package.json`.
  - Moni's production server runs on port `3334` with `pnpm start`, and Playwright uses `apps/moni/playwright.config.ts`.
  - The desktop CI target is the existing `firefox-desktop` project.
  - CI changes belong in `.github/workflows/ci.yml` and must run only after successful builds and quality checks.
- **Dependency constraints:** Internal dependencies are the existing Moni build, Playwright configuration, test files, and root CI workflow. No external service or secret is required.
- **Merge order:** [PR #57](https://github.com/benmvp/tools-app/pull/57) is open and changes `apps/moni/playwright.config.ts`, `apps/moni/README.md`, `apps/moni/TESTING.md`, and `apps/moni/specs/current-state.md`, and deletes `apps/moni/tests/e2e/mobile.spec.ts`. Merge it first, then bring this branch up to date with `origin/main` before Phase 1. If it is still open, run only `--project=firefox-desktop`, leave the mobile files alone, and expect to resolve conflicts in those files.
- **Human decisions required:** No external scope decision is identified. Any failure that cannot be classified from the test and current product behavior should be reported rather than silently waived.

## Codebase touchpoints

- **Relevant files:**
  - `apps/moni/package.json`
  - `apps/moni/playwright.config.ts`
  - `apps/moni/tests/e2e/*.spec.ts`
  - `.github/workflows/ci.yml`
  - `apps/moni/specs/current-state.md`
  - `apps/moni/TESTING.md`
  - `apps/moni/README.md`
- **Relevant routes or modules:**
  - Moni calculator routes and the shared navigation/command-menu components exercised by the Playwright suite.
- **Known integration points:**
  - `build:test` creates the production `.next` artifact.
  - Playwright's `webServer` starts `pnpm start` on port `3334`.
  - The existing CI build job uploads `.next` for Codemata only; Moni needs an additive build artifact and dependent E2E job.

## Implementation plan

1. **Phase 1: Baseline and classify**
   - Run `pnpm build:test` and `pnpm test:e2e --project=firefox-desktop --trace on` from `apps/moni`. The flag is needed because the config's `retries: 0` with `trace: "on-first-retry"` records no traces.
   - Capture all failing test titles, stacks, and traces/screenshots.
   - Classify each failure as a stale selector/expectation, environment/configuration issue, or product regression.
   - Done when every failure has an attributable category and an implementation target.
2. **Phase 2: Repair desktop tests**
   - Replace stale Codemata-oriented expectations and selectors with assertions against current Moni tools, routes, calculator inputs, command-menu results, and keyboard behavior.
   - Preserve representative navigation, keyboard, command-menu, accessibility, SEO, and calculator coverage.
   - Where a valid existing test exposes a product defect, make the smallest application fix. If it needs more than that, stop and ask on the issue.
   - Done when the `firefox-desktop` project passes against the production build.
3. **Phase 3: Add Moni CI coverage**
   - Add a Moni production build step to the CI build stage and upload `apps/moni/.next` as `moni-build`, with `include-hidden-files: true`.
   - Add a dependent Moni desktop E2E job that downloads the artifact, installs Firefox/Playwright dependencies, runs `pnpm test:e2e --project=firefox-desktop`, and uploads `apps/moni/playwright-report/` on failure as `moni-playwright-report`. The Codemata job already uses `playwright-report`, and artifact names must be unique in a run.
   - Keep mobile coverage out of the CI command.
   - Done when a workflow-equivalent local run completes and the CI YAML has a deterministic build-to-E2E dependency.
4. **Phase 4: Verification and handoff**
   - Run targeted Moni unit/type/lint/format checks plus the production build and full desktop suite.
   - Validate that CI workflow syntax and artifact paths reference existing files/directories.
   - Make the documentation updates listed below.
   - Done when all in-scope desktop tests pass, CI artifacts are configured correctly, and the listed documents match the implementation.

## Verification plan

- **Automated checks:**
  - `pnpm build:test` in `apps/moni`
  - `pnpm test:e2e --project=firefox-desktop` in `apps/moni`
  - `pnpm lint`, `pnpm type-check`, and relevant unit tests in `apps/moni`
  - CI workflow-equivalent build and E2E commands in the local environment
- **Manual checks:**
  - Inspect representative Playwright failures to distinguish stale tests from product regressions.
  - Confirm the CI artifact is written under `apps/moni/playwright-report/` and the report contains the failed desktop run.
- **Success signal:** The Moni `firefox-desktop` project passes against the production server, and CI builds Moni and runs the same desktop project without relying on mobile coverage.

## Knowledge-base and documentation update

- **Docs or knowledge updates required:**
  - `apps/moni/specs/current-state.md`: under **Testing and Quality Reality**, record that the Moni desktop E2E suite runs in CI; add `.github/workflows/ci.yml` and `apps/moni/playwright.config.ts` as evidence links; update **Last Updated**.
  - `apps/moni/TESTING.md`: in **Continuous Integration**, add the Moni build and desktop E2E job, port `3334` (set by the `build:test` script, alongside Codemata's `3333`), and the `moni-build` and `moni-playwright-report` artifacts. Correct the port and directory in the **E2E Tests** section where they describe Codemata's values as Moni's.
  - `apps/moni/README.md`: yes, it needs edits. Correct the E2E port and test counts under **E2E & Accessibility Testing**, and describe the Moni E2E job under **Continuous Integration**.
  - `apps/moni/specs/architecture-contracts.md`: no change; it makes no CI or E2E claims.
- **Owner / task:** The implementer makes these updates in Phase 4.
- **Required follow-up via `/living-docs-contract`:** Yes. Run it during implementation for the `current-state.md` update.

## Risks and assumptions

- **Risks or unknowns:**
  - Some failures may reveal real Moni product regressions rather than stale tests.
  - The original local run may have environment-specific failures that do not reproduce in CI.
  - Artifact naming and Next.js build restoration must preserve the Moni server's ability to start.
- **Assumptions:**
  - Desktop Firefox is the intended CI project, matching the existing Playwright configuration.
  - `pnpm build:test` and `pnpm start` are sufficient for deterministic CI execution.
  - Mobile suites may remain in the repository but are not part of this desktop CI gate.

## Open questions

1. No scope-changing open question is required at this stage. The implementer should classify the existing suite failures through baseline execution and report any product regression that needs separate triage.

## Ready-for-development checklist

- [x] brief fidelity confirmed
- [x] codebase verification complete
- [x] implementation phases defined
- [x] verification strategy defined
- [x] docs/knowledge updates called out
- [x] scope boundary explicit
