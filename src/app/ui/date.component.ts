import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

@Component({
  selector: 'app-ui-date',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <input
      class="ui-control"
      type="date"
      [id]="id()"
      [value]="value()"
      [min]="min()"
      [max]="max()"
      [disabled]="disabled()"
      [attr.aria-invalid]="error() ? 'true' : null"
      (input)="value.set($any($event.target).value)"
    />
    @if (error()) {
      <small class="ui-control__error" role="alert">{{ error() }}</small>
    }
  `,
  styles: `
    .ui-control {
      width: 100%;
      height: 40px;
      padding: 0 12px;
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
export class UiDateComponent {
  /** Two-way bound ISO date string. */
  readonly value = model('');
  /** Id used by labels. */
  readonly id = input('ui-date');
  /** Earliest selectable date. */
  readonly min = input('');
  /** Latest selectable date. */
  readonly max = input('');
  /** Disables the control. */
  readonly disabled = input(false);
  /** Validation message; sets aria-invalid. */
  readonly error = input('');
}
