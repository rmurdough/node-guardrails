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
    // The allowedFunctions option trusts named function calls.
    {
      code: "qb.where(`name LIKE '%${escapeSqlLikeLiteral(s)}%'`)",
      options: [{ allowedFunctions: ['escapeSqlLikeLiteral'] }],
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
  ],
});
