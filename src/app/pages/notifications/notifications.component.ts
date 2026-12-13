import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Notification, NotificationsApiService, showApiErrorToast } from '@ombria/shared';
import { ToastService } from '../../core/toast.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { DialogService } from '../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { IconName, UiIconComponent } from '../../ui/icon.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

@Component({
  selector: 'app-notifications',
  imports: [
    DatePipe,
    UiBadgeComponent,
    UiButtonComponent,
    UiEmptyStateComponent,
    UiIconComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Notifications</h1>
      </div>
      <div class="phead__actions">
        @if (unreadCount() > 0) {
          <app-ui-button variant="secondary" [loading]="markingAll()" (click)="markAllRead()">
            <app-ui-icon name="check" [size]="16" />
            Mark all as read
          </app-ui-button>
        }
      </div>
    </div>

    @if (loading()) {
      <div class="notif-list" aria-busy="true">
        @for (item of [0, 1, 2]; track item) {
          <section class="card">
            <app-ui-skeleton width="180px" height="16px" />
            <app-ui-skeleton height="24px" />
          </section>
        }
      </div>
    } @else if (notifications().length === 0) {
      <section class="card">
        <app-ui-empty-state icon="info" title="No notifications yet" />
      </section>
    } @else {
      <div class="notif-list">
        @for (n of notifications(); track n.id) {
          <article class="card notif-card" [class.notif-card--unread]="!n.isRead">
            <span class="notif-icon" [class]="'notif-icon notif-icon--' + toneFor(n.type)">
              <app-ui-icon [name]="iconFor(n.type)" [size]="18" />
            </span>

            <div class="notif-body">
              <div class="notif-head">
                <h2>{{ n.title }}</h2>
                @if (!n.isRead) {
                  <app-ui-badge tone="info">Unread</app-ui-badge>
                }
                <small class="notif-time muted">{{ n.createdAt | date: 'MMM d, h:mm a' }}</small>
              </div>
              <p>{{ n.message }}</p>
            </div>

            @if (!n.isRead) {
              <app-ui-button
                variant="ghost"
                size="sm"
                title="Mark as read"
                aria-label="Mark as read"
                [loading]="markingIds().has(n.id)"
                (click)="markRead(n.id)"
              >
                <app-ui-icon name="check" [size]="16" />
              </app-ui-button>
            }
          </article>
        }
      </div>
    }
  `,
  styles: `
    .notif-list {
      display: grid;
      gap: 12px;
      max-width: 840px;
    }
    .notif-card {
      display: flex;
      align-items: flex-start;
      gap: 14px;
      padding: 16px;
      box-shadow: var(--shadow-sm);
    }
    .notif-card--unread {
      border-left: 3px solid var(--accent);
      background: linear-gradient(90deg, var(--accent-soft), var(--card) 40%);
    }
    .notif-icon {
      width: 40px;
      height: 40px;
      border-radius: var(--r-md);
      display: grid;
      place-items: center;
      flex: none;
      background: var(--well);
      color: var(--ink);
    }
    .notif-icon--bad {
      background: var(--bad-soft);
      color: var(--bad);
    }
    .notif-icon--good {
      background: var(--good-soft);
      color: var(--good);
    }
    .notif-icon--warn {
      background: var(--warn-soft);
      color: var(--warn);
    }
    .notif-body {
      flex: 1;
      min-width: 0;
    }
    .notif-head {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 6px;
    }
    .notif-head h2 {
      margin: 0;
      font-size: var(--fs-md);
      font-weight: 600;
      color: var(--ink);
    }
    .notif-time {
      margin-left: auto;
    }
    .notif-body p {
      margin: 0;
      color: var(--muted);
      font-size: var(--fs-md);
      line-height: 1.5;
    }
  `,
})
export class NotificationsComponent implements OnInit {
  private readonly notificationsApi = inject(NotificationsApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);

  private readonly markingIds = signal<ReadonlySet<string>>(new Set<string>());

  readonly notifications = signal<Notification[]>([]);
  readonly loading = signal(false);
  readonly markingAll = signal(false);

  readonly unreadCount = computed(() => this.notifications().filter((n) => !n.isRead).length);

  ngOnInit(): void {
    this.loadNotifications();
  }

  private loadNotifications(): void {
    this.loading.set(true);
    this.notificationsApi.list().subscribe({
      next: (data) => {
        this.notifications.set(Array.isArray(data) ? data : []);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Failed to load notifications'), { warn: true });
      },
    });
  }

  markRead(id: string): void {
    // Guard against concurrent reads for the same notification (double-click).
    if (this.markingIds().has(id)) return;
    this.markingIds.update((set) => new Set(set).add(id));
    this.notificationsApi.markRead(id).subscribe({
      next: () => {
        this.markingIds.update((set) => {
          const next = new Set(set);
          next.delete(id);
          return next;
        });
        this.notifications.update((list) =>
          list.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
        );
      },
      error: (err) => {
        this.markingIds.update((set) => {
          const next = new Set(set);
          next.delete(id);
          return next;
        });
        this.toasts.toast(showApiErrorToast(err, 'Could not mark notification as read'), {
          warn: true,
        });
      },
    });
  }

  async markAllRead(): Promise<void> {
    if (this.markingAll()) return;
    const confirmed = await this.dialogs.confirm({
      title: 'Mark all as read?',
      message: 'All unread notifications will be marked as read.',
      confirmLabel: 'Yes',
      cancelLabel: 'No',
    });
    if (!confirmed) return;
    if (this.markingAll()) return;
    this.markingAll.set(true);

    this.notificationsApi.markAllRead().subscribe({
      next: () => {
        this.markingAll.set(false);
        this.notifications.update((list) => list.map((n) => ({ ...n, isRead: true })));
      },
      error: (err) => {
        this.markingAll.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Could not mark all as read'), { warn: true });
      },
    });
  }

  iconFor(type: string): IconName {
    switch (type) {
      case 'low_stock':
        return 'alert';
      case 'shift_reminder':
        return 'clock';
      case 'payment':
        return 'card';
      default:
        return 'info';
    }
  }

  toneFor(type: string): string {
    switch (type) {
      case 'low_stock':
        return 'bad';
      case 'shift_reminder':
        return 'warn';
      case 'payment':
        return 'good';
      default:
        return 'info';
    }
  }
}
