# Node Guardrails

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A TypeScript monorepo powered by [Nx](https://nx.dev), hosting the
`@murdough-solutions` guardrail packages — collections of ESLint rules and
conventions.

## 📦 Packages

| Package                                                                 | Tag                        | Description                             |
| ----------------------------------------------------------------------- | -------------------------- | --------------------------------------- |
| [`@murdough-solutions/node-guardrails`](packages/node-guardrails)       | `scope:node-guardrails`    | ESLint rules and guardrails for Node.js |
| [`@murdough-solutions/angular-guardrails`](packages/angular-guardrails) | `scope:angular-guardrails` | ESLint rules and guardrails for Angular |
| [`@murdough-solutions/typeorm-guardrails`](packages/typeorm-guardrails) | `scope:typeorm-guardrails` | ESLint rules and guardrails for TypeORM |
| [`@murdough-solutions/nestjs-guardrails`](packages/nestjs-guardrails)   | `scope:nestjs-guardrails`  | ESLint rules and guardrails for NestJS  |

All packages are publishable, ESM-first, built with Vite (types via
`vite-plugin-dts`), unit-tested with Vitest, and linted with ESLint.

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Work on a single package
npx nx build node-guardrails        # build one package
npx nx test angular-guardrails      # run its tests
npx nx lint node-guardrails         # lint it
npx nx typecheck angular-guardrails # type-check it

# Or everything, for every project (what CI runs)
npx nx run-many -t lint test build typecheck
```

## 🧩 How In-Repo Imports Work

Each package's `package.json` exports map a `@murdough-solutions/source`
custom condition to the TypeScript source:

```json
"exports": {
  ".": {
    "@murdough-solutions/source": "./src/index.ts",
    "types": "./dist/index.d.ts",
    "import": "./dist/index.js",
    "default": "./dist/index.js"
  }
}
```

`tsconfig.base.json` enables that condition via `customConditions`, so
TypeScript and Vitest resolve sibling-package imports straight to source —
no build step needed during development. Published consumers resolve to
`dist/` instead.

## 🏷️ Module Boundaries

`@nx/enforce-module-boundaries` (configured in the root `eslint.config.mjs`)
keeps each scope self-contained:

| Scope                      | Can Import From                                  |
| -------------------------- | ------------------------------------------------ |
| `scope:node-guardrails`    | `scope:node-guardrails`, `scope:eslint-utils`    |
| `scope:angular-guardrails` | `scope:angular-guardrails`, `scope:eslint-utils` |
| `scope:typeorm-guardrails` | `scope:typeorm-guardrails`, `scope:eslint-utils` |
| `scope:nestjs-guardrails`  | `scope:nestjs-guardrails`, `scope:eslint-utils`  |

The ESLint configuration enforces these boundaries, preventing accidental
cross-package coupling.

## 📤 Releasing

Releases are fully automated with [Nx Release](https://nx.dev/docs/features/manage-releases):
every push to `main` is analyzed for [conventional commits](https://www.conventionalcommits.org),
and when the commits warrant a new version, the
[`Release` workflow](.github/workflows/release.yml) versions every package,
creates the `v{version}` tag and a GitHub Release, and publishes every package
to npm via [Trusted Publishing](https://docs.npmjs.com/trusted-publishers)
(OIDC — no `NPM_TOKEN` or other long-lived secret anywhere; provenance
attestations are generated automatically).

All packages share a **fixed release group** (`guardrails` in `nx.json`), so
they are always versioned and published together under a single tag
(e.g. `v0.0.2`).

### How versions are decided

`nx release` derives the bump from the commit messages since the last release
tag:

| Commit                 | Bump  |
| ---------------------- | ----- |
| `fix: ...`             | patch |
| `feat: ...`            | minor |
| `BREAKING CHANGE: ...` | major |

Merges without bump-worthy commits (docs, chore, …) produce no release — the
workflow completes as a no-op. Note that while versions are below `1.0.0` nx
applies conservative bumps: a lone `feat:` against `0.0.1` produced `0.0.2`
(the last digit), not `0.1.0`.

### One-time npm setup

The trusted-publisher configuration lives on each package's settings page on
npmjs.com, which only exists **after the package has been published at least
once** — so the first publish is bootstrapped with a token:

1. Create the `@murdough-solutions` organization on
   [npmjs.com/org/create](https://www.npmjs.com/org/create).
2. Bootstrap the first publish (one time, from your machine — publish at the
   on-disk version `0.0.1`; the first automated release will be `0.0.2`):

   ```bash
   # Authenticate with a granular access token that can publish to the org
   # (npmjs.com → Settings → Access Tokens), or use `npm login`.
   npm login
   npx nx run-many -t build
   npm publish -w @murdough-solutions/eslint-utils
   npm publish -w @murdough-solutions/node-guardrails
   npm publish -w @murdough-solutions/angular-guardrails
   npm publish -w @murdough-solutions/typeorm-guardrails
   npm publish -w @murdough-solutions/nestjs-guardrails
   ```

3. For **each** package, open its npm settings → **Trusted Publisher →
   GitHub Actions** and configure:

   | Field             | Value             |
   | ----------------- | ----------------- |
   | Organization/user | `rmurdough`       |
   | Repository        | `node-guardrails` |
   | Workflow filename | `release.yml`     |
   | Environment       | _(leave empty)_   |

   > ⚠️ A trusted-publisher configuration expires if the first publish through
   > it does not happen within **2 days** of creating it — merge a `feat:`/`fix:`
   > commit to `main` promptly after configuring.

4. Optional hardening once the first automated release succeeds: in each
   package's **Settings → Publishing access**, enable "Require two-factor
   authentication and disallow tokens". Trusted publishing keeps working — it
   uses OIDC, not tokens.

> The workflow filename is referenced by the trusted-publisher config — if you
> rename `.github/workflows/release.yml`, update every package on npmjs.com.

### Day to day

Just merge to `main`. The workflow runs the full check suite
(lint/test/build/typecheck), versions, tags, creates the GitHub Release, and
publishes to npm. Watch progress in the **Actions** tab, the result in the
**Releases** tab and on npm.

To preview what a release would do (no side effects):

```bash
npx nx release --dry-run
```

### Testing publishes locally

To smoke-test the publish flow against a local registry instead of npm:

```bash
npx nx local-registry   # starts a local npm registry (verdaccio) on port 4873

# Dry-run (no registry auth needed):
npx nx release publish --registry=http://localhost:4873 --dry-run

# Real publish: npm requires credentials for any non-npmjs registry —
# register once with verdaccio (it accepts any username/password):
npm adduser --registry=http://localhost:4873
npx nx release publish --registry=http://localhost:4873
```

## 📁 Project Structure

```
├── packages/
│   ├── node-guardrails/    [scope:node-guardrails]    - Node.js guardrails (publishable)
│   ├── angular-guardrails/ [scope:angular-guardrails] - Angular guardrails (publishable)
│   ├── typeorm-guardrails/ [scope:typeorm-guardrails] - TypeORM guardrails (publishable)
│   ├── nestjs-guardrails/  [scope:nestjs-guardrails]  - NestJS guardrails (publishable)
│   └── eslint-utils/       [scope:eslint-utils]       - Shared rule helpers (publishable)
├── nx.json             - Nx configuration
├── tsconfig.base.json  - Shared TypeScript settings (incl. customConditions)
├── tsconfig.json       - Root project references
└── eslint.config.mjs   - ESLint with module boundary rules
```

## 📚 Useful Commands

```bash
npx nx graph          # Interactive dependency graph
npx nx release        # Manage versions and publishing
npx nx format:check   # Verify formatting (also run in CI)
```
