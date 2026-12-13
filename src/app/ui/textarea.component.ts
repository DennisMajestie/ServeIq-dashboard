import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

@Component({
  selector: 'app-ui-textarea',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <textarea
      class="ui-control"
      [id]="id()"
      [rows]="rows()"
      [placeholder]="placeholder()"
      [disabled]="disabled()"
      [value]="value()"
      [attr.aria-invalid]="error() ? 'true' : null"
      (input)="value.set($any($event.target).value)"
    ></textarea>
    @if (error()) {
      <small class="ui-control__error" role="alert">{{ error() }}</small>
    }
  `,
  styles: `
    .ui-control {
      width: 100%;
      padding: 10px 12px;
      resize: vertical;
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
    .ui-control::placeholder {
      color: var(--muted);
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
export class UiTextareaComponent {
  /** Two-way bound textarea value. */
  readonly value = model('');
  /** Id used by labels. */
  readonly id = input('ui-textarea');
  /** Visible row count. */
  readonly rows = input(4);
  /** Placeholder text. */
  readonly placeholder = input('');
  /** Disables the control. */
  readonly disabled = input(false);
  /** Validation message; sets aria-invalid. */
  readonly error = input('');
}
