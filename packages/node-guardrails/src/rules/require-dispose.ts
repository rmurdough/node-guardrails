import {
  AST_NODE_TYPES,
  ASTUtils,
  ESLintUtils,
} from '@typescript-eslint/utils';
import type { TSESLint, TSESTree } from '@typescript-eslint/utils';
import ts from 'typescript';
import { createRule } from '../utils/create-rule.js';

const disposeSymbolKeys = ['dispose', 'asyncDispose'];

const transparentWrappers = new Set<AST_NODE_TYPES>([
  AST_NODE_TYPES.TSAsExpression,
  AST_NODE_TYPES.TSSatisfiesExpression,
  AST_NODE_TYPES.TSNonNullExpression,
  AST_NODE_TYPES.TSTypeAssertion,
]);

const transferParents = new Set<AST_NODE_TYPES>([
  AST_NODE_TYPES.ReturnStatement,
  AST_NODE_TYPES.YieldExpression,
  AST_NODE_TYPES.ArrayExpression,
  AST_NODE_TYPES.ExportDefaultDeclaration,
  AST_NODE_TYPES.ExportSpecifier,
]);

function isUniqueSymbolType(type: ts.Type): type is ts.UniqueESSymbolType {
  return (type.flags & ts.TypeFlags.UniqueESSymbol) !== 0;
}

// TypeScript keys a property declared as `[Symbol.dispose]` by the escaped
// name of the `unique symbol` type of `SymbolConstructor.dispose`
// (`__@dispose@<id>`). Resolving those unique-symbol types from the global
// `Symbol` gives the exact keys, so a user-defined symbol that happens to be
// called `dispose` is never mistaken for the well-known one. Both sides are
// compared in unescaped form.
function disposeKeys(
  checker: ts.TypeChecker,
  sourceFile: ts.Node,
): Set<string> {
  const keys = new Set<string>();
  const symbolValue = checker.resolveName(
    'Symbol',
    sourceFile,
    ts.SymbolFlags.Value,
    false,
  );
  if (!symbolValue) {
    return keys;
  }
  const symbolConstructor = checker.getTypeOfSymbolAtLocation(
    symbolValue,
    sourceFile,
  );
  for (const key of disposeSymbolKeys) {
    const property = checker.getPropertyOfType(symbolConstructor, key);
    if (!property) {
      continue;
    }
    const uniqueSymbol = checker.getTypeOfSymbol(property);
    if (isUniqueSymbolType(uniqueSymbol)) {
      keys.add(ts.unescapeLeadingUnderscores(uniqueSymbol.escapedName));
    }
  }
  return keys;
}

function unwrap(node: TSESTree.Node): TSESTree.Node {
  let current = node;
  while (current.parent && transparentWrappers.has(current.parent.type)) {
    current = current.parent;
  }
  return current;
}

// Climbs through wrappers, the branches of `c ? a : b`, the right operand of
// any logical expression and the left operand of `a ?? b` / `a || b` (the left
// operand of `a && b` never becomes the result when it is an object), so
// `using r = c ? new Res() : null` is judged by the declaration it ends up in.
function climbToValuePosition(node: TSESTree.Node): TSESTree.Node {
  let current = unwrap(node);
  for (;;) {
    const parent = current.parent;
    if (
      parent?.type === AST_NODE_TYPES.ConditionalExpression &&
      parent.test !== current
    ) {
      current = unwrap(parent);
    } else if (
      parent?.type === AST_NODE_TYPES.LogicalExpression &&
      (parent.right === current || parent.operator !== '&&')
    ) {
      current = unwrap(parent);
    } else {
      return current;
    }
  }
}

function stripWrappers(node: TSESTree.Node): TSESTree.Node {
  let current = node;
  while (
    current.type === AST_NODE_TYPES.TSAsExpression ||
    current.type === AST_NODE_TYPES.TSSatisfiesExpression ||
    current.type === AST_NODE_TYPES.TSNonNullExpression ||
    current.type === AST_NODE_TYPES.TSTypeAssertion
  ) {
    current = current.expression;
  }
  return current;
}

function isDisposeSymbol(node: TSESTree.Node): boolean {
  return (
    node.type === AST_NODE_TYPES.MemberExpression &&
    !node.computed &&
    node.object.type === AST_NODE_TYPES.Identifier &&
    node.object.name === 'Symbol' &&
    node.property.type === AST_NODE_TYPES.Identifier &&
    disposeSymbolKeys.includes(node.property.name)
  );
}

function memberName(node: TSESTree.Node): string | undefined {
  if (node.type === AST_NODE_TYPES.MemberExpression && !node.computed) {
    return node.property.name;
  }
  return undefined;
}

function propertyKeyName(
  node: TSESTree.PropertyDefinition,
): string | undefined {
  if (
    !node.computed &&
    (node.key.type === AST_NODE_TYPES.Identifier ||
      node.key.type === AST_NODE_TYPES.PrivateIdentifier)
  ) {
    return node.key.name;
  }
  return undefined;
}

function isTransferred(node: TSESTree.Node): boolean {
  const parent = node.parent;
  if (!parent) {
    return false;
  }
  if (transferParents.has(parent.type)) {
    return true;
  }
  if (parent.type === AST_NODE_TYPES.ArrowFunctionExpression) {
    return parent.body === node;
  }
  if (
    (parent.type === AST_NODE_TYPES.CallExpression ||
      parent.type === AST_NODE_TYPES.NewExpression) &&
    parent.arguments.some((argument) => argument === node)
  ) {
    return true;
  }
  return (
    parent.type === AST_NODE_TYPES.Property &&
    parent.value === node &&
    parent.parent.type === AST_NODE_TYPES.ObjectExpression
  );
}

