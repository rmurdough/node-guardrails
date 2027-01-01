import { AST_NODE_TYPES, ASTUtils } from '@typescript-eslint/utils';
import type { TSESLint, TSESTree } from '@typescript-eslint/utils';
import ts from 'typescript';
import { createRule } from '../utils/create-rule.js';

type MessageId = 'interpolation';

interface RuleOptions {
  allowedFunctions?: string[];
  allowedConstants?: string[];
  allowLiteralTypes?: boolean;
}

const defaultAllowedFunctions: string[] = [];
const defaultAllowedConstants: string[] = [];
const defaultAllowLiteralTypes = false;

// The type of a node when the file is linted with a TypeScript program
// (project / projectService); undefined without type information.
type GetTypeAtLocation = ((node: TSESTree.Node) => ts.Type) | undefined;

/**
 * Query-builder methods whose string arguments become raw SQL, mapped to the
 * argument positions that carry it (verified against TypeORM source):
 * condition and expression methods take the SQL string at position 0; join
 * methods take the ON condition at position 2 (the entity/property at 0 is
 * metadata-resolved and the alias at 1 is escaped); `returning` takes raw SQL
 * only as a string at position 0 — its array form is metadata-resolved and
 * escaped, so templates inside it are safe. Positions not listed here (params
 * objects, object-literal predicates, order directions, escaped aliases) are
 * bound, validated, or escaped by TypeORM and are never flagged.
 */
const sqlMethodPositions: Record<
  string,
  { positions: number[]; arraySafe?: boolean } | undefined
> = {
  where: { positions: [0] },
  andWhere: { positions: [0] },
  orWhere: { positions: [0] },
  having: { positions: [0] },
  andHaving: { positions: [0] },
  orHaving: { positions: [0] },
  select: { positions: [0] },
  addSelect: { positions: [0] },
  groupBy: { positions: [0] },
  orderBy: { positions: [0] },
  addOrderBy: { positions: [0] },
  innerJoin: { positions: [2] },
  leftJoin: { positions: [2] },
  returning: { positions: [0], arraySafe: true },
};

function isAllowedConstant(
  expression: TSESTree.Expression,
  allowedConstants: readonly string[],
): boolean {
  if (expression.type === AST_NODE_TYPES.Identifier) {
    return allowedConstants.includes(expression.name);
  }
  return (
    expression.type === AST_NODE_TYPES.MemberExpression &&
    !expression.computed &&
    expression.property.type === AST_NODE_TYPES.Identifier &&
    allowedConstants.includes(expression.property.name)
  );
}

// TypeORM's query-builder class names. The type-aware subquery path accepts
// a .getQuery() call only when the receiver's type resolves to one of these
// — matched by type name (see the package README limitations).
const QUERY_BUILDER_TYPE_NAMES = new Set([
  'QueryBuilder',
  'SelectQueryBuilder',
]);

// The trailing text of the quasi before an interpolation ends where a
// bound-parameter name continues: `:`, `:...`, or identifier characters
// after either (`search` in `:search${index}`). An interpolation in that
// position can only extend a parameter name — the resulting text is never
// SQL value text. A space (or any other break) ends the token: in
// `:x ${value}` the interpolation is a value.
const PARAMETER_NAME_TAIL = /:(?:\.\.\.)?[A-Za-z0-9_$]*$/u;

function isQueryBuilderType(type: ts.Type): boolean {
  const name = type.getSymbol()?.getName();
  return name !== undefined && QUERY_BUILDER_TYPE_NAMES.has(name);
}

// A receiver typed any/unknown cannot be judged — the allowedFunctions
// list decides instead of a report.
function isUndecidableType(type: ts.Type): boolean {
  return (type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) !== 0;
}

// A compile-time constant type: a string or number literal, an enum member,
// or a union of those. A value widened to string is not one.
function isCompileTimeLiteralType(type: ts.Type): boolean {
  if (type.isUnion()) {
    return type.types.every(isCompileTimeLiteralType);
  }
  return (
    type.isStringLiteral() ||
    type.isNumberLiteral() ||
    (type.flags & ts.TypeFlags.EnumLiteral) !== 0
  );
}

