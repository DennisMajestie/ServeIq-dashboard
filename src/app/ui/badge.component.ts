import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type BadgeTone = 'neutral' | 'good' | 'warn' | 'bad' | 'info';

@Component({
  selector: 'app-ui-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': '"ui-badge ui-badge--" + tone()' },
  template: `
    @if (dot()) {
      <span class="ui-badge__dot" aria-hidden="true"></span>
    }
    <ng-content />
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 24px;
      padding: 0 9px;
      border-radius: var(--r-sm);
      font-size: var(--fs-xs);
      font-weight: 600;
      background: var(--well);
      color: var(--ink);
    }
    .ui-badge__dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: currentColor;
    }
    .ui-badge--good {
      background: var(--good-soft);
      color: var(--good);
    }
    .ui-badge--warn {
      background: var(--warn-soft);
      color: var(--warn);
    }
    .ui-badge--bad {
      background: var(--bad-soft);
      color: var(--bad);
    }
    .ui-badge--info {
      background: var(--info-soft);
      color: var(--info);
    }
  `,
})
export class UiBadgeComponent {
  /** Semantic colour tone. */
  readonly tone = input<BadgeTone>('neutral');
  /** Shows a small status dot before the label. */
  readonly dot = input(false);
}
