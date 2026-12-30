import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../utils/create-rule.js';

type MessageId = 'subscribeInInit';

type InitLocation = 'constructor' | 'ngOnInit';

// @Component may be called with a configuration object or used bare.
function isComponentDecorator(decorator: TSESTree.Decorator): boolean {
  const expression = decorator.expression;
  const callee =
    expression.type === AST_NODE_TYPES.CallExpression
      ? expression.callee
      : expression;
  return (
    callee.type === AST_NODE_TYPES.Identifier && callee.name === 'Component'
  );
}

function isComponentClass(node: TSESTree.Node): boolean {
  return (
    node.type === AST_NODE_TYPES.ClassDeclaration &&
    node.decorators.some(isComponentDecorator)
  );
}

// The lifecycle location a node sits inside, for the component's constructor
// and ngOnInit (as a method or an arrow/function property).
function initLocation(node: TSESTree.Node): InitLocation | undefined {
  switch (node.type) {
    case AST_NODE_TYPES.MethodDefinition:
      if (node.kind === 'constructor') {
        return 'constructor';
      }
      return node.key.type === AST_NODE_TYPES.Identifier &&
        node.key.name === 'ngOnInit'
        ? 'ngOnInit'
        : undefined;
    case AST_NODE_TYPES.PropertyDefinition: {
      const value = node.value;
      const isFunction =
        value !== null &&
        (value.type === AST_NODE_TYPES.ArrowFunctionExpression ||
          value.type === AST_NODE_TYPES.FunctionExpression);
      return node.key.type === AST_NODE_TYPES.Identifier &&
        node.key.name === 'ngOnInit' &&
        isFunction
        ? 'ngOnInit'
        : undefined;
    }
    default:
      return undefined;
  }
}

function isSubscribeCall(node: TSESTree.CallExpression): boolean {
  const callee = node.callee;
  return (
    callee.type === AST_NODE_TYPES.MemberExpression &&
    !callee.computed &&
    callee.property.type === AST_NODE_TYPES.Identifier &&
    callee.property.name === 'subscribe'
  );
}

export default createRule<[], MessageId>({
  name: 'no-subscribe-in-constructor-or-ng-on-init',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow calling subscribe() in a component constructor or ngOnInit; bind the observable in the template with the | async pipe instead.',
    },
    messages: {
      subscribeInInit:
        'Do not call subscribe() in the component {{ location }}. Expose the observable and bind it in the template with the | async pipe instead.',
    },
    schema: [],
    defaultOptions: [],
  },
  create(context) {
    return {
      CallExpression(node): void {
        if (!isSubscribeCall(node)) {
          return;
        }
        // The nearest enclosing class decides: only subscribes lexically
        // inside the component's own constructor / ngOnInit are reported —
        // a nested class brings its own decorators (or none) and its own
        // members.
        const ancestors = context.sourceCode.getAncestors(node);
        for (let i = ancestors.length - 1; i >= 0; i -= 1) {
          const ancestor = ancestors[i];
          if (
            ancestor.type !== AST_NODE_TYPES.ClassDeclaration &&
            ancestor.type !== AST_NODE_TYPES.ClassExpression
          ) {
            continue;
          }
          if (!isComponentClass(ancestor)) {
            return;
          }
          for (let j = i + 1; j < ancestors.length; j += 1) {
            const location = initLocation(ancestors[j]);
            if (location !== undefined) {
              context.report({
                node,
                messageId: 'subscribeInInit',
                data: { location },
              });
              return;
            }
          }
          return;
        }
      },
    };
  },
});
