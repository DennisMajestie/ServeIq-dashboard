import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { UiDateComponent } from './date.component';
import { UiFormFieldComponent } from './form-field.component';

@Component({
  selector: 'app-ui-date-range',
  imports: [UiDateComponent, UiFormFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ui-range">
      <app-ui-form-field label="From" for="ui-range-start">
        <app-ui-date
          id="ui-range-start"
          [value]="start()"
          [max]="end()"
          (valueChange)="start.set($event)"
          [error]="error()"
        />
      </app-ui-form-field>
      <app-ui-form-field label="To" for="ui-range-end">
        <app-ui-date
          id="ui-range-end"
          [value]="end()"
          [min]="start()"
          (valueChange)="end.set($event)"
          [error]="error()"
        />
      </app-ui-form-field>
    </div>
  `,
  styles: `
    .ui-range {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    @media (max-width: 480px) {
      .ui-range {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class UiDateRangeComponent {
  /** Two-way bound start date. */
  readonly start = model('');
  /** Two-way bound end date. */
  readonly end = model('');
  /** Validation message applied to both dates. */
  readonly error = input('');
}
