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
              {{ value.completed }} of {{ value.total }} items done. {{ value.errorMessage }}
            } @else {
              Item {{ value.completed + 1 }} of {{ value.total }}...
            }
          </span>
          @if (value.failed) {
            <app-ui-button size="sm" variant="secondary" icon="refresh" (click)="retry.emit()"
              >Try the rest again</app-ui-button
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
                {{ processingGroup() ? 'Clearing...' : 'Mark as collected' }}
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
                      ? 'Try again'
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
      gap: var(--gap);
      padding: 18px;
      border: 1px solid var(--line);
      border-radius: var(--r-lg);
      background: var(--card);
      box-shadow: var(--shadow-sm);
      transition:
        border-color 0.2s var(--ease),
        box-shadow 0.2s var(--ease);
    }
    .oq-card:hover {
      border-color: var(--line-2);
      box-shadow: var(--shadow);
    }
    .oq-card__head,
    .oq-card__body,
    .oq-card__actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
    }
    .oq-card__head > span:first-child {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .oq-card__head > span.muted {
      margin-left: auto;
    }
    .oq-card__head .num {
      color: var(--accent-text);
      font-weight: 700;
    }
    .oq-countdown {
      display: inline-flex;
      align-items: center;
      min-height: 28px;
      padding: 0 10px;
      border-radius: var(--r-full);
      background: var(--well);
      font-family: var(--font-mono, monospace);
      font-variant-numeric: tabular-nums;
      font-weight: 700;
      transition:
        background 0.2s var(--ease),
        color 0.2s var(--ease);
    }
    .oq-countdown--urgent {
      color: var(--bad);
      background: var(--bad-soft);
    }
    .oq-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      flex-basis: 100%;
      padding-top: 2px;
    }
    .oq-tags > span.muted {
      display: inline-flex;
      align-items: center;
      min-height: 24px;
      padding: 0 10px;
      border-radius: var(--r-full);
      background: var(--well);
      font-size: var(--fs-xs);
    }
    .oq-progress {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding: 10px 12px;
      border-left: 3px solid var(--accent);
      border-radius: var(--r-sm);
      background: var(--accent-soft);
      font-size: var(--fs-sm);
      color: var(--ink-2);
    }
    .oq-progress--error {
      border-left-color: var(--bad);
      background: var(--bad-soft);
      color: var(--bad);
    }
    .oq-failure {
      display: block;
      margin-top: 4px;
      font-size: var(--fs-xs);
    }
    .oq-card__actions {
      justify-content: flex-end;
      gap: 8px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
    .oq-card__actions app-ui-button {
      min-height: 34px;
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
