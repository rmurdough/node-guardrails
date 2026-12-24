# @murdough-solutions/node-guardrails

ESLint rules and guardrails for Node.js projects.

## Usage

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

## Rules

### require-dispose

Require objects implementing `Symbol.dispose` / `Symbol.asyncDispose` to be
disposed. Disposable objects must be declared with `using` / `await using`,
or have their `[Symbol.dispose]()` / `[Symbol.asyncDispose]()` method called
(e.g. in an `afterAll` hook or a `finally` block).

```ts
// invalid
const connection = new Connection();
connection.query('SELECT 1');

// valid
await using connection = new Connection();
connection.query('SELECT 1');
```

This rule is type-aware: it resolves each `new` expression's type through the
program, so your parser options must enable type information
(`projectService` / `project`, per the
[typescript-eslint docs](https://typescript-eslint.io/linting/typed-linting/)).

## Building

Run `nx build node-guardrails` to build the library.

## Running unit tests

Run `nx test node-guardrails` to execute the unit tests via [Vitest](https://vitest.dev/).
