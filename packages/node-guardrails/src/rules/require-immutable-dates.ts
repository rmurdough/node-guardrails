import { AST_NODE_TYPES, ESLintUtils } from '@typescript-eslint/utils';
import ts from 'typescript';
import { createRule } from '../utils/create-rule.js';

// Every mutating Date.prototype method: the fifteen declared in lib.es5.d.ts
// plus the Annex B setYear(), which real JS engines implement even though
// TypeScript does not declare it.
const mutators = new Set([
  'setTime',
  'setMilliseconds',
  'setUTCMilliseconds',
  'setSeconds',
  'setUTCSeconds',
  'setMinutes',
  'setUTCMinutes',
  'setHours',
  'setUTCHours',
  'setDate',
  'setUTCDate',
  'setMonth',
  'setUTCMonth',
  'setFullYear',
  'setUTCFullYear',
  'setYear',
]);

export default createRule({
  name: 'require-immutable-dates',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require dates to be treated as immutable: mutating set* methods on Date are banned.',
      requiresTypeChecking: true,
    },
    messages: {
      mutateDate:
        '`{{name}}()` mutates the `Date` in place. Treat dates as immutable — create a new `Date` instead of mutating an existing one.',
    },
    schema: [],
    defaultOptions: [],
  },
  create(context) {
    const services = ESLintUtils.getParserServices(context);
    const checker = services.program.getTypeChecker();
    // Resolved once from the Program node; undefined when the project has no
    // Date declaration (no ES lib), in which case nothing can be flagged.
    let dateType: ts.Type | undefined;

    function isDateType(type: ts.Type): boolean {
      if (dateType === undefined) {
        return false;
      }
      // `d?.setMonth(0)` on `Date | null` and intersections like
      // `Date & { tag: string }` are judged by their constituents.
      if (type.isUnion() || type.isIntersection()) {
        return type.types.some((constituent) => isDateType(constituent));
      }
      // Assignability covers subclasses of Date.
      return checker.isTypeAssignableTo(type, dateType);
    }

    return {
      Program(node): void {
        const symbol = checker.resolveName(
          'Date',
          services.esTreeNodeToTSNodeMap.get(node),
          ts.SymbolFlags.Interface,
          false,
        );
        dateType =
          symbol === undefined
            ? undefined
            : checker.getDeclaredTypeOfSymbol(symbol);
      },
      CallExpression(node): void {
        const callee = node.callee;
        if (
          callee.type !== AST_NODE_TYPES.MemberExpression ||
          callee.computed ||
          callee.property.type !== AST_NODE_TYPES.Identifier ||
          !mutators.has(callee.property.name)
        ) {
          return;
        }
        if (isDateType(services.getTypeAtLocation(callee.object))) {
          context.report({
            node: callee,
            messageId: 'mutateDate',
            data: { name: callee.property.name },
          });
        }
      },
    };
  },
});
