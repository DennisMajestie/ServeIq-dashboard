import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  CustomerProfile,
  CustomersApiService,
  UpdateConsentRequest,
  UpdateCustomerRequest,
} from '@ombria/shared';
import { firstValueFrom } from 'rxjs';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiCheckboxComponent } from '../../ui/checkbox.component';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiInputComponent } from '../../ui/input.component';
import { MoneyComponent } from '../../ui/money.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';
import { UiColumn, UiTableComponent } from '../../ui/table.component';
import { UiTabItem, UiTabsComponent } from '../../ui/tabs.component';
import { UiTimelineComponent, UiTimelineItem } from '../../ui/timeline.component';

@Component({
  selector: 'app-customer-profile',
  imports: [
    MoneyComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiCheckboxComponent,
    UiEmptyStateComponent,
    UiFormFieldComponent,
    UiIconComponent,
    UiInputComponent,
    UiSkeletonComponent,
    UiTableComponent,
    UiTabsComponent,
    UiTimelineComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loading()) {
      <div class="card" aria-busy="true">
        <app-ui-skeleton width="220px" height="24px" />
        <app-ui-skeleton width="320px" height="14px" />
        <app-ui-skeleton height="120px" />
      </div>
    } @else if (error()) {
      <section class="card">
        <app-ui-empty-state icon="alert" title="Could not load profile" [message]="error()">
          <app-ui-button variant="secondary" (click)="goBack()">Back to customers</app-ui-button>
        </app-ui-empty-state>
      </section>
    } @else if (!profile()) {
      <section class="card">
        <app-ui-empty-state title="Customer not found">
          <app-ui-button variant="secondary" (click)="goBack()">Back to customers</app-ui-button>
        </app-ui-empty-state>
      </section>
    } @else if (profile(); as data) {
      <div class="phead">
        <div class="phead__text">
          <div class="title-row">
            <app-ui-button
              variant="ghost"
              size="sm"
              aria-label="Back to customers"
              (click)="goBack()"
            >
              <app-ui-icon name="chevronLeft" [size]="18" />
            </app-ui-button>
            <h1>{{ data.customer.fullName }}</h1>
            <app-ui-badge [tone]="data.customer.status === 'inactive' ? 'neutral' : 'good'">
              {{ data.customer.status }}
            </app-ui-badge>
          </div>
          <p>
            {{ data.customer.customerCode }} · {{ data.customer.phoneNumber }}
            @if (data.customer.email) {
              · {{ data.customer.email }}
            }
          </p>
        </div>
        <div class="phead__actions">
          @if (!editing() && permissions.hasPermission('manage_customers')) {
            <app-ui-button variant="secondary" (click)="startEditing()">
              Edit profile
            </app-ui-button>
          }
        </div>
      </div>

      <div class="kpis">
        <article class="kpi kpi--1">
          <span class="kpi__label">Total visits</span>
          <strong class="kpi__value num">{{ data.stats.totalVisits }}</strong>
        </article>
        <article class="kpi kpi--2">
          <span class="kpi__label">Lifetime spend</span>
          <strong class="kpi__value num">
            <app-money [kobo]="data.stats.totalSpendKobo" />
          </strong>
        </article>
        <article class="kpi kpi--3">
          <span class="kpi__label">Points balance</span>
          <strong class="kpi__value num">{{ data.stats.pointsBalance }}</strong>
        </article>
        <article class="kpi kpi--4">
          <span class="kpi__label">Available rewards</span>
          <strong class="kpi__value num">{{ data.stats.availableRewards }}</strong>
        </article>
      </div>

      <div class="profile-tabs">
        <app-ui-tabs [items]="tabs()" [(active)]="activeTab" label="Customer profile sections" />
      </div>

      @switch (activeTab()) {
        @case ('overview') {
          <div class="details-grid">
            <section class="card">
              <div class="chead">
                <div class="chead__text">
                  <h2>Customer details</h2>
                </div>
                @if (editing()) {
                  <button type="button" class="linkbtn" (click)="cancelEditing()">Cancel</button>
                }
              </div>

              @if (editing()) {
                <form class="edit-form" (submit)="onSaveSubmit($event)" novalidate>
                  <app-ui-form-field label="Full name" for="cust-name" [required]="true">
                    <app-ui-input
                      id="cust-name"
                      [value]="editName()"
                      (valueChange)="editName.set($event)"
                    />
                  </app-ui-form-field>
                  <app-ui-form-field label="Email" for="cust-email">
                    <app-ui-input
                      id="cust-email"
                      type="email"
                      [value]="editEmail()"
                      (valueChange)="editEmail.set($event)"
                    />
                  </app-ui-form-field>
                  <div class="edit-actions">
                    <app-ui-button
                      type="button"
                      [disabled]="savingProfile() || !editName().trim()"
                      [loading]="savingProfile()"
                      (click)="saveProfile()"
                    >
                      Save
                    </app-ui-button>
                  </div>
                </form>
              } @else {
                <dl class="details-list">
                  <div>
                    <dt>Phone</dt>
                    <dd>{{ data.customer.phoneNumber }}</dd>
                  </div>
                  <div>
                    <dt>Email</dt>
                    <dd>{{ data.customer.email || '—' }}</dd>
                  </div>
                  <div>
                    <dt>Date of birth</dt>
                    <dd>{{ formatDate(data.customer.dateOfBirth) }}</dd>
                  </div>
                  <div>
                    <dt>Source</dt>
                    <dd>{{ data.customer.source }}</dd>
                  </div>
                  <div>
                    <dt>Registered</dt>
                    <dd>{{ formatDate(data.customer.registeredAt) }}</dd>
                  </div>
                  <div>
                    <dt>Last visit</dt>
                    <dd>{{ formatDate(data.stats.lastVisitAt) }}</dd>
                  </div>
                </dl>
              }
            </section>

            <section class="card">
              <div class="chead">
                <div class="chead__text">
                  <h2>Loyalty &amp; consent</h2>
                </div>
              </div>

              <div class="referral-box">
                <div>
                  <small class="muted">Referral code</small>
                  <strong>{{ data.customer.referralCode }}</strong>
                </div>
                <app-ui-button variant="secondary" size="sm" (click)="copyReferral()">
                  Copy
                </app-ui-button>
              </div>

              <div class="consent-box">
                <div>
                  <strong>Marketing messages</strong>
                  <small class="muted">
                    {{
                      data.consent.marketingConsent
                        ? 'Customer has opted in'
                        : 'Customer has not opted in'
                    }}
                  </small>
                </div>
                <app-ui-checkbox
                  id="marketing-consent"
                  label="Opted in"
                  [checked]="data.consent.marketingConsent"
                  [disabled]="savingConsent() || !permissions.hasPermission('manage_customers')"
                  (checkedChange)="toggleConsent()"
                />
              </div>

              @if (data.consent.consentedAt) {
                <p class="consent-date">Updated {{ formatDate(data.consent.consentedAt) }}</p>
              }
            </section>
          </div>
        }

        @case ('visits') {
          <section class="card">
            <div class="chead">
              <div class="chead__text">
                <h2>Visit history</h2>
              </div>
              <span class="muted">{{ data.visits.length }} visits</span>
            </div>
            <app-ui-table
              [columns]="visitColumns"
              [rows]="visitRows()"
              emptyTitle="No visits recorded yet."
            />
          </section>
        }

        @case ('bills') {
          <section class="card">
            <div class="chead">
              <div class="chead__text">
                <h2>Bills</h2>
              </div>
              <span class="muted">{{ data.bills.length }} bills</span>
            </div>
            <app-ui-table
              [columns]="billColumns"
              [rows]="billRows()"
              emptyTitle="No bills linked to this customer yet."
            />
          </section>
        }

        @case ('activity') {
          <section class="card">
            <div class="chead">
              <div class="chead__text">
                <h2>Recent activity</h2>
              </div>
              <span class="muted">{{ data.activity.length }} events</span>
            </div>
            <app-ui-timeline
              [items]="activityTimeline()"
              emptyTitle="No recent activity"
              emptyMessage="Customer orders, visits, and loyalty updates will appear here."
            />
          </section>
        }
      }
    }
  `,
  styles: `
    .title-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
    }
    .title-row h1 {
      color: var(--ink);
    }
    .kpis .kpi:nth-child(2) .kpi__value {
      color: var(--accent-text);
    }
    .profile-tabs {
      margin: var(--gap) 0;
    }
    .details-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--gap);
    }
    .details-grid .card {
      box-shadow: var(--shadow-sm);
    }
    .edit-form {
      display: grid;
      gap: 14px;
    }
    .edit-actions {
      display: flex;
      justify-content: flex-end;
      padding-top: 8px;
    }
    .details-list {
      margin: 0;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }
    .details-list div {
      display: grid;
      gap: 4px;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--line);
    }
    .details-list dt {
      font-size: var(--fs-xs);
      color: var(--muted);
      font-weight: 600;
    }
    .details-list dd {
      margin: 0;
      font-weight: 600;
      color: var(--ink);
    }
    .referral-box,
    .consent-box {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px;
      border-radius: var(--r-md);
      background: var(--well);
      margin-bottom: 12px;
    }
    .referral-box > div,
    .consent-box > div {
      display: grid;
      gap: 4px;
    }
    .referral-box strong {
      color: var(--accent-text);
      font-size: var(--fs-lg);
      letter-spacing: 0.04em;
    }
    .consent-box strong {
      color: var(--ink);
    }
    .consent-date {
      margin: 0;
      font-size: var(--fs-xs);
      color: var(--muted);
    }
    @media (max-width: 900px) {
      .kpis {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .details-grid {
        grid-template-columns: 1fr;
      }
      .details-list {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class CustomerProfileComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(CustomersApiService);
  private readonly toasts = inject(ToastService);
  protected readonly permissions = inject(PermissionService);

  readonly profile = signal<CustomerProfile | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly savingConsent = signal(false);
  readonly savingProfile = signal(false);
  readonly editing = signal(false);
  readonly editName = signal('');
  readonly editEmail = signal('');
  readonly activeTab = signal<string | null>('overview');

  readonly tabs = computed<readonly UiTabItem[]>(() => {
    const data = this.profile();
    return [
      { id: 'overview', label: 'Overview' },
      { id: 'visits', label: `Visits (${data?.visits.length ?? 0})` },
      { id: 'bills', label: `Bills (${data?.bills.length ?? 0})` },
      { id: 'activity', label: `Activity (${data?.activity.length ?? 0})` },
    ];
  });

  readonly visitColumns: readonly UiColumn[] = [
    { key: 'visitedAt', label: 'Visited', format: (v) => this.formatDate(v as string) },
    { key: 'branchId', label: 'Branch' },
    { key: 'orderCount', label: 'Orders', align: 'right' },
    { key: 'subtotalKobo', label: 'Subtotal', kind: 'money', align: 'right' },
    { key: 'totalKobo', label: 'Total', kind: 'money', align: 'right' },
  ];

  readonly billColumns: readonly UiColumn[] = [
    { key: 'createdAt', label: 'Created', format: (v) => this.formatDate(v as string) },
    {
      key: 'paymentStatus',
      label: 'Status',
      format: (v) => (v ? String(v) : '—'),
    },
    { key: 'subtotalKobo', label: 'Subtotal', kind: 'money', align: 'right' },
    { key: 'totalKobo', label: 'Total', kind: 'money', align: 'right' },
  ];

  readonly visitRows = computed<readonly Record<string, unknown>[]>(() =>
    (this.profile()?.visits ?? []).map((visit) => ({ ...visit })),
  );

  readonly billRows = computed<readonly Record<string, unknown>[]>(() =>
    (this.profile()?.bills ?? []).map((bill) => ({ ...bill })),
  );

  readonly activityTimeline = computed<readonly UiTimelineItem[]>(() =>
    (this.profile()?.activity ?? []).map((item, idx) => ({
      id: `${item.type}-${idx}`,
      title: item.type,
      timestamp: this.formatDate(item.at),
      subtitle: item.branchId,
      tone: 'info',
      amountKobo: item.totalKobo,
    })),
  );

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.error.set('Missing customer id');
      this.loading.set(false);
      return;
    }
    void this.load(id);
  }

  async load(id: string): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const data = await firstValueFrom(this.api.getProfile(id));
      this.profile.set(data ?? null);
      this.editName.set(data?.customer.fullName ?? '');
      this.editEmail.set(data?.customer.email ?? '');
    } catch (err: unknown) {
      const e = err as { serverMessage?: string; message?: string };
      this.error.set(e?.serverMessage || e?.message || 'Could not load customer profile');
    } finally {
      this.loading.set(false);
    }
  }

  goBack(): void {
    void this.router.navigate(['/customers']);
  }

  startEditing(): void {
    this.editing.set(true);
  }

  cancelEditing(): void {
    const current = this.profile();
    this.editName.set(current?.customer.fullName ?? '');
    this.editEmail.set(current?.customer.email ?? '');
    this.editing.set(false);
  }

  onSaveSubmit(event: Event): void {
    event.preventDefault();
    void this.saveProfile();
  }

  async saveProfile(): Promise<void> {
    const current = this.profile();
    if (!current || !this.editName().trim() || this.savingProfile()) return;
    const payload: UpdateCustomerRequest = {
      fullName: this.editName().trim(),
      email: this.editEmail().trim() || undefined,
    };
    this.savingProfile.set(true);
    try {
      const data = await firstValueFrom(this.api.update(current.customer.id, payload));
      this.profile.set(data ?? current);
      this.editing.set(false);
      this.toasts.toast('Profile updated');
    } catch (err: unknown) {
      const e = err as { serverMessage?: string; message?: string };
      this.toasts.toast(e?.serverMessage || e?.message || 'Could not update customer', {
        warn: true,
      });
    } finally {
      this.savingProfile.set(false);
    }
  }

  async toggleConsent(): Promise<void> {
    const current = this.profile();
    if (!current || this.savingConsent()) return;
    const payload: UpdateConsentRequest = {
      marketingConsent: !current.consent.marketingConsent,
    };
    this.savingConsent.set(true);
    try {
      const data = await firstValueFrom(this.api.setConsent(current.customer.id, payload));
      this.profile.set(data ?? current);
    } catch (err: unknown) {
      const e = err as { serverMessage?: string; message?: string };
      this.toasts.toast(e?.serverMessage || e?.message || 'Could not update consent', {
        warn: true,
      });
    } finally {
      this.savingConsent.set(false);
    }
  }

  async copyReferral(): Promise<void> {
    const code = this.profile()?.customer.referralCode;
    if (!code || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(code);
      this.toasts.toast('Referral code copied');
    } catch {
      this.toasts.toast(`Referral code: ${code}`);
    }
  }

  formatDate(value?: string | Date | null): string {
    if (!value) return '—';
    return new Date(value).toLocaleDateString('en-NG');
  }
}
