import { ruleTester } from '../utils/rule-tester.js';
import rule from './require-where-for-mutations.js';

ruleTester.run('require-where-for-mutations', rule, {
  valid: [
    // Repository criteria methods always take arguments — never a builder.
    'function f() { repo.delete(id); }',
    'function f() { repo.update(id, { a: 1 }); }',
    'function f() { repo.softDelete(id); }',
    'function f() { repo.restore(id); }',
    // Map/Set delete with a key — never a builder.
    'function f() { map.delete(k); }',
    'function f() { headers.delete("x"); }',
    // Builder mutations scoped by a where-family condition.
    'function f() { repo.createQueryBuilder().delete().from(User).where("id = :id", { id }).execute(); }',
    'function f() { repo.createQueryBuilder().update().set({ a: 1 }).where("id = :id", { id }).execute(); }',
    'function f() { qb.delete().andWhere("x = 1").execute(); }',
    'function f() { qb.delete().where({ id: 1 }).execute(); }',
    'function f() { qb.softDelete().from(User).orWhere("x = 1").execute(); }',
    'function f() { qb.update().set({ a: 1 }).orWhere("x = 1").execute(); }',
    // 0-arg delete() with no QueryBuilder marker in the chain — not a
    // builder mutation (e.g. Firebase refs, custom services).
    'function f() { ref.delete(); }',
    'function f() { service.delete(); }',
    'function f() { collection.delete().catch(onError); }',
    // Computed member access is not matched.
    'function f() { qb["delete"]().from(User).execute(); }',
  ],
  invalid: [
    {
      code: 'function f() { repo.createQueryBuilder().delete().from(User).execute(); }',
      errors: [{ messageId: 'unfilteredMutation', data: { method: 'delete' } }],
    },
    {
      code: 'function f() { repo.createQueryBuilder().update().set({ a: 1 }).execute(); }',
      errors: [{ messageId: 'unfilteredMutation', data: { method: 'update' } }],
    },
    {
      // execute() is the marker; qb itself is a detached variable.
      code: 'function f() { qb.delete().execute(); }',
      errors: [{ messageId: 'unfilteredMutation', data: { method: 'delete' } }],
    },
    {
      code: 'function f() { dataSource.createQueryBuilder().softDelete().from(User).execute(); }',
      errors: [
        { messageId: 'unfilteredMutation', data: { method: 'softDelete' } },
      ],
    },
    {
      code: 'function f() { qb.restore().execute(); }',
      errors: [
        { messageId: 'unfilteredMutation', data: { method: 'restore' } },
      ],
    },
    {
      // from() alone is a marker — no execute() needed.
      code: 'function f() { repo.createQueryBuilder().update().set({ a: 1 }).from(User); }',
      errors: [{ messageId: 'unfilteredMutation', data: { method: 'update' } }],
    },
    {
      // The inner where() lives inside a set() argument, not in the chain.
      code: 'function f() { qb.update().set({ x: arr.map((v) => other.where(v)) }).execute(); }',
      errors: [{ messageId: 'unfilteredMutation', data: { method: 'update' } }],
    },
    {
      // Conditions applied in a separate statement are not tracked.
      code: 'function f() { qb.where("x = 1"); qb.delete().execute(); }',
      errors: [{ messageId: 'unfilteredMutation', data: { method: 'delete' } }],
    },
  ],
});
