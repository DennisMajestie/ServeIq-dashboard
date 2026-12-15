import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AwardMeasure,
  AwardMeasureResult,
  AwardMonth,
  AwardRole,
  AwardScore,
  AwardSettings,
  AwardWinner,
  StaffAwardsApiService,
  showApiErrorToast,
} from '@ombria/shared';
import { Subscription } from 'rxjs';
import { BranchContextService } from '../../core/branch-context.service';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { DialogService } from '../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { MoneyComponent } from '../../ui/money.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';
import { AwardPointsComponent } from './award-points.component';

const LABELS: Record<AwardMeasure, string> = {
  rating: 'Guest ratings',
  speed: 'Quick service',
  sales: 'Sales per day',
  reliability: 'Few cancellations',
  on_time: 'Ready on time',
  dishes: 'Dishes per day',
};

export function monthLabel(month: string): string {
  const [year, m] = month.split('-').map(Number);
  return new Date(Date.UTC(year, m - 1, 1)).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function lastMonths(current: string, count: number): string[] {
  const [year, m] = current.split('-').map(Number);
  return Array.from({ length: count }, (_, i) =>
    new Date(Date.UTC(year, m - 1 - i, 1)).toISOString().slice(0, 7),
  );
}

@Component({
  selector: 'app-staff-awards',
  imports: [
    AwardPointsComponent,
    MoneyComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiEmptyStateComponent,
    UiSelectComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Staff of the Month</h1>
        <p>
          Scored from each person's own work.
          @if (data()?.branchName; as name) {
            Showing {{ name }}.
          }
        </p>
      </div>
      <div class="pick">
        <label class="sr" for="award-month">Month</label>
        <app-ui-select
          id="award-month"
          [options]="months()"
          [value]="data()?.month ?? ''"
          (valueChange)="month.set($event)"
        />
      </div>
    </div>

    <div class="seg" role="group" aria-label="Choose a role">
      @for (tab of roles; track tab.id) {
        <button type="button" [attr.aria-pressed]="role() === tab.id" (click)="role.set(tab.id)">
          {{ tab.label }}
        </button>
      }
    </div>

    @if (data(); as view) {
      <section class="card award-top" [attr.aria-busy]="loading()">
        @if (winner(); as won) {
          <div>
            <app-ui-badge tone="good">Confirmed winner</app-ui-badge>
            <h2>{{ won.name }}</h2>
            <p class="muted">{{ label(view.month) }}, {{ won.score }} points</p>
          </div>
        } @else if (leader(); as first) {
          <div>
            <app-ui-badge [tone]="view.finished ? 'info' : 'neutral'">{{
              view.finished ? 'Suggested winner' : 'Leading so far'
            }}</app-ui-badge>
            <h2>{{ first.name }}</h2>
            <p class="muted">
              {{ first.score }} points.
              @if (!view.finished) {
                You can confirm the winner when {{ label(view.month) }} ends.
              } @else if (!isOwner()) {
                Waiting for the owner to confirm.
              }
            </p>
          </div>
        } @else {
          <div>
            <h2>No winner yet</h2>
            <p class="muted">
              Nobody has worked {{ view.settings.minDays }} days in {{ label(view.month) }}.
            </p>
          </div>
        }
      </section>

      @if (people().length === 0) {
        <section class="card">
          <app-ui-empty-state
            title="No scores for this month"
            [message]="
              role() === 'chef'
                ? 'Chefs get a score once they start dishes on the kitchen screen.'
                : 'Waiters get a score once they open tables in the staff app.'
            "
          />
        </section>
      } @else {
        <ol class="people">
          @for (person of people(); track person.userId; let i = $index) {
            <li class="card person">
              <div class="award-who">
                <span class="rank num">{{ person.qualified ? i + 1 : '–' }}</span>
                <div>
                  <strong>{{ person.name }}</strong>
                  <small class="muted">
                    @if (person.qualified) {
                      {{ person.days }} days worked
                    } @else {
                      {{ person.days }} of {{ view.settings.minDays }} days needed to win
                    }
                  </small>
                </div>
                <strong class="score num">{{ person.score }}<small>/100</small></strong>
              </div>
              <dl>
                @for (m of person.measures; track m.measure) {
                  <div class="measure">
                    <dt>{{ labels[m.measure] }}</dt>
                    <dd>
                      @if (m.outOf > 0) {
                        <span class="bar" aria-hidden="true"
                          ><i [style.width.%]="(m.points / m.outOf) * 100"></i
                        ></span>
                        <b class="num">{{ m.points }} of {{ m.outOf }}</b>
                        <small class="muted">
                          @if (m.measure === 'sales') {
                            <app-money [kobo]="rounded(m.value)" /> a day
                          } @else {
                            {{ describe(m) }}
                          }
                        </small>
                      } @else {
                        <small class="muted">Nothing recorded yet, so it is not counted</small>
                      }
                    </dd>
                  </div>
                }
              </dl>
              @if (canConfirm(person)) {
                <app-ui-button
                  size="sm"
                  [variant]="i === 0 && !winner() ? 'primary' : 'secondary'"
                  [disabled]="confirming()"
                  (click)="confirm(person)"
                  >{{ winner() ? 'Change winner to ' : 'Confirm ' }}{{ person.name }}</app-ui-button
                >
              }
            </li>
          }
        </ol>
      }

      <app-award-points
        [settings]="view.settings"
        [canEdit]="isOwner()"
        [saving]="saving()"
        (save)="saveSettings($event)"
      />

      @if (history().length > 0) {
        <section class="card">
          <div class="chead">
            <div class="chead__text"><h2>Past winners</h2></div>
          </div>
          <ul class="past">
            @for (won of history(); track won.month + won.role) {
              <li>
                <span class="muted">{{ label(won.month) }}</span>
                <strong>{{ won.name }}</strong>
                <span>{{ won.role === 'chef' ? 'Chef' : 'Waiter' }}</span>
                <span class="num">{{ won.score }} points</span>
              </li>
            }
          </ul>
        </section>
      }
    } @else if (loading()) {
      <section class="card" aria-busy="true">
        <app-ui-skeleton width="180px" height="20px" />
        <app-ui-skeleton height="120px" />
      </section>
    } @else {
      <section class="card">
        <app-ui-empty-state icon="alert" title="Could not load scores" [message]="error()" />
        <app-ui-button variant="secondary" (click)="load()">Try again</app-ui-button>
      </section>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--gap);
    }
    .phead {
      margin-bottom: 0;
    }
    .pick {
      min-width: 190px;
    }
    .seg {
      justify-self: start;
    }
    .award-top h2 {
      margin: 10px 0 2px;
      font-size: var(--fs-2xl);
    }
    .award-top p {
      margin: 0;
    }
    .people {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 12px;
    }
    .person {
      display: grid;
      gap: 16px;
      justify-items: start;
    }
    .award-who {
      display: flex;
      align-items: center;
      gap: 14px;
      width: 100%;
    }
    .award-who small {
      display: block;
    }
    .rank {
      min-width: 24px;
      font-size: var(--fs-lg);
      color: var(--muted);
    }
    .score {
      margin-left: auto;
      font-size: var(--fs-2xl);
      white-space: nowrap;
    }
    .score small {
      display: inline;
      font-size: var(--fs-sm);
      font-weight: 400;
      color: var(--muted);
    }
    dl {
      margin: 0;
      width: 100%;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr));
      gap: 16px;
    }
    dt {
      color: var(--ink);
      font-weight: 500;
      margin-bottom: 6px;
    }
    dd {
      margin: 0;
      display: grid;
      gap: 4px;
    }
    .bar {
      height: 6px;
      border-radius: 99px;
      background: var(--line);
      overflow: hidden;
    }
    .bar i {
      display: block;
      height: 100%;
      border-radius: inherit;
      background: var(--accent);
    }
    .past {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .past li {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 10px;
      padding: 12px 0;
      border-top: 1px solid var(--line);
    }
    @media (max-width: 560px) {
      .past li {
        grid-template-columns: 1fr 1fr;
      }
    }
  `,
})
export class StaffAwardsComponent {
  private readonly api = inject(StaffAwardsApiService);
  private readonly branch = inject(BranchContextService);
  private readonly permissions = inject(PermissionService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private request?: Subscription;

  readonly labels = LABELS;
  readonly label = monthLabel;
  readonly roles: readonly { id: AwardRole; label: string }[] = [
    { id: 'waiter', label: 'Waiters' },
    { id: 'chef', label: 'Chefs' },
  ];

  readonly role = signal<AwardRole>('waiter');
  /** Empty means the current month. */
  readonly month = signal('');
  readonly data = signal<AwardMonth | null>(null);
  readonly history = signal<readonly AwardWinner[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly saving = signal(false);
  readonly confirming = signal(false);

  readonly isOwner = computed(() => this.permissions.isOwner());
  readonly people = computed(() => this.data()?.[this.role()] ?? []);
  readonly leader = computed(() => this.people().find((p) => p.qualified) ?? null);
  readonly winner = computed(
    () => this.data()?.winners.find((w) => w.role === this.role()) ?? null,
  );
  readonly months = computed<readonly UiOption[]>(() => {
    const view = this.data();
    return view
      ? lastMonths(view.currentMonth, 12).map((m) => ({ value: m, label: monthLabel(m) }))
      : [];
  });

  constructor() {
    let shownBranch: string | null = null;
    effect(() => {
      const branchId = this.branch.activeBranchId();
      this.month();
      untracked(() => {
        // Never show one branch's staff under another branch's name.
        if (branchId !== shownBranch) {
          shownBranch = branchId;
          this.data.set(null);
          this.history.set([]);
          this.loadHistory();
        }
        this.load();
      });
    });
  }

  load(): void {
    this.request?.unsubscribe();
    this.loading.set(true);
    this.request = this.api
      .getMonth(this.branch.activeBranchId(), this.month())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (view) => {
          this.data.set(view);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          const message = showApiErrorToast(err, 'Could not load scores');
          this.error.set(message);
          this.toasts.toast(message, { warn: true });
        },
      });
  }

  private loadHistory(): void {
    const branchId = this.branch.activeBranchId();
    this.api
      .getHistory(branchId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          if (branchId === this.branch.activeBranchId()) this.history.set(list ?? []);
        },
        error: (err) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not load past winners'), { warn: true }),
      });
  }

  saveSettings(settings: AwardSettings): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.api.saveSettings(this.branch.activeBranchId(), settings).subscribe({
      next: () => {
        this.saving.set(false);
        this.toasts.toast('Points saved. Scores are updated.');
        this.load();
      },
      error: (err) => {
        this.saving.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Could not save the points'), { warn: true });
      },
    });
  }

  canConfirm(person: AwardScore): boolean {
    return (
      this.isOwner() &&
      !!this.data()?.finished &&
      person.qualified &&
      this.winner()?.userId !== person.userId
    );
  }

  async confirm(person: AwardScore): Promise<void> {
    const view = this.data();
    if (!view || this.confirming()) return;
    const role = this.role();
    const branchId = this.branch.activeBranchId();
    const agreed = await this.dialogs.confirm({
      title: `Make ${person.name} ${role} of the month?`,
      message: `${person.name} scored ${person.score} points in ${monthLabel(view.month)}.`,
      confirmLabel: 'Confirm winner',
    });
    if (!agreed) return;
    this.confirming.set(true);
    this.api.confirm(branchId, { month: view.month, role, userId: person.userId }).subscribe({
      next: () => {
        this.confirming.set(false);
        this.toasts.toast(`${person.name} is ${role} of the month`);
        this.load();
        this.loadHistory();
      },
      error: (err) => {
        this.confirming.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Could not confirm the winner'), { warn: true });
      },
    });
  }

  rounded(value: number | null): number | null {
    return value === null ? null : Math.round(value);
  }

  /** The plain figure behind the points. */
  describe(m: AwardMeasureResult): string {
    if (m.value === null) return 'No records yet, so the team average is used';
    const percent = Math.round(m.value * 100);
    switch (m.measure) {
      case 'rating':
        return `${m.value.toFixed(1)} stars from ${m.basedOn} rating${m.basedOn === 1 ? '' : 's'}`;
      case 'reliability':
        return `${percent}% of ${m.basedOn} dishes cancelled`;
      case 'dishes':
        return `${m.value} a day`;
      case 'on_time':
        return `${percent}% of ${m.basedOn} dishes`;
      default:
        return `${percent}% of ${m.basedOn} in time`;
    }
  }
}
