# Node Guardrails

A TypeScript monorepo powered by [Nx](https://nx.dev), hosting the
`@murdough-solutions` guardrail packages — collections of ESLint rules and
conventions.

## 📦 Packages

| Package                                                                 | Tag                        | Description                             |
| ----------------------------------------------------------------------- | -------------------------- | --------------------------------------- |
| [`@murdough-solutions/node-guardrails`](packages/node-guardrails)       | `scope:node-guardrails`    | ESLint rules and guardrails for Node.js |
| [`@murdough-solutions/angular-guardrails`](packages/angular-guardrails) | `scope:angular-guardrails` | ESLint rules and guardrails for Angular |

Both packages are publishable, ESM-first, built with Vite (types via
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

| Scope                      | Can Import From            |
| -------------------------- | -------------------------- |
| `scope:node-guardrails`    | `scope:node-guardrails`    |
| `scope:angular-guardrails` | `scope:angular-guardrails` |

The ESLint configuration enforces these boundaries, preventing accidental
cross-package coupling.

## 📤 Releasing

Releases are managed with [Nx Release](https://nx.dev/docs/features/manage-releases)
and published to npm via [Trusted Publishing](https://docs.npmjs.com/trusted-publishers)
(OIDC — no `NPM_TOKEN` or other long-lived secret anywhere).

Both packages share a **fixed release group**, so they are always versioned and
published together under a single tag (e.g. `v0.0.2`).

### One-time npm setup

1. Create the `@murdough-solutions` organization on
   [npmjs.com/org/create](https://www.npmjs.com/org/create).
2. For **each** package (`@murdough-solutions/node-guardrails` and
   `@murdough-solutions/angular-guardrails`), open the package page on npm →
   **Settings → Trusted Publisher → GitHub Actions** and configure:

   | Field             | Value             |
   | ----------------- | ----------------- |
   | Organization/user | `rmurdough`       |
   | Repository        | `node-guardrails` |
   | Workflow filename | `release.yml`     |
   | Environment       | _(leave empty)_   |

   > ⚠️ A trusted-publisher configuration expires if the first publish does not
   > happen within **2 days** of creating it — complete the first release
   > promptly. (The package pages/settings only become available after the
   > first publish, so if npm does not yet accept the configuration, do step 3
   > first and configure the trusted publisher right after.)

### Cutting a release

```bash
# 1. Preview what would be released
npx nx release --dry-run

# 2. Version the packages, commit, and create the tag (no publish)
npx nx release --skip-publish

# 3. Push the commit and the tag — CI takes it from here
git push && git push --tags
```

The [`Release` workflow](.github/workflows/release.yml) triggers on `v*.*.*`
tags, runs the full check suite, builds, and publishes both packages to npm
with provenance. The registry-existence check tolerates unpublished packages,
so the very first release works without any extra flags.

### Testing publishes locally

To smoke-test the publish flow against a local registry instead of npm:

```bash
npx nx local-registry   # starts a local npm registry (verdaccio) on port 4873
npx nx release publish --registry=http://localhost:4873 --dry-run
```

## 📁 Project Structure

```
├── packages/
│   ├── node-guardrails/    [scope:node-guardrails]    - Node.js guardrails (publishable)
│   └── angular-guardrails/ [scope:angular-guardrails] - Angular guardrails (publishable)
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
