import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export interface UiStep {
  readonly id: string;
  readonly label: string;
}

@Component({
  selector: 'app-ui-stepper',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="ui-stepper" aria-label="Progress">
      @for (step of steps(); track step.id; let i = $index) {
        <li
          class="ui-stepper__step"
          [class.is-done]="i < active()"
          [class.is-current]="i === active()"
          [attr.aria-current]="i === active() ? 'step' : null"
        >
          <span class="ui-stepper__dot">{{ i < active() ? '✓' : i + 1 }}</span>
          <span class="ui-stepper__label">{{ step.label }}</span>
        </li>
      }
    </ol>
  `,
  styles: `
    .ui-stepper {
      display: flex;
      gap: 8px;
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .ui-stepper__step {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--muted);
      font-size: var(--fs-md);
    }
    .ui-stepper__step + .ui-stepper__step::before {
      content: '';
      width: 24px;
      height: 1px;
      background: var(--line);
      margin-right: 8px;
    }
    .ui-stepper__dot {
      display: inline-grid;
      place-items: center;
      width: 26px;
      height: 26px;
      border: 1px solid var(--line);
      border-radius: 50%;
      background: var(--card);
      color: var(--muted);
      font-weight: 700;
      box-shadow: var(--shadow-sm);
    }
    .ui-stepper__step.is-done .ui-stepper__dot {
      background: var(--good-soft);
      color: var(--good);
      border-color: color-mix(in oklab, var(--good) 24%, var(--good-soft));
    }
    .ui-stepper__step.is-current .ui-stepper__dot {
      background: var(--accent);
      color: var(--accent-ink);
      border-color: var(--accent);
    }
    .ui-stepper__step.is-current .ui-stepper__label {
      color: var(--ink);
      font-weight: 600;
    }
  `,
})
export class UiStepperComponent {
  /** Ordered steps of the wizard. */
  readonly steps = input.required<readonly UiStep[]>();
  /** Zero-based index of the current step. */
  readonly active = input(0);
}
