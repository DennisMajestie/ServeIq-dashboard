import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Tab } from '@ombria/shared';
import { BadgeTone, UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiIconComponent } from '../../ui/icon.component';

@Component({
  selector: 'app-tab-detail-header',
  imports: [UiBadgeComponent, UiButtonComponent, UiIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="td-header">
      <app-ui-button variant="ghost" size="sm" aria-label="Back" (click)="back.emit()">
        <app-ui-icon name="chevronLeft" [size]="18" />
      </app-ui-button>
      <div class="td-header__text">
        <h1>
          Tab <code>{{ shortId() }}...</code>
        </h1>
        @if (tab(); as current) {
          <p>
            Table: {{ current.tableId || '—' }} | Status:
            <app-ui-badge [tone]="statusTone()">{{ current.status }}</app-ui-badge>
          </p>
        }
      </div>
    </header>
  `,
  styles: `
    .td-header {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      margin-bottom: var(--gap);
    }
    .td-header__text {
      display: grid;
      gap: 4px;
    }
    h1 {
      margin: 0;
      font-size: var(--fs-2xl);
      font-weight: 600;
      letter-spacing: -0.02em;
      color: var(--ink);
    }
    code {
      font-family: var(--font-mono, monospace);
      font-size: var(--fs-lg);
      padding: 2px 8px;
      border-radius: var(--r-sm);
      background: var(--card-2);
      color: var(--brand);
    }
    p {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      margin: 0;
      color: var(--muted);
      font-size: var(--fs-sm);
    }
  `,
})
export class TabDetailHeaderComponent {
  readonly tab = input<Tab | null>(null);
  readonly back = output<void>();

  readonly shortId = computed(() => this.tab()?.id?.slice(0, 8) ?? '');

  statusTone(): BadgeTone {
    switch (this.tab()?.status) {
      case 'open':
        return 'good';
      case 'billed':
        return 'info';
      case 'paid':
        return 'neutral';
      case 'voided':
        return 'bad';
      default:
        return 'neutral';
    }
  }
}
