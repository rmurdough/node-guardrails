import { templateRuleTester } from '../utils/rule-tester.js';
import rule from './require-form-for-form-group.js';

templateRuleTester.run('require-form-for-form-group', rule, {
  valid: [
    '<form [formGroup]="form" (ngSubmit)="save()"><input formControlName="name" /></form>',
    '<form [formArray]="rows"><input [formControlName]="0" /></form>',
    '<form formGroup="form"></form>',
    '<form [formGroup]="form"><div formGroupName="address"><input formControlName="street" /></div></form>',
    '<form [formGroup]="form"><div formArrayName="rows">@for (row of rows; track $index) {<tr [formGroupName]="$index"></tr>}</div></form>',
    '<input [formControl]="search" />',
    '<div [formGroupLabel]="label"></div>',
  ],
  invalid: [
    {
      code: '<div [formGroup]="form"><input formControlName="name" /></div>',
      errors: [
        {
          messageId: 'notOnForm',
          data: { directive: 'formGroup', element: 'div' },
          line: 1,
          column: 6,
        },
      ],
    },
    {
      code: '<from [formGroup]="form"></from>',
      errors: [
        {
          messageId: 'notOnForm',
          data: { directive: 'formGroup', element: 'from' },
        },
      ],
    },
    {
      code: '<tr formGroup="row"></tr>',
      errors: [
        {
          messageId: 'notOnForm',
          data: { directive: 'formGroup', element: 'tr' },
        },
      ],
    },
    {
      code: '<ng-container [formArray]="rows"></ng-container>',
      errors: [
        {
          messageId: 'notOnForm',
          data: { directive: 'formArray', element: 'ng-container' },
        },
      ],
    },
    {
      code: '<app-address [formGroup]="address" />',
      errors: [
        {
          messageId: 'notOnForm',
          data: { directive: 'formGroup', element: 'app-address' },
        },
      ],
    },
    {
      code: '<form [formGroup]="form">\n  <div [formGroup]="search"></div>\n</form>',
      errors: [
        {
          messageId: 'notOnForm',
          data: { directive: 'formGroup', element: 'div' },
          line: 2,
          column: 8,
        },
      ],
    },
  ],
});
