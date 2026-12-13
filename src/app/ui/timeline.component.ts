import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { BadgeTone, UiBadgeComponent } from './badge.component';
import { UiEmptyStateComponent } from './empty-state.component';
import { MoneyComponent } from './money.component';

export interface UiTimelineItem {
  readonly id?: string;
  readonly title: string;
  readonly timestamp: string;
  readonly subtitle?: string;
  readonly badge?: string;
  readonly tone?: BadgeTone;
  readonly amountKobo?: number;
}

@Component({
  selector: 'app-ui-timeline',
  imports: [UiBadgeComponent, UiEmptyStateComponent, MoneyComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (items().length === 0) {
      <app-ui-empty-state [title]="emptyTitle()" [message]="emptyMessage()" icon="clock" />
    } @else {
      <ol class="ui-timeline">
        @for (item of items(); track item.id ?? $index) {
          <li class="ui-timeline__item">
            <span
              class="ui-timeline__dot"
              [class]="'ui-timeline__dot ui-timeline__dot--' + (item.tone ?? 'neutral')"
              aria-hidden="true"
            ></span>
            <div class="ui-timeline__content">
              <div class="ui-timeline__row">
                <strong class="ui-timeline__title">{{ item.title }}</strong>
                @if (item.badge) {
                  <app-ui-badge [tone]="item.tone ?? 'neutral'">{{ item.badge }}</app-ui-badge>
                }
                @if (item.amountKobo !== undefined) {
                  <span class="ui-timeline__amount num">
                    <app-money [kobo]="item.amountKobo" />
                  </span>
                }
              </div>
              <div class="ui-timeline__meta">
                <span>{{ item.timestamp }}</span>
                @if (item.subtitle) {
                  <span>· {{ item.subtitle }}</span>
                }
              </div>
            </div>
          </li>
        }
      </ol>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .ui-timeline {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 14px;
    }
    .ui-timeline__item {
      position: relative;
      display: grid;
      grid-template-columns: 16px 1fr;
      gap: 12px;
      align-items: start;
    }
    .ui-timeline__item:not(:last-child)::before {
      content: '';
      position: absolute;
      left: 7px;
      top: 18px;
      bottom: -16px;
      width: 2px;
      background: var(--line);
    }
    .ui-timeline__dot {
      width: 10px;
      height: 10px;
      margin: 5px 3px 0;
      border: 1px solid color-mix(in oklab, var(--accent) 30%, var(--card));
      border-radius: 50%;
      background: var(--accent);
      box-shadow: 0 0 0 4px var(--card-2);
    }
    .ui-timeline__dot--good {
      background: var(--good);
    }
    .ui-timeline__dot--warn {
      background: var(--warn);
    }
    .ui-timeline__dot--bad {
      background: var(--bad);
    }
    .ui-timeline__dot--info {
      background: var(--info);
    }
    .ui-timeline__content {
      display: grid;
      gap: 4px;
      min-width: 0;
    }
    .ui-timeline__row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }
    .ui-timeline__title {
      color: var(--ink);
      font-size: var(--fs-md);
      font-weight: 600;
    }
    .ui-timeline__amount {
      margin-left: auto;
      font-weight: 700;
      color: var(--ink);
      font-size: var(--fs-md);
    }
    .ui-timeline__meta {
      font-size: var(--fs-xs);
      color: var(--muted);
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
  `,
})
export class UiTimelineComponent {
  /** Chronological timeline items to render. */
  readonly items = input.required<readonly UiTimelineItem[]>();
  /** Heading when no timeline items exist. */
  readonly emptyTitle = input('No activity yet');
  /** Optional message when no timeline items exist. */
  readonly emptyMessage = input('');
}
