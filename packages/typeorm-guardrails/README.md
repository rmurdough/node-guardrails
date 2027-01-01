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
      'typeorm-guardrails/no-interpolated-sql': 'error',
      'typeorm-guardrails/require-order-for-pagination': 'error',
      'typeorm-guardrails/require-typed-raw-result': 'error',
      'typeorm-guardrails/require-where-for-mutations': 'error',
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

### no-interpolated-sql

Disallows string interpolation in TypeORM queries. The query builder
passes SQL strings through verbatim — interpolating a value directly into
a condition, selection, ordering, join condition, or `RETURNING` list is
an injection vector. Use a bound parameter, or wrap the value in a
function named in the rule's `allowedFunctions` option, or
interpolate a constant named in the rule's `allowedConstants` option.

```ts
// invalid
const q = qb.where(`name LIKE '%${search}%'`);
const q = qb.where(`name = ${name}`);

// valid
const q = qb.where('name = :name', { name });
const q = qb.where(`name LIKE '%${escapeSqlLikeLiteral(search)}%'`);
const q = qb.where(`${UserColumns.email} = :email`, { email }); // with allowedConstants: ['email']
```

The rule matches on the query-builder method name and the argument position
that carries SQL: `where` / `andWhere` / `orWhere` / `having` / `andHaving` /
`orHaving`, `select` / `addSelect`, `groupBy`, `orderBy` / `addOrderBy` and
`returning` take SQL at argument 0; `innerJoin` / `leftJoin` take the ON
condition at argument 2. Positions TypeORM binds (`:params`, object-literal
predicates, `setParameter`), validates (order directions), or escapes (join
and select aliases, `returning` column arrays) are never flagged, and the
`sql` tagged-template API (recent TypeORM versions) — which parameterizes
every expression automatically — is not a call argument and is never
flagged.

Interpolations that build a bound parameter's name are never flagged: an
interpolation directly after `:` or `:...`, or after identifier characters
that follow one of those, can only extend the parameter name — the
resulting text is never SQL value text. A space (or any other break) ends
the token.

```ts
// valid — the interpolation only builds the parameter name
qb.andWhere(`name ILIKE :search${index}`, { [`search${index}`]: value });
qb.where(`name ILIKE :${parameterName}`);

// invalid — a space breaks the token; the interpolation is a value
qb.where(`:x ${value}`);
```

Subqueries built with the query builder are safe, and this check is **on by
default when the file is linted with type information** (a TypeScript
program) — no option needed. The rule accepts a `.getQuery()` call whose
receiver's type resolves to TypeORM's `QueryBuilder` / `SelectQueryBuilder`:
inline, bound to a `const` and referenced later in the template (const-only
tracking, like `no-find-by-index`), or called on a builder variable.

```ts
// valid — with type information available
query.andWhere((qb) => {
  const keyed = qb
    .subQuery()
    .select('1')
    .from(User, 'u')
    .where('u.active = true')
    .getQuery();
  return `NOT EXISTS ${keyed}`;
});

qb.where(`(${repo.createQueryBuilder('u').select('COUNT(*)').getQuery()})`);
```

Without type information — or for a receiver typed `any` / `unknown` — the
rule falls back to the `allowedFunctions` option: list `getQuery` to trust
those interpolations. A `.getQuery()` on a receiver whose type proves it is
not a query builder is still reported.

With `allowLiteralTypes: true` and type information, an interpolated
expression is also safe when its type is a compile-time constant: a string
or number literal, a union of literals, or an enum member. The option is
off by default, so existing configs keep their current behaviour.

```ts
// valid — with allowLiteralTypes: true and type information
qb.where(`role = ${Role.Admin}`); // enum member
qb.where(`select * from ${Entity.TABLE_NAME}`); // TABLE_NAME declared const
qb.where(`name = ${alias}`); // const alias = 'note'

// invalid — a value widened to string is not a compile-time constant
qb.where(`name = ${note}`); // const note: string = 'note'
```

Limitations: SQL built in a variable and passed to a query-builder method
later is not flagged at its definition site; computed member access with a
string-literal property (`qb["where"](...)`) is not matched, while the
identifier form (`qb[where](...)`) is; templates returned directly from a
bare function-call argument — e.g.,
``qb.where(brackets(qb => `x = ${y}`))`` — are not matched, while
callbacks containing query-builder method calls are; templates inside
object-literal arguments are treated as bound predicate values; trusted
functions and trusted constants match bare identifiers and dot-accessed
property names (`${Entity.TableName}`, `lib.escape(s)`) — computed access
like `${CONSTANTS["MAX"]}` or `obj["fn"](s)` is not matched; a column list
built by
transforming an array — e.g.
``CONCAT(${fields.map((f) => `${f}`).join(", '|', ")})`` interpolated into
a condition — is still reported; the type-aware `.getQuery()` check matches
the receiver's type by name, so a same-named class in the consuming code
is also accepted.

#### Options

