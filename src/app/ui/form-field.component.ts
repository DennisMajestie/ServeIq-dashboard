import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-ui-form-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ui-field" [class.has-error]="!!error()">
      <label [attr.for]="for()">
        {{ label() }}
        @if (required()) {
          <span aria-hidden="true">*</span>
        }
      </label>
      <ng-content />
      @if (error()) {
        <small class="ui-field__error" role="alert">{{ error() }}</small>
      } @else if (hint()) {
        <small class="ui-field__hint">{{ hint() }}</small>
      }
    </div>
  `,
  styles: `
    .ui-field {
      display: grid;
      gap: 7px;
    }
    label {
      font-size: var(--fs-sm);
      font-weight: 600;
      color: var(--ink);
    }
    label span {
      color: var(--bad);
    }
    .ui-field__error {
      color: var(--bad);
      font-size: var(--fs-sm);
    }
    .ui-field__hint {
      color: var(--muted);
      font-size: var(--fs-sm);
    }
  `,
})
export class UiFormFieldComponent {
  /** Visible label text. */
  readonly label = input.required<string>();
  /** Id of the control this label points to. */
  readonly for = input('');
  /** Supporting text shown below the control. */
  readonly hint = input('');
  /** Validation message; switches the field into its error state. */
  readonly error = input('');
  /** Marks the field as required. */
  readonly required = input(false);
}
