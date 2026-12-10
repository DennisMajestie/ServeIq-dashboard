import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { OrderGroup } from '@ombria/shared';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { MoneyComponent } from '../../ui/money.component';
import { GroupProgress, PickupFailure } from './order-queue-actions.service';

export type OrderQueueTab = 'pending' | 'preparing' | 'ready' | 'cash';

@Component({
  selector: 'app-order-queue-card',
  imports: [MoneyComponent, UiBadgeComponent, UiButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="oq-card">
      <header class="oq-card__head">
        <span>
          <strong>Table {{ tableLabel() }}</strong>
          <app-ui-badge [tone]="group().tabType === 'takeaway' ? 'warn' : 'info'">
            {{ group().tabType === 'takeaway' ? 'Takeaway' : 'Dine In' }}
          </app-ui-badge>
        </span>
        <span class="muted">{{ formatTime(group().createdAt) }}</span>
        @if (tab() === 'preparing') {
          <span class="oq-countdown" [class.oq-countdown--urgent]="remainingSeconds() <= 60">
            {{ countdown() }}
          </span>
        } @else {
          <span class="num"><app-money [kobo]="amount()" /></span>
        }
      </header>

      <div class="oq-card__body">
        <span class="muted">{{ waiterLabel() }}</span>
        @if (group().departmentName) {
          <app-ui-badge tone="info">{{ group().departmentName }}</app-ui-badge>
        }
        @if (tab() === 'ready') {
          <app-ui-badge tone="good">Ready</app-ui-badge>
        }
        @if (tab() === 'cash') {
          <span class="muted">Awaiting cash payment at the counter</span>
        }
        <div class="oq-tags">
          @for (item of visibleItems(); track item.id) {
            <app-ui-badge tone="neutral">{{ item.menuItemName }} x{{ item.quantity }}</app-ui-badge>
          }
          @if (hiddenCount() > 0) {
            <span class="muted">+{{ hiddenCount() }} more</span>
          }
        </div>
      </div>

      @if (progress(); as value) {
        <div class="oq-progress" [class.oq-progress--error]="value.failed">
          <span>
            @if (value.failed) {
              Failed at {{ value.completed + 1 }} of {{ value.total }} — {{ value.errorMessage }}
            } @else {
              Processing {{ value.completed + 1 }} of {{ value.total }}...
            }
          </span>
          @if (value.failed) {
            <app-ui-button size="sm" variant="secondary" icon="refresh" (click)="retry.emit()"
              >Retry Remaining</app-ui-button
            >
          }
        </div>
      }

      @if (pickupFailures().length > 0) {
        <div class="oq-progress oq-progress--error" role="alert">
          <span>
            Pickup not confirmed for {{ pickupFailures().length }} of
            {{ group().items.length }} items:
            @for (failure of pickupFailures(); track failure.item.id) {
              <span class="oq-failure"
                >{{ failure.item.menuItemName }} — {{ failure.message }}</span
              >
            }
          </span>
        </div>
      }

      <footer class="row-actions oq-card__actions">
        @switch (tab()) {
          @case ('pending') {
            <app-ui-button
              size="sm"
              icon="check"
              [disabled]="busy() || processingGroup()"
              [loading]="processingGroup()"
              (click)="approve.emit()"
            >
              {{ processingGroup() ? 'Approving...' : 'Approve' }}
            </app-ui-button>
            <app-ui-button
              size="sm"
              variant="danger"
              icon="ban"
              [disabled]="busy() || processingGroup()"
              [loading]="processingGroup()"
              (click)="decline.emit()"
            >
              {{ processingGroup() ? 'Processing...' : 'Decline' }}
            </app-ui-button>
          }
          @case ('ready') {
            @if (selfService()) {
              <app-ui-button
                size="sm"
                variant="success"
                icon="check"
                [disabled]="busy() || processingGroup()"
                [loading]="processingGroup()"
                (click)="letGo.emit()"
              >
                {{ processingGroup() ? 'Clearing...' : 'Let it go' }}
              </app-ui-button>
              <app-ui-badge tone="info">Self-service</app-ui-badge>
            } @else {
              <app-ui-button
                size="sm"
                icon="check"
                [disabled]="pickingUp() || processingGroup()"
                [loading]="pickingUp()"
                (click)="pickup.emit()"
              >
                {{
                  pickingUp()
                    ? 'Confirming...'
                    : pickupFailures().length > 0
                      ? 'Retry Failed Pickups'
                      : 'Confirm Pickup'
                }}
              </app-ui-button>
            }
          }
          @case ('cash') {
            <app-ui-button
              size="sm"
              icon="card"
              [disabled]="cashProcessing() || cashRemoving()"
              [loading]="cashProcessing()"
              (click)="cashConfirm.emit()"
            >
              {{ cashProcessing() ? 'Confirming...' : 'Confirm Cash Payment' }}
            </app-ui-button>
            <app-ui-button
              size="sm"
              variant="secondary"
              icon="trash"
              [disabled]="cashProcessing() || cashRemoving()"
              [loading]="cashRemoving()"
              (click)="cashRemove.emit()"
            >
              {{ cashRemoving() ? 'Removing...' : 'Remove' }}
            </app-ui-button>
          }
        }
        <app-ui-button size="sm" variant="ghost" icon="clock" (click)="timeline.emit()"
          >Timeline</app-ui-button
        >
      </footer>
    </article>
  `,
  styles: `
    .oq-card {
      display: grid;
      gap: 14px;
      padding: 18px;
      border: 1px solid var(--line);
      border-radius: var(--r-lg);
      background: var(--card);
    }
    .oq-card__head,
    .oq-card__body,
    .oq-card__actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
    }
    .oq-card__head > span:first-child {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .oq-card__head > span.muted {
      margin-left: auto;
    }
    .oq-countdown {
      font-family: var(--font-mono, monospace);
    }
    .oq-countdown--urgent {
      color: var(--bad);
      font-weight: 700;
    }
    .oq-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      flex-basis: 100%;
      padding-top: 2px;
    }
    .oq-progress {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      font-size: var(--fs-sm);
      color: var(--muted);
    }
    .oq-progress--error {
      color: var(--bad);
    }
    .oq-failure {
      display: block;
    }
    .oq-card__actions {
      justify-content: flex-end;
      padding-top: 4px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class OrderQueueCardComponent {
  readonly group = input.required<OrderGroup>();
  readonly tab = input.required<OrderQueueTab>();
  readonly tableLabel = input('');
  readonly waiterLabel = input('');
  readonly selfService = input(false);
  readonly progress = input<GroupProgress | null>(null);
  readonly busy = input(false);
  readonly processingGroup = input(false);
  readonly cashProcessing = input(false);
  readonly cashRemoving = input(false);
  readonly pickingUp = input(false);
  /** Item id -> backend message for failed pickups (shared across the queue). */
  readonly pickupErrors = input<ReadonlyMap<string, string>>(new Map());
  readonly pickupFailures = computed<readonly PickupFailure[]>(() => {
    const errors = this.pickupErrors();
    return this.group()
      .items.filter((item) => !item._actionDone && errors.has(item.id))
      .map((item) => ({ item, message: errors.get(item.id) ?? '' }));
  });
  readonly remainingSeconds = input(0);
  readonly countdown = input('');
  readonly approve = output<void>();
  readonly decline = output<void>();
  readonly timeline = output<void>();
  readonly pickup = output<void>();
  readonly letGo = output<void>();
  readonly cashConfirm = output<void>();
  readonly cashRemove = output<void>();
  readonly retry = output<void>();

  readonly visibleItems = () => {
    const limit = this.tab() === 'pending' ? 4 : 3;
    return this.group().items.slice(0, limit);
  };
  readonly hiddenCount = () => Math.max(0, this.group().items.length - this.visibleItems().length);
  readonly amount = () =>
    this.tab() === 'cash'
      ? (this.group().billTotalKobo ?? this.group().totalKobo)
      : this.group().totalKobo;

  formatTime(value: string): string {
    return value
      ? new Date(value).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
      : '';
  }
}
