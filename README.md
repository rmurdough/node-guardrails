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

Releases are managed with [Nx Release](https://nx.dev/docs/features/manage-releases):

```bash
# Dry run to see what would be published
npx nx release --dry-run

# Version and tag packages
npx nx release

# Publish only specific packages
npx nx release publish --projects=@murdough-solutions/node-guardrails
```

To test publishing against a local registry, use the bundled verdaccio:

```bash
npx nx local-registry   # starts a local npm registry on port 4873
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
