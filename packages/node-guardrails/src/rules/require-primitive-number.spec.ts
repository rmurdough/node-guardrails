import { ruleTester } from '../utils/rule-tester.js';
import rule from './require-primitive-number.js';

ruleTester.run('require-primitive-number', rule, {
  valid: [
    'const n = parseFloat(input);',
    'const i = parseInt(input, 10);',
    'const max = Number.MAX_SAFE_INTEGER;',
    // A name the file declares shadows the wrapper global.
    'function Number(value) { return value; } const n = Number(1);',
    // Primitive type annotations.
    'let n: number = parseFloat(input);',
    'function f(a: number, b: number): number { return a + b; }',
    // File-local type declarations shadow the wrapper type.
    'type Number = number; let x: Number;',
    'interface Number { valueOf(): number } let x: Number;',
    'import type { Number } from "shadow"; let x: Number;',
    'function f<Number>(x: Number): Number { return x; }',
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
    {
      code: 'let n: Number;',
      errors: [{ messageId: 'usePrimitiveType' }],
    },
    {
      code: 'function f(a: Number): void {}',
      errors: [{ messageId: 'usePrimitiveType' }],
    },
    {
      code: 'type X = Number | undefined;',
      errors: [{ messageId: 'usePrimitiveType' }],
    },
    {
      code: 'const x = value as Number;',
      errors: [{ messageId: 'usePrimitiveType' }],
    },
    {
      code: 'const arr: Array<Number> = [];',
      errors: [{ messageId: 'usePrimitiveType' }],
    },
    {
      code: 'class Box implements Number {}',
      errors: [{ messageId: 'usePrimitiveType' }],
    },
    {
      code: 'interface Foo extends Number {}',
      errors: [{ messageId: 'usePrimitiveType' }],
    },
    {
      code: 'let a: Number; let b: Number;',
      errors: [
        { messageId: 'usePrimitiveType' },
        { messageId: 'usePrimitiveType' },
      ],
    },
  ],
});
