import {
  AST_NODE_TYPES,
  ASTUtils,
  ESLintUtils,
} from '@typescript-eslint/utils';
import type {
  ParserServicesWithTypeInformation,
  TSESLint,
  TSESTree,
} from '@typescript-eslint/utils';
import ts from 'typescript';
import { createRule } from '../utils/create-rule.js';

interface InjectionDecorator {
  decorator: string;
  importName: string;
  importSource: string;
}

type ConstructorParameter =
  | TSESTree.Identifier
  | TSESTree.AssignmentPattern
  | TSESTree.TSParameterProperty;

interface PendingReport {
  parameter: ConstructorParameter;
  injection: InjectionDecorator | undefined;
  scope: TSESLint.Scope.Scope;
}

type ImportEdit = (fixer: TSESLint.RuleFixer) => TSESLint.RuleFix[];

interface NewImportLine {
  line: string;
}

// How the decorator's binding can be made available as a value import:
// `undefined` when it already is, `null` when no safe fix exists.
type ImportPlan = ImportEdit | NewImportLine | null | undefined;

const injectionDecoratorName = /^Inject/;

function isInjectionDecorator(decorator: TSESTree.Decorator): boolean {
  const expression = decorator.expression;
  const callee =
    expression.type === AST_NODE_TYPES.CallExpression
      ? expression.callee
      : expression;
  return (
    callee.type === AST_NODE_TYPES.Identifier &&
    injectionDecoratorName.test(callee.name)
  );
}

function isConstructorParameter(
  parameter: TSESTree.Parameter,
): parameter is ConstructorParameter {
  return (
    parameter.type === AST_NODE_TYPES.Identifier ||
    parameter.type === AST_NODE_TYPES.AssignmentPattern ||
    parameter.type === AST_NODE_TYPES.TSParameterProperty
  );
}

function bindingIdentifier(
  parameter: ConstructorParameter,
): TSESTree.Identifier | undefined {
  const target =
    parameter.type === AST_NODE_TYPES.TSParameterProperty
      ? parameter.parameter
      : parameter;
  const binding =
    target.type === AST_NODE_TYPES.AssignmentPattern ? target.left : target;
  return binding.type === AST_NODE_TYPES.Identifier ? binding : undefined;
}

// An AssignmentPattern's range starts after its decorators.
function decoratorInsertionNode(
  parameter: ConstructorParameter,
): TSESTree.Node {
  const first = parameter.decorators.at(0);
  return first && first.range[0] < parameter.range[0] ? first : parameter;
}

function isInjectableDecorator(decorator: TSESTree.Decorator): boolean {
  const expression = decorator.expression;
  return (
    expression.type === AST_NODE_TYPES.CallExpression &&
    expression.callee.type === AST_NODE_TYPES.Identifier &&
    expression.callee.name === 'Injectable'
  );
}

function parameterName(parameter: ConstructorParameter): string {
  return bindingIdentifier(parameter)?.name ?? '<parameter>';
}

function simpleTypeName(
  parameter: ConstructorParameter,
): TSESTree.Identifier | undefined {
  const annotation =
    bindingIdentifier(parameter)?.typeAnnotation?.typeAnnotation;
  if (
    annotation?.type !== AST_NODE_TYPES.TSTypeReference ||
    annotation.typeName.type !== AST_NODE_TYPES.Identifier ||
    annotation.typeArguments
  ) {
    return undefined;
  }
  return annotation.typeName;
}

function isClassValue(
  services: ParserServicesWithTypeInformation,
  typeName: TSESTree.Identifier,
): boolean {
  const checker = services.program.getTypeChecker();
  const symbol = checker.getSymbolAtLocation(
    services.esTreeNodeToTSNodeMap.get(typeName),
  );
  if (!symbol) {
    return false;
  }
  const resolved =
    (symbol.flags & ts.SymbolFlags.Alias) !== 0
      ? checker.getAliasedSymbol(symbol)
      : symbol;
  if ((resolved.flags & ts.SymbolFlags.Class) !== 0) {
    return true;
  }
  const declaration = resolved.valueDeclaration;
  return declaration !== undefined && ts.isClassLike(declaration);
}

