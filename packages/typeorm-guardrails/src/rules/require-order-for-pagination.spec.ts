import { ruleTester } from '../utils/rule-tester.js';
import rule from './require-order-for-pagination.js';

ruleTester.run('require-order-for-pagination', rule, {
  valid: [
    // Non-paginated finds.
    'function f() { repo.find({ where: { a } }); }',
    'function f() { repo.findBy({ a }); }',
    'function f() { repo.findOne({ where: { a } }); }',
    'function f() { repo.count({ where: { a } }); }',
    // Predicate form — no options object at all.
    'function f() { repo.find((u) => u.id === 1); }',
    // Pagination with an order clause present.
    'function f() { repo.find({ skip: 1, take: 10, order: { id: "ASC" } }); }',
    'function f() { repo.findAndCount({ skip: 2, take: 5, order: [{ id: "DESC" }] }); }',
    // Nested skip/take is not top-level pagination.
    'function f() { repo.find({ select: { nested: { skip: 1 } } }); }',
    // Spread-only options — no visible skip/take keys.
    'function f() { repo.find({ ...defaults }); }',
    // An order key counts as present even when its value is undefined.
    'function f() { repo.find({ skip: 1, take: 10, order: undefined }); }',
    // Bare-identifier find() is not a member call.
    'function f() { find({ skip: 1, take: 10 }); }',
    // Computed member access is not matched.
    'function f() { repo["find"]({ skip: 1, take: 10 }); }',
  ],
  invalid: [
    {
      code: 'function f() { repo.find({ skip: 1, take: 10 }); }',
      errors: [{ messageId: 'unorderedPagination' }],
    },
    {
      // take alone is non-deterministic across pages.
      code: 'function f() { repo.find({ take: 10 }); }',
      errors: [{ messageId: 'unorderedPagination' }],
    },
    {
      code: 'function f() { repo.findAndCount({ skip: 2 }); }',
      errors: [{ messageId: 'unorderedPagination' }],
    },
    {
      // String-literal keys count.
      code: "function f() { repo.find({ 'skip': 1, take: 2 }); }",
      errors: [{ messageId: 'unorderedPagination' }],
    },
    {
      // Options as the second argument (manager-style finders).
      code: 'function f() { manager.find(User, { skip: 1, take: 10 }); }',
      errors: [{ messageId: 'unorderedPagination' }],
    },
    {
      // Relation finders are matched by name.
      code: 'function f() { user.posts.find({ skip: 0, take: 10 }); }',
      errors: [{ messageId: 'unorderedPagination' }],
    },
    {
      // A SpreadElement sibling does not hide the pagination keys.
      code: 'function f() { repo.find({ skip: 1, take: 10, ...extra }); }',
      errors: [{ messageId: 'unorderedPagination' }],
    },
  ],
});
