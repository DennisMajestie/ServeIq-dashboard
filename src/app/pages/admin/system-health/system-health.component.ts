import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { AdminApiService, AdminSystemHealth } from '@ombria/shared';
import { ToastService } from '../../../core/toast.service';
import { UiBadgeComponent } from '../../../ui/badge.component';
import { UiButtonComponent } from '../../../ui/button.component';
import { UiEmptyStateComponent } from '../../../ui/empty-state.component';
import { UiSkeletonComponent } from '../../../ui/skeleton.component';

@Component({
  selector: 'app-admin-system-health',
  imports: [UiBadgeComponent, UiButtonComponent, UiEmptyStateComponent, UiSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>System Health</h1>
        <p>
          Live status of the ServeIQ API, database, and offline sync queue. Snapshot refreshes every
          30 seconds.
        </p>
      </div>
      <div class="phead__actions">
        <app-ui-button (click)="load()" [disabled]="isLoading()" [loading]="isLoading()">
          Refresh
        </app-ui-button>
      </div>
    </div>

    @if (health()) {
      <div class="health-grid">
        <article
          class="card health-status"
          [class.health-status--ok]="health()!.status === 'healthy'"
          [class.health-status--bad]="health()!.status !== 'healthy'"
        >
          <div class="health-status__meta">
            <span class="kpi__label">API Status</span>
            <strong class="kpi__value">
              {{ health()!.status === 'healthy' ? 'Healthy' : 'Degraded' }}
            </strong>
          </div>
          <span class="muted num health-time">{{ formatTimestamp(health()!.timestamp) }}</span>
        </article>

        <article class="card">
          <span class="kpi__label">Database</span>
          <strong class="kpi__value">
            <app-ui-badge [tone]="health()!.database?.connected ? 'good' : 'bad'">
              {{ health()!.database?.connected ? 'Connected' : 'Unreachable' }}
            </app-ui-badge>
          </strong>
          <small class="kpi__sub muted num">{{ dbLatency() }}</small>
        </article>

        <article class="card">
          <span class="kpi__label">Uptime</span>
          <strong class="kpi__value num">{{ formatUptime(health()!.uptimeSeconds || 0) }}</strong>
          <small class="kpi__sub muted">since process start</small>
        </article>

        <article class="card">
          <span class="kpi__label">Memory (RSS)</span>
          <strong class="kpi__value num"> {{ health()!.process?.memoryUsedMb ?? '—' }} MB </strong>
          <small class="kpi__sub muted num">
            heap {{ health()!.process?.memoryHeapUsedMb ?? '—' }} MB
          </small>
        </article>

        <article class="card">
          <span class="kpi__label">Node</span>
          <strong class="kpi__value num">{{ health()!.nodeVersion || '—' }}</strong>
          <small class="kpi__sub muted">
            {{ health()!.environment || 'development' }} ·
            {{ health()!.process?.cpuCores ?? '?' }} cores
          </small>
        </article>

        <article class="card">
          <span class="kpi__label">Sync Queue</span>
          <div class="sync-pills">
            <app-ui-badge [tone]="health()!.syncQueue?.pending ? 'warn' : 'neutral'">
              {{ health()!.syncQueue?.pending ?? 0 }} pending
            </app-ui-badge>
            <app-ui-badge [tone]="health()!.syncQueue?.failed ? 'bad' : 'neutral'">
              {{ health()!.syncQueue?.failed ?? 0 }} failed
            </app-ui-badge>
            <app-ui-badge tone="neutral">
              {{ health()!.syncQueue?.total ?? 0 }} total
            </app-ui-badge>
          </div>
          <small class="kpi__sub muted">offline operations awaiting replay</small>
        </article>
      </div>
    } @else if (isLoading()) {
      <section class="card health-loading" aria-busy="true">
        @for (item of [0, 1, 2]; track item) {
          <app-ui-skeleton height="64px" />
        }
      </section>
    } @else {
      <section class="card">
        <app-ui-empty-state icon="info" title="No health data available." />
      </section>
    }
  `,
  styles: `
    .health-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: var(--gap);
    }
    .health-grid article {
      display: grid;
      gap: 6px;
    }
    .health-status {
      border-left: 4px solid var(--line);
    }
    .health-status--ok {
      border-left-color: var(--good);
    }
    .health-status--bad {
      border-left-color: var(--bad);
    }
    .health-status__meta {
      display: grid;
      gap: 4px;
    }
    .health-time {
      font-size: var(--fs-sm);
    }
    .sync-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 2px;
    }
    .health-loading {
      display: grid;
      gap: 10px;
    }
  `,
})
export class SystemHealthComponent implements OnInit, OnDestroy {
  private readonly adminApi = inject(AdminApiService);
  private readonly toasts = inject(ToastService);

  readonly health = signal<AdminSystemHealth | null>(null);
  readonly isLoading = signal(false);

  private timer: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    this.load();
    this.timer = setInterval(() => this.load(true), 30000);
  }

  ngOnDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  load(silent = false): void {
    if (!silent) this.isLoading.set(true);
    this.adminApi.getSystemHealth().subscribe({
      next: (h) => {
        this.health.set(h);
        this.isLoading.set(false);
      },
      error: (err: { message?: string }) => {
        this.isLoading.set(false);
        if (!silent) {
          this.toasts.toast(err?.message || 'Health Check Failed', { warn: true });
        }
      },
    });
  }

  formatTimestamp(iso: string): string {
    return new Date(iso).toLocaleString();
  }

  formatUptime(seconds: number): string {
    if (!seconds) return '—';
    const d = Math.floor(seconds / 86400);
    const h = Math.floor((seconds % 86400) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    if (d > 0) return `${d}d ${h}h ${m}m`;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m ${seconds % 60}s`;
  }

  dbLatency(): string {
    const ms = this.health()?.database?.latencyMs;
    return ms != null ? `${ms} ms` : 'no latency data';
  }
}