function typeOnlyNames(program: TSESTree.Program): Set<string> {
  const names = new Set<string>();
  for (const statement of program.body) {
    const declaration =
      statement.type === AST_NODE_TYPES.ExportNamedDeclaration
        ? statement.declaration
        : statement;
    if (
      declaration?.type === AST_NODE_TYPES.TSInterfaceDeclaration ||
      declaration?.type === AST_NODE_TYPES.TSTypeAliasDeclaration
    ) {
      names.add(declaration.id.name);
    }
    if (statement.type !== AST_NODE_TYPES.ImportDeclaration) {
      continue;
    }
    for (const specifier of statement.specifiers) {
      if (
        statement.importKind === 'type' ||
        (specifier.type === AST_NODE_TYPES.ImportSpecifier &&
          specifier.importKind === 'type')
      ) {
        names.add(specifier.local.name);
      }
    }
  }
  return names;
}

function injectionFor(
  typeNameNode: TSESTree.Identifier | undefined,
  typeOnly: Set<string>,
  services: ParserServicesWithTypeInformation | undefined,
): InjectionDecorator | undefined {
  if (typeNameNode === undefined || typeOnly.has(typeNameNode.name)) {
    return undefined;
  }
  const typeName = typeNameNode.name;
  if (typeName === 'DataSource') {
    return {
      decorator: '@InjectDataSource() ',
      importName: 'InjectDataSource',
      importSource: '@nestjs/typeorm',
    };
  }
  // With type information, only a class can be used as a runtime @Inject()
  // token; an interface imported through a value import would compile to an
  // undefined reference.
  if (services && !isClassValue(services, typeNameNode)) {
    return undefined;
  }
  return {
    decorator: `@Inject(${typeName}) `,
    importName: 'Inject',
    importSource: '@nestjs/common',
  };
}

function importedName(specifier: TSESTree.ImportSpecifier): string {
  return specifier.imported.type === AST_NODE_TYPES.Identifier
    ? specifier.imported.name
    : specifier.imported.value;
}

function valueImportDeclaration(
  program: TSESTree.Program,
  source: string,
): TSESTree.ImportDeclaration | undefined {
  return program.body.find(
    (statement): statement is TSESTree.ImportDeclaration =>
      statement.type === AST_NODE_TYPES.ImportDeclaration &&
      statement.source.value === source &&
      statement.importKind !== 'type' &&
      statement.specifiers.some(
        (specifier) => specifier.type === AST_NODE_TYPES.ImportSpecifier,
      ),
  );
}

// `import type { Inject, A } …` → `import { Inject, type A } …`.
function promoteTypeImport(
  sourceCode: TSESLint.SourceCode,
  declaration: TSESTree.ImportDeclaration,
  specifier: TSESTree.ImportSpecifier,
): ImportPlan {
  const importToken = sourceCode.getFirstToken(declaration);
  const typeToken = importToken && sourceCode.getTokenAfter(importToken);
  const afterType = typeToken && sourceCode.getTokenAfter(typeToken);
  if (!typeToken || typeToken.value !== 'type' || !afterType) {
    return null;
  }
  const others = declaration.specifiers.filter((other) => other !== specifier);
  if (others.some((other) => other.type !== AST_NODE_TYPES.ImportSpecifier)) {
    return null;
  }
  return (fixer) => [
    fixer.removeRange([typeToken.range[0], afterType.range[0]]),
    ...others.map((other) => fixer.insertTextBefore(other, 'type ')),
  ];
}

function importPlan(
  sourceCode: TSESLint.SourceCode,
  program: TSESTree.Program,
  scope: TSESLint.Scope.Scope,
  injection: InjectionDecorator,
): ImportPlan {
  const { importName, importSource } = injection;
  const variable = ASTUtils.findVariable(scope, importName);
  if (!variable || variable.defs.length === 0) {
    const existing = valueImportDeclaration(program, importSource);
    const lastSpecifier = existing?.specifiers.at(-1);
    if (lastSpecifier) {
      return (fixer) => [
        fixer.insertTextAfter(lastSpecifier, `, ${importName}`),
      ];
    }
    return { line: `import { ${importName} } from '${importSource}';` };
  }
  const definition = variable.defs.at(0);
  if (definition === undefined || variable.defs.length !== 1) {
    return null;
  }
  const specifier = definition.node;
  if (
    specifier.type !== AST_NODE_TYPES.ImportSpecifier ||
    specifier.parent.type !== AST_NODE_TYPES.ImportDeclaration ||
    specifier.parent.source.value !== importSource ||
    importedName(specifier) !== importName
  ) {
    return null;
  }
  const declaration = specifier.parent;
  if (declaration.importKind === 'type') {
    return promoteTypeImport(sourceCode, declaration, specifier);
  }
  if (specifier.importKind === 'type') {
    return (fixer) => [
      fixer.removeRange([specifier.range[0], specifier.imported.range[0]]),
    ];
  }
  return undefined;
}

