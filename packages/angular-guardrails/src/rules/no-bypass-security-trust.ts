import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../utils/create-rule.js';

type MessageId = 'bypass';

const BYPASS_PATTERN = /^bypassSecurityTrust/;

function bypassMethodName(node: TSESTree.CallExpression): string | undefined {
  const callee = node.callee;
  // Deliberate limitation: computed access like sanitizer['bypassSecurityTrustHtml'](...) is not flagged.
  if (
    callee.type !== AST_NODE_TYPES.MemberExpression ||
    callee.computed ||
    callee.property.type !== AST_NODE_TYPES.Identifier
  ) {
    return undefined;
  }
  return BYPASS_PATTERN.test(callee.property.name)
    ? callee.property.name
    : undefined;
}

export default createRule<[], MessageId>({
  name: 'no-bypass-security-trust',
  meta: {
    type: 'problem',
    docs: {
      description:
        "Disallow DomSanitizer.bypassSecurityTrust*() calls — they disable Angular's built-in sanitization.",
    },
    messages: {
      bypass:
        "Do not call {{name}}() — it disables Angular's built-in sanitization and can introduce XSS. Bind the plain value (e.g. to [innerHTML]) and let Angular sanitize it.",
    },
    schema: [],
    defaultOptions: [],
  },
  create(context) {
    return {
      CallExpression(node): void {
        const name = bypassMethodName(node);
        if (name === undefined) {
          return;
        }
        context.report({
          node,
          messageId: 'bypass',
          data: { name },
        });
      },
    };
  },
});