- `allowedFunctions` (`string[]`, default `[]`): names of functions whose
  call result is safe to interpolate (a SQL LIKE-escaping helper or any
  other function your codebase vouches for). Matched as bare calls
  (`escapeSqlLikeLiteral(s)`) and dot-accessed member calls
  (`lib.escape(s)`, matched on the property name); computed access like
  `obj["fn"](s)` is not matched. With type information, `getQuery()` is
  decided by the receiver's type instead — the list is the fallback for
  receivers the type cannot judge. Nothing is trusted by default. This
  package exports [`escapeSqlLikeLiteral`](#escapesqllikeiteral) — see
  [Utils](#utils).
- `allowedConstants` (`string[]`, default `[]`): names of interpolated
  constants considered safe (e.g. a sort direction held in a module
  constant, or an entity column constant like `TableName`). Matched as
  a bare identifier (`${MAX_PAGE_SIZE}`) or a dot-accessed property name
  (`${Entity.TableName}`); computed access like `${CONSTANTS["MAX"]}` is
  not matched. Matching is by name only — the rule does not verify what
  an identifier or receiver refers to.
- `allowLiteralTypes` (`boolean`, default `false`): treat interpolated
  expressions whose type is a string or number literal, a union of
  literals, or an enum member as safe. Requires type information — it has
  no effect without it, and off by default so existing configs keep their
  current behaviour.

### require-where-for-mutations

Require a `where()` condition on TypeORM QueryBuilder mutations. A
`delete()` / `update()` / `softDelete()` / `restore()` chain with no where
condition mutates every row — a mass-data incident waiting to happen. The
rule matches zero-argument builder mutation calls whose fluent chain
contains a query-builder marker (`createQueryBuilder`, `execute`, `from`,
or `set`) but no `where` / `andWhere` / `orWhere`; Repository criteria
methods (`repo.delete(id)`, `repo.update(id, partial)`) and `Map`/`Set`
`.delete(key)` always take arguments, so they are never flagged.

```ts
// invalid
await repo.createQueryBuilder().delete().from(User).execute();

// valid
await repo
  .createQueryBuilder()
  .delete()
  .from(User)
  .where('id = :id', { id })
  .execute();
```

Limitations: conditions applied to the builder in a separate statement
before the chain (`qb.where('...'); qb.delete().execute();`) are not
tracked; a chain carrying no marker at all (a detached `qb.delete()` with
no `from()`, `execute()`, `set()`, or `createQueryBuilder` in the same
chain) is not flagged; computed member access (`qb["delete"]()`) is not
matched; `upsert()` and `insert()` are out of scope — they are not
mass-mutation vectors.

### require-order-for-pagination

Require an `order` clause on paginated `find()` / `findAndCount()`
queries. With `skip` / `take` but no `order`, row order is
non-deterministic, so pages can repeat or skip rows. The rule inspects
every object-literal argument of a `find()` / `findAndCount()` member
call (options may be the second argument, e.g.
`manager.find(Entity, options)`) and flags one that has a top-level
`skip` or `take` key but no top-level `order` key.

```ts
// invalid
const [users, total] = await repo.findAndCount({ skip, take });

// valid
const [users, total] = await repo.findAndCount({
  skip,
  take,
  order: { id: 'ASC' },
});
```

Limitations: the rule is syntactic — options objects built in a variable
or passed spread-only (`find({ ...opts })`, where `skip` / `take` live
inside `opts`) are not inspected, an `order` key counts as present even
when its value is `undefined`, computed member access (`repo["find"](...)`)
is not matched, and `findOne` / `count` / `findBy` are not triggers
(single-row or non-paginated).

## Utils

Runtime helpers published alongside the rules — import them from
`@murdough-solutions/typeorm-guardrails/utils`.

### escapeSqlLikeLiteral

Doubles the single quotes in a value so it can be interpolated safely into
a raw SQL `LIKE` / `ILIKE` literal — the escape function
`no-interpolated-sql` trusts when it is listed in the rule's
`allowedFunctions` option.

```ts
import { escapeSqlLikeLiteral } from '@murdough-solutions/typeorm-guardrails/utils';

// valid — escaped interpolation, with the rule configured to trust it
const q = `SELECT * FROM t WHERE name LIKE '%${escapeSqlLikeLiteral(search)}%'`;

// valid — bound parameters need no escaping
const q = `SELECT * FROM t WHERE name ILIKE :search`;
```

Only use it for values interpolated directly into raw SQL text. Values bound
as TypeORM named parameters are handled by the driver and must not be
escaped — doubling their quotes would corrupt the match, because a bound
value is never parsed as SQL. Note that only single quotes are escaped: LIKE
wildcards (`%`, `_`) are not, since escaping them requires an `ESCAPE` clause
and changes match semantics.

```js
// eslint.config.mjs — trust the exported helper by name
import { rules } from '@murdough-solutions/typeorm-guardrails';

export default [
  {
    plugins: {
      'typeorm-guardrails': { rules },
    },
    rules: {
      'typeorm-guardrails/no-interpolated-sql': [
        'error',
        { allowedFunctions: ['escapeSqlLikeLiteral'] },
      ],
    },
  },
];
```
