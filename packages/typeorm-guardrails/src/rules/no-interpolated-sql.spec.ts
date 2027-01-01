import { ruleTester, typedRuleTester } from '../utils/rule-tester.js';
import rule from './no-interpolated-sql.js';

ruleTester.run('no-interpolated-sql', rule, {
  valid: [
    // Bound parameters carry the value — nothing is interpolated.
    "qb.where('name = :name', { name })",
    // The object-literal predicate form binds its values as parameters.
    'qb.where({ name })',
    // A template inside an object-literal property is a bound predicate
    // value, not raw SQL text.
    'qb.where({ name: `x ${y}` })',
    // Join aliases are escaped by TypeORM, so a template at the alias
    // position is safe.
    'qb.leftJoin(User, `user_${alias}`, "u.id = p.userId")',
    // Select alias names are escaped too.
    'qb.select("COUNT(*)", `cnt_${i}`)',
    // Factory forms that carry no interpolation.
    "qb.leftJoin((sub) => sub.where('x = :x', { x }), 'u', 'u.id = 1')",
    // The sql tagged-template API parameterizes every expression
    // automatically — it is a tagged template, not a call argument.
    'repo.sql`SELECT * FROM t WHERE id = ${id}`',
    // returning()'s array form is metadata-resolved and escaped.
    'qb.returning([`pre${x}`])',
    // A bare function-call argument stops the walk — the template is not
    // matched even though brackets() wraps a query-builder context (the
    // common Brackets idiom with nested query-builder calls IS covered).
    'qb.where(brackets(`x = ${y}`))',
    // A spread argument carrying no template literal reports nothing.
    'qb.where(...args)',
    // String-level SQL outside a query-builder call is out of scope — the
    // rule flags interpolation where it is passed to a SQL position.
    "const q = `SELECT * FROM t WHERE name LIKE '%${search}%'`",
    // The allowedFunctions option trusts named function calls.
    {
      code: "qb.where(`name LIKE '%${escapeSqlLikeLiteral(s)}%'`)",
      options: [{ allowedFunctions: ['escapeSqlLikeLiteral'] }],
    },
    // Dot-accessed member calls match on the property name — the same
    // matching allowedConstants gives values.
    {
      code: "qb.where(`name LIKE '%${lib.escape(s)}%'`)",
      options: [{ allowedFunctions: ['escape'] }],
    },
    // The allowedConstants option trusts named interpolated constants.
    {
      code: 'qb.where(`LIMIT ${MAX_PAGE_SIZE}`)',
      options: [{ allowedConstants: ['MAX_PAGE_SIZE'] }],
    },
    // Member expressions match on their dot-accessed property name
    // (the entity-column-constant idiom, e.g. `${Entity.TableName}`).
    {
      code: 'qb.where(`LIMIT ${CONSTANTS.MAX}`)',
      options: [{ allowedConstants: ['MAX'] }],
    },
    // Each trust list covers its own expressions: a function call trusted
    // by allowedFunctions and a constant trusted by allowedConstants in the
    // same template.
    {
      code: 'qb.where(`x = ${escapeSqlLikeLiteral(s)} AND y = ${MAX}`)',
      options: [
        {
          allowedFunctions: ['escapeSqlLikeLiteral'],
          allowedConstants: ['MAX'],
        },
      ],
    },
    // An interpolation that only extends a bound-parameter name can produce
    // parameter text, never SQL value text: directly after `:` or `:...`,
    // or after identifier characters that follow one of those.
    'qb.andWhere(`name ILIKE :search${index}`)',
    'qb.where(`name ILIKE :${parameterName}`)',
    'qb.where(`name NOT IN :...${excluded}`)',
    // Without type information the rule falls back to allowedFunctions: a
    // listed function name is trusted, bare or dot-accessed.
    {
      code: 'qb.where(`id IN ${qb.getQuery()}`)',
      options: [{ allowedFunctions: ['getQuery'] }],
    },
    // A const bound to a trusted function call is tracked — the reference
    // in the template is trusted like the binding itself (no type
    // information needed: allowedFunctions decides).
    {
      code: 'const keyed = qb.getQuery(); qb.where(`NOT EXISTS ${keyed}`)',
      options: [{ allowedFunctions: ['getQuery'] }],
    },
  ],
  invalid: [
    {
      // The generalization: any interpolation into a condition, quoted or not.
      code: "qb.where(`name = '${name}'`)",
      errors: [{ messageId: 'interpolation' }],
    },
    {
      code: 'qb.where(`name = ${name}`)',
      errors: [{ messageId: 'interpolation' }],
    },
    {
      code: "qb.andWhere(`name LIKE '%${search}%'`)",
      errors: [{ messageId: 'interpolation' }],
    },
    {
      code: 'qb.select(`COUNT(${fn})`)',
      errors: [{ messageId: 'interpolation' }],
    },
    {
      // Join ON conditions are at position 2.
      code: 'qb.leftJoin(User, `u`, `u.id = ${x}`)',
      errors: [{ messageId: 'interpolation' }],
    },
    {
      code: 'qb.orderBy(`name ${dir}`)',
      errors: [{ messageId: 'interpolation' }],
    },
    {
      // returning()'s string form is raw SQL.
      code: 'qb.returning(`id, ${col}`)',
      errors: [{ messageId: 'interpolation' }],
    },
    {
      // Factory forms return raw SQL strings.
      code: 'qb.where((sub) => `name = ${x}`)',
      errors: [{ messageId: 'interpolation' }],
    },
    {
      // One report per flagged interpolation.
      code: 'qb.select(`${a}, ${b}`)',
      errors: [{ messageId: 'interpolation' }, { messageId: 'interpolation' }],
    },
    {
      // Nested templates report per template: the inner template node (as the
      // outer's flagged expression) and its own interpolation — 2 errors.
      code: 'qb.where(`outer ${`inner ${x}`}`)',
      errors: [{ messageId: 'interpolation' }, { messageId: 'interpolation' }],
    },
    {
      // Non-matched method calls are crossed: the template still sits in a
      // SQL position of the outer where() call.
      code: 'qb.where(other.fn(`x = ${y}`))',
      errors: [{ messageId: 'interpolation' }],
    },
    {
      // A spread argument at the SQL position is flagged via its element.
      code: 'qb.where(...[`a ${x}`])',
      errors: [{ messageId: 'interpolation' }],
    },
    {
      // A constant name not listed is still flagged.
      code: 'qb.where(`LIMIT ${MAX_PAGE_SIZE}`)',
      options: [{ allowedConstants: ['OTHER'] }],
      errors: [{ messageId: 'interpolation' }],
    },
    {
      // Boundary: computed access is not matched — only dot access.
      code: 'qb.where(`LIMIT ${CONSTANTS["MAX"]}`)',
      options: [{ allowedConstants: ['MAX'] }],
      errors: [{ messageId: 'interpolation' }],
    },
    {
      // Boundary: computed call access is not matched — only dot access.
      code: 'qb.where(`x = ${obj["escape"](s)}`)',
      options: [{ allowedFunctions: ['escape'] }],
      errors: [{ messageId: 'interpolation' }],
    },
    {
      // A space breaks the parameter token — the interpolation is a value,
      // not part of a parameter name.
      code: 'qb.where(`:x ${value}`)',
      errors: [{ messageId: 'interpolation' }],
    },
    {
      // Without type information and without allowedFunctions, a
      // getQuery() interpolation is still reported: the type-aware path
      // needs a TypeScript program.
      code: 'qb.where(`id IN ${qb.getQuery()}`)',
      errors: [{ messageId: 'interpolation' }],
    },
  ],
});

