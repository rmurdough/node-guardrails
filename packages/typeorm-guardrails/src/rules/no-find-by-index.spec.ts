import { ruleTester } from '../utils/rule-tester.js';
import rule from './no-find-by-index.js';

ruleTester.run('no-find-by-index', rule, {
  valid: [
    'async function f() { await repo.findOneBy({ a }); }',
    'async function f() { const rows = await repo.findBy({ a }); expect(rows).toHaveLength(2); }',
    'async function f() { let rows = await repo.findBy({ a }); rows = other; expect(rows[0].x).toBe(1); }',
    'async function f() { const rows = await repo.findBy({ a }); rows.at(1); }',
    'async function f() { const [...rows] = await repo.findBy({ a }); }',
    'async function f() { const [] = await repo.findBy({ a }); }',
    'async function f() { const [, second] = await repo.findBy({ a }); }',
  ],
  invalid: [
    {
      code: 'async function f() { (await repo.findBy({ a }))[0]; }',
      errors: [{ messageId: 'findByIndex' }],
    },
    {
      code: 'async function f() { const rows = await repo.findBy({ a }); expect(rows[0].x).toBe(1); }',
      errors: [{ messageId: 'findByIndex' }],
    },
    {
      code: 'async function f() { const [first] = await repo.findBy({ a }); }',
      errors: [{ messageId: 'findByIndex' }],
    },
    {
      code: 'async function f() { const rows = await repo.findBy({ a }); expect(rows.at(0)?.x).toBe(1); }',
      errors: [{ messageId: 'findByIndex' }],
    },
    {
      code: 'async function f() { (await repo.findBy({ a })).at(0); }',
      errors: [{ messageId: 'findByIndex' }],
    },
  ],
});
