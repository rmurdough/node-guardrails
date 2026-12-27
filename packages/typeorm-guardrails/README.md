# @murdough-solutions/typeorm-guardrails

ESLint rules and guardrails for [TypeORM](https://typeorm.io) projects.

## Usage

```js
// eslint.config.mjs
import { rules } from '@murdough-solutions/typeorm-guardrails';

export default [
  {
    plugins: {
      'typeorm-guardrails': { rules },
    },
    rules: {
      'typeorm-guardrails/no-find-by-index': 'error',
      'typeorm-guardrails/require-typed-raw-result': 'error',
    },
  },
];
```

## Rules

### no-find-by-index

Disallow indexing the result of `findBy()` (`[0]`, `.at(0)` or array
destructuring) instead of using `findOneBy()`. Indexing a `findBy()` result
hides the fact that the query may match multiple rows.

```ts
// invalid
const user = (await repo.findBy({ id }))[0];

// valid
const user = await repo.findOneBy({ id });
```

The rule also tracks `const` bindings assigned from `await repo.findBy(...)`,
so indexing the variable at any later reference is flagged. Reassigned `let`
bindings are not tracked, since they may no longer hold the `findBy()` result.

### require-typed-raw-result

Require a type argument on `getRawOne()` / `getRawMany()`. Without one, the
raw result is typed as `any`.

```ts
// invalid
const row = await qb.getRawOne();

// valid
interface CountRawRow {
  count: string;
}
const row = await qb.getRawOne<CountRawRow>();
```

### no-unescaped-like-interpolation

Interpolating an unescaped value into a quoted SQL `LIKE` / `ILIKE` literal
is an injection vector. The rule tracks single-quote parity across the
template's quasis and flags any interpolation inside a quoted literal that
is not wrapped in an escape function named in the rule's `escapeFunctions`
option. Prefer a bound parameter, as in the valid example below.

```ts
// invalid
const q = `SELECT * FROM t WHERE name LIKE '%${search}%'`;

// valid
const q = `SELECT * FROM t WHERE name ILIKE :search`;
```

#### Options

- `escapeFunctions` (`string[]`, default `[]`): names of functions whose call
  result is safe to interpolate (e.g. a SQL LIKE-escaping helper). Nothing is
  trusted by default.

## Building

Run `nx build typeorm-guardrails` to build the library.

## Running unit tests

Run `nx test typeorm-guardrails` to execute the unit tests via [Vitest](https://vitest.dev/).
