import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { Tab, TabsApiService } from '@ombria/shared';
import { ToastService } from '../../core/toast.service';
import { BadgeTone, UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { UiInputComponent } from '../../ui/input.component';
import { MoneyComponent } from '../../ui/money.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

type TabRow = Tab & {
  table?: { tableNumber?: string; label?: string };
  totalKobo?: number;
};

@Component({
  selector: 'app-tabs-management',
  imports: [
    MoneyComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiEmptyStateComponent,
    UiInputComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Tabs</h1>
        <p>View and manage all active and recent tabs.</p>
      </div>
      <div class="phead__actions">
        <app-ui-button variant="secondary" [loading]="isLoading()" (click)="loadTabs()"
          >Refresh</app-ui-button
        >
      </div>
    </div>

    <div class="tabs-search">
      <label class="sr" for="tabs-search">Search tabs</label>
      <app-ui-input
        id="tabs-search"
        type="search"
        placeholder="Search tabs by ID, customer or status..."
        [value]="searchQuery()"
        (valueChange)="searchQuery.set($event)"
      />
    </div>

    @if (isLoading()) {
      <section class="card tabs-loading" aria-busy="true">
        @for (item of [0, 1, 2, 3]; track item) {
          <app-ui-skeleton height="56px" />
        }
      </section>
    } @else if (filteredTabs().length === 0) {
      <section class="card">
        <app-ui-empty-state
          icon="clock"
          [title]="searchQuery() ? 'No tabs match your search.' : 'No tabs found.'"
        />
      </section>
    } @else {
      <div class="tabs-list">
        @for (tab of filteredTabs(); track tab.id) {
          <button type="button" class="card tab-card" (click)="viewTab(tab)">
            <div class="tab-card__top">
              <div class="tab-customer">
                <strong>{{ tab.customerName || 'Walk-in' }}</strong>
                <small class="muted">Table {{ getTableLabel(tab) }}</small>
              </div>
              <strong class="num tab-amount">
                <app-money [kobo]="getTotalKobo(tab)" />
              </strong>
            </div>
            <div class="tab-card__foot">
              <app-ui-badge [tone]="statusTone(tab.status)">{{ tab.status }}</app-ui-badge>
              <span class="muted num">Opened {{ formatDate(tab.openedAt) }}</span>
              @if (tab.closedAt) {
                <span class="muted num">Closed {{ formatDate(tab.closedAt) }}</span>
              }
            </div>
          </button>
        }
      </div>
    }
  `,
  styles: `
    .phead h1 {
      color: var(--ink);
    }
    .phead p {
      color: var(--muted);
    }
    .tabs-search {
      margin-bottom: var(--gap);
      max-width: 420px;
    }
    .tabs-loading {
      display: grid;
      gap: 10px;
    }
    .tabs-list {
      display: grid;
      gap: 10px;
    }
    .tab-card {
      width: 100%;
      display: grid;
      gap: 12px;
      padding: var(--pad);
      border-radius: var(--r-lg);
      box-shadow: var(--shadow-sm);
      text-align: left;
      cursor: pointer;
      color: var(--ink);
    }
    .tab-card:hover {
      border-color: var(--line-2);
      box-shadow: var(--shadow);
    }
    .tab-card__top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
    }
    .tab-customer {
      display: grid;
      gap: 2px;
    }
    .tab-customer strong {
      color: var(--ink);
      font-size: var(--fs-lg);
    }
    .tab-amount {
      font-size: var(--fs-xl);
      font-weight: 700;
      color: var(--brand);
    }
    .tab-card__foot {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      font-size: var(--fs-sm);
    }
  `,
})
export class TabsManagementComponent implements OnInit {
  private readonly tabsApi = inject(TabsApiService);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);

  readonly tabs = signal<TabRow[]>([]);
  readonly isLoading = signal(true);
  readonly searchQuery = signal('');

  readonly filteredTabs = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const all = this.tabs();
    if (!q) return all;
    return all.filter(
      (t) =>
        t.id.toLowerCase().includes(q) ||
        (t.customerName && t.customerName.toLowerCase().includes(q)) ||
        (t.status && t.status.toLowerCase().includes(q)),
    );
  });

  ngOnInit(): void {
    this.loadTabs();
  }

  loadTabs(): void {
    this.isLoading.set(true);
    this.tabsApi.getAll().subscribe({
      next: (data) => {
        this.tabs.set(Array.isArray(data) ? (data as TabRow[]) : []);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.toasts.toast('Failed to load tabs', { warn: true });
      },
    });
  }

  viewTab(tab: TabRow): void {
    void this.router.navigate(['/tabs/detail', tab.id]);
  }

  getTableLabel(tab: TabRow): string {
    return tab.table?.tableNumber || tab.table?.label || tab.tableId.slice(0, 8);
  }

  getTotalKobo(tab: TabRow): number {
    return tab.totalKobo || 0;
  }

  statusTone(status: string): BadgeTone {
    switch (status) {
      case 'open':
        return 'info';
      case 'billed':
        return 'warn';
      case 'paid':
        return 'good';
      case 'voided':
        return 'bad';
      default:
        return 'neutral';
    }
  }

  formatDate(date: Date | string): string {
    return new Date(date).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' });
  }
}
