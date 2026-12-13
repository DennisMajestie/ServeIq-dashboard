import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { AuditLog, showApiErrorToast } from '@ombria/shared';
import { ToastService } from '../../core/toast.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { OrderQueueActionsService } from './order-queue-actions.service';

@Component({
  selector: 'app-order-timeline-dialog',
  imports: [UiBadgeComponent, UiButtonComponent, UiDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="'Order Timeline — Table ' + data.tableLabel">
      @if (loading()) {
        <p>Loading...</p>
      } @else if (error()) {
        <p role="alert">{{ error() }}</p>
      } @else {
        @for (log of logs(); track log.id) {
          <div class="oq-log">
            <app-ui-badge [tone]="actionTone(log.action)">{{
              formatActionName(log.action)
            }}</app-ui-badge>
            <span class="muted">{{ formatActivityTime(log.createdAt) }}</span>
          </div>
        } @empty {
          <p>No activity recorded for this order.</p>
        }
      }
      <div dialog-actions><app-ui-button (click)="close()">Close</app-ui-button></div>
    </app-ui-dialog>
  `,
  styles: `
    .oq-log {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      border-radius: var(--r-sm);
      background: var(--well);
      font-size: var(--fs-sm);
    }
    .oq-log + .oq-log {
      margin-top: 6px;
    }
    p {
      padding: 20px 16px;
      border: 1px dashed var(--line-2);
      border-radius: var(--r-md);
      background: var(--well);
      text-align: center;
      color: var(--muted);
      font-size: var(--fs-sm);
    }
    [dialog-actions] {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class OrderTimelineDialogComponent implements OnInit {
  readonly data = inject<{ groupId: string; tableLabel: string }>(DIALOG_DATA);
  private readonly ref = inject(DialogRef);
  private readonly actions = inject(OrderQueueActionsService);
  private readonly toasts = inject(ToastService);
  readonly logs = signal<readonly AuditLog[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  ngOnInit(): void {
    this.actions.loadTimeline(this.data.groupId).then(
      (logs) => {
        this.logs.set(logs);
        this.loading.set(false);
      },
      (err: unknown) => {
        this.loading.set(false);
        this.error.set(showApiErrorToast(err, 'Could not load the order timeline'));
        this.toasts.toast(this.error(), { warn: true });
      },
    );
  }

  close(): void {
    this.ref.close();
  }

  actionTone(action: string): 'good' | 'bad' | 'info' | 'neutral' {
    if (action.includes('approve')) return 'good';
    if (action.includes('decline')) return 'bad';
    if (action.includes('deliver')) return 'info';
    return 'neutral';
  }

  formatActionName(action: string): string {
    const map: Record<string, string> = {
      'order.approve': 'Approved',
      'order.decline': 'Declined',
      'order.deliver': 'Delivered',
    };
    return (
      map[action] || action.replaceAll('_', ' ').replace(/\b\w/g, (char) => char.toUpperCase())
    );
  }

  formatActivityTime(value: string): string {
    const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
}
