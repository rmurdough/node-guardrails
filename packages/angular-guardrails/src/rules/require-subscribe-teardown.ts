import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../utils/create-rule.js';

type MessageId = 'missingTeardown' | 'storedWithoutUnsubscribe';

interface RuleOptions {
  completers?: string[];
}

const defaultCompleters = [
  'takeUntil',
  'takeUntilDestroyed',
  'take',
  'takeWhile',
  'first',
  'last',
];

function isSubscribeCall(node: TSESTree.CallExpression): boolean {
  const callee = node.callee;
  return (
    callee.type === AST_NODE_TYPES.MemberExpression &&
    !callee.computed &&
    callee.property.type === AST_NODE_TYPES.Identifier &&
    callee.property.name === 'subscribe'
  );
}

// P1: walk the subscribe callee's receiver through the pipe chain — when the
// node is a `<expr>.pipe(...)` call, its argument list is one operator list
// and the walk continues into that call's `callee.object`. This covers
// `obs.pipe(a).subscribe()`, `obs.pipe(a).pipe(b).subscribe()` and a bare
// `obs.subscribe()` (empty chain).
function pipeChainHasTeardown(
  receiver: TSESTree.Node,
  completers: ReadonlySet<string>,
): boolean {
  // An argument counts as a teardown operator when it is a called operator:
  // a `CallExpression` whose callee is an identifier named in `completers`,
  // or a non-computed member call like `rxjs.takeUntil(...)`. Operators
  // passed uncalled never match — RxJS operators are always invoked, so
  // that is not a real shape.
  const isTeardownOperator = (argument: TSESTree.Node): boolean => {
    if (argument.type !== AST_NODE_TYPES.CallExpression) {
      return false;
    }
    const callee = argument.callee;
    if (callee.type === AST_NODE_TYPES.Identifier) {
      return completers.has(callee.name);
    }
    return (
      callee.type === AST_NODE_TYPES.MemberExpression &&
      !callee.computed &&
      callee.property.type === AST_NODE_TYPES.Identifier &&
      completers.has(callee.property.name)
    );
  };

  let current: TSESTree.Node | undefined = receiver;
  while (
    current !== undefined &&
    current.type === AST_NODE_TYPES.CallExpression
  ) {
    // Annotated to break the inference cycle: `current` is reassigned from
    // `callee.object` below, so an inferred `callee` type would depend on
    // itself.
    const callee: TSESTree.Expression = current.callee;
    if (
      callee.type !== AST_NODE_TYPES.MemberExpression ||
      callee.computed ||
      callee.property.type !== AST_NODE_TYPES.Identifier ||
      callee.property.name !== 'pipe'
    ) {
      return false;
    }
    if (current.arguments.some((argument) => isTeardownOperator(argument))) {
      return true;
    }
    current = callee.object;
  }
  return false;
}

// P2 condition 1: the subscribe call is the right-hand side of an `=`
// assignment to `this.<field>` (non-computed, `this` keyword — a
// ThisExpression node). The field need not be pre-declared.
function storedFieldName(node: TSESTree.CallExpression): string | undefined {
  const parent = node.parent;
  if (
    parent.type !== AST_NODE_TYPES.AssignmentExpression ||
    parent.operator !== '=' ||
    parent.left.type !== AST_NODE_TYPES.MemberExpression ||
    parent.left.computed ||
    parent.left.object.type !== AST_NODE_TYPES.ThisExpression ||
    parent.left.property.type !== AST_NODE_TYPES.Identifier
  ) {
    return undefined;
  }
  return parent.left.property.name;
}

// Depth-first walk of a node's subtree, calling `visit` on every AST node;
// returning true from `visit` stops the walk. `parent` (the backlink up the
// tree) is never followed — following it would escape the subtree and match
// unsubscribes anywhere in the file; `start`/`end` are skipped because
// RuleTester defines them as throwing accessors.
function walkSubtree(
  node: unknown,
  visit: (candidate: TSESTree.Node) => boolean,
): boolean {
  if (Array.isArray(node)) {
    return node.some((child) => walkSubtree(child, visit));
  }
  if (
    typeof node !== 'object' ||
    node === null ||
    !('type' in node) ||
    typeof node.type !== 'string'
  ) {
    return false;
  }
  if (visit(node as TSESTree.Node)) {
    return true;
  }
  for (const key of Reflect.ownKeys(node)) {
    if (key === 'parent' || key === 'start' || key === 'end') {
      continue;
    }
    if (walkSubtree(Reflect.get(node, key), visit)) {
      return true;
    }
  }
  return false;
}

