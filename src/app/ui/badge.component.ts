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
      border: 1px solid var(--line);
      border-radius: var(--r-full);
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
      animation: ui-badge-pulse 2s ease-in-out infinite;
    }
    @keyframes ui-badge-pulse {
      0%,
      100% {
        opacity: 0.45;
        box-shadow: 0 0 0 0 currentColor;
      }
      50% {
        opacity: 1;
        box-shadow: 0 0 0 3px color-mix(in oklab, currentColor 20%, transparent);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .ui-badge__dot {
        animation: none;
      }
    }
    :host(.ui-badge--good) {
      background: var(--good-soft);
      color: var(--good);
    }
    :host(.ui-badge--warn) {
      background: var(--warn-soft);
      color: var(--warn);
    }
    :host(.ui-badge--bad) {
      background: var(--bad-soft);
      color: var(--bad);
    }
    :host(.ui-badge--info) {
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
