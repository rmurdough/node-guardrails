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

### require-primitive-string

Require primitive strings instead of the `String` wrapper. Calling or
constructing `String(...)` / `new String(...)` is banned; use template
literals or primitive string operations instead. Reading properties off the
wrapper namespace (`String.raw`) stays allowed.

```ts
// invalid
const s = String(value);
const boxed = new String(value);

// valid
const s = `${value}`;
```

### require-primitive-number

Require primitive numbers instead of the `Number` wrapper. Use
`parseFloat(str)` for decimal values or `parseInt(str, 10)` for integers
instead of `Number(...)` coercion. Reading properties off the wrapper
namespace (`Number.MAX_SAFE_INTEGER`) stays allowed.

```ts
// invalid
const n = Number(input);
const boxed = new Number(input);

// valid
const n = parseFloat(input);
const i = parseInt(input, 10);
```

### require-primitive-boolean

Require primitive booleans instead of the `Boolean` wrapper. Use explicit
boolean checks instead of `Boolean(...)` coercion.

```ts
// invalid
const b = Boolean(value);
const boxed = new Boolean(value);

// valid
const b = value !== null && value !== undefined;
```

These three rules are purely syntactic — no type information is required.

## Building

Run `nx build node-guardrails` to build the library.

## Running unit tests

Run `nx test node-guardrails` to execute the unit tests via [Vitest](https://vitest.dev/).
