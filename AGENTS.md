# AGENTS.md — node-guardrails

Conventions and rules for AI agents and developers working in this repo.

---

## Repo Purpose

TypeScript monorepo (Nx) hosting the `@murdough-solutions` guardrail packages —
collections of ESLint rules and conventions published to npm:

```
packages/
  node-guardrails/    → @murdough-solutions/node-guardrails    (Node.js ESLint rules)
  angular-guardrails/ → @murdough-solutions/angular-guardrails (Angular ESLint rules)
  typeorm-guardrails/ → @murdough-solutions/typeorm-guardrails (TypeORM ESLint rules)
  nestjs-guardrails/  → @murdough-solutions/nestjs-guardrails  (NestJS ESLint rules)
  eslint-utils/       → @murdough-solutions/eslint-utils       (helpers shared by the rule packages)
```

All five packages are publishable, ESM-first, built with Vite (types via
`vite-plugin-dts`), unit-tested with Vitest, and linted with ESLint flat config.

---

## Refactoring and Tech Debt

- **Leave no incremental tech debt.** When a change replaces a pattern, migrate every caller and delete the old code in the same PR — no parallel old/new paths, compatibility shims, adapters or "migrate later" leftovers, unless the developer explicitly approves a staged rollout.
- **Delete what the change makes dead:** unused helpers, types, exports, config entries, lint exclusions, tests and docs that refer to the old design.
- **Don't duplicate plumbing.** If the same logic appears in more than one package, extract it into the package that owns it and use it everywhere. Shared rule-export helpers live in `packages/eslint-utils` (`scope:eslint-utils`), which the rule packages may depend on. The guardrail packages are otherwise deliberately scope-isolated (see **Module Boundaries**); shared _test harness_ code (`src/utils/rule-tester.ts`) is duplicated on purpose — it is test-only, couples to vitest and each package's parser setup, and never ships.
- **Keep docs, comments and AGENTS.md in step with the code in the same PR** — no stale references to removed code or old behaviour.
- **Unreleased public API can be changed or removed outright** — don't deprecate something that never shipped.
- **No `TODO`/`FIXME` without an explanation** of why it exists and what unblocks it.

---

## ESLint Rule Package Conventions

Applies to all four rule packages (`node-guardrails`, `angular-guardrails`,
`typeorm-guardrails`, `nestjs-guardrails`).

- **Layout:** one rule per file in `src/rules/`, registered in `src/index.ts`.
  Shared helpers (`createRule`, `toEslintRule(s)`) live in `src/utils/`.
- **Tests:** one RuleTester spec per rule (`src/rules/<rule>.spec.ts`), using
  `ruleTester` / `typedRuleTester` from `src/utils/rule-tester.ts`. Typed specs
  lint against `src/rules/fixtures/` — fixtures are excluded from lint and from
  the published package.
- **Every rule ships with its spec in the same change** — a rule without a
  passing spec is not done.
- **Messages are generic:** `<what's wrong>. <how to fix>.` — no references to
  any consuming repo's docs or packages.
- **Type-aware rules** declare `requiresTypeChecking: true` in `meta.docs` and
  are tested with `typedRuleTester` (project service against the fixtures
  tsconfig).
- **ESM:** this repo builds ESM with `moduleResolution: nodenext` — relative
  imports in `src/` must carry the `.js` extension.
- **Runtime dependencies stay out of the bundle:** anything a published rule
  imports at runtime (e.g. `@typescript-eslint/utils`, `typescript`) must be
  listed in `dependencies`/`peerDependencies` _and_ marked external in the
  package's `vite.config.mts`.
- **`eslint` peer dependency:** rule packages declare `eslint` as a peer
  dependency for consumers (published rule types reference
  `Rule.RuleModule`) without importing it in their own source, so
  `@nx/dependency-checks` lists it under `ignoredDependencies` with a reason.
- **Module boundaries:** `@nx/enforce-module-boundaries` (root
  `eslint.config.mjs`) keeps each rule scope self-contained —
  `scope:node-guardrails`, `scope:angular-guardrails`,
  `scope:typeorm-guardrails` and `scope:nestjs-guardrails` never import from
  each other; each may depend on `scope:eslint-utils`.

---

## Lint

The lint config is the source of truth: the root `eslint.config.mjs` plus each
project's `eslint.config.mjs`.

- **Aggressive self-validation:** this repo ships ESLint rules, so the root
  config enables every officially curated `typescript-eslint` tier
  (`strictTypeChecked` + `stylisticTypeChecked` — the cumulative union of all
  six shared tiers), plus non-tier official rules enabled explicitly
  (`explicit-function-return-type`, `naming-convention`, `prefer-readonly`,
  `promise-function-async`, `require-array-sort-compare`,
  `strict-boolean-expressions`, `switch-exhaustiveness-check`), all type-aware
  via `projectService` — every `.ts`/`.mts` file is checked against real
  types. Keep it that way; don't downgrade tiers or blanket-disable rules.
- **Rule defaults live in `meta.defaultOptions`** — the top-level
  `defaultOptions` property is deprecated and ESLint's runtime ignores it;
  only `meta.defaultOptions` is merged into `context.options`.
- **Lint fails on any warning.**
- **Fix the code rather than disabling a rule.** Do not disable
  `no-unused-vars` — prefix unused parameters with `_` or omit them.
- **Every `eslint-disable` comment needs a reason:**
  `// eslint-disable-next-line <rule> -- <reason>`. Blanket, whole-file and
  inline-config (`/* eslint rule: off */`) comments are banned.

---

## Commands

```bash
# Everything CI runs, for every project
npx nx run-many -t lint test build typecheck

# Per-package
npx nx build node-guardrails
npx nx test node-guardrails
npx nx lint node-guardrails
npx nx typecheck node-guardrails

# Formatting
npx nx format:check
```

---

## Release Strategy

- **Fixed release group** (`guardrails` in `nx.json`): all packages are always
  versioned and published together under a single tag (e.g. `v0.0.2`).
- Inter-package dependencies within the group use the `"*"` range: any
  narrower range goes stale on the next bump and `nx release` refuses to
  version (`preserveMatchingDependencyRanges`).
- Conventional commits drive version bumps (`feat:` → minor, `fix:` → patch,
  `BREAKING CHANGE:` → major); releases are automated with Nx Release on merge
  to `main` (Trusted Publishing / OIDC to npm).
- **Never use a `!` breaking-change marker (or a `BREAKING CHANGE:` footer) in a
  commit/PR title on your own initiative.** A major version bump is a decision
  for the developer/reviewer to make explicitly. If a change is breaking, say so
  plainly in the PR body and let the human decide the versioning strategy. Only
  add `!`/`BREAKING CHANGE:` when the developer explicitly instructs it.

---

## Branch Strategy

- Never commit directly to `main`
- Always work on a feature branch
- Pull requests trigger CI (lint, test, build, typecheck, format check)
- Merges to `main` trigger automated versioning + publish (`release.yml`)

---

## Pre-Work Checklist for AI Agents

1. Read this file in full before starting any work
2. Check current branch — never work on `main`
3. Follow all lint rules — do not disable them without explicit user approval
4. Every new rule ships with a RuleTester spec covering valid and invalid cases
5. Run `npx nx run-many -t lint test build typecheck` before committing
6. Follow **Refactoring and Tech Debt** — a change that replaces a pattern
   migrates every caller and deletes the old code in the same PR
