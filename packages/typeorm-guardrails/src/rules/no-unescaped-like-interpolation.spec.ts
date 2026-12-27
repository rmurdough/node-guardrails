import { ruleTester } from '../utils/rule-tester.js';
import rule from './no-unescaped-like-interpolation.js';

ruleTester.run('no-unescaped-like-interpolation', rule, {
  valid: [
    'const q = `SELECT * FROM t WHERE name = ${name}`;',
    {
      code: "const q = `SELECT * FROM t WHERE name LIKE '%${escapeLiteral(search)}%'`;",
      options: [{ escapeFunctions: ['escapeLiteral'] }],
    },
    {
      code: "const q = `WHERE name LIKE '%${escapeLiteral(a)}%' AND other = ${b}`;",
      options: [{ escapeFunctions: ['escapeLiteral'] }],
    },
    '"SELECT * FROM t WHERE name LIKE \'%x%\'"',
  ],
  invalid: [
    {
      code: "const q = `SELECT * FROM t WHERE name LIKE '%${search}%'`;",
      errors: [{ messageId: 'unescaped' }],
    },
    {
      code: "const q = `SELECT * FROM t WHERE name ILIKE '%${search}%'`;",
      errors: [{ messageId: 'unescaped' }],
    },
    {
      code: "const q = `SELECT * FROM t WHERE name LIKE '%${escapeSqlLikeLiteral(s)}%' AND x = '${y}'`;",
      errors: [{ messageId: 'unescaped' }, { messageId: 'unescaped' }],
    },
    {
      code: "const q = `SELECT * FROM t WHERE name LIKE '%${escapeSqlLikeLiteral(s)}%' AND x = '${y}'`;",
      options: [{ escapeFunctions: ['escapeSqlLikeLiteral'] }],
      errors: [{ messageId: 'unescaped' }],
    },
    {
      code: "const q = `WHERE name LIKE '%${a}%' AND other = ${b}`;",
      errors: [{ messageId: 'unescaped' }],
    },
  ],
});
