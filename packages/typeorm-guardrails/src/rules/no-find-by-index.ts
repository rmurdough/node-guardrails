import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../utils/create-rule.js';

function isFindByCall(node: TSESTree.Node): boolean {
  return (
    node.type === AST_NODE_TYPES.CallExpression &&
    node.callee.type === AST_NODE_TYPES.MemberExpression &&
    node.callee.property.type === AST_NODE_TYPES.Identifier &&
    node.callee.property.name === 'findBy'
  );
}

function isFindByResult(node: TSESTree.Node): boolean {
  return (
    isFindByCall(node) ||
    (node.type === AST_NODE_TYPES.AwaitExpression &&
      isFindByCall(node.argument))
  );
}

function isZeroLiteral(node: TSESTree.Node | undefined): boolean {
  return node?.type === AST_NODE_TYPES.Literal && node.value === 0;
}

// Returns the `object[0]` or `object.at(0)` expression that reads the first
// element of `object`, given the node directly above `object`.
function firstElementAccess(
  node: TSESTree.Node | undefined,
  object: TSESTree.Node,
): TSESTree.Node | undefined {
  if (
    node?.type !== AST_NODE_TYPES.MemberExpression ||
    node.object !== object
  ) {
    return undefined;
  }
  if (node.computed) {
    return node.property.type === AST_NODE_TYPES.Literal &&
      node.property.value === 0
      ? node
      : undefined;
  }
  const call = node.parent;
  if (
    node.property.type === AST_NODE_TYPES.Identifier &&
    node.property.name === 'at' &&
    call.type === AST_NODE_TYPES.CallExpression &&
    call.callee === node &&
    call.arguments.length === 1 &&
    isZeroLiteral(call.arguments[0])
  ) {
    return call;
  }
  return undefined;
}

export default createRule({
  name: 'no-find-by-index',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow indexing the result of findBy() instead of using findOneBy().',
    },
    messages: {
      findByIndex:
        'Do not read the first element of a findBy() result ([0], .at(0) or array destructuring). Use findOneBy() with a fully-scoped where clause instead.',
    },
    schema: [],
    defaultOptions: [],
  },
  create(context) {
    return {
      MemberExpression(node): void {
        if (!isFindByResult(node.object)) {
          return;
        }
        const access = firstElementAccess(node, node.object);
        if (access) {
          context.report({ node: access, messageId: 'findByIndex' });
        }
      },
      VariableDeclarator(node): void {
        if (
          node.init?.type !== AST_NODE_TYPES.AwaitExpression ||
          !isFindByCall(node.init.argument)
        ) {
          return;
        }
        if (node.id.type === AST_NODE_TYPES.ArrayPattern) {
          const [first] = node.id.elements;
          if (first && first.type !== AST_NODE_TYPES.RestElement) {
            context.report({ node: node.id, messageId: 'findByIndex' });
          }
          return;
        }
        // Only const bindings are tracked: a reassigned let may no longer hold
        // the findBy() result by the time it is indexed.
        if (
          node.id.type !== AST_NODE_TYPES.Identifier ||
          node.parent.kind !== 'const'
        ) {
          return;
        }
        for (const variable of context.sourceCode.getDeclaredVariables(node)) {
          for (const reference of variable.references) {
            const access = firstElementAccess(
              reference.identifier.parent,
              reference.identifier,
            );
            if (access) {
              context.report({ node: access, messageId: 'findByIndex' });
            }
          }
        }
      },
    };
  },
});
