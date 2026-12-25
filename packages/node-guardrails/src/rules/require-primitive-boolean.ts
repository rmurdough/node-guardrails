import { createPrimitiveRule } from '../utils/create-primitive-rule.js';

export default createPrimitiveRule({
  name: 'require-primitive-boolean',
  wrapper: 'Boolean',
  description:
    'Require primitive booleans instead of the Boolean wrapper or type.',
  message:
    'Avoid using the Boolean wrapper. Use primitive booleans and explicit boolean checks instead.',
  typeMessage:
    'Avoid using the Boolean type. Use the primitive `boolean` type instead.',
});