// True when the expression is a call whose result the rule trusts by name:
// a bare call (`escapeSqlLikeLiteral(s)`) or a dot-accessed member call
// (`lib.escape(s)`, matched on the property name); computed access
// (`obj["fn"](s)`) is not matched. `getQuery()` is the type-aware subquery
// pattern: with type information the receiver's type decides — a
// QueryBuilder/SelectQueryBuilder receiver is safe, a receiver the type
// proves is not a builder is reported, and an any/unknown receiver falls
// back to the list.
function isTrustedFunctionCall(
  expression: TSESTree.Expression,
  allowedFunctions: readonly string[],
  getTypeAtLocation: GetTypeAtLocation,
): boolean {
  if (expression.type !== AST_NODE_TYPES.CallExpression) {
    return false;
  }
  const { callee } = expression;
  if (callee.type === AST_NODE_TYPES.Identifier) {
    // Bare call: escapeSqlLikeLiteral(s)
    return allowedFunctions.includes(callee.name);
  }
  if (
    callee.type !== AST_NODE_TYPES.MemberExpression ||
    callee.computed ||
    callee.property.type !== AST_NODE_TYPES.Identifier
  ) {
    return false;
  }
  const { name } = callee.property;
  if (name === 'getQuery' && getTypeAtLocation !== undefined) {
    const receiverType = getTypeAtLocation(callee.object);
    if (isUndecidableType(receiverType)) {
      return allowedFunctions.includes(name);
    }
    return isQueryBuilderType(receiverType);
  }
  // Dot-accessed member call: lib.escape(s)
  return allowedFunctions.includes(name);
}

// The const declarator an interpolated identifier resolves to, through the
// scope chain: the innermost same-named binding wins, so an inner binding
// shadows an outer one. Only const bindings count — a reassigned binding
// may no longer hold the query string by the time it is read (the same
// const-only tracking no-find-by-index gives its bindings).
function findConstDeclarator(
  identifier: TSESTree.Identifier,
  scope: TSESLint.Scope.Scope,
): TSESTree.VariableDeclarator | undefined {
  const variable = ASTUtils.findVariable(scope, identifier);
  const definition = variable?.defs[0];
  return definition?.node.type === AST_NODE_TYPES.VariableDeclarator &&
    definition.node.parent.kind === 'const'
    ? definition.node
    : undefined;
}

/**
 * True when the template literal sits in a SQL parameter position of a
 * query-builder method call. Walks the parent chain upward, crossing
 * non-call nodes (arrows, blocks, arrays, nested templates, etc.)
 * and non-matched method calls (MemberExpression callees whose Identifier
 * property is not a known query-builder method), so factory-arrow and
 * Brackets callbacks that contain nested query-builder calls are covered.
 * The walk stops (safely unflagged) at: an ObjectExpression ancestor (the
 * template is a predicate value — bound); a matched call whose
 * arrived-through argument is not a SQL position (escaped, validated, or
 * bound slot); a bare function call or computed member access with a
 * non-Identifier property (not matched — see the package README
 * limitations). The `sql` tagged-template API is a TaggedTemplateExpression,
 * never a call argument, and is therefore never flagged.
 */
function isInSqlCallPosition(node: TSESTree.TemplateLiteral): boolean {
  let child: TSESTree.Node = node;
  // `parent` is typed as non-null, but the root Program node's parent is null
  // at runtime — the walk stops at Program itself, so `.parent` is never read
  // off the root and the loop needs no null guards.
  let current = node.parent;
  for (;;) {
    if (current.type === AST_NODE_TYPES.Program) {
      return false;
    }
    if (current.type === AST_NODE_TYPES.ObjectExpression) {
      return false;
    }
    if (current.type === AST_NODE_TYPES.CallExpression) {
      const callee = current.callee;
      if (
        callee.type !== AST_NODE_TYPES.MemberExpression ||
        callee.property.type !== AST_NODE_TYPES.Identifier
      ) {
        return false;
      }
      const config = sqlMethodPositions[callee.property.name];
      if (config === undefined) {
        child = current;
        current = current.parent;
        continue;
      }
      const index = current.arguments.findIndex(
        (argument) => argument === child,
      );
      if (index === -1 || !config.positions.includes(index)) {
        return false;
      }
      if (
        config.arraySafe === true &&
        child.type === AST_NODE_TYPES.ArrayExpression
      ) {
        return false;
      }
      return true;
    }
    child = current;
    current = current.parent;
  }
}

