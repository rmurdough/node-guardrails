import { ruleTester } from '../utils/rule-tester.js';
import rule from './require-primitive-number.js';

ruleTester.run('require-primitive-number', rule, {
  valid: [
    'const n = parseFloat(input);',
    'const i = parseInt(input, 10);',
    'const max = Number.MAX_SAFE_INTEGER;',
    // A name the file declares shadows the wrapper global.
    'function Number(value) { return value; } const n = Number(1);',
  ],
  invalid: [
    {
      code: 'const n = Number(input);',
      errors: [{ messageId: 'usePrimitive' }],
    },
    {
      code: 'const boxed = new Number(input);',
      errors: [{ messageId: 'usePrimitive' }],
    },
    {
      code: 'const n = Number();',
      errors: [{ messageId: 'usePrimitive' }],
    },
    {
      code: 'log(Number(input));',
      errors: [{ messageId: 'usePrimitive' }],
    },
    {
      code: 'const n = flag ? Number(a) : new Number(b);',
      errors: [{ messageId: 'usePrimitive' }, { messageId: 'usePrimitive' }],
    },
  ],
});
