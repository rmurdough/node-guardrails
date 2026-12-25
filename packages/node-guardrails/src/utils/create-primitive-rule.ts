import { AST_NODE_TYPES, ASTUtils } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';
import { createRule } from './create-rule.js';

interface PrimitiveRuleOptions {
  readonly name: string;
  readonly description: string;
  readonly message: string;
  /** The banned wrapper global (`String`, `Number` or `Boolean`). */
  readonly wrapper: string;
}

// Shared implementation of the require-primitive-* rules. Each one bans
// calling or constructing a wrapper global (`String(...)`, `new Number(...)`,
// ...) so values stay primitives instead of being coerced through or boxed by
// the wrapper object. Reading properties off the wrapper namespace
// (`String.raw`, `Number.MAX_SAFE_INTEGER`) is not a coercion and stays
// allowed.
export function createPrimitiveRule(options: PrimitiveRuleOptions) {
  return createRule({
    name: options.name,
    meta: {
      type: 'problem',
      docs: {
        description: options.description,
      },
      messages: {
        usePrimitive: options.message,
      },
      schema: [],
    },
    defaultOptions: [],
    create(context) {
      function checkCallee(
        node: TSESTree.CallExpression | TSESTree.NewExpression,
      ): void {
        const callee = node.callee;
        if (
          callee.type !== AST_NODE_TYPES.Identifier ||
          callee.name !== options.wrapper
        ) {
          return;
        }
        // A name the file declares itself shadows the wrapper global, so
        // only references that resolve to a global the file does not declare
        // are the built-in wrapper.
        const variable = ASTUtils.findVariable(
          context.sourceCode.getScope(callee),
          callee,
        );
        if (variable !== null && variable.defs.length > 0) {
          return;
        }
        context.report({ node: callee, messageId: 'usePrimitive' });
      }

      return {
        CallExpression: checkCallee,
        NewExpression: checkCallee,
      };
    },
  });
}
