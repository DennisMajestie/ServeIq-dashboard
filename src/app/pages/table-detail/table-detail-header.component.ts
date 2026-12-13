import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { BadgeTone, UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiIconComponent } from '../../ui/icon.component';

@Component({
  selector: 'app-table-detail-header',
  imports: [UiBadgeComponent, UiButtonComponent, UiIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <div class="td-heading">
          <app-ui-button
            variant="ghost"
            size="sm"
            aria-label="Back to tables"
            (click)="back.emit()"
          >
            <app-ui-icon name="chevronLeft" [size]="18" />
          </app-ui-button>
          <h1>Table {{ title() }}</h1>
          <app-ui-badge [tone]="tone()" [dot]="true">{{ statusLabel() }}</app-ui-badge>
        </div>
      </div>
      <div class="phead__actions">
        <app-ui-button variant="secondary" (click)="viewHistory.emit()">
          View History
        </app-ui-button>
        <app-ui-button variant="secondary" (click)="edit.emit()">Edit Table</app-ui-button>
      </div>
    </div>
  `,
  styles: `
    .phead {
      margin-bottom: var(--gap);
    }
    .td-heading {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
    }
    h1 {
      margin: 0;
      font-size: var(--fs-2xl);
      font-weight: 600;
      letter-spacing: -0.02em;
      color: var(--ink);
    }
  `,
})
export class TableDetailHeaderComponent {
  readonly title = input.required<string>();
  readonly status = input.required<string>();

  readonly back = output<void>();
  readonly viewHistory = output<void>();
  readonly edit = output<void>();

  readonly statusLabel = computed(() => {
    const value = this.status() || 'available';
    return value.charAt(0).toUpperCase() + value.slice(1);
  });

  readonly tone = computed<BadgeTone>(() => {
    switch (this.status()) {
      case 'open':
      case 'available':
        return 'good';
      case 'paid':
        return 'info';
      case 'voided':
      case 'inactive':
        return 'bad';
      case 'occupied':
      case 'reserved':
        return 'warn';
      default:
        return 'neutral';
    }
  });
}
