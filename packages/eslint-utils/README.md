# @murdough-solutions/eslint-utils

Type helpers shared by the `@murdough-solutions` ESLint rule packages
(`node-guardrails` and `angular-guardrails`).

It re-types [typescript-eslint](https://typescript-eslint.io) rule modules as
plain ESLint rule modules without a type assertion:

- `AnyRuleModule` — a rules-record value type (any message ids, any options).
- `toEslintRule` / `toEslintRules` — overload-based re-typing of a single
  rule or a rules record for export from an ESLint plugin.

This package is an internal building block; install it only if you are
building your own rule package on the same conventions.