function importFixes(
  fixer: TSESLint.RuleFixer,
  program: TSESTree.Program,
  plans: ImportPlan[],
): TSESLint.RuleFix[] {
  const fixes: TSESLint.RuleFix[] = [];
  const newLines: string[] = [];
  for (const plan of plans) {
    if (typeof plan === 'function') {
      fixes.push(...plan(fixer));
    } else if (plan) {
      newLines.push(plan.line);
    }
  }
  if (newLines.length > 0) {
    const lastImport = program.body
      .filter(
        (statement) => statement.type === AST_NODE_TYPES.ImportDeclaration,
      )
      .at(-1);
    fixes.push(
      lastImport
        ? fixer.insertTextAfter(lastImport, `\n${newLines.join('\n')}`)
        : fixer.insertTextBeforeRange([0, 0], `${newLines.join('\n')}\n`),
    );
  }
  return fixes;
}

export default createRule({
  name: 'require-inject-decorator',
  meta: {
    type: 'problem',
    fixable: 'code',
    docs: {
      description:
        'Require an explicit injection decorator on every constructor parameter of an @Injectable() class.',
    },
    messages: {
      missingInject:
        'Constructor parameter "{{name}}" of an @Injectable() class has no injection decorator. Add @Inject(Token) (or @InjectDataSource()) to every constructor parameter.',
    },
    schema: [],
    defaultOptions: [],
  },
  create: (context) => {
    const pending: PendingReport[] = [];
    let typeOnly = new Set<string>();
    const parserServices = ESLintUtils.getParserServices(context, true);
    const services =
      parserServices.program === null ? undefined : parserServices;

    return {
      Program: (program: TSESTree.Program): void => {
        typeOnly = typeOnlyNames(program);
      },
      ClassDeclaration: (node: TSESTree.ClassDeclaration): void => {
        if (!node.decorators.some(isInjectableDecorator)) {
          return;
        }
        const constructorMethod = node.body.body.find(
          (member): member is TSESTree.MethodDefinition =>
            member.type === AST_NODE_TYPES.MethodDefinition &&
            member.kind === 'constructor',
        );
        if (!constructorMethod) {
          return;
        }
        const scope = context.sourceCode.getScope(node);
        for (const parameter of constructorMethod.value.params) {
          if (
            !isConstructorParameter(parameter) ||
            parameter.decorators.some(isInjectionDecorator)
          ) {
            continue;
          }
          pending.push({
            parameter,
            injection: injectionFor(
              simpleTypeName(parameter),
              typeOnly,
              services,
            ),
            scope,
          });
        }
      },
      // Reports are deferred so every missing import is attached to the first
      // fixable parameter only; that keeps each fix's range disjoint and lets a
      // single fix pass decorate every parameter in the file.
      'Program:exit': (program: TSESTree.Program): void => {
        const plans = new Map<string, ImportPlan>();
        for (const { injection, scope } of pending) {
          if (injection && !plans.has(injection.importName)) {
            plans.set(
              injection.importName,
              importPlan(context.sourceCode, program, scope, injection),
            );
          }
        }
        let importsAttached = false;
        for (const { parameter, injection } of pending) {
          const fixable =
            injection !== undefined && plans.get(injection.importName) !== null;
          const attachImports = fixable && !importsAttached;
          if (attachImports) {
            importsAttached = true;
          }
          context.report({
            node: parameter,
            messageId: 'missingInject',
            data: { name: parameterName(parameter) },
            fix: fixable
              ? (fixer): TSESLint.RuleFix[] => [
                  ...(attachImports
                    ? importFixes(fixer, program, [...plans.values()])
                    : []),
                  fixer.insertTextBefore(
                    decoratorInsertionNode(parameter),
                    injection.decorator,
                  ),
                ]
              : null,
          });
        }
      },
    };
  },
});
