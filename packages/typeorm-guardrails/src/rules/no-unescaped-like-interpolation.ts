import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../utils/create-rule.js';

interface RuleOptions {
  escapeFunctions?: string[];
}

const likePattern = /\bI?LIKE\b/i;

const defaultEscapeFunctions: string[] = [];

function isEscapeCall(
  expression: TSESTree.Expression,
  escapeFunctions: readonly string[],
): boolean {
  return (
    expression.type === AST_NODE_TYPES.CallExpression &&
    expression.callee.type === AST_NODE_TYPES.Identifier &&
    escapeFunctions.includes(expression.callee.name)
  );
}

export default createRule<[RuleOptions], 'unescaped'>({
  name: 'no-unescaped-like-interpolation',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow unescaped interpolation inside quoted SQL LIKE / ILIKE literals.',
    },
    messages: {
      unescaped:
        "Unescaped value interpolated into a quoted SQL LIKE/ILIKE literal. Use a bound parameter (e.g. ILIKE :search with query parameters), or wrap the value in an escaping function listed in the rule's escapeFunctions option.",
    },
    schema: [
      {
        type: 'object',
        properties: {
          escapeFunctions: {
            type: 'array',
            items: { type: 'string' },
            description:
              'Names of functions whose call result is safe to interpolate. Defaults to [].',
          },
        },
        additionalProperties: false,
      },
    ],
  },
  defaultOptions: [{ escapeFunctions: [] }],
  create(context, [options]) {
    const escapeFunctions = options.escapeFunctions ?? defaultEscapeFunctions;
    return {
      TemplateLiteral(node): void {
        if (
          !node.quasis.some((quasi) =>
            likePattern.test(quasi.value.cooked ?? ''),
          )
        ) {
          return;
        }
        let preceding = '';
        node.expressions.forEach((expression, index) => {
          preceding += node.quasis[index]?.value.cooked ?? '';
          const quoteCount = preceding.split("'").length - 1;
          if (
            quoteCount % 2 === 1 &&
            !isEscapeCall(expression, escapeFunctions)
          ) {
            context.report({ node: expression, messageId: 'unescaped' });
          }
        });
      },
    };
  },
});
