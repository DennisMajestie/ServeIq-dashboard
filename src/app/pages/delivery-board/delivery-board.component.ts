import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  DeliveryJob,
  DeliveriesApiService,
  RidersApiService,
  showApiErrorToast,
} from '@ombria/shared';
import { finalize } from 'rxjs';
import { ToastService } from '../../core/toast.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { UiIconComponent } from '../../ui/icon.component';
import { MoneyComponent } from '../../ui/money.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

@Component({
  selector: 'app-delivery-board',
  imports: [
    MoneyComponent,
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
        <h1>Delivery Board</h1>
        <p>Available jobs and your current deliveries.</p>
      </div>
      <app-ui-button
        [variant]="isOnline() ? 'secondary' : 'primary'"
        [disabled]="togglingOnline()"
        [loading]="togglingOnline()"
        (click)="toggleOnline()"
      >
        {{ isOnline() ? 'Go Offline' : 'Go Online' }}
      </app-ui-button>
    </div>

    <section class="card dlv-earnings">
      <span class="muted">Earnings (delivered)</span>
      <strong class="num"><app-money [kobo]="earnings()" /></strong>
    </section>

    @if (loading()) {
      <section class="card dlv-loading" aria-busy="true">
        @for (line of [0, 1, 2]; track line) {
          <app-ui-skeleton height="72px" />
        }
      </section>
    } @else {
      <section class="card">
        <header><strong>Available deliveries</strong></header>
        @for (job of availableJobs(); track job.id) {
          <article class="dlv-card">
            <div class="dlv-card__head">
              <strong>{{ job.customerName || 'Customer' }}</strong>
              <app-ui-badge tone="info">{{ statusLabel(job.status) }}</app-ui-badge>
            </div>
            <p class="dlv-card__address">
              <app-ui-icon name="info" [size]="14" />
              {{ job.deliveryDetails?.address || 'Address not provided' }}
            </p>
            @if (job.deliveryDetails?.phone) {
              <a [href]="'tel:' + job.deliveryDetails?.phone">{{ job.deliveryDetails?.phone }}</a>
            }
            @if (job.deliveryDetails?.notes) {
              <p class="muted">{{ job.deliveryDetails?.notes }}</p>
            }
            <div class="dlv-card__money">
              <span>Order <app-money [kobo]="job.feeKobo" /></span>
              <span>You earn <app-money [kobo]="job.payoutKobo" /></span>
            </div>
            <app-ui-button
              [disabled]="!!accepting()"
              [loading]="accepting() === job.id"
              (click)="accept(job)"
            >
              {{ accepting() === job.id ? 'Accepting...' : 'Accept' }}
            </app-ui-button>
          </article>
        } @empty {
          <app-ui-empty-state title="No available deliveries" />
        }
      </section>

      <section class="card">
        <header><strong>My deliveries</strong></header>
        @for (job of myJobs(); track job.id) {
          <article class="dlv-card">
            <div class="dlv-card__head">
              <strong>{{ job.customerName || 'Customer' }}</strong>
              <app-ui-badge [tone]="job.status === 'delivered' ? 'good' : 'info'">{{
                statusLabel(job.status)
              }}</app-ui-badge>
            </div>
            <p class="dlv-card__money">
              <span>Fee <app-money [kobo]="job.feeKobo" /></span>
              <span>Payout <app-money [kobo]="job.payoutKobo" /></span>
            </p>
            @if (job.deliveryDetails?.phone) {
              <a [href]="'tel:' + job.deliveryDetails?.phone">{{ job.deliveryDetails?.phone }}</a>
            }
            @if (job.status === 'accepted' || job.status === 'out_for_delivery') {
              <app-ui-button
                [disabled]="!!delivering()"
                [loading]="delivering() === job.id"
                (click)="deliver(job)"
              >
                {{ delivering() === job.id ? 'Updating...' : 'Mark Handed Over' }}
              </app-ui-button>
            } @else if (job.status === 'handed_over') {
              <app-ui-badge tone="warn">Waiting for customer confirmation</app-ui-badge>
            } @else if (job.status === 'delivered') {
              <app-ui-badge tone="good">Completed</app-ui-badge>
            }
          </article>
        } @empty {
          <app-ui-empty-state title="No active deliveries" />
        }
      </section>
    }
  `,
  styles: `
    .dlv-earnings {
      display: grid;
      gap: 4px;
      font-size: var(--fs-sm);
    }
    .dlv-earnings strong {
      font-size: var(--fs-xl);
    }
    .dlv-loading {
      display: grid;
      gap: 10px;
      padding: 16px;
    }
    .dlv-card {
      display: grid;
      gap: 8px;
      padding: 12px 0;
      border-bottom: 1px solid var(--line);
    }
    .dlv-card:last-child {
      border-bottom: 0;
    }
    .dlv-card__head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .dlv-card__address {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 0;
      font-size: var(--fs-sm);
    }
    .dlv-card__money {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
      font-size: var(--fs-sm);
    }
  `,
})
export class DeliveryBoardComponent implements OnInit, OnDestroy {
  private readonly api = inject(DeliveriesApiService);
  private readonly riders = inject(RidersApiService);
  private readonly toasts = inject(ToastService);
  readonly jobs = signal<readonly DeliveryJob[]>([]);
  readonly loading = signal(true);
  readonly isOnline = signal(localStorage.getItem('rider_online') === 'true');
  readonly accepting = signal('');
  readonly delivering = signal('');
  readonly togglingOnline = signal(false);
  private loadErrorNotified = false;
  readonly availableJobs = computed(() =>
    this.jobs()
      .filter((job) => job.status === 'pending')
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
  );
  readonly myJobs = computed(() =>
    this.jobs()
      .filter((job) => !!job.riderUserId && job.status !== 'pending')
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
  );
  readonly earnings = computed(() =>
    this.myJobs()
      .filter((job) => job.status === 'delivered')
      .reduce((sum, job) => sum + job.payoutKobo, 0),
  );
  private poll: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    this.loadJobs();
    this.poll = setInterval(() => this.loadJobs(), 10000);
  }

  ngOnDestroy(): void {
    if (this.poll) clearInterval(this.poll);
  }

  loadJobs(): void {
    this.api.available().subscribe({
      next: (rows) => {
        this.jobs.set(rows ?? []);
        this.loading.set(false);
        this.loadErrorNotified = false;
      },
      error: (err) => {
        this.loading.set(false);
        if (!this.loadErrorNotified) {
          this.loadErrorNotified = true;
          this.toasts.toast(showApiErrorToast(err, 'Could not load deliveries'), { warn: true });
        }
      },
    });
  }

  toggleOnline(): void {
    if (this.togglingOnline()) return;
    this.togglingOnline.set(true);
    this.riders
      .toggleOnline()
      .pipe(finalize(() => this.togglingOnline.set(false)))
      .subscribe({
        next: (result) => {
          this.isOnline.set(result.isOnline);
          localStorage.setItem('rider_online', String(result.isOnline));
          this.toasts.toast(result.isOnline ? 'You are online' : 'You are offline');
        },
        error: (err) => {
          this.toasts.toast(showApiErrorToast(err, 'Could not change your online status'), {
            warn: true,
          });
        },
      });
  }

  accept(job: DeliveryJob): void {
    if (this.accepting()) return;
    this.accepting.set(job.id);
    this.api
      .accept(job.id)
      .pipe(finalize(() => this.accepting.set('')))
      .subscribe({
        next: () => this.loadJobs(),
        error: (err) => {
          this.toasts.toast(
            showApiErrorToast(err, 'This delivery may have just been taken by another rider'),
            { warn: true },
          );
        },
      });
  }

  deliver(job: DeliveryJob): void {
    if (this.delivering()) return;
    this.delivering.set(job.id);
    this.api
      .deliver(job.id)
      .pipe(finalize(() => this.delivering.set('')))
      .subscribe({
        next: () => {
          this.toasts.toast('Handed Over');
          this.loadJobs();
        },
        error: (err) => {
          this.toasts.toast(showApiErrorToast(err, 'Could not mark as handed over'), {
            warn: true,
          });
        },
      });
  }

  statusLabel(status: DeliveryJob['status']): string {
    switch (status) {
      case 'accepted':
        return 'Collecting order';
      case 'out_for_delivery':
        return 'Out for delivery';
      case 'handed_over':
        return 'Awaiting confirmation';
      case 'delivered':
        return 'Delivered';
      default:
        return status.replaceAll('_', ' ');
    }
  }
}
