import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { UiIconComponent, type IconName } from './icon.component';

@Component({
  selector: 'app-ui-empty-state',
  imports: [UiIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ui-empty">
      @if (icon()) {
        <app-ui-icon [name]="icon()!" [size]="32" />
      }
      <h3>{{ title() }}</h3>
      @if (message()) {
        <p>{{ message() }}</p>
      }
      <ng-content />
    </div>
  `,
  styles: `
    .ui-empty {
      display: grid;
      justify-items: center;
      align-content: center;
      gap: 8px;
      min-height: 200px;
      padding: 24px;
      text-align: center;
      color: var(--muted);
    }
    h3 {
      margin: 0;
      color: var(--ink);
      font-size: var(--fs-lg);
    }
    p {
      margin: 0;
      max-width: 42ch;
      font-size: var(--fs-md);
    }
  `,
})
export class UiEmptyStateComponent {
  /** Heading shown in the empty state. */
  readonly title = input.required<string>();
  /** Optional supporting message. */
  readonly message = input('');
  /** Optional icon name. */
  readonly icon = input<IconName | null>(null);
}
