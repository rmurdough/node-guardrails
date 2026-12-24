import { ruleTester } from '../utils/rule-tester.js';
import rule from './require-typed-raw-result.js';

ruleTester.run('require-typed-raw-result', rule, {
  valid: ['qb.getRawOne<Row>();', 'qb.getRawMany<Row>();', 'qb.getMany();'],
  invalid: [
    { code: 'qb.getRawOne();', errors: [{ messageId: 'restricted' }] },
    { code: 'qb.getRawMany();', errors: [{ messageId: 'restricted' }] },
  ],
});