export default createRule<[RuleOptions], MessageId>({
  name: 'no-interpolated-sql',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow string interpolation in TypeORM queries — use bound parameters, an allow-listed function, or an allow-listed constant.',
    },
    messages: {
      interpolation:
        "String interpolation into a TypeORM query. Use a bound parameter (e.g. qb.where('name = :name', { name })), or wrap the value in a function listed in the rule's allowedFunctions option, or interpolate a constant listed in the rule's allowedConstants option.",
    },
    schema: [
      {
        type: 'object',
        properties: {
          allowedFunctions: {
            type: 'array',
            items: { type: 'string' },
            description:
              'Names of functions whose call result is safe to interpolate, matched as bare calls or dot-accessed member calls. With type information, getQuery() is decided by the receiver type instead. Defaults to [].',
          },
          allowedConstants: {
            type: 'array',
            items: { type: 'string' },
            description:
              'Names of interpolated constants considered safe. Defaults to [].',
          },
          allowLiteralTypes: {
            type: 'boolean',
            description:
              'Treat interpolated expressions whose type is a string or number literal, a union of literals, or an enum member as safe. Requires type information; has no effect without it. Defaults to false.',
          },
        },
        additionalProperties: false,
      },
    ],
    defaultOptions: [
      {
        allowedFunctions: [],
        allowedConstants: [],
        allowLiteralTypes: false,
      },
    ],
  },
  create(context, [options]) {
    const allowedFunctions =
      options.allowedFunctions ?? defaultAllowedFunctions;
    const allowedConstants =
      options.allowedConstants ?? defaultAllowedConstants;
    const allowLiteralTypes =
      options.allowLiteralTypes ?? defaultAllowLiteralTypes;
    // Type information is available only when the file is linted with a
    // TypeScript program (project / projectService). Without it the rule
    // keeps its syntactic checks and the allowedFunctions fallback.
    const parserServices = context.sourceCode.parserServices;
    const getTypeAtLocation: GetTypeAtLocation =
      parserServices?.program != null && 'getTypeAtLocation' in parserServices
        ? parserServices.getTypeAtLocation
        : undefined;
    return {
      TemplateLiteral(node): void {
        if (!isInSqlCallPosition(node)) {
          return;
        }
        node.expressions.forEach((expression, index) => {
          // An interpolation that only extends a bound-parameter name
          // produces parameter text, never SQL value text.
          if (PARAMETER_NAME_TAIL.test(node.quasis[index].value.raw)) {
            return;
          }
          if (
            isTrustedFunctionCall(
              expression,
              allowedFunctions,
              getTypeAtLocation,
            ) ||
            isAllowedConstant(expression, allowedConstants)
          ) {
            return;
          }
          // A const bound to a trusted function call — a subquery string —
          // is trusted at its references.
          if (expression.type === AST_NODE_TYPES.Identifier) {
            const declarator = findConstDeclarator(
              expression,
              context.sourceCode.getScope(expression),
            );
            if (
              declarator !== undefined &&
              declarator.init !== null &&
              isTrustedFunctionCall(
                declarator.init,
                allowedFunctions,
                getTypeAtLocation,
              )
            ) {
              return;
            }
          }
          if (
            allowLiteralTypes &&
            getTypeAtLocation !== undefined &&
            isCompileTimeLiteralType(getTypeAtLocation(expression))
          ) {
            return;
          }
          context.report({ node: expression, messageId: 'interpolation' });
        });
      },
    };
  },
});
