import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

export interface UiOption {
  readonly value: string;
  readonly label: string;
}

@Component({
  selector: 'app-ui-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <select
      class="ui-control"
      [id]="id()"
      [disabled]="disabled()"
      [value]="value()"
      [attr.aria-invalid]="error() ? 'true' : null"
      (change)="value.set($any($event.target).value)"
    >
      @if (placeholder()) {
        <option value="">{{ placeholder() }}</option>
      }
      @for (option of options(); track option.value) {
        <option [value]="option.value">{{ option.label }}</option>
      }
    </select>
    @if (error()) {
      <small class="ui-control__error" role="alert">{{ error() }}</small>
    }
  `,
  styles: `
    .ui-control {
      width: 100%;
      height: 40px;
      padding: 0 10px;
      border: 1px solid var(--line-2);
      border-radius: var(--r-sm);
      background: var(--sheet);
      color: var(--ink);
      font: inherit;
    }
    .ui-control[aria-invalid='true'] {
      border-color: var(--bad);
    }
    .ui-control:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 1px;
    }
    .ui-control__error {
      color: var(--bad);
      font-size: var(--fs-sm);
    }
  `,
})
export class UiSelectComponent {
  /** Two-way bound selected value. */
  readonly value = model('');
  /** Available options. */
  readonly options = input.required<readonly UiOption[]>();
  /** Id used by labels. */
  readonly id = input('ui-select');
  /** Empty-option label; omit to remove the empty option. */
  readonly placeholder = input('');
  /** Disables the control. */
  readonly disabled = input(false);
  /** Validation message; sets aria-invalid. */
  readonly error = input('');
}
