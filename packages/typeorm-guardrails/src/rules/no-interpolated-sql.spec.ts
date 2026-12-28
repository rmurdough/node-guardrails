import { ruleTester } from '../utils/rule-tester.js';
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
    // The escapeFunctions option trusts named escape calls.
    {
      code: "qb.where(`name LIKE '%${escapeSqlLikeLiteral(s)}%'`)",
      options: [{ escapeFunctions: ['escapeSqlLikeLiteral'] }],
    },
  ],
  invalid: [
    {
      // The generalization: any interpolation into a condition, quoted or not.
      code: "qb.where(`name = '${name}'`)",
      errors: [{ messageId: 'unescaped' }],
    },
    {
      code: 'qb.where(`name = ${name}`)',
      errors: [{ messageId: 'unescaped' }],
    },
    {
      code: "qb.andWhere(`name LIKE '%${search}%'`)",
      errors: [{ messageId: 'unescaped' }],
    },
    {
      code: 'qb.select(`COUNT(${fn})`)',
      errors: [{ messageId: 'unescaped' }],
    },
    {
      // Join ON conditions are at position 2.
      code: 'qb.leftJoin(User, `u`, `u.id = ${x}`)',
      errors: [{ messageId: 'unescaped' }],
    },
    {
      code: 'qb.orderBy(`name ${dir}`)',
      errors: [{ messageId: 'unescaped' }],
    },
    {
      // returning()'s string form is raw SQL.
      code: 'qb.returning(`id, ${col}`)',
      errors: [{ messageId: 'unescaped' }],
    },
    {
      // Factory forms return raw SQL strings.
      code: 'qb.where((sub) => `name = ${x}`)',
      errors: [{ messageId: 'unescaped' }],
    },
    {
      // One report per unescaped interpolation.
      code: 'qb.select(`${a}, ${b}`)',
      errors: [{ messageId: 'unescaped' }, { messageId: 'unescaped' }],
    },
    {
      // Nested templates report per template: the inner template node (as the
      // outer's unescaped expression) and its own interpolation — 2 errors.
      code: 'qb.where(`outer ${`inner ${x}`}`)',
      errors: [{ messageId: 'unescaped' }, { messageId: 'unescaped' }],
    },
    {
      // Non-matched method calls are crossed: the template still sits in a
      // SQL position of the outer where() call.
      code: 'qb.where(other.fn(`x = ${y}`))',
      errors: [{ messageId: 'unescaped' }],
    },
    {
      // A spread argument at the SQL position is flagged via its element.
      code: 'qb.where(...[`a ${x}`])',
      errors: [{ messageId: 'unescaped' }],
    },
  ],
});
