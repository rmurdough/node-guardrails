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

### require-immutable-dates

Dates should be treated as immutable: every mutating `Date.prototype` method
is banned — `setTime`, `setMilliseconds`, `setUTCMilliseconds`, `setSeconds`,
`setUTCSeconds`, `setMinutes`, `setUTCMinutes`, `setHours`, `setUTCHours`,
`setDate`, `setUTCDate`, `setMonth`, `setUTCMonth`, `setFullYear`,
`setUTCFullYear` and the Annex B `setYear`. Build a new `Date` (or use a date
utility library) instead of mutating an existing one.

```ts
// invalid
const cutoff = new Date(start);
cutoff.setMonth(cutoff.getMonth() + 1);

// valid
const cutoff = new Date(start);
const nextMonth = new Date(
  cutoff.getFullYear(),
  cutoff.getMonth() + 1,
  cutoff.getDate(),
);
```

This rule is type-aware: only calls on receivers whose type resolves to
`Date` — or a subclass of it — are reported, so other objects that happen to
have a `setMonth` method are not flagged. If you also enable
`prefer-date-fns`, use its date-fns accessor functions instead of the `get*`
reads shown above. Like `require-dispose`, it requires type information in
your parser options (`projectService` / `project`).

### no-implicit-timezone

Ban host-timezone-dependent Date and Intl operations, so the same code does
not yield different calendar dates or wall-clock values across environments
(e.g. a UTC server versus a local machine). Reported: local-component
`new Date(year, month, ...)` construction, callable `Date()`, local `get*`
accessors (`getDate`, `getDay`, `getFullYear`, `getHours`,
`getMilliseconds`, `getMinutes`, `getMonth`, `getSeconds`), `toString()` /
`toDateString()` / `toTimeString()` formatting, `Intl.DateTimeFormat` and
`Date#toLocale*` without an explicit `timeZone` option, and offset-less
ISO-like date-time strings (`YYYY-MM-DDTHH:mm` without `Z` / `±HH:mm`)
passed to `new Date(...)` or `Date.parse(...)`.

```ts
// invalid
const local = new Date(2026, 0, 2, 9, 0);
const day = instant.getDate();
const label = instant.toLocaleString('en-US');
const parsed = new Date('2026-01-02T09:00:00');

// valid
const instant = new Date('2026-01-02T00:00:00Z');
const utcDay = instant.getUTCDate();
const label = instant.toLocaleString('en-US', { timeZone: 'UTC' });
```

`toISOString()`, `toJSON()`, `getTime()`, `getTimezoneOffset()`, the
`getUTC*` accessors and date-only `YYYY-MM-DD` strings stay allowed.
Mutating `set*` methods remain `require-immutable-dates`' domain, and string
parsing remains `prefer-date-fns`' domain — the rules stay orthogonal,
though a single call can legitimately violate two of them (an offset-less
ISO-like string violates both this rule and `prefer-date-fns`). Like the
other typed Date rules, this rule is type-aware: only receivers whose type
resolves to `Date` are flagged, and dynamic arguments (variables, spreads,
non-literal options) are outside static-analysis coverage. It requires type
information in your parser options (`projectService` / `project`).

### require-primitive-string

Require primitive strings instead of the `String` wrapper. Calling or
constructing `String(...)` / `new String(...)` is banned, and so is using the
`String` type in type positions (annotations, `as`, generics, `implements`);
use the primitive `string` type, template literals or primitive string
operations instead. Reading properties off the wrapper namespace (`String.raw`)
stays allowed.

```ts
// invalid
const s = String(value);
const boxed = new String(value);
let text: String;

// valid
const s = `${value}`;
let text: string;
```

### require-primitive-number

Require primitive numbers instead of the `Number` wrapper. Use
`parseFloat(str)` for decimal values or `parseInt(str, 10)` for integers
instead of `Number(...)` coercion, and the primitive `number` type instead of
the `Number` type in type positions (annotations, `as`, generics,
`implements`). Reading properties off the wrapper namespace
(`Number.MAX_SAFE_INTEGER`) stays allowed.

```ts
// invalid
const n = Number(input);
const boxed = new Number(input);
let count: Number;

// valid
const n = parseFloat(input);
const i = parseInt(input, 10);
let count: number;
```

### require-primitive-boolean

Require primitive booleans instead of the `Boolean` wrapper. Use explicit
boolean checks instead of `Boolean(...)` coercion, and the primitive `boolean`
type instead of the `Boolean` type in type positions (annotations, `as`,
generics, `implements`).

```ts
// invalid
const b = Boolean(value);
const boxed = new Boolean(value);
let enabled: Boolean;

// valid
const b = value !== null && value !== undefined;
let enabled: boolean;
```

These three rules are purely syntactic — no type information is required.

### prefer-date-fns

Prefer date-fns functions over parsing date strings with
`new Date(string)` / `Date.parse(string)` and over calling Date component
accessors directly. Parsing non-ISO date strings is implementation-dependent —
only ISO 8601 is guaranteed — and silently yields Invalid Date for other
formats, so use `parseISO()` or `parse()` with an explicit format instead.
Component accessors (`getFullYear`, `getMonth`, …) invite 0-based-month and
local/UTC mistakes, so date-fns's accessor functions are preferred.

```ts
// invalid
const cutoff = new Date(input);
const month = cutoff.getMonth();

// valid
import { parseISO, getMonth } from 'date-fns';
const cutoff = parseISO(input);
const month = getMonth(cutoff);
```

This rule is type-aware: only calls on receivers whose type resolves to
`Date` — or a subclass of it — are reported, and string parsing is only
flagged for string-like arguments, so other objects that happen to have a
`getMonth` method are not flagged. Mutating `set*` methods remain
`require-immutable-dates`' domain. Like `require-dispose`, it requires type
information in your parser options (`projectService` / `project`).

### require-number-is-nan

Require the non-coercing `Number.isNaN()` / `Number.isFinite()` checks
instead of the global `isNaN()` / `isFinite()`, which coerce their argument —
`isNaN('foo')` is `true` and `isNaN(null)` is `false` — while
`Number.isNaN()` / `Number.isFinite()` accept numbers only. This rule is
auto-fixable.

```ts
// invalid
if (!isNaN(input)) {
  run(input);
}

// valid
if (!Number.isNaN(input)) {
  run(input);
}
```

### no-double-bang

Disallow the double-bang (`!!value`) operator for boolean coercion. The
double-bang hides which check is actually being made — write the explicit
boolean comparison you mean (`value !== undefined`, `value.length > 0`, …)
instead. This rule is not auto-fixable: the right explicit check depends on
the value's type and intent. It is purely syntactic — no type information is
required.

```ts
// invalid
const enabled = !!value;
if (!!value) {
  run();
}

// valid
const enabled = value !== undefined;
if (value !== undefined) {
  run();
}
```
