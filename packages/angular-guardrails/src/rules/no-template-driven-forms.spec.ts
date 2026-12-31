import { templateRuleTester } from '../utils/rule-tester.js';
import rule from './no-template-driven-forms.js';

templateRuleTester.run('no-template-driven-forms', rule, {
  valid: [
    '<form [formGroup]="form" (ngSubmit)="save()"><input formControlName="name" /></form>',
    '<form [formGroup]="f"><div formGroupName="address"><input formControlName="street" /></div></form>',
    {
      // ngModel on an allowed element is an interoperability exception.
      code: '<app-searchbar [(ngModel)]="query"></app-searchbar>',
      options: [{ allowedElements: ['app-searchbar'] }],
    },
    {
      code: '<app-toggle [ngModel]="enabled">',
      options: [{ allowedElements: ['app-searchbar', 'app-toggle'] }],
    },
    // A standalone (ngModelChange) output is not inspected.
    '<input (ngModelChange)="onInput($event)" />',
    '<div><input name="q" required /><button (click)="search()">Go</button></div>',
    // A template reference that does not export ngForm.
    '<div #local></div>',
  ],
  invalid: [
    {
      code: '<input [(ngModel)]="name">',
      errors: [
        {
          messageId: 'ngModel',
          data: { element: 'input' },
          line: 1,
          column: 8,
        },
      ],
    },
    {
      code: '<input [ngModel]="name">',
      errors: [
        {
          messageId: 'ngModel',
          data: { element: 'input' },
          line: 1,
          column: 8,
        },
      ],
    },
    {
      code: '<input ngModel>',
      errors: [
        {
          messageId: 'ngModel',
          data: { element: 'input' },
          line: 1,
          column: 8,
        },
      ],
    },
    {
      code: '<form #f="ngForm"></form>',
      errors: [
        {
          messageId: 'ngForm',
          data: { element: 'form' },
          line: 1,
          column: 7,
        },
      ],
    },
    {
      code: '<div ngForm></div>',
      errors: [
        {
          messageId: 'ngForm',
          data: { element: 'div' },
          line: 1,
          column: 6,
        },
      ],
    },
    {
      code: '<div ngModelGroup="address"></div>',
      errors: [
        {
          messageId: 'ngModelGroup',
          data: { element: 'div' },
          line: 1,
          column: 6,
        },
      ],
    },
    {
      // An element that is not in the allowedElements list.
      code: '<app-searchbar [(ngModel)]="query"></app-searchbar>',
      options: [{ allowedElements: ['app-toggle'] }],
      errors: [
        {
          messageId: 'ngModel',
          data: { element: 'app-searchbar' },
          line: 1,
          column: 16,
        },
      ],
    },
    {
      // allowedElements excuses ngModel only, never ngForm.
      code: '<app-panel [(ngModel)]="value" ngForm></app-panel>',
      options: [{ allowedElements: ['app-panel'] }],
      errors: [
        {
          messageId: 'ngForm',
          data: { element: 'app-panel' },
          line: 1,
          column: 32,
        },
      ],
    },
    {
      // allowedElements excuses ngModel only, never ngModelGroup.
      code: '<app-panel ngModelGroup="address" [(ngModel)]="value"></app-panel>',
      options: [{ allowedElements: ['app-panel'] }],
      errors: [
        {
          messageId: 'ngModelGroup',
          data: { element: 'app-panel' },
          line: 1,
          column: 12,
        },
      ],
    },
    {
      code: '<div ngModel ngForm></div>',
      errors: [
        {
          messageId: 'ngModel',
          data: { element: 'div' },
          line: 1,
          column: 6,
        },
        {
          messageId: 'ngForm',
          data: { element: 'div' },
          line: 1,
          column: 14,
        },
      ],
    },
    {
      code: '<form [formGroup]="form">\n  <div ngModelGroup="address"></div>\n</form>',
      errors: [
        {
          messageId: 'ngModelGroup',
          data: { element: 'div' },
          line: 2,
          column: 8,
        },
      ],
    },
  ],
});
