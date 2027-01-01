# Node Guardrails

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A public TypeScript monorepo powered by [Nx](https://nx.dev), publishing the
`@murdough-solutions` guardrail packages — open-source collections of ESLint
rules and conventions for Node.js, Angular, TypeORM and NestJS projects,
available on npm.

## 📦 Packages

| Package                                                                 | Tag                        | Description                                    |
| ----------------------------------------------------------------------- | -------------------------- | ---------------------------------------------- |
| [`@murdough-solutions/node-guardrails`](packages/node-guardrails)       | `scope:node-guardrails`    | ESLint rules and guardrails for Node.js        |
| [`@murdough-solutions/angular-guardrails`](packages/angular-guardrails) | `scope:angular-guardrails` | ESLint rules and guardrails for Angular        |
| [`@murdough-solutions/typeorm-guardrails`](packages/typeorm-guardrails) | `scope:typeorm-guardrails` | ESLint rules and guardrails for TypeORM        |
| [`@murdough-solutions/nestjs-guardrails`](packages/nestjs-guardrails)   | `scope:nestjs-guardrails`  | ESLint rules and guardrails for NestJS         |
| [`@murdough-solutions/eslint-utils`](packages/eslint-utils)             | `scope:eslint-utils`       | Shared rule helpers used by the packages above |

All packages are publishable, ESM-first, built with Vite (types via
`vite-plugin-dts`), unit-tested with Vitest, and linted with ESLint.

## 🚀 Getting Started

Install the package for your stack, then register its rules as an ESLint
plugin in your flat config:

```bash
npm install -D @murdough-solutions/node-guardrails
```

```js
// eslint.config.mjs
import { rules } from '@murdough-solutions/node-guardrails';

export default [
  {
    plugins: {
      'node-guardrails': { rules },
    },
    rules: {
      'node-guardrails/require-dispose': 'error',
    },
  },
];
```

Every rule package exports the same `rules` object — swap the package and the
rule-name prefix to use a different stack. Rules marked _type-aware_ below
additionally require TypeScript type information in your parser options
(`projectService` or `project`), and Angular template rules require
[`@angular-eslint/template-parser`](https://github.com/angular-eslint/angular-eslint).

## 📋 Rules by Package

### [`@murdough-solutions/node-guardrails`](https://www.npmjs.com/package/@murdough-solutions/node-guardrails)

ESLint rules for Node.js and TypeScript codebases: explicit resource
disposal, immutable dates and primitive-first typing.

| Rule                        | What it checks                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `require-dispose`           | _Type-aware._ Objects implementing `Symbol.dispose` / `Symbol.asyncDispose` must be disposed — declared with `using` / `await using`, or via an explicit `[Symbol.dispose]()` / `[Symbol.asyncDispose]()` call (e.g. in an `afterAll` hook or `finally`).                                                                                                                                                                                                          |
| `require-immutable-dates`   | _Type-aware._ Bans every mutating `Date` method (`setMonth`, `setFullYear`, `setTime`, `setUTC*`, …) on `Date`-typed receivers — create a new `Date` instead of mutating an existing one. Non-`Date` objects with the same method names are not flagged.                                                                                                                                                                                                           |
| `no-implicit-timezone`      | _Type-aware._ Bans host-timezone-dependent Date/Intl operations — local-component `new Date(year, month, …)` construction, callable `Date()`, local `get*` accessors, `toString`/`toDateString`/`toTimeString` formatting, and `Intl.DateTimeFormat`/`toLocale*` without an explicit `timeZone`, plus offset-less ISO-like date-time strings — use `Date.UTC` / `getUTC*` / explicit timezones instead. Mutating setters remain `require-immutable-dates`' domain. |
| `require-primitive-string`  | Bans the `String` wrapper (`String(...)`, `new String(...)`) and the `String` type in type positions — use template literals and `string` instead (`String.raw` stays allowed).                                                                                                                                                                                                                                                                                    |
| `require-primitive-number`  | Bans the `Number` wrapper and the `Number` type — use `parseFloat` / `parseInt(str, 10)` and `number` instead (`Number.MAX_SAFE_INTEGER` stays allowed).                                                                                                                                                                                                                                                                                                           |
| `require-primitive-boolean` | Bans the `Boolean` wrapper and the `Boolean` type — use explicit boolean checks and `boolean` instead.                                                                                                                                                                                                                                                                                                                                                             |
| `prefer-date-fns`           | _Type-aware._ Bans `new Date(string)` / `Date.parse(string)` (non-ISO parsing is implementation-dependent) and direct Date component-accessor calls (`getFullYear`, `getMonth`, …) — use date-fns `parseISO` / `parse` and its accessor functions instead.                                                                                                                                                                                                         |
| `require-number-is-nan`     | Bans the coercing global `isNaN()` / `isFinite()` — they coerce their argument (`isNaN('foo')` is `true`, `isNaN(null)` is `false`); use `Number.isNaN()` / `Number.isFinite()`. Auto-fixable.                                                                                                                                                                                                                                                                     |
| `no-double-bang`            | Disallows the double-bang (`!!value`) operator for boolean coercion — write the explicit boolean check you mean (`value !== undefined`, `value.length > 0`, …) instead.                                                                                                                                                                                                                                                                                            |

### [`@murdough-solutions/angular-guardrails`](https://www.npmjs.com/package/@murdough-solutions/angular-guardrails)

Template- and component-based Angular rules: forms correctness and RxJS
lifecycle hygiene.

| Rule                                        | What it checks                                                                                                                                                                                                                                  |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `no-nested-form`                            | Disallows a `<form>` nested inside another `<form>`, directly or through a child component that renders one. Configurable via `componentRoots` for walking `@Component` declarations.                                                           |
| `no-subscribe-in-constructor-or-ng-on-init` | Disallows `subscribe()` calls in a component constructor or `ngOnInit` — bind observables in the template with the `\| async` pipe instead.                                                                                                     |
| `require-form-for-form-group`               | Requires the `formGroup` / `formArray` directives to be placed on a `<form>` element.                                                                                                                                                           |
| `no-template-driven-forms`                  | Disallows template-driven forms — `ngForm` and `ngModelGroup` are always reported, and `ngModel` bindings are reported unless the element is listed in `allowedElements` (interop exceptions such as custom `ControlValueAccessor` components). |
| `no-bypass-security-trust`                  | Disallows `DomSanitizer.bypassSecurityTrust*()` calls — they disable Angular's built-in sanitization (XSS vector); bind plain values and let Angular sanitize.                                                                                  |
| `require-subscribe-teardown`                | Requires every `subscribe()` call to have a teardown — a teardown operator in the pipe, or a stored `Subscription` unsubscribed in `ngOnDestroy` / `DestroyRef.onDestroy`.                                                                      |
| `require-readonly-component-property`       | Requires the `readonly` modifier on non-function properties of `@Component` classes, so component properties hold stable references; mutable state belongs in signals or a service. Auto-fixable.                                               |

### [`@murdough-solutions/typeorm-guardrails`](https://www.npmjs.com/package/@murdough-solutions/typeorm-guardrails)

TypeORM query-API rules that keep queries scoped and ordered, and result
handling explicit and typed.

| Rule                           | What it checks                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `no-find-by-index`             | Disallows indexing the result of `findBy()` (`[0]`, `.at(0)`, array destructuring) — use `findOneBy()` instead.                                                                                                                                                                                                                                                          |
| `require-typed-raw-result`     | Requires a type argument on `getRawOne()` / `getRawMany()` so raw query results stay typed.                                                                                                                                                                                                                                                                              |
| `no-interpolated-sql`          | Disallows string interpolation in TypeORM queries (`where`, `select`, join conditions, `returning`, …) — use bound parameters, a function named in `allowedFunctions` (bare or dot-accessed calls), or a constant named in `allowedConstants`; QueryBuilder subqueries via `.getQuery()` and compile-time-constant types are trusted when type information is available. |
| `require-order-for-pagination` | Requires an `order` clause when `find()` / `findAndCount()` options paginate with `skip` / `take` — without one, row order is non-deterministic and pages can repeat or skip rows.                                                                                                                                                                                       |
| `require-where-for-mutations`  | Requires a `where()` condition on zero-argument QueryBuilder `delete()` / `update()` / `softDelete()` / `restore()` chains — an unfiltered builder mutation would affect every row.                                                                                                                                                                                      |

### [`@murdough-solutions/nestjs-guardrails`](https://www.npmjs.com/package/@murdough-solutions/nestjs-guardrails)

NestJS rules for dependency injection, typed controller inputs, and keeping
database access in the service layer.

| Rule                              | What it checks                                                                                                                                                                                              |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `no-repository-in-controller`     | Disallows injecting a TypeORM repository into a `@Controller()` class via `@InjectRepository()` — database access belongs in an `@Injectable()` service, not the controller.                                |
| `require-inject-decorator`        | Requires an explicit injection decorator on every constructor parameter of an `@Injectable()` class — type-only resolution fails at runtime for interfaces or ambiguous tokens. Auto-fixable.               |
| `require-typed-controller-params` | Requires a concrete type annotation on parameters decorated with `@Body()` / `@Query()` / `@Param()` — `any`, `unknown` or bare-bag types (`Record<string, unknown>`, `object`) defeat the validation pipe. |

### `@murdough-solutions/eslint-utils`

No rules — the shared building block the rule packages are built on: it
re-types [typescript-eslint](https://typescript-eslint.io) rule modules as
plain ESLint rule modules (`toEslintRule` / `toEslintRules`). Install it only
if you are building your own rule package on the same conventions.

## 🛠️ Development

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
