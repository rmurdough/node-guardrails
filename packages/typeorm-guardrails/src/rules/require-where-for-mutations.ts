import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../utils/create-rule.js';

const mutationMethods = ['delete', 'update', 'softDelete', 'restore'];
// Chain methods that mark a node as a TypeORM query-builder chain: without
// one, a 0-arg .delete() is just as likely to be a Firebase ref, a Map, or a
// custom service, and is left alone.
const markerMethods = ['createQueryBuilder', 'execute', 'from', 'set'];
const conditionMethods = ['where', 'andWhere', 'orWhere'];

/**
 * Returns the method names in the same fluent chain as `trigger`: walking up
 * through `.method().method()` links (`.delete().from(X).execute()`) and down
 * the receiver side (`.createQueryBuilder().delete()` includes
 * `createQueryBuilder`, passed by the caller — it has already matched the
 * callee). The walk only follows non-computed member-call links and never
 * descends into call arguments, so a where() inside an argument callback does
 * not count as a chain condition. Stops at anything else (identifier roots,
 * computed access, bare function calls).
 */
function chainMethods(
  trigger: TSESTree.CallExpression,
  receiver: TSESTree.Expression,
): Set<string> {
  const methods = new Set<string>();

  let node: TSESTree.Node = trigger;
  for (;;) {
    // Annotated to break the inference cycle (`node` is reassigned from
    // `parent.parent` below) — and `node` is always a CallExpression here
    // (the trigger, or a callee verified below), so its parent exists.
    const parent: TSESTree.Node = node.parent;
    if (
      parent.type === AST_NODE_TYPES.MemberExpression &&
      !parent.computed &&
      parent.object === node &&
      parent.property.type === AST_NODE_TYPES.Identifier &&
      parent.parent.type === AST_NODE_TYPES.CallExpression &&
      parent.parent.callee === parent
    ) {
      methods.add(parent.property.name);
      node = parent.parent;
      continue;
    }
    break;
  }

  node = receiver;
  for (;;) {
    if (
      node.type === AST_NODE_TYPES.CallExpression &&
      node.callee.type === AST_NODE_TYPES.MemberExpression &&
      !node.callee.computed &&
      node.callee.property.type === AST_NODE_TYPES.Identifier
    ) {
      methods.add(node.callee.property.name);
      node = node.callee.object;
      continue;
    }
    if (
      node.type === AST_NODE_TYPES.MemberExpression &&
      !node.computed &&
      node.property.type === AST_NODE_TYPES.Identifier
    ) {
      methods.add(node.property.name);
      node = node.object;
      continue;
    }
    break;
  }

  return methods;
}

export default createRule({
  name: 'require-where-for-mutations',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require a where() condition on TypeORM QueryBuilder delete/update mutations.',
    },
    messages: {
      unfilteredMutation:
        'QueryBuilder .{{method}}() has no where() condition — it would affect every row. Add .where() (or .andWhere()) before .execute() to scope the mutation.',
    },
    schema: [],
    defaultOptions: [],
  },
  create(context) {
    return {
      CallExpression(node): void {
        // QueryBuilder mutation methods take no arguments, while Repository
        // criteria methods (repo.delete(id), repo.update(id, partial)) and
        // Map/Set .delete(key) always take arguments — the zero-argument
        // requirement keeps those safe.
        if (
          node.callee.type !== AST_NODE_TYPES.MemberExpression ||
          node.callee.computed ||
          node.callee.property.type !== AST_NODE_TYPES.Identifier ||
          !mutationMethods.includes(node.callee.property.name) ||
          node.arguments.length !== 0
        ) {
          return;
        }
        const methods = chainMethods(node, node.callee.object);
        if (!markerMethods.some((marker) => methods.has(marker))) {
          return;
        }
        if (conditionMethods.some((condition) => methods.has(condition))) {
          return;
        }
        context.report({
          node,
          messageId: 'unfilteredMutation',
          data: { method: node.callee.property.name },
        });
      },
    };
  },
});
