# Tools App

A **pnpm monorepo** of three Next.js applications providing free developer tools, financial calculators, and unit converters. Built with Next.js 15, TypeScript, and Turborepo.

## Apps

| App                            | Status                                     | Description                                                                       | Port |
| ------------------------------ | ------------------------------------------ | --------------------------------------------------------------------------------- | ---- |
| **[Codemata](apps/codemata/)** | ✅ **[Live](https://codemata.benmvp.com)** | Code formatters, minifiers, validators, encoders, generators & viewers (23 tools) | 3001 |
| **Moni**                       | 🔨 In Development                          | Financial calculators (Phase 0 scaffold + simple interest)                        | 3002 |
| **Convertly**                  | 🚧 Planned                                 | Unit converters                                                                   | 3003 |

👉 **See [apps/codemata/README.md](apps/codemata/README.md) for detailed documentation**

## Quick Start

```bash
# Install dependencies
pnpm install

# Run all apps (or cd apps/codemata && pnpm dev)
pnpm dev
```

## Formatting

Run `pnpm format` to format code and Markdown, or `pnpm format:check` to check formatting without modifying files. Markdown formatting preserves frontmatter and fenced code examples.

## Deployments

Vercel deploys each app from its own project. Changes that only touch `.md` files skip the deployment, while GitHub Actions still runs. Each app's `vercel.json` runs [scripts/vercel-ignore-build.mjs](scripts/vercel-ignore-build.mjs), which compares:

- **Preview:** the whole branch with where it left `main`. A docs-only PR stacked on a PR with app changes still builds, and so does a branch whose last preview has app changes it has since reverted.
- **Production:** `main` with the last successful production deployment.

Separately, Vercel's **Skip deployment** setting (under **Root Directory**) should be on for each project so that a change to one app doesn't deploy the other. It relies on every `package.json` in the workspace, including the root one, having a unique `name`.

If the script's comparison fails, the app builds. The script needs **Enable access to System Environment Variables** turned on in each Vercel project.

To force a skipped deployment, select **Redeploy** in Vercel and clear **Use project's Ignore Build Step**. If an app starts using Markdown as content, update the script so those files trigger a build.

## Documentation

- **[Codemata README](apps/codemata/README.md)** - Complete guide (setup, architecture, deployment, testing)
- **[SPEC.md](SPEC.md)** - Project specification & architecture decisions
- **[TODO.md](TODO.md)** - Feature roadmap

## Living Docs Index

Master links only. Authority rule: Current State documents are canonical for what exists now. Architecture Contracts documents define implementation rules. Roadmap documents are planning context. Legacy specs are historical reference.

### Codemata

- **Current State (canonical):** [apps/codemata/specs/current-state.md](apps/codemata/specs/current-state.md)
- **Architecture Contracts (canonical):** [apps/codemata/specs/architecture-contracts.md](apps/codemata/specs/architecture-contracts.md)
- **Roadmap:** [apps/codemata/specs/roadmap.md](apps/codemata/specs/roadmap.md)
- **Legacy Spec (non-canonical):** [apps/codemata/specs/codemata-spec.md](apps/codemata/specs/codemata-spec.md)

### Moni

- **Current State (canonical):** [apps/moni/specs/current-state.md](apps/moni/specs/current-state.md)
- **Architecture Contracts (canonical):** [apps/moni/specs/architecture-contracts.md](apps/moni/specs/architecture-contracts.md)
- **Roadmap:** [apps/moni/specs/roadmap.md](apps/moni/specs/roadmap.md)
- **Legacy Spec (non-canonical):** [apps/moni/specs/moni-spec.md](apps/moni/specs/moni-spec.md)

### Convertly

- **Current State (canonical):** [apps/convertly/specs/current-state.md](apps/convertly/specs/current-state.md)
- **Architecture Contracts (canonical):** [apps/convertly/specs/architecture-contracts.md](apps/convertly/specs/architecture-contracts.md)
- **Roadmap:** [apps/convertly/specs/roadmap.md](apps/convertly/specs/roadmap.md)
- **Legacy Spec (non-canonical):** [apps/convertly/specs/convertly-spec.md](apps/convertly/specs/convertly-spec.md)

## License

© 2025 Ben Ilegbodu. All rights reserved.