// `x[Symbol.dispose]()` / `x?.[Symbol.asyncDispose]()` where `node` is `x`.
function isDisposeCallTarget(node: TSESTree.Node): boolean {
  const target = unwrap(node);
  const member = target.parent;
  return (
    member?.type === AST_NODE_TYPES.MemberExpression &&
    member.object === target &&
    member.computed &&
    isDisposeSymbol(member.property) &&
    member.parent.type === AST_NODE_TYPES.CallExpression &&
    member.parent.callee === member
  );
}

function variableIsHandled(variable: TSESLint.Scope.Variable): boolean {
  return variable.references.some((reference) => {
    const outer = climbToValuePosition(reference.identifier);
    return (
      isDisposeCallTarget(reference.identifier) ||
      isDisposeCallTarget(outer) ||
      isTransferred(outer)
    );
  });
}

interface HandledContext {
  readonly sourceCode: Readonly<TSESLint.SourceCode>;
  // Members (`this.x`, `obj.x`, class fields) cannot be resolved through
  // scope analysis, so they are matched by property name within the file.
  readonly disposedMemberNames: ReadonlySet<string>;
}

function identifierIsHandled(
  identifier: TSESTree.Identifier,
  handled: HandledContext,
): boolean {
  const variable = ASTUtils.findVariable(
    handled.sourceCode.getScope(identifier),
    identifier,
  );
  return variable !== null && variableIsHandled(variable);
}

function declaratorIsHandled(
  declarator: TSESTree.VariableDeclarator,
  handled: HandledContext,
): boolean {
  const declaration = declarator.parent;
  if (
    declaration.kind === 'using' ||
    declaration.kind === 'await using' ||
    declaration.parent.type === AST_NODE_TYPES.ExportNamedDeclaration
  ) {
    return true;
  }
  return (
    declarator.id.type === AST_NODE_TYPES.Identifier &&
    handled.sourceCode.getDeclaredVariables(declarator).some(variableIsHandled)
  );
}

function assignmentIsHandled(
  assignment: TSESTree.AssignmentExpression,
  handled: HandledContext,
): boolean {
  if (assignment.left.type === AST_NODE_TYPES.Identifier) {
    return identifierIsHandled(assignment.left, handled);
  }
  const name = memberName(assignment.left);
  return name !== undefined && handled.disposedMemberNames.has(name);
}

function isHandled(
  node: TSESTree.NewExpression,
  handled: HandledContext,
): boolean {
  const outer = climbToValuePosition(node);
  const parent = outer.parent;
  if (!parent || isTransferred(outer) || isDisposeCallTarget(outer)) {
    return true;
  }
  if (
    parent.type === AST_NODE_TYPES.VariableDeclarator &&
    parent.init === outer
  ) {
    return declaratorIsHandled(parent, handled);
  }
  if (
    parent.type === AST_NODE_TYPES.AssignmentExpression &&
    parent.right === outer
  ) {
    return assignmentIsHandled(parent, handled);
  }
  if (
    parent.type === AST_NODE_TYPES.PropertyDefinition &&
    parent.value === outer
  ) {
    const name = propertyKeyName(parent);
    return name !== undefined && handled.disposedMemberNames.has(name);
  }
  return false;
}

export default createRule({
  name: 'require-dispose',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require objects implementing Symbol.dispose / Symbol.asyncDispose to be disposed.',
      requiresTypeChecking: true,
    },
    messages: {
      notDisposed:
        '`{{name}}` is disposable but never disposed. Declare it with `using`/`await using`, or call its `[Symbol.dispose]()`/`[Symbol.asyncDispose]()` method (e.g. in `afterAll` or a `finally` block).',
    },
    schema: [],
    defaultOptions: [],
  },
  create(context) {
    const services = ESLintUtils.getParserServices(context);
    const checker = services.program.getTypeChecker();
    let keys = new Set<string>();
    const candidates: TSESTree.NewExpression[] = [];
    const disposedMemberNames = new Set<string>();
    const handled: HandledContext = {
      sourceCode: context.sourceCode,
      disposedMemberNames,
    };

    function isDisposable(node: TSESTree.NewExpression): boolean {
      return checker
        .getPropertiesOfType(services.getTypeAtLocation(node))
        .some((property) =>
          keys.has(ts.unescapeLeadingUnderscores(property.escapedName)),
        );
    }

    return {
      Program(node): void {
        keys = disposeKeys(checker, services.esTreeNodeToTSNodeMap.get(node));
      },
      NewExpression(node): void {
        if (isDisposable(node)) {
          candidates.push(node);
        }
      },
      CallExpression(node): void {
        const callee = node.callee;
        if (
          callee.type === AST_NODE_TYPES.MemberExpression &&
          callee.computed &&
          isDisposeSymbol(callee.property)
        ) {
          const name = memberName(stripWrappers(callee.object));
          if (name !== undefined) {
            disposedMemberNames.add(name);
          }
        }
      },
      'Program:exit'(): void {
        for (const node of candidates) {
          if (!isHandled(node, handled)) {
            context.report({
              node,
              messageId: 'notDisposed',
              data: { name: context.sourceCode.getText(node.callee) },
            });
          }
        }
      },
    };
  },
});
