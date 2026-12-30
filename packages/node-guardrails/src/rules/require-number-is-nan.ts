import { AST_NODE_TYPES, ASTUtils, TSESLint } from '@typescript-eslint/utils';
import { createRule } from '../utils/create-rule.js';

type MessageId = 'coercingCheck';

const COERCING_GLOBALS = new Set(['isNaN', 'isFinite']);

export default createRule<[], MessageId>({
  name: 'require-number-is-nan',
  meta: {
    type: 'problem',
    fixable: 'code',
    docs: {
      description:
        'Require the non-coercing Number.isNaN() / Number.isFinite() checks instead of the global isNaN() / isFinite(), which coerce their argument.',
    },
    messages: {
      coercingCheck:
        '{{name}}() coerces its argument, so it gives misleading results for non-numbers. Use Number.{{name}}() to check numbers without coercion.',
    },
    schema: [],
    defaultOptions: [],
  },
  create(context) {
    // Deliberate limitation: member forms (globalThis.isNaN(...) / window.isNaN(...)) are not flagged.
    return {
      CallExpression(node): void {
        const callee = node.callee;
        if (
          callee.type !== AST_NODE_TYPES.Identifier ||
          !COERCING_GLOBALS.has(callee.name)
        ) {
          return;
        }
        // Flag only the coercing global itself. Predefined globals —
        // including ones a config declares via languageOptions.globals —
        // resolve to a global-scope variable with no definitions, while a
        // same-named declaration in the file (function, import binding, or
        // script-mode top-level declaration) carries definitions. The defs
        // count is what distinguishes the two, so the developer's own
        // function is never flagged or rewritten; the null check is
        // defense-in-depth.
        const variable = ASTUtils.findVariable(
          context.sourceCode.getScope(callee),
          callee,
        );
        if (
          variable === null ||
          (variable.scope.type === TSESLint.Scope.ScopeType.global &&
            variable.defs.length === 0)
        ) {
          context.report({
            node,
            messageId: 'coercingCheck',
            data: { name: callee.name },
            fix: (fixer) => fixer.replaceText(callee, `Number.${callee.name}`),
          });
        }
      },
    };
  },
});
