import type { TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../utils/create-rule.js';

export default createRule({
  name: 'require-typed-raw-result',
  meta: {
    type: 'problem',
    docs: {
      description: 'Require a type argument on getRawOne() / getRawMany().',
    },
    messages: {
      restricted:
        'getRawOne()/getRawMany() without a type argument returns any. Add a named row interface as the type argument (e.g. getRawMany<CountRawRow>()).',
    },
    schema: [],
    defaultOptions: [],
  },
  create(context) {
    return {
      // This selector uses a regex and `:not()`, which the typed RuleListener
      // cannot map to a node type (it falls back to `RuleFunction<never>`),
      // so the parameter is annotated with the concrete node type.
      'CallExpression[callee.property.name=/^getRaw(One|Many)$/]:not([typeArguments])'(
        node: TSESTree.CallExpression,
      ): void {
        context.report({ node, messageId: 'restricted' });
      },
    };
  },
});
