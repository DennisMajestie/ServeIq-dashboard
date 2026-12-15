import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { UiButtonComponent } from '../../ui/button.component';
import { UiIconComponent } from '../../ui/icon.component';

@Component({
  selector: 'app-tab-actions-bar',
  imports: [UiButtonComponent, UiIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="td-actions">
      <app-ui-button
        variant="secondary"
        [disabled]="busy() || !canTransfer()"
        [loading]="transferPending()"
        (click)="transfer.emit()"
      >
        <app-ui-icon name="arrowUp" [size]="14" />
        Move to another table
      </app-ui-button>
      @if (canMerge()) {
        <app-ui-button
          variant="secondary"
          [disabled]="busy() || !hasOpenTabs()"
          [loading]="mergePending()"
          (click)="merge.emit()"
        >
          <app-ui-icon name="grid" [size]="14" />
          Join with another tab
        </app-ui-button>
      }
      <app-ui-button
        variant="danger"
        [disabled]="busy()"
        [loading]="voidPending()"
        (click)="voidTab.emit()"
      >
        <app-ui-icon name="alert" [size]="14" />
        Cancel tab
      </app-ui-button>
      <app-ui-button [disabled]="busy()" [loading]="closePending()" (click)="closeTab.emit()">
        <app-ui-icon name="check" [size]="14" />
        Make Bill
      </app-ui-button>
      <app-ui-button variant="secondary" (click)="viewBill.emit()">
        <app-ui-icon name="info" [size]="14" />
        View Bill
      </app-ui-button>
    </div>
  `,
  styles: `
    .td-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      padding: var(--gap);
      border: 1px solid var(--line);
      border-radius: var(--r-lg);
      background: var(--card);
      box-shadow: var(--shadow-sm);
    }
  `,
})
export class TabActionsBarComponent {
  readonly canTransfer = input(false);
  readonly canMerge = input(false);
  readonly hasOpenTabs = input(false);
  /** True while any tab-level action (transfer, merge, void, close, discount) is in flight. */
  readonly busy = input(false);
  readonly transferPending = input(false);
  readonly mergePending = input(false);
  readonly voidPending = input(false);
  readonly closePending = input(false);

  readonly transfer = output<void>();
  readonly merge = output<void>();
  readonly voidTab = output<void>();
  readonly closeTab = output<void>();
  readonly viewBill = output<void>();
}
