import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AdminApiService,
  AdminWebhookEvent,
  AdminWebhookHealth,
  showApiErrorToast,
} from '@ombria/shared';
import { Subscription } from 'rxjs';
import { ToastService } from '../../../core/toast.service';
import { UiBadgeComponent } from '../../../ui/badge.component';
import { UiButtonComponent } from '../../../ui/button.component';
import { DialogService } from '../../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../../ui/empty-state.component';
import { UiFormFieldComponent } from '../../../ui/form-field.component';
import { MoneyComponent } from '../../../ui/money.component';
import { UiOption, UiSelectComponent } from '../../../ui/select.component';
import { UiSkeletonComponent } from '../../../ui/skeleton.component';
import { AuditPayloadDialogComponent } from '../audit-logs/audit-logs.component';
import { OUTCOMES, SIGNATURES, outcomeOf, providerName } from './webhook-labels';

const PAGE = 50;

/** Every message payment providers sent us, and whether each provider is working. */
@Component({
  selector: 'app-payment-notifications',
  imports: [
    DatePipe,
    MoneyComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiEmptyStateComponent,
    UiFormFieldComponent,
    UiSelectComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Payment Notifications</h1>
        <p>
          Messages that payment providers sent us about guest payments, and what happened to each
          one.
        </p>
      </div>
      <div class="phead__actions">
        <app-ui-button variant="secondary" [loading]="loading()" (click)="refresh()"
          >Refresh</app-ui-button
        >
      </div>
    </div>

    <section class="card block" aria-labelledby="health-title">
      <div class="block__head">
        <h2 id="health-title">Is each provider working?</h2>
        <app-ui-select
          id="health-window"
          aria-label="Period"
          [options]="windows"
          [value]="windowHours()"
          (valueChange)="setWindow($event)"
        />
      </div>
      @if (healthError()) {
        <p role="alert">{{ healthError() }}</p>
      } @else if (!health()) {
        <app-ui-skeleton height="80px" />
      } @else {
        <div class="health">
          @for (h of health(); track h.provider) {
            <article>
              <div class="block__head">
                <strong>{{ providerName(h.provider) }}</strong>
                <app-ui-badge [tone]="problems(h) ? 'warn' : 'good'">{{
                  problems(h)
                    ? problems(h) + (problems(h) === 1 ? ' problem' : ' problems')
                    : 'Working'
                }}</app-ui-badge>
              </div>
              <p>{{ h.total }} received, {{ h.settled }} paid a bill</p>
              @if (problems(h)) {
                <p>{{ problemText(h) }}</p>
              }
              <p class="muted">
                Last payment:
                {{
                  h.lastSettledAt ? (h.lastSettledAt | date: 'd MMM, HH:mm') : 'none in this period'
                }}
              </p>
            </article>
          } @empty {
            <p class="muted">No provider sent anything in this period.</p>
          }
        </div>
      }
    </section>

    <section class="card block">
      <div class="filters">
        <app-ui-form-field label="Provider" for="wh-provider">
          <app-ui-select
            id="wh-provider"
            placeholder="All providers"
            [options]="providerOptions()"
            [value]="provider()"
            (valueChange)="provider.set($event); reload()"
          />
        </app-ui-form-field>
        <app-ui-form-field label="What happened" for="wh-outcome">
          <app-ui-select
            id="wh-outcome"
            placeholder="Anything"
            [options]="outcomeOptions"
            [value]="outcome()"
            (valueChange)="outcome.set($event); reload()"
          />
        </app-ui-form-field>
        <app-ui-form-field label="Is it genuine?" for="wh-signature">
          <app-ui-select
            id="wh-signature"
            placeholder="Any"
            [options]="signatureOptions"
            [value]="signature()"
            (valueChange)="signature.set($event); reload()"
          />
        </app-ui-form-field>
        <app-ui-form-field label="Branch" for="wh-branch">
          <app-ui-select
            id="wh-branch"
            placeholder="All branches"
            [options]="branchOptions()"
            [value]="branchId()"
            (valueChange)="branchId.set($event); reload()"
          />
        </app-ui-form-field>
      </div>

      @if (loading() && !events().length) {
        <app-ui-skeleton height="160px" />
      } @else if (listError()) {
        <p role="alert">{{ listError() }}</p>
      } @else if (!events().length) {
        <app-ui-empty-state title="No notifications" message="Nothing matches these filters." />
      } @else {
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Provider</th>
                <th scope="col">Branch</th>
                <th scope="col">Amount</th>
                <th scope="col">Result</th>
                <th scope="col">Genuine?</th>
                <th scope="col">Reference</th>
                <th scope="col">Details</th>
              </tr>
            </thead>
            <tbody>
              @for (e of events(); track e.id) {
                <tr>
                  <td>{{ e.createdAt | date: 'd MMM, HH:mm:ss' }}</td>
                  <td>{{ providerName(e.provider) }}</td>
                  <td>{{ branchName(e.branchId) }}</td>
                  <td><app-money [kobo]="e.amountKobo" /></td>
                  <td>
                    <app-ui-badge [tone]="outcomeOf(e.outcome).tone">{{
                      outcomeOf(e.outcome).label
                    }}</app-ui-badge>
                    @if (e.errorMessage) {
                      <small class="muted why">{{ e.errorMessage }}</small>
                    }
                  </td>
                  <td>{{ signatures[e.signatureStatus] || e.signatureStatus }}</td>
                  <td class="ref">{{ e.reference || '—' }}</td>
                  <td>
                    @if (e.payload) {
                      <app-ui-button variant="secondary" size="sm" (click)="inspect(e)"
                        >View</app-ui-button
                      >
                    } @else {
                      —
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (hasMore()) {
          <div>
            <app-ui-button variant="secondary" [loading]="loading()" (click)="loadOlder()"
              >Show older</app-ui-button
            >
          </div>
        }
      }
    </section>
  `,
  styles: `
    .block {
      display: grid;
      gap: 16px;
      margin-bottom: 20px;
    }
    .block__head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
    }
    h2 {
      margin: 0;
      font-size: var(--fs-lg);
    }
    p {
      margin: 0;
      line-height: 1.5;
    }
    .health,
    .filters {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
      gap: 12px;
    }
    .filters {
      grid-template-columns: repeat(auto-fit, minmax(min(170px, 100%), 1fr));
    }
    .health article {
      display: grid;
      align-content: start;
      gap: 6px;
      padding: 14px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--well);
      font-size: var(--fs-sm);
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: var(--fs-sm);
    }
    th,
    td {
      padding: 10px 12px;
      border-bottom: 1px solid var(--line);
      text-align: left;
    }
    th {
      color: var(--muted);
      font-weight: 600;
      white-space: nowrap;
    }
    .why {
      display: block;
      margin-top: 4px;
    }
    .ref {
      font-family: var(--font-mono);
      overflow-wrap: anywhere;
      min-width: 120px;
    }
  `,
})
export class PaymentNotificationsComponent implements OnInit {
  private readonly api = inject(AdminApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly windows: readonly UiOption[] = [
    { value: '24', label: 'Last 24 hours' },
    { value: '168', label: 'Last 7 days' },
    { value: '720', label: 'Last 30 days' },
  ];
  readonly outcomeOptions = Object.entries(OUTCOMES).map(([value, o]) => ({
    value,
    label: o.label,
  }));
  readonly signatureOptions = Object.entries(SIGNATURES).map(([value, label]) => ({
    value,
    label,
  }));
  readonly signatures = SIGNATURES;
  readonly outcomeOf = outcomeOf;
  readonly providerName = providerName;

  readonly windowHours = signal('24');
  readonly health = signal<readonly AdminWebhookHealth[] | null>(null);
  readonly healthError = signal('');

  readonly provider = signal('');
  readonly outcome = signal('');
  readonly signature = signal('');
  readonly branchId = signal('');
  readonly events = signal<readonly AdminWebhookEvent[]>([]);
  readonly loading = signal(false);
  readonly listError = signal('');
  readonly hasMore = signal(false);

  /** Branch id to "Business, branch". */
  readonly branches = signal<ReadonlyMap<string, string>>(new Map());
  readonly branchOptions = computed<UiOption[]>(() =>
    [...this.branches()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  );
  /** Providers seen so far, so one that stopped sending can still be chosen. */
  private readonly seen = signal<ReadonlySet<string>>(new Set());
  readonly providerOptions = computed<UiOption[]>(() =>
    [...this.seen()].sort().map((value) => ({ value, label: providerName(value) })),
  );

  private listRequest?: Subscription;
  private healthRequest?: Subscription;

  ngOnInit(): void {
    this.refresh();
    this.api
      .listAllBusinesses()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) =>
          this.branches.set(
            new Map(
              list.flatMap((b) =>
                (b.branches ?? []).map((br): [string, string] => [br.id, `${b.name}, ${br.name}`]),
              ),
            ),
          ),
        error: (err: unknown) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not load branch names.'), {
            warn: true,
          }),
      });
  }

  refresh(): void {
    this.loadHealth();
    this.load();
  }

  setWindow(hours: string): void {
    this.windowHours.set(hours);
    this.health.set(null);
    this.loadHealth();
  }

  reload(): void {
    this.events.set([]);
    this.load();
  }

  loadOlder(): void {
    const last = this.events().at(-1);
    if (last && !this.loading()) this.load(last);
  }

  branchName(id?: string | null): string {
    if (!id) return 'Unknown';
    return this.branches().get(id) ?? id.slice(0, 8);
  }

  /** Genuine trouble, not repeats or messages that need nothing. */
  problems(h: AdminWebhookHealth): number {
    return h.invalidSignature + h.unverifiable + h.amountMismatch + h.noBill + h.errors;
  }

  problemText(h: AdminWebhookHealth): string {
    return [
      [h.invalidSignature, 'not genuine'],
      [h.unverifiable, 'could not be checked'],
      [h.amountMismatch, 'wrong amount'],
      [h.noBill, 'no matching bill'],
      [h.errors, 'failed'],
    ]
      .filter(([count]) => count)
      .map(([count, what]) => `${count} ${what}`)
      .join(', ');
  }

  inspect(event: AdminWebhookEvent): void {
    this.dialogs.open(AuditPayloadDialogComponent, {
      payload: event.payload,
      title: 'What the provider sent',
    });
  }

  private loadHealth(): void {
    this.healthRequest?.unsubscribe();
    this.healthError.set('');
    this.healthRequest = this.api
      .getWebhookHealth(Number(this.windowHours()))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          this.health.set(rows ?? []);
          this.remember(rows ?? []);
        },
        error: (err: unknown) =>
          this.healthError.set(showApiErrorToast(err, 'Could not check the providers.')),
      });
  }

  private load(after?: AdminWebhookEvent): void {
    // A newer filter replaces a slower, older request.
    this.listRequest?.unsubscribe();
    this.loading.set(true);
    this.listError.set('');
    this.listRequest = this.api
      .listWebhookEvents({
        provider: this.provider(),
        outcome: this.outcome(),
        signature_status: this.signature(),
        branch_id: this.branchId(),
        limit: PAGE,
        // Stored times are finer than a millisecond: ask for a little overlap, then skip repeats.
        before: after ? new Date(Date.parse(after.createdAt) + 1).toISOString() : undefined,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          const known = new Set(after ? this.events().map((e) => e.id) : []);
          const fresh = (rows ?? []).filter((e) => !known.has(e.id));
          this.events.update((list) => (after ? [...list, ...fresh] : fresh));
          this.hasMore.set((rows ?? []).length === PAGE && fresh.length > 0);
          this.remember(fresh);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.loading.set(false);
          const message = showApiErrorToast(err, 'Could not load notifications.');
          if (after) this.toasts.toast(message, { warn: true });
          else {
            this.events.set([]);
            this.listError.set(message);
          }
        },
      });
  }

  private remember(rows: readonly { provider: string }[]): void {
    this.seen.update((seen) => new Set([...seen, ...rows.map((r) => r.provider)]));
  }
}
