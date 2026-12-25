import { createPrimitiveRule } from '../utils/create-primitive-rule.js';

export default createPrimitiveRule({
  name: 'require-primitive-number',
  wrapper: 'Number',
  description:
    'Require primitive numbers instead of the Number wrapper or type.',
  message:
    'Avoid using the Number wrapper. Use parseFloat(str) for decimal values or parseInt(str, 10) for integers instead.',
  typeMessage:
    'Avoid using the Number type. Use the primitive `number` type instead.',
});
