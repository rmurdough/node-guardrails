import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import { createRule } from '../utils/create-rule.js';

type MessageId = 'doubleBang';

export default createRule<[], MessageId>({
  name: 'no-double-bang',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow the double-bang (!!x) operator for boolean coercion; write the explicit boolean check instead.',
    },
    messages: {
      doubleBang:
        'Avoid using the double-bang (!!) operator for boolean coercion. Use type explicit boolean checks instead.',
    },
    schema: [],
    defaultOptions: [],
  },
  create(context) {
    return {
      UnaryExpression(node): void {
        // Every `!` applied to another `!` is reported, and the report covers
        // the whole outer expression — so `!!!x` yields two reports (the outer
        // and the middle bang), while the innermost bang is not flagged.
        if (
          node.operator !== '!' ||
          node.argument.type !== AST_NODE_TYPES.UnaryExpression ||
          node.argument.operator !== '!'
        ) {
          return;
        }
        context.report({ node, messageId: 'doubleBang' });
      },
    };
  },
});
