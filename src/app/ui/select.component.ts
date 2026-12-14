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
        <option [value]="option.value" [selected]="option.value === value()">
          {{ option.label }}
        </option>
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
      background: var(--card);
      color: var(--ink);
      font: inherit;
      box-shadow: var(--shadow-sm);
      transition:
        border-color var(--ease) 0.18s,
        box-shadow var(--ease) 0.18s;
    }
    .ui-control:hover:not(:disabled) {
      border-color: var(--line);
    }
    .ui-control[aria-invalid='true'] {
      border-color: var(--bad);
    }
    .ui-control:focus-visible {
      outline: none;
      border-color: var(--accent);
      box-shadow: 0 0 0 3px var(--accent-soft);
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