// Minimal QueryBuilder surface for the type-aware cases: the rule matches
// the receiver's type name, so the fixtures only need the real class names.
const declarations = `
declare class QueryBuilder {
  select(_selection: string): this;
  addSelect(_selection: string): this;
  from(_entity: unknown, _alias: string): this;
  where(_condition: string, _parameters?: object): this;
  andWhere(_condition: string, _parameters?: object): this;
  subQuery(): SelectQueryBuilder;
  getQuery(): string;
}
declare class SelectQueryBuilder extends QueryBuilder {}
declare const qb: QueryBuilder;
declare const repo: {
  createQueryBuilder(_alias: string): SelectQueryBuilder;
};
`;

function typedCode(body: string): string {
  return `${declarations}\n${body}`;
}

const filename = 'file.ts';

typedRuleTester.run('no-interpolated-sql (type-aware)', rule, {
  valid: [
    // An inline subquery: .getQuery() at the end of a query-builder chain —
    // the documented subquery pattern, trusted by default when type
    // information is available.
    {
      code: typedCode(
        "qb.where(`(${repo.createQueryBuilder('u').select('COUNT(*)').where('active = :active', { active: true }).getQuery()})`)",
      ),
      filename,
    },
    // A const bound to a subquery call, referenced later in the template.
    {
      code: typedCode(`
        const keyed = qb.subQuery().select('1').from('user', 'u').where('1 = 1').getQuery();
        qb.andWhere(\`NOT EXISTS \${keyed}\`);
      `),
      filename,
    },
    // ${builder.getQuery()} where builder is a QueryBuilder variable.
    {
      code: typedCode(`
        declare const builder: QueryBuilder;
        qb.where(\`id IN (\${builder.getQuery()})\`);
      `),
      filename,
    },
    // Compile-time constants by type (allowLiteralTypes): an enum member,
    // a const-declared table name, a local const alias, and a union of
    // literals are all static text.
    {
      code: typedCode(`
        enum Role { Admin = 'admin', User = 'user' }
        qb.where(\`role = \${Role.Admin}\`);
      `),
      options: [{ allowLiteralTypes: true }],
      filename,
    },
    {
      code: typedCode(`
        class Entity { static readonly TABLE_NAME = 'entity'; }
        qb.where(\`select * from \${Entity.TABLE_NAME}\`);
      `),
      options: [{ allowLiteralTypes: true }],
      filename,
    },
    {
      code: typedCode(`
        const alias = 'note';
        qb.where(\`name = \${alias}\`);
      `),
      options: [{ allowLiteralTypes: true }],
      filename,
    },
    {
      code: typedCode(`
        const direction: 'asc' | 'desc' = 'asc';
        qb.orderBy(\`name \${direction}\`);
      `),
      options: [{ allowLiteralTypes: true }],
      filename,
    },
  ],
  invalid: [
    {
      // .getQuery() on a receiver whose type proves it is not a query
      // builder — still reported with type information available.
      code: typedCode(`
        const notAQb = { getQuery(): string { return ''; } };
        qb.where(\`id IN \${notAQb.getQuery()}\`);
      `),
      filename,
      errors: [{ messageId: 'interpolation' }],
    },
    {
      // The type-aware path decides getQuery() when type information is
      // available: listing it in allowedFunctions does not override a
      // receiver the type proves is not a query builder.
      code: typedCode(`
        const notAQb = { getQuery(): string { return ''; } };
        qb.where(\`id IN \${notAQb.getQuery()}\`);
      `),
      options: [{ allowedFunctions: ['getQuery'] }],
      filename,
      errors: [{ messageId: 'interpolation' }],
    },
    {
      // allowLiteralTypes is opt-in: without it, an enum-member
      // interpolation is still reported (no behaviour change for existing
      // configs).
      code: typedCode(`
        enum Role { Admin = 'admin' }
        qb.where(\`role = \${Role.Admin}\`);
      `),
      filename,
      errors: [{ messageId: 'interpolation' }],
    },
    {
      // A value widened to string is not a compile-time constant — still
      // reported even with allowLiteralTypes enabled.
      code: typedCode(`
        const note: string = 'note';
        qb.where(\`name = \${note}\`);
      `),
      options: [{ allowLiteralTypes: true }],
      filename,
      errors: [{ messageId: 'interpolation' }],
    },
  ],
});
