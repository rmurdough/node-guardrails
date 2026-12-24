@Component({
  selector: 'app-inline-form',
  template: `
    <section>
      <form [formGroup]="form"><input formControlName="name" /></form>
    </section>
  `,
})
export class InlineFormComponent {}
