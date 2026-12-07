import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

@Component({
  selector: 'app-ui-switch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="ui-switch"
      role="switch"
      [id]="id()"
      [attr.aria-checked]="checked()"
      [attr.aria-label]="label()"
      [disabled]="disabled()"
      (click)="checked.set(!checked())"
    >
      <span class="ui-switch__thumb" aria-hidden="true"></span>
    </button>
  `,
  styles: `
    .ui-switch {
      width: 44px;
      height: 26px;
      padding: 3px;
      border: 0;
      border-radius: 20px;
      background: var(--line-2);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
    }
    .ui-switch[aria-checked='true'] {
      background: var(--accent);
    }
    .ui-switch__thumb {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: var(--card-3);
      transition: transform 0.2s var(--ease);
    }
    .ui-switch[aria-checked='true'] .ui-switch__thumb {
      transform: translateX(18px);
    }
    .ui-switch:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }
  `,
})
export class UiSwitchComponent {
  /** Two-way bound switch state. */
  readonly checked = model(false);
  /** Accessible name for the switch. */
  readonly label = input.required<string>();
  /** Id used by labels. */
  readonly id = input('ui-switch');
  /** Disables the switch. */
  readonly disabled = input(false);
}
