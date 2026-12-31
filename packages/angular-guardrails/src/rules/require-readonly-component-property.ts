import { AST_NODE_TYPES, AST_TOKEN_TYPES } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../utils/create-rule.js';

type MessageId = 'missingReadonly';

interface RuleOptions {
  ignorePrivateProperties?: boolean;
}

// @Component may be called bare (Component(...)) or namespaced
// (ng.Component(...)); both arrive as a CallExpression decorator.
function isComponentDecorator(decorator: TSESTree.Decorator): boolean {
  const expression = decorator.expression;
  if (expression.type !== AST_NODE_TYPES.CallExpression) {
    return false;
  }
  const callee = expression.callee;
  if (callee.type === AST_NODE_TYPES.Identifier) {
    return callee.name === 'Component';
  }
  return (
    callee.type === AST_NODE_TYPES.MemberExpression &&
    callee.property.type === AST_NODE_TYPES.Identifier &&
    callee.property.name === 'Component'
  );
}

// The nearest enclosing class decides whether a field belongs to a
// component: walking the field's ancestors instead of tracking a mutable
// flag keeps nested classes correct — each class is judged by its own
// decorators.
function isComponentClass(node: TSESTree.Node): boolean {
  return (
    (node.type === AST_NODE_TYPES.ClassDeclaration ||
      node.type === AST_NODE_TYPES.ClassExpression) &&
    node.decorators.some(isComponentDecorator)
  );
}

// Function-valued properties are out of scope.
function hasFunctionValue(node: TSESTree.PropertyDefinition): boolean {
  const value = node.value;
  return (
    value !== null &&
    (value.type === AST_NODE_TYPES.ArrowFunctionExpression ||
      value.type === AST_NODE_TYPES.FunctionExpression)
  );
}

// Modifiers that may precede a field's key. They tokenize as Keyword
// tokens; matching the token type keeps a field literally named e.g.
// `public` out of the modifier branch of the fixer.
const modifierValues = new Set(['public', 'private', 'protected', 'static']);

export default createRule<[RuleOptions], MessageId>({
  name: 'require-readonly-component-property',
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Require the readonly modifier on non-function property declarations of @Component classes, so component properties hold stable references; mutable state belongs in signals or a service.',
    },
    fixable: 'code',
    messages: {
      missingReadonly:
        "Component property '{{name}}' is writable. Add the readonly modifier, or move mutable state into a signal or service.",
    },
    schema: [
      {
        type: 'object',
        properties: {
          ignorePrivateProperties: {
            type: 'boolean',
            description:
              'Skip fields declared with the TypeScript private modifier or ECMAScript # private names. Defaults to false.',
          },
        },
        additionalProperties: false,
      },
    ],
    defaultOptions: [{ ignorePrivateProperties: false }],
  },
  create(context, [options]) {
    const sourceCode = context.sourceCode;
    const ignorePrivateProperties = options.ignorePrivateProperties ?? false;
    return {
      PropertyDefinition(node): void {
        // Getters and setters are MethodDefinition nodes, so every
        // PropertyDefinition reaching here is a field.
        if (node.readonly) {
          return;
        }
        // Ambient declare fields have no runtime value to protect.
        if (node.declare) {
          return;
        }
        if (hasFunctionValue(node)) {
          return;
        }
        if (
          ignorePrivateProperties &&
          (node.accessibility === 'private' ||
            node.key.type === AST_NODE_TYPES.PrivateIdentifier)
        ) {
          return;
        }
        // The nearest enclosing class decides: only fields of @Component
        // classes are reported — an outer component class does not excuse
        // fields of a nested non-component class.
        const ancestors = sourceCode.getAncestors(node);
        for (let i = ancestors.length - 1; i >= 0; i -= 1) {
          const ancestor = ancestors[i];
          if (
            ancestor.type !== AST_NODE_TYPES.ClassDeclaration &&
            ancestor.type !== AST_NODE_TYPES.ClassExpression
          ) {
            continue;
          }
          if (isComponentClass(ancestor)) {
            context.report({
              node,
              messageId: 'missingReadonly',
              data: { name: sourceCode.getText(node.key) },
              fix(fixer) {
                // After the last decorator, if any.
                if (node.decorators.length > 0) {
                  const lastDecorator =
                    node.decorators[node.decorators.length - 1];
                  return fixer.insertTextAfter(lastDecorator, ' readonly');
                }
                // After the last leading modifier, if any.
                const tokens = sourceCode.getFirstTokens(node, { count: 3 });
                let insertAfter: TSESTree.Token | undefined;
                for (const token of tokens) {
                  if (
                    token.type === AST_TOKEN_TYPES.Keyword &&
                    modifierValues.has(token.value)
                  ) {
                    insertAfter = token;
                  }
                }
                if (insertAfter !== undefined) {
                  return fixer.insertTextAfter(insertAfter, ' readonly');
                }
                // A computed key cannot take a modifier of its own, so the
                // whole member gets the modifier. getFirstToken is null
                // only for a token-less member, which a PropertyDefinition
                // never is.
                if (node.computed) {
                  const firstToken = sourceCode.getFirstToken(node);
                  if (firstToken === null) {
                    return null;
                  }
                  return fixer.insertTextBefore(firstToken, 'readonly ');
                }
                // Otherwise directly before the key.
                return fixer.insertTextBefore(node.key, 'readonly ');
              },
            });
          }
          return;
        }
      },
    };
  },
});
