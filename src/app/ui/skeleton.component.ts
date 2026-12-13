import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-ui-skeleton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="ui-skeleton"
      [class.ui-skeleton--circle]="circle()"
      [style.width]="width()"
      [style.height]="height()"
      aria-hidden="true"
    ></span>
  `,
  styles: `
    .ui-skeleton {
      display: block;
      border-radius: var(--r-sm);
      background: linear-gradient(90deg, var(--card-2) 25%, var(--line) 50%, var(--card-2) 75%);
      background-size: 200% 100%;
      animation: ui-shimmer 1.3s linear infinite;
    }
    .ui-skeleton--circle {
      border-radius: 50%;
    }
    @keyframes ui-shimmer {
      to {
        background-position: -200% 0;
      }
    }
  `,
})
export class UiSkeletonComponent {
  /** CSS width of the placeholder. */
  readonly width = input('100%');
  /** CSS height of the placeholder. */
  readonly height = input('14px');
  /** Renders a circle instead of a rounded rectangle. */
  readonly circle = input(false);
}