// P2 conditions 2 and 3: the class's teardown hooks — an `ngOnDestroy`
// method or arrow/function property (whole subtree scanned), and any
// `X.onDestroy(...)` call anywhere in the class body (argument subtrees
// scanned) — contain an unsubscribe call for `this.<fieldName>`. Field
// names match exactly; a hook that unsubscribes a different field does not
// excuse the subscription.
function classHasUnsubscribeFor(
  classNode: TSESTree.ClassDeclaration | TSESTree.ClassExpression,
  fieldName: string,
): boolean {
  const isUnsubscribeCall = (node: TSESTree.Node): boolean => {
    if (node.type !== AST_NODE_TYPES.CallExpression) {
      return false;
    }
    const callee = node.callee;
    if (
      callee.type !== AST_NODE_TYPES.MemberExpression ||
      callee.computed ||
      callee.property.type !== AST_NODE_TYPES.Identifier ||
      callee.property.name !== 'unsubscribe'
    ) {
      return false;
    }
    // Unwrap non-null assertions on the receiver (`this.sub!.unsubscribe()`).
    let receiver: TSESTree.Node = callee.object;
    while (receiver.type === AST_NODE_TYPES.TSNonNullExpression) {
      receiver = receiver.expression;
    }
    return (
      receiver.type === AST_NODE_TYPES.MemberExpression &&
      !receiver.computed &&
      receiver.object.type === AST_NODE_TYPES.ThisExpression &&
      receiver.property.type === AST_NODE_TYPES.Identifier &&
      receiver.property.name === fieldName
    );
  };

  // ngOnDestroy as a method or as an arrow/function property.
  for (const member of classNode.body.body) {
    if (member.type === AST_NODE_TYPES.MethodDefinition) {
      if (
        member.key.type === AST_NODE_TYPES.Identifier &&
        member.key.name === 'ngOnDestroy' &&
        walkSubtree(member, isUnsubscribeCall)
      ) {
        return true;
      }
    } else if (
      member.type === AST_NODE_TYPES.PropertyDefinition &&
      member.key.type === AST_NODE_TYPES.Identifier &&
      member.key.name === 'ngOnDestroy'
    ) {
      const value = member.value;
      if (
        value !== null &&
        (value.type === AST_NODE_TYPES.ArrowFunctionExpression ||
          value.type === AST_NODE_TYPES.FunctionExpression) &&
        walkSubtree(value, isUnsubscribeCall)
      ) {
        return true;
      }
    }
  }

  // Any X.onDestroy(...) call in the class body (the DestroyRef pattern):
  // the call's argument subtrees are scanned.
  const isOnDestroyCall = (node: TSESTree.CallExpression): boolean => {
    const callee = node.callee;
    return (
      callee.type === AST_NODE_TYPES.MemberExpression &&
      !callee.computed &&
      callee.property.type === AST_NODE_TYPES.Identifier &&
      callee.property.name === 'onDestroy'
    );
  };

  let unsubscribed = false;
  walkSubtree(classNode.body, (node) => {
    if (node.type === AST_NODE_TYPES.CallExpression && isOnDestroyCall(node)) {
      for (const argument of node.arguments) {
        if (walkSubtree(argument, isUnsubscribeCall)) {
          unsubscribed = true;
          return true;
        }
      }
    }
    return false;
  });
  return unsubscribed;
}

export default createRule<[RuleOptions], MessageId>({
  name: 'require-subscribe-teardown',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require every subscribe() call to have a teardown: a teardown operator in the pipe, or a stored Subscription unsubscribed in ngOnDestroy or DestroyRef.onDestroy.',
    },
    messages: {
      missingTeardown:
        'This subscribe() call has no teardown — the subscription can outlive its owner and leak. Add a teardown operator to the pipe (such as takeUntilDestroyed()), or store the Subscription and unsubscribe it in ngOnDestroy or DestroyRef.onDestroy.',
      storedWithoutUnsubscribe:
        'The Subscription returned here is stored but never unsubscribed in a teardown hook — it can outlive its owner and leak. Unsubscribe it in ngOnDestroy or DestroyRef.onDestroy, or add a teardown operator to the pipe (such as takeUntilDestroyed()).',
    },
    schema: [
      {
        type: 'object',
        properties: {
          completers: {
            type: 'array',
            items: { type: 'string' },
            description:
              'Operator names that count as teardown when present in the subscription pipe. Defaults to [takeUntil, takeUntilDestroyed, take, takeWhile, first, last].',
          },
        },
        additionalProperties: false,
      },
    ],
  },
  defaultOptions: [{ completers: defaultCompleters }],
  create(context, [options]) {
    const completers = new Set(options.completers ?? defaultCompleters);
    return {
      CallExpression(node): void {
        // Flow per the spec's report-condition table:
        // 1. not a subscribe call -> return
        // 2. P1 pass (teardown operator in the pipe chain) -> return
        // 3. no stored field -> report 'missingTeardown'
        // 4. P2 pass (nearest class unsubscribes the field) -> return
        // 5. report 'storedWithoutUnsubscribe'
        if (!isSubscribeCall(node)) {
          return;
        }
        // isSubscribeCall matched a non-computed `subscribe` member callee;
        // the type check narrows the callee for the receiver walk.
        const callee = node.callee;
        if (
          callee.type === AST_NODE_TYPES.MemberExpression &&
          pipeChainHasTeardown(callee.object, completers)
        ) {
          return;
        }
        const fieldName = storedFieldName(node);
        if (fieldName === undefined) {
          context.report({ node, messageId: 'missingTeardown' });
          return;
        }
        // The nearest enclosing class decides: only its own teardown hooks
        // excuse the subscription — an outer class's hook does not (a nested
        // class brings its own members). No enclosing class means no class
        // can host the hook, so the stored form is reported too.
        const ancestors = context.sourceCode.getAncestors(node);
        for (let i = ancestors.length - 1; i >= 0; i -= 1) {
          const ancestor = ancestors[i];
          if (
            ancestor.type !== AST_NODE_TYPES.ClassDeclaration &&
            ancestor.type !== AST_NODE_TYPES.ClassExpression
          ) {
            continue;
          }
          if (classHasUnsubscribeFor(ancestor, fieldName)) {
            return;
          }
          break;
        }
        context.report({ node, messageId: 'storedWithoutUnsubscribe' });
      },
    };
  },
});
