import * as fs from 'node:fs';
import * as path from 'node:path';
import type { TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../utils/create-rule.js';
import { getComponentIndex } from '../utils/component-index.js';
import type { ComponentIndex } from '../utils/component-index.js';

// Minimal shapes of the template-parser nodes and parser services this rule
// reads.
interface TemplateSourceSpan {
  readonly start: unknown;
  readonly end: unknown;
}

interface TemplateElement {
  name: string;
  loc: TSESTree.SourceLocation;
  startSourceSpan: TemplateSourceSpan;
}

interface TemplateParserServices {
  convertNodeSourceSpanToLoc: (
    sourceSpan: TemplateSourceSpan,
  ) => TSESTree.SourceLocation;
}

interface RuleOptions {
  componentRoots?: string[];
}

function isTemplateParserServices(
  services: unknown,
): services is TemplateParserServices {
  return (
    typeof services === 'object' &&
    services !== null &&
    typeof Reflect.get(services, 'convertNodeSourceSpanToLoc') === 'function'
  );
}

type MessageId = 'nestedForm' | 'childRendersForm' | 'missingComponentRoot';

export default createRule<[RuleOptions], MessageId>({
  name: 'no-nested-form',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow a <form> nested inside another <form>, directly or through a child component that renders a <form>.',
    },
    messages: {
      nestedForm:
        'Do not nest <form> elements. HTML does not allow a <form> inside another <form>; bind nested groups with formGroupName / formArrayName.',
      childRendersForm:
        'Do not render <{{ element }}> inside a <form>: it renders its own <form>, which nests forms. Make it a form control (ControlValueAccessor) bound with formControlName.',
      missingComponentRoot:
        'Cannot read componentRoots entry "{{ root }}". Check the no-nested-form componentRoots option.',
    },
    schema: [
      {
        type: 'object',
        properties: {
          componentRoots: { type: 'array', items: { type: 'string' } },
        },
        additionalProperties: false,
      },
    ],
    defaultOptions: [{ componentRoots: ['.'] }],
  },
  create(context, [options]) {
    const roots = (options.componentRoots ?? ['.']).map((root) =>
      path.resolve(context.cwd, root),
    );
    const services: unknown = context.sourceCode.parserServices;
    let index: ComponentIndex | undefined;
    // Open <form> elements around the current node. Control-flow blocks and
    // <ng-container> are not elements named form, so they don't affect it.
    let openForms = 0;

    function startTagLoc(node: TemplateElement): TSESTree.SourceLocation {
      return isTemplateParserServices(services)
        ? services.convertNodeSourceSpanToLoc(node.startSourceSpan)
        : node.loc;
    }

    function checkNestedElement(node: TemplateElement): void {
      if (node.name === 'form') {
        context.report({ loc: startTagLoc(node), messageId: 'nestedForm' });
        return;
      }
      index ??= getComponentIndex(roots);
      if (index.rendersForm(node.name, context.filename)) {
        context.report({
          loc: startTagLoc(node),
          messageId: 'childRendersForm',
          data: { element: node.name },
        });
      }
    }

    return {
      Program(): void {
        for (const root of roots) {
          if (!fs.existsSync(root)) {
            context.report({
              loc: { line: 1, column: 0 },
              messageId: 'missingComponentRoot',
              data: { root },
            });
          }
        }
      },
      Element(node: TemplateElement): void {
        if (openForms > 0) {
          checkNestedElement(node);
        }
        if (node.name === 'form') {
          openForms += 1;
        }
      },
      'Element:exit'(node: TemplateElement): void {
        if (node.name === 'form') {
          openForms -= 1;
        }
      },
    };
  },
});
