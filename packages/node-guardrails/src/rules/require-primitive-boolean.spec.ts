import { ruleTester } from '../utils/rule-tester.js';
import rule from './require-primitive-boolean.js';

ruleTester.run('require-primitive-boolean', rule, {
  valid: [
    'const b = value !== null && value !== undefined;',
    'const b = value === true;',
    // A name the file declares shadows the wrapper global.
    'function Boolean(value) { return value; } const b = Boolean(1);',
  ],
  invalid: [
    {
      code: 'const b = Boolean(value);',
      errors: [{ messageId: 'usePrimitive' }],
    },
    {
      code: 'const boxed = new Boolean(value);',
      errors: [{ messageId: 'usePrimitive' }],
    },
    {
      code: 'const b = Boolean();',
      errors: [{ messageId: 'usePrimitive' }],
    },
    {
      code: 'log(Boolean(value));',
      errors: [{ messageId: 'usePrimitive' }],
    },
    {
      code: 'const b = flag ? Boolean(a) : new Boolean(c);',
      errors: [{ messageId: 'usePrimitive' }, { messageId: 'usePrimitive' }],
    },
  ],
});
