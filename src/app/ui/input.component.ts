import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

@Component({
  selector: 'app-ui-input',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <input
      class="ui-control"
      [id]="id()"
      [type]="type()"
      [placeholder]="placeholder()"
      [disabled]="disabled()"
      [value]="value()"
      [attr.aria-invalid]="error() ? 'true' : null"
      [attr.aria-describedby]="error() ? id() + '-error' : null"
      (input)="value.set($any($event.target).value)"
    />
    @if (error()) {
      <small class="ui-control__error" [id]="id() + '-error'" role="alert">{{ error() }}</small>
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
export class UiInputComponent {
  /** Two-way bound input value. */
  readonly value = model('');
  /** Id used by labels and aria-describedby. */
  readonly id = input('ui-input');
  /** Native input type. */
  readonly type = input('text');
  /** Placeholder text. */
  readonly placeholder = input('');
  /** Disables the control. */
  readonly disabled = input(false);
  /** Validation message; sets aria-invalid. */
  readonly error = input('');
}
