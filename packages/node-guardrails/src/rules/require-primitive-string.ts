import { createPrimitiveRule } from '../utils/create-primitive-rule.js';

export default createPrimitiveRule({
  name: 'require-primitive-string',
  wrapper: 'String',
  description: 'Require primitive strings instead of the String wrapper.',
  message:
    'Avoid using the String wrapper. Use primitive strings and template literals instead.',
});
