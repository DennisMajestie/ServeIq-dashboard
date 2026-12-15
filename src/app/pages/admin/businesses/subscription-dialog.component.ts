import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  AdminApiService,
  AdminBusiness,
  AdminPlan,
  SubscriptionsApiService,
  showApiErrorToast,
} from '@ombria/shared';
import { Observable, finalize } from 'rxjs';
import { CurrencyContextService } from '../../../core/currency-context.service';
import { ToastService } from '../../../core/toast.service';
import { UiButtonComponent } from '../../../ui/button.component';
import { UiDateComponent } from '../../../ui/date.component';
import { UiDialogComponent } from '../../../ui/dialog.component';
import { UiFormFieldComponent } from '../../../ui/form-field.component';
import { UiInputComponent } from '../../../ui/input.component';
import { UiOption, UiSelectComponent } from '../../../ui/select.component';

export interface SubscriptionDialogData {
  readonly business: AdminBusiness;
}

type Mode = 'days' | 'plan' | 'grace';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The backend counts days from today, not from the current end date, so this
 * always shows the date the subscription will end on before anything is saved.
 */
@Component({
  selector: 'app-subscription-dialog',
  imports: [
    DatePipe,
    UiButtonComponent,
    UiDateComponent,
    UiDialogComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiSelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="'Subscription for ' + business.name">
      @if (!branches.length) {
        <p>This business has no branch yet, so it has no subscription to change.</p>
      } @else {
        <form class="sub-form" (submit)="submit($event)">
          @if (branches.length === 1) {
            <p>
              Now: <strong>{{ business.subscriptionPlan || 'no plan' }}</strong>, {{ statusText
              }}{{ currentEnd() ? ', ends ' + (currentEnd() | date: 'd MMM y') : '' }}
            </p>
          } @else {
            <p>This business has {{ branches.length }} branches. Each has its own subscription.</p>
            <app-ui-form-field label="Branch" for="sub-branch">
              <app-ui-select
                id="sub-branch"
                placeholder="Choose a branch"
                [options]="branchOptions"
                [value]="branchId()"
                (valueChange)="branchId.set($event)"
              />
            </app-ui-form-field>
          }

          <app-ui-form-field label="What do you want to do?" for="sub-mode">
            <app-ui-select
              id="sub-mode"
              [options]="modes"
              [value]="mode()"
              (valueChange)="setMode($event)"
            />
          </app-ui-form-field>

          @if (mode() === 'plan') {
            <app-ui-form-field label="Plan" for="sub-plan" [error]="plansError()">
              <app-ui-select
                id="sub-plan"
                placeholder="Choose a plan"
                [options]="planOptions()"
                [value]="planId()"
                (valueChange)="planId.set($event)"
              />
            </app-ui-form-field>
            <app-ui-form-field label="Ends on" for="sub-end">
              <app-ui-date
                id="sub-end"
                [min]="today"
                [value]="endDate()"
                (valueChange)="endDate.set($event)"
              />
            </app-ui-form-field>
          } @else {
            <app-ui-form-field label="Days from today" for="sub-days">
              <app-ui-input
                id="sub-days"
                type="number"
                [value]="days()"
                (valueChange)="days.set($event)"
              />
            </app-ui-form-field>
          }

          <p class="sub-result" role="status">
            @if (newEnd(); as end) {
              @if (mode() === 'grace') {
                If payment is late, they can keep working until
                <strong>{{ end | date: 'd MMM y' }}</strong>.
              } @else {
                The subscription will be active and end on
                <strong>{{ end | date: 'd MMM y' }}</strong>.
              }
            } @else {
              {{
                mode() === 'plan'
                  ? 'Choose an end date that is not in the past.'
                  : 'Enter a whole number of days, from 1 to ' + maxDays() + '.'
              }}
            }
          </p>
          @if (shortens()) {
            <p class="sub-warning" role="alert">
              This takes time away: they already have until
              {{ currentEnd() | date: 'd MMM y' }}.
            </p>
          }

          <div class="sub-actions">
            <app-ui-button variant="secondary" (click)="ref.close(false)">Cancel</app-ui-button>
            <app-ui-button type="submit" [disabled]="!canSave()" [loading]="saving()">{{
              shortens() ? 'Shorten it anyway' : 'Save'
            }}</app-ui-button>
          </div>
        </form>
      }
    </app-ui-dialog>
  `,
  styles: `
    .sub-form {
      display: grid;
      gap: 14px;
      width: min(440px, 80vw);
    }
    p {
      margin: 0;
      line-height: 1.5;
    }
    .sub-result strong {
      color: var(--ink);
    }
    .sub-warning {
      padding: 10px 12px;
      border-radius: var(--r-sm);
      background: var(--warn-soft);
      color: var(--warn);
      font-weight: 600;
    }
    .sub-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
  `,
})
export class SubscriptionDialogComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly plansApi = inject(SubscriptionsApiService);
  private readonly currency = inject(CurrencyContextService);
  private readonly toasts = inject(ToastService);
  readonly ref = inject<DialogRef<boolean>>(DialogRef);

  readonly business = inject<SubscriptionDialogData>(DIALOG_DATA).business;
  readonly branches = this.business.branches ?? [];
  readonly branchOptions = this.branches.map((b) => ({ value: b.id, label: b.name }));
  readonly statusText = (this.business.subscriptionStatus || 'no subscription').replace('_', ' ');
  readonly today = isoDay(new Date());
  /** Changing only the end date cannot target a branch, so it needs a single one. */
  readonly modes: readonly UiOption[] = [
    ...(this.branches.length === 1 ? [{ value: 'days', label: 'Set how many days are left' }] : []),
    { value: 'plan', label: 'Change the plan and end date' },
    { value: 'grace', label: 'Give extra time to pay (grace period)' },
  ];

  readonly mode = signal<Mode>(this.branches.length === 1 ? 'days' : 'plan');
  readonly branchId = signal(this.branches.length === 1 ? this.branches[0].id : '');
  readonly planId = signal('');
  readonly endDate = signal(isoDay(new Date(Date.now() + 30 * DAY_MS)));
  readonly days = signal('30');
  readonly plans = signal<readonly AdminPlan[]>([]);
  readonly plansError = signal('');
  readonly saving = signal(false);

  readonly maxDays = computed(() => (this.mode() === 'grace' ? 365 : 3650));
  readonly planOptions = computed<UiOption[]>(() =>
    this.plans()
      .filter((p) => p.isActive)
      .map((p) => ({
        value: p.id,
        label: `${p.name}, ${this.currency.formatKobo(p.price, p.currency)} ${p.billingInterval}`,
      })),
  );

  /** Only known for certain when there is one branch. */
  readonly currentEnd = computed(() => {
    const end = this.business.subscriptionExpiresAt;
    return this.branches.length === 1 && end ? new Date(end) : null;
  });

  readonly newEnd = computed(() => {
    if (this.mode() === 'plan') {
      const day = this.endDate();
      return day && day >= this.today ? new Date(`${day}T23:59:59`) : null;
    }
    const days = Number(this.days());
    return Number.isInteger(days) && days >= 1 && days <= this.maxDays()
      ? new Date(Date.now() + days * DAY_MS)
      : null;
  });

  readonly shortens = computed(() => {
    const from = this.currentEnd();
    const to = this.newEnd();
    const running = ['active', 'trialing'].includes(this.business.subscriptionStatus ?? '');
    // Compared by day, so setting the same date again is not a warning.
    return this.mode() !== 'grace' && running && !!from && !!to && isoDay(to) < isoDay(from);
  });

  readonly canSave = computed(
    () =>
      !this.saving() &&
      !!this.branchId() &&
      !!this.newEnd() &&
      (this.mode() !== 'plan' || !!this.planId()),
  );

  ngOnInit(): void {
    if (!this.branches.length) return;
    this.plansApi.getAllPlans().subscribe({
      next: (plans) => this.plans.set(plans ?? []),
      error: (err: unknown) =>
        this.plansError.set(showApiErrorToast(err, 'Could not load the plans.')),
    });
  }

  setMode(value: string): void {
    this.mode.set(value as Mode);
  }

  submit(event: Event): void {
    event.preventDefault();
    const end = this.newEnd();
    if (!this.canSave() || !end) return;
    const requests: Record<Mode, () => Observable<unknown>> = {
      days: () => this.adminApi.extendSubscription(this.business.id, Number(this.days())),
      plan: () =>
        this.adminApi.grantSubscription(this.branchId(), this.planId(), end.toISOString()),
      grace: () => this.adminApi.extendGrace(this.branchId(), Number(this.days())),
    };
    this.saving.set(true);
    requests[this.mode()]()
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.toasts.toast('Subscription updated');
          this.ref.close(true);
        },
        error: (err: unknown) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not change the subscription.'), {
            warn: true,
          }),
      });
  }
}

/** The local calendar day, as a date input writes it. */
function isoDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
