import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

@Component({
  selector: 'app-ui-checkbox',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="ui-check">
      <input
        type="checkbox"
        [id]="id()"
        [checked]="checked()"
        [disabled]="disabled()"
        [attr.aria-invalid]="error() ? 'true' : null"
        (change)="checked.set($any($event.target).checked)"
      />
      <span>{{ label() }}</span>
    </label>
    @if (error()) {
      <small class="ui-check__error" role="alert">{{ error() }}</small>
    }
  `,
  styles: `
    .ui-check {
      display: inline-flex;
      align-items: center;
      gap: 9px;
      color: var(--ink);
      font-size: var(--fs-md);
      cursor: pointer;
    }
    input {
      width: 18px;
      height: 18px;
      accent-color: var(--accent);
      cursor: pointer;
    }
    input:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }
    .ui-check__error {
      display: block;
      color: var(--bad);
      font-size: var(--fs-sm);
    }
  `,
})
export class UiCheckboxComponent {
  /** Two-way bound checked state. */
  readonly checked = model(false);
  /** Visible label text. */
  readonly label = input.required<string>();
  /** Id used by labels. */
  readonly id = input('ui-checkbox');
  /** Disables the control. */
  readonly disabled = input(false);
  /** Validation message; sets aria-invalid. */
  readonly error = input('');
}
