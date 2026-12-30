import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../utils/create-rule.js';

type MessageId = 'interpolation';

interface RuleOptions {
  allowedFunctions?: string[];
  allowedConstants?: string[];
}

const defaultAllowedFunctions: string[] = [];
const defaultAllowedConstants: string[] = [];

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

function isAllowedFunctionCall(
  expression: TSESTree.Expression,
  allowedFunctions: readonly string[],
): boolean {
  return (
    expression.type === AST_NODE_TYPES.CallExpression &&
    expression.callee.type === AST_NODE_TYPES.Identifier &&
    allowedFunctions.includes(expression.callee.name)
  );
}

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
  let current: TSESTree.Node = node.parent;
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
              'Names of functions whose call result is safe to interpolate. Defaults to [].',
          },
          allowedConstants: {
            type: 'array',
            items: { type: 'string' },
            description:
              'Names of interpolated constants considered safe. Defaults to [].',
          },
        },
        additionalProperties: false,
      },
    ],
    defaultOptions: [{ allowedFunctions: [], allowedConstants: [] }],
  },
  create(context, [options]) {
    const allowedFunctions =
      options.allowedFunctions ?? defaultAllowedFunctions;
    const allowedConstants =
      options.allowedConstants ?? defaultAllowedConstants;
    return {
      TemplateLiteral(node): void {
        if (!isInSqlCallPosition(node)) {
          return;
        }
        node.expressions.forEach((expression) => {
          if (
            !isAllowedFunctionCall(expression, allowedFunctions) &&
            !isAllowedConstant(expression, allowedConstants)
          ) {
            context.report({ node: expression, messageId: 'interpolation' });
          }
        });
      },
    };
  },
});
