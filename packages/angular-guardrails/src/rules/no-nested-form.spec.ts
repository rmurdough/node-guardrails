import * as path from 'node:path';
import { templateRuleTester } from '../utils/rule-tester.js';
import rule from './no-nested-form.js';

const fixtures = path.join(import.meta.dirname, 'fixtures/no-nested-form');
const options = [{ componentRoots: [fixtures] }];
const areaOneHost = path.join(fixtures, 'area-one/host/host.component.html');
const areaTwoHost = path.join(fixtures, 'area-two/host/host.component.html');
const missingRoot = path.join(fixtures, 'does-not-exist');

templateRuleTester.run('no-nested-form', rule, {
  valid: [
    {
      code: '<form [formGroup]="f"><div formGroupName="a"><input formControlName="b" /></div></form>',
      options,
      filename: areaOneHost,
    },
    {
      code: '<form [formGroup]="f"><app-plain /></form>',
      options,
      filename: areaOneHost,
    },
    {
      code: '<app-credentials /><form [formGroup]="f"></form>',
      options,
      filename: areaOneHost,
    },
    {
      code: '<form [formGroup]="f"><app-cycle-a /></form>',
      options,
      filename: areaOneHost,
    },
    {
      code: '<form [formGroup]="f"><app-shared-name /></form>',
      options,
      filename: areaTwoHost,
    },
    {
      code: '<form [formGroup]="f"><div appAttr></div><div class="cls"></div><app-x foo></app-x><app-spec-only /><app-missing /><app-unknown /></form>',
      options,
      filename: areaOneHost,
    },
    {
      code: '<form [formGroup]="f"></form><form [formGroup]="g"></form>',
      options,
      filename: areaOneHost,
    },
  ],
  invalid: [
    {
      code: '<form [formGroup]="f">\n  <form [formGroup]="g"></form>\n</form>',
      options,
      filename: areaOneHost,
      errors: [{ messageId: 'nestedForm', line: 2, column: 3 }],
    },
    {
      code: '<form [formGroup]="f"><app-credentials /></form>',
      options,
      filename: areaOneHost,
      errors: [
        {
          messageId: 'childRendersForm',
          data: { element: 'app-credentials' },
          line: 1,
          column: 23,
        },
      ],
    },
    {
      code: '<form [formGroup]="f"><app-inline-form /></form>',
      options,
      filename: areaOneHost,
      errors: [
        {
          messageId: 'childRendersForm',
          data: { element: 'app-inline-form' },
          line: 1,
          column: 23,
        },
      ],
    },
    {
      code: '<form [formGroup]="f"><app-wrapper /></form>',
      options,
      filename: areaOneHost,
      errors: [
        {
          messageId: 'childRendersForm',
          data: { element: 'app-wrapper' },
          line: 1,
          column: 23,
        },
      ],
    },
    {
      code: '<form [formGroup]="f"><app-shared-name /></form>',
      options,
      filename: areaOneHost,
      errors: [
        {
          messageId: 'childRendersForm',
          data: { element: 'app-shared-name' },
          line: 1,
          column: 23,
        },
      ],
    },
    {
      code: '<form [formGroup]="f"><app-multi-alias /></form>',
      options,
      filename: areaOneHost,
      errors: [
        {
          messageId: 'childRendersForm',
          data: { element: 'app-multi-alias' },
          line: 1,
          column: 23,
        },
      ],
    },
    {
      code: '<form [formGroup]="f">@if (x) { @for (i of xs; track i) { <ng-container>@switch (t) { @case (1) { <app-credentials /> } }</ng-container> } }</form>',
      options,
      filename: areaOneHost,
      errors: [
        {
          messageId: 'childRendersForm',
          data: { element: 'app-credentials' },
          line: 1,
          column: 99,
        },
      ],
    },
    {
      code: '<form [formGroup]="f">@defer { <app-credentials /> }<ng-template><app-credentials /></ng-template></form>',
      options,
      filename: areaOneHost,
      errors: [
        {
          messageId: 'childRendersForm',
          data: { element: 'app-credentials' },
          line: 1,
          column: 32,
        },
        {
          messageId: 'childRendersForm',
          data: { element: 'app-credentials' },
          line: 1,
          column: 66,
        },
      ],
    },
    {
      code: '<form [formGroup]="f"><app-ng-template-form /></form>',
      options,
      filename: areaOneHost,
      errors: [
        {
          messageId: 'childRendersForm',
          data: { element: 'app-ng-template-form' },
          line: 1,
          column: 23,
        },
      ],
    },
    {
      code: '<form [formGroup]="f"><app-defer-form /></form>',
      options,
      filename: areaOneHost,
      errors: [
        {
          messageId: 'childRendersForm',
          data: { element: 'app-defer-form' },
          line: 1,
          column: 23,
        },
      ],
    },
    {
      code: '<div></div>',
      options: [{ componentRoots: [fixtures, missingRoot] }],
      filename: areaOneHost,
      errors: [
        {
          messageId: 'missingComponentRoot',
          data: { root: missingRoot },
          line: 1,
          column: 1,
        },
      ],
    },
    {
      code: '<form [formGroup]="f"><form [formGroup]="g"><app-credentials /></form></form>',
      options,
      filename: areaOneHost,
      errors: [
        { messageId: 'nestedForm', line: 1, column: 23 },
        {
          messageId: 'childRendersForm',
          data: { element: 'app-credentials' },
          line: 1,
          column: 45,
        },
      ],
    },
  ],
});
