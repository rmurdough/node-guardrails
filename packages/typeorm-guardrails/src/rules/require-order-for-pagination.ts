import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../utils/create-rule.js';

const paginatedFindMethods = ['find', 'findAndCount'];

function staticPropertyName(prop: TSESTree.Property): string | undefined {
  if (prop.key.type === AST_NODE_TYPES.Identifier) {
    return prop.key.name;
  }
  if (
    prop.key.type === AST_NODE_TYPES.Literal &&
    typeof prop.key.value === 'string'
  ) {
    return prop.key.value;
  }
  return undefined;
}

// True when the options object paginates with a top-level skip/take key but
// carries no top-level order key. Nested objects are not inspected, and a
// SpreadElement sibling is ignored (its contents are unknown syntactically).
function paginatesWithoutOrder(options: TSESTree.ObjectExpression): boolean {
  const names = new Set<string>();
  for (const property of options.properties) {
    if (property.type === AST_NODE_TYPES.Property) {
      const name = staticPropertyName(property);
      if (name !== undefined) {
        names.add(name);
      }
    }
  }
  return (names.has('skip') || names.has('take')) && !names.has('order');
}

export default createRule({
  name: 'require-order-for-pagination',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require an order clause on paginated find()/findAndCount() queries.',
    },
    messages: {
      unorderedPagination:
        'find()/findAndCount() options paginate with skip/take but set no order — row order is non-deterministic, so pages can repeat or skip rows. Add an order clause (e.g. order: { id: "ASC" }).',
    },
    schema: [],
    defaultOptions: [],
  },
  create(context) {
    return {
      CallExpression(node): void {
        if (
          node.callee.type !== AST_NODE_TYPES.MemberExpression ||
          node.callee.computed ||
          node.callee.property.type !== AST_NODE_TYPES.Identifier ||
          !paginatedFindMethods.includes(node.callee.property.name)
        ) {
          return;
        }
        // Every object argument is inspected: manager-style finders pass
        // options as the second argument (manager.find(Entity, options)).
        for (const argument of node.arguments) {
          if (
            argument.type === AST_NODE_TYPES.ObjectExpression &&
            paginatesWithoutOrder(argument)
          ) {
            context.report({
              node: argument,
              messageId: 'unorderedPagination',
            });
          }
        }
      },
    };
  },
});
