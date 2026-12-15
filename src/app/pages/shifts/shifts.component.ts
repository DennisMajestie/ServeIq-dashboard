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
  CloseShiftRequest,
  CreateShiftTemplateRequest,
  OpenShiftRequest,
  Shift,
  ShiftReport,
  ShiftTemplate,
  ShiftType,
  ShiftsApiService,
  User,
  UserApiService,
  showApiErrorToast,
} from '@ombria/shared';
import { finalize } from 'rxjs';
import { CurrencyContextService } from '../../core/currency-context.service';
import { ToastService } from '../../core/toast.service';
import { MoneyComponent } from '../../ui/money.component';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiCheckboxComponent } from '../../ui/checkbox.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { DialogService } from '../../ui/dialog.service';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';

const SHIFT_TYPES: readonly UiOption[] = [
  { value: 'morning', label: 'Morning' },
  { value: 'evening', label: 'Evening' },
  { value: 'night', label: 'Night' },
  { value: 'split', label: 'Split' },
  { value: 'custom', label: 'Custom' },
];
const STATUSES: readonly UiOption[] = [
  { value: '', label: 'All statuses' },
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'cancelled', label: 'Cancelled' },
];

export interface ShiftOpenDialogData {
  readonly staff: readonly User[];
  readonly templates: readonly ShiftTemplate[];
  readonly preset?: ShiftTemplate | null;
  readonly scheduled?: Shift | null;
}

export interface ShiftCloseDialogData {
  readonly shift: Shift;
}

export function varianceExplanation(
  currency: CurrencyContextService,
  shift: Shift,
  actualKoboOverride?: number,
): string {
  const actualKobo = actualKoboOverride ?? shift.actualCashKobo ?? 0;
  const expectedKobo = shift.expectedCashKobo || 0;
  const varianceKobo = actualKobo - expectedKobo;
  const fs = currency.formatKobo(shift.startingCashKobo);
  const fe = currency.formatKobo(expectedKobo);
  const fa = currency.formatKobo(actualKobo);
  if (varianceKobo === 0) {
    return `Started with ${fs}. There should be ${fe}. You counted the same.`;
  }
  if (varianceKobo > 0) {
    return `Started with ${fs}. There should be ${fe}. You counted ${fa}: ${currency.formatKobo(varianceKobo)} too much.`;
  }
  return `Started with ${fs}. There should be ${fe}. You counted ${fa}: ${currency.formatKobo(Math.abs(varianceKobo))} missing.`;
}

@Component({
  selector: 'app-shift-open-dialog',
  imports: [
    UiButtonComponent,
    UiCheckboxComponent,
    UiDialogComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiSelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Open Shift">
      <form class="shf-form" (submit)="submit($event)" novalidate>
        @if (error()) {
          <p class="shf-error" role="alert">{{ error() }}</p>
        }
        @if (!data.scheduled) {
          <app-ui-form-field label="Template" for="shf-template">
            <app-ui-select
              id="shf-template"
              [options]="templateOptions"
              [value]="templateId()"
              (valueChange)="onTemplate($event)"
            />
          </app-ui-form-field>
        }
        <div class="shf-grid">
          <app-ui-form-field label="Start time" for="shf-start">
            <app-ui-input
              id="shf-start"
              type="time"
              [value]="start()"
              (valueChange)="start.set($event)"
            />
          </app-ui-form-field>
          <app-ui-form-field label="End time" for="shf-end">
            <app-ui-input
              id="shf-end"
              type="time"
              [value]="end()"
              (valueChange)="end.set($event)"
            />
          </app-ui-form-field>
        </div>
        <app-ui-form-field label="Starting Cash (₦)" for="shf-cash" [required]="true">
          <app-ui-input
            id="shf-cash"
            type="number"
            [value]="cash()"
            (valueChange)="cash.set($event)"
          />
        </app-ui-form-field>
        <fieldset class="shf-staff">
          <legend>Assign Staff</legend>
          @for (user of data.staff; track user.id) {
            <app-ui-checkbox
              [id]="'shf-staff-' + user.id"
              [label]="user.fullName"
              [checked]="assigned().has(user.id)"
              (checkedChange)="toggleStaff(user.id, $event)"
            />
          }
        </fieldset>
        <app-ui-form-field label="Note" for="shf-note">
          <app-ui-input id="shf-note" [value]="note()" (valueChange)="note.set($event)" />
        </app-ui-form-field>
        <div dialog-actions class="shf-actions">
          <app-ui-button variant="secondary" (click)="close(undefined)">Cancel</app-ui-button>
          <app-ui-button [disabled]="busy()" [loading]="busy()" (click)="submit($event)"
            >Open Shift</app-ui-button
          >
        </div>
      </form>
    </app-ui-dialog>
  `,
  styles: `
    .shf-form {
      display: grid;
      gap: 14px;
      min-width: min(460px, 84vw);
    }
    .shf-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .shf-staff {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      padding: 10px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--well);
    }
    .shf-error {
      margin: 0;
      padding: 8px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .shf-actions {
      display: flex;
      justify-content: flex-end;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
    @media (max-width: 520px) {
      .shf-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class ShiftOpenDialogComponent {
  readonly data = inject<ShiftOpenDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef<OpenShiftRequest | undefined>);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly templateId = signal(this.data.preset?.id ?? '');
  readonly start = signal(
    this.data.preset?.scheduledStartTime ?? this.data.scheduled?.scheduledStartTime ?? '07:00',
  );
  readonly end = signal(
    this.data.preset?.scheduledEndTime ?? this.data.scheduled?.scheduledEndTime ?? '15:00',
  );
  readonly cash = signal(String(this.data.scheduled?.startingCashKobo ?? ''));
  readonly note = signal('');
  readonly assigned = signal<Set<string>>(new Set());
  readonly templateOptions: readonly UiOption[] = [
    { value: '', label: 'No template' },
    ...this.data.templates.map((t) => ({ value: t.id, label: t.name })),
  ];

  close(value: OpenShiftRequest | undefined): void {
    this.ref.close(value);
  }

  onTemplate(value: string): void {
    this.templateId.set(value);
    const template = this.data.templates.find((t) => t.id === value);
    if (template) {
      this.start.set(template.scheduledStartTime);
      this.end.set(template.scheduledEndTime);
    }
  }

  toggleStaff(id: string, checked: boolean): void {
    this.assigned.update((set) => {
      const next = new Set(set);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  submit(event: Event): void {
    event.preventDefault();
    if (this.busy()) return;
    const startingCash = Number(this.cash());
    if (!(startingCash > 0)) {
      this.error.set('Starting cash must be greater than zero.');
      return;
    }
    this.busy.set(true);
    const ids = [...this.assigned()];
    this.close({
      templateId: this.data.scheduled?.templateId || this.templateId() || undefined,
      scheduledStartTime: this.start(),
      scheduledEndTime: this.end(),
      starting_cash_kobo: Math.round(startingCash * 100),
      assigned_staff_ids: ids.length ? ids : undefined,
      note: this.note() || undefined,
    });
  }
}

@Component({
  selector: 'app-shift-close-dialog',
  imports: [
    MoneyComponent,
    UiButtonComponent,
    UiDialogComponent,
    UiFormFieldComponent,
    UiInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Close Shift">
      <div class="shf-summary">
        <div>
          <span>{{ data.shift.template?.name || 'Custom Shift' }}</span>
          <span>{{ data.shift.scheduledStartTime }} - {{ data.shift.scheduledEndTime }}</span>
        </div>
        <div>
          <span>Starting Cash</span>
          <strong><app-money [kobo]="data.shift.startingCashKobo || 0" /></strong>
        </div>
        <div class="highlight">
          <span>Cash there should be</span>
          <strong><app-money [kobo]="data.shift.expectedCashKobo || 0" /></strong>
        </div>
      </div>
      <app-ui-form-field label="Cash you counted (₦)" for="shf-actual" [required]="true">
        <app-ui-input
          id="shf-actual"
          type="number"
          [value]="cash()"
          (valueChange)="cash.set($event)"
        />
      </app-ui-form-field>
      @if (varianceHint()) {
        <p class="shf-hint" [style.color]="varianceColorHint()">{{ varianceHint() }}</p>
      }
      <app-ui-form-field label="Note" for="shf-close-note">
        <app-ui-input id="shf-close-note" [value]="note()" (valueChange)="note.set($event)" />
      </app-ui-form-field>
      @if (error()) {
        <p class="shf-error" role="alert">{{ error() }}</p>
      }
      <div dialog-actions class="shf-actions">
        <app-ui-button variant="secondary" (click)="close(undefined)">Cancel</app-ui-button>
        <app-ui-button (click)="submit()">Close Shift</app-ui-button>
      </div>
    </app-ui-dialog>
  `,
  styles: `
    .shf-summary {
      display: grid;
      gap: 4px;
      margin-bottom: 12px;
    }
    .shf-summary > div {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      padding: 6px 0;
      border-bottom: 1px solid var(--line);
    }
    .shf-summary .highlight {
      margin-top: 4px;
      padding: 10px 12px;
      border: 1px solid var(--line);
      border-radius: var(--r-sm);
      background: var(--accent-soft);
      color: var(--accent-text);
    }
    .shf-summary strong {
      font-variant-numeric: tabular-nums;
    }
    .shf-hint {
      margin: 0 0 8px;
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .shf-error {
      margin: 0;
      padding: 8px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .shf-actions {
      display: flex;
      justify-content: flex-end;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class ShiftCloseDialogComponent {
  readonly data = inject<ShiftCloseDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef<CloseShiftRequest | undefined>);
  private readonly currency = inject(CurrencyContextService);
  readonly cash = signal('');
  readonly note = signal('');
  readonly error = signal('');
  readonly actualCashKobo = computed(() => Math.round(Number(this.cash()) * 100));
  readonly varianceHint = computed(() => {
    if (!(Number(this.cash()) > 0)) return '';
    return varianceExplanation(this.currency, this.data.shift, this.actualCashKobo());
  });
  readonly varianceColorHint = computed(() =>
    this.actualCashKobo() - (this.data.shift.expectedCashKobo || 0) >= 0
      ? 'var(--good)'
      : 'var(--bad)',
  );

  close(value: CloseShiftRequest | undefined): void {
    this.ref.close(value);
  }

  submit(): void {
    const actual = Number(this.cash());
    if (!(actual > 0)) {
      this.error.set('Actual cash must be greater than zero.');
      return;
    }
    this.close({ actual_cash_kobo: Math.round(actual * 100), note: this.note() || undefined });
  }
}

@Component({
  selector: 'app-shift-report-dialog',
  imports: [MoneyComponent, UiButtonComponent, UiDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Shift Report">
      <div class="shf-report">
        <div><span>Total Revenue</span><app-money [kobo]="data.report.totalRevenue" /></div>
        <div>
          <span>Orders</span><span class="num">{{ data.report.totalOrders }}</span>
        </div>
        <div><span>Average bill</span><app-money [kobo]="data.report.avgTicket" /></div>
        @for (entry of breakdown(); track entry[0]) {
          <div>
            <span>{{ entry[0] }}</span><app-money [kobo]="entry[1]" />
          </div>
        }
        @for (row of data.report.staffPerformance || []; track row.staffId) {
          <div>
            <span>{{ row.staffName }}</span><app-money [kobo]="row.revenue" />
          </div>
        }
      </div>
      <div dialog-actions><app-ui-button (click)="close()">Close</app-ui-button></div>
    </app-ui-dialog>
  `,
  styles: `
    .shf-report {
      display: grid;
      gap: 6px;
      min-width: min(360px, 84vw);
      font-size: var(--fs-sm);
    }
    .shf-report > div {
      display: flex;
      justify-content: space-between;
      gap: 12px;
    }
  `,
})
export class ShiftReportDialogComponent {
  readonly data = inject<{ report: ShiftReport }>(DIALOG_DATA);
  private readonly ref = inject(DialogRef);
  readonly breakdown = signal(Object.entries(this.data.report.paymentBreakdown ?? {}));

  close(): void {
    this.ref.close();
  }
}

export interface ShiftTemplateDialogData {
  readonly template: ShiftTemplate | null;
}

@Component({
  selector: 'app-shift-template-dialog',
  imports: [
    UiButtonComponent,
    UiCheckboxComponent,
    UiDialogComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiSelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="data.template ? 'Edit Shift Template' : 'New Shift Template'">
      <form class="shf-form" (submit)="submit($event)" novalidate>
        <app-ui-form-field label="Name" for="tpl-name" [required]="true">
          <app-ui-input id="tpl-name" [value]="name()" (valueChange)="name.set($event)" />
        </app-ui-form-field>
        <app-ui-form-field label="Type" for="tpl-type">
          <app-ui-select
            id="tpl-type"
            [options]="types"
            [value]="type()"
            (valueChange)="onType($event)"
          />
        </app-ui-form-field>
        <div class="shf-grid">
          <app-ui-form-field label="Start time" for="tpl-start">
            <app-ui-input
              id="tpl-start"
              type="time"
              [value]="start()"
              (valueChange)="start.set($event)"
            />
          </app-ui-form-field>
          <app-ui-form-field label="End time" for="tpl-end">
            <app-ui-input
              id="tpl-end"
              type="time"
              [value]="end()"
              (valueChange)="end.set($event)"
            />
          </app-ui-form-field>
        </div>
        <app-ui-form-field label="Colour" for="tpl-color">
          <app-ui-input
            id="tpl-color"
            type="color"
            [value]="color()"
            (valueChange)="color.set($event)"
          />
        </app-ui-form-field>
        <fieldset class="shf-days">
          <legend>Days of week</legend>
          @for (day of days; track day.value) {
            <app-ui-checkbox
              [id]="'tpl-day-' + day.value"
              [label]="day.label"
              [checked]="selectedDays().has(day.value)"
              (checkedChange)="toggleDay(day.value, $event)"
            />
          }
        </fieldset>
        @if (error()) {
          <p class="shf-error" role="alert">{{ error() }}</p>
        }
        <div dialog-actions class="shf-actions">
          <app-ui-button variant="secondary" (click)="close(undefined)">Cancel</app-ui-button>
          <app-ui-button [disabled]="!name().trim()" (click)="submit($event)">Save</app-ui-button>
        </div>
      </form>
    </app-ui-dialog>
  `,
  styles: `
    .shf-form {
      display: grid;
      gap: 12px;
      min-width: min(420px, 84vw);
    }
    .shf-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .shf-days {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
    }
    .shf-error {
      color: var(--bad);
      font-size: var(--fs-sm);
    }
    .shf-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
  `,
})
export class ShiftTemplateDialogComponent {
  readonly data = inject<ShiftTemplateDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef<CreateShiftTemplateRequest | undefined>);
  readonly types = SHIFT_TYPES;
  readonly days = [
    { value: 0, label: 'Sun' },
    { value: 1, label: 'Mon' },
    { value: 2, label: 'Tue' },
    { value: 3, label: 'Wed' },
    { value: 4, label: 'Thu' },
    { value: 5, label: 'Fri' },
    { value: 6, label: 'Sat' },
  ];
  readonly name = signal(this.data.template?.name ?? '');
  readonly type = signal<string>(this.data.template?.type ?? 'morning');
  readonly start = signal(this.data.template?.scheduledStartTime ?? '07:00');
  readonly end = signal(this.data.template?.scheduledEndTime ?? '15:00');
  readonly color = signal(this.data.template?.color ?? '#4f46e5');
  readonly selectedDays = signal<Set<number>>(new Set(this.data.template?.daysOfWeek ?? []));
  readonly error = signal('');

  close(value: CreateShiftTemplateRequest | undefined): void {
    this.ref.close(value);
  }

  onType(value: string): void {
    if (SHIFT_TYPES.some((option) => option.value === value)) this.type.set(value);
  }

  toggleDay(day: number, checked: boolean): void {
    this.selectedDays.update((set) => {
      const next = new Set(set);
      if (checked) next.add(day);
      else next.delete(day);
      return next;
    });
  }

  submit(event: Event): void {
    event.preventDefault();
    if (!this.name().trim()) {
      this.error.set('Name is required.');
      return;
    }
    this.close({
      name: this.name().trim(),
      type: this.type() as ShiftType,
      scheduledStartTime: this.start(),
      scheduledEndTime: this.end(),
      daysOfWeek: [...this.selectedDays()].sort(),
      color: this.color(),
    });
  }
}

@Component({
  selector: 'app-shifts',
  imports: [
    DatePipe,
    MoneyComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiInputComponent,
    UiSelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Shifts</h1>
        <p>Open, close and review shifts for your branches.</p>
      </div>
      <div class="shf-head">
        <app-ui-button variant="secondary" (click)="openTemplates()">Shift Templates</app-ui-button>
        @if (!currentShift()) {
          <app-ui-button (click)="openManual()">Open Shift</app-ui-button>
        }
      </div>
    </div>

    <section class="card shf-templates">
      @for (template of templates(); track template.id) {
        <app-ui-button
          variant="ghost"
          size="sm"
          [disabled]="!!currentShift() || isSaving()"
          (click)="openFromTemplate(template)"
        >
          {{ template.name }} · {{ template.scheduledStartTime }}–{{ template.scheduledEndTime }}
        </app-ui-button>
      }
    </section>

    @if (currentShift(); as shift) {
      <section class="card shf-current">
        <header>
          <strong>Current Shift</strong> <app-ui-badge tone="info">Open</app-ui-badge>
        </header>
        <div class="stat-row shf-grid">
          <div class="stat">
            <span class="stat__label">Opened</span
            ><span class="stat__value">{{ shift.openedAt | date: 'short' }}</span>
          </div>
          <div class="stat">
            <span class="stat__label">Starting cash</span
            ><span class="stat__value"><app-money [kobo]="shift.startingCashKobo" /></span>
          </div>
          <div class="stat">
            <span class="stat__label">Cash there should be</span
            ><span class="stat__value"><app-money [kobo]="shift.expectedCashKobo ?? 0" /></span>
          </div>
          <div class="stat">
            <span class="stat__label">Staff</span
            ><span class="stat__value">{{ staffNames(shift) }}</span>
          </div>
        </div>
        <app-ui-button (click)="showCloseModal(shift)">Close Shift</app-ui-button>
      </section>
    }

    @if (!currentShift() && todaysScheduledShifts().length) {
      <section class="card">
        @for (shift of todaysScheduledShifts(); track shift.id) {
          <div class="detail-row shf-scheduled">
            <span>{{ shift.template?.name || 'Scheduled' }} · {{ shift.scheduledStartTime }}</span>
            <app-ui-button
              size="sm"
              [disabled]="isSaving()"
              [loading]="isSaving()"
              (click)="openScheduledShift(shift)"
              >Start Shift</app-ui-button
            >
          </div>
        }
      </section>
    }

    <section class="card">
      <header class="shf-filters">
        <strong>Shift History</strong>
        <app-ui-input
          type="date"
          [value]="dateFrom()"
          (valueChange)="dateFrom.set($event)"
          (change)="loadShifts()"
        />
        <app-ui-input
          type="date"
          [value]="dateTo()"
          (valueChange)="dateTo.set($event)"
          (change)="loadShifts()"
        />
        <app-ui-select [options]="statuses" [value]="status()" (valueChange)="setStatus($event)" />
      </header>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Shift</th>
              <th>Time</th>
              <th>Starting</th>
              <th>Expected</th>
              <th>Counted</th>
              <th>Difference</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @if (loadError(); as message) {
              <tr role="alert">
                <td colspan="9">Could not load shifts. {{ message }}</td>
              </tr>
            }
            @for (shift of shifts(); track shift.id) {
              <tr>
                <td>{{ shift.openedAt | date: 'short' }}</td>
                <td>{{ shift.template?.name || shift.shiftType }}</td>
                <td>{{ shift.scheduledStartTime }}–{{ shift.scheduledEndTime }}</td>
                <td><app-money [kobo]="shift.startingCashKobo" /></td>
                <td><app-money [kobo]="shift.expectedCashKobo ?? 0" /></td>
                <td><app-money [kobo]="shift.actualCashKobo ?? 0" /></td>
                <td [style.color]="varianceColor(shift)">
                  {{ variancePrefix(shift) }}<app-money [kobo]="varianceKobo(shift)" />
                </td>
                <td>
                  <app-ui-badge [tone]="statusTone(shift.status)">{{ shift.status }}</app-ui-badge>
                </td>
                <td>
                  <div class="row-actions shf-actions">
                    <app-ui-button
                      variant="info"
                      icon="info"
                      size="sm"
                      [loading]="reportIds().has(shift.id)"
                      (click)="viewShiftReport(shift)"
                      >View Report</app-ui-button
                    >
                    @if (shift.status === 'open') {
                      <app-ui-button
                        variant="danger"
                        icon="power"
                        size="sm"
                        (click)="showCloseModal(shift)"
                        >Close</app-ui-button
                      >
                    }
                  </div>
                </td>
              </tr>
            } @empty {
              @if (!loadError()) {
                <tr>
                  <td colspan="9">No shifts found.</td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
  styles: `
    .shf-head,
    .shf-filters {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
    }
    .shf-filters {
      padding-bottom: 12px;
      margin-bottom: 16px;
      border-bottom: 1px solid var(--line);
    }
    .shf-templates {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: var(--gap);
    }
    .shf-current {
      display: grid;
      gap: 12px;
      margin-bottom: var(--gap);
    }
    .shf-actions {
      gap: 8px;
    }
  `,
})
export class ShiftsComponent implements OnInit {
  private readonly api = inject(ShiftsApiService);
  private readonly userApi = inject(UserApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly currency = inject(CurrencyContextService);

  readonly staff = signal<readonly User[]>([]);
  readonly templates = signal<readonly ShiftTemplate[]>([]);
  readonly shifts = signal<readonly Shift[]>([]);
  readonly currentShift = signal<Shift | null>(null);
  readonly isSaving = signal(false);
  /** Set when the shift list fails to load, so a failure is not shown as "No shifts found" (#43). */
  readonly loadError = signal<string | null>(null);
  readonly reportIds = signal<ReadonlySet<string>>(new Set<string>());
  readonly dateFrom = signal('');
  readonly dateTo = signal('');
  readonly status = signal('');
  readonly statuses = STATUSES;
  readonly todaysScheduledShifts = computed(() => {
    const today = new Date().toISOString().slice(0, 10);
    return this.shifts().filter(
      (shift) =>
        shift.status === 'scheduled' &&
        new Date(shift.openedAt as any).toISOString().slice(0, 10) === today,
    );
  });

  ngOnInit(): void {
    this.loadStaff();
    this.loadTemplates();
    this.loadShifts();
    this.loadCurrentShift();
  }

  loadStaff(): void {
    this.userApi.listWaiters().subscribe({
      next: (rows) => this.staff.set(rows ?? []),
      error: (err) => {
        this.staff.set([]);
        this.toasts.toast(showApiErrorToast(err, 'Could not load staff'), { warn: true });
      },
    });
  }

  loadTemplates(): void {
    this.api.listTemplates().subscribe({
      next: (rows) => this.templates.set(rows ?? []),
      error: (err) => {
        this.templates.set([]);
        this.toasts.toast(showApiErrorToast(err, 'Could not load shift templates'), {
          warn: true,
        });
      },
    });
  }

  loadShifts(): void {
    this.api
      .list({
        dateFrom: this.dateFrom() || undefined,
        dateTo: this.dateTo() || undefined,
        status: this.status() || undefined,
      })
      .subscribe({
        next: (rows) => {
          this.loadError.set(null);
          this.shifts.set(rows ?? []);
        },
        error: (err) => {
          this.shifts.set([]);
          this.loadError.set(showApiErrorToast(err, 'The server did not respond.'));
        },
      });
  }

  loadCurrentShift(): void {
    this.api.getCurrent().subscribe({
      next: (shift) => this.currentShift.set(shift ?? null),
      error: (err) => {
        this.currentShift.set(null);
        // 404 means no shift is open, which is a normal state, not a failure.
        if ((err as { statusCode?: number } | null)?.statusCode === 404) return;
        this.toasts.toast(showApiErrorToast(err, 'Could not load the current shift'), {
          warn: true,
        });
      },
    });
  }

  setStatus(value: string): void {
    this.status.set(value);
    this.loadShifts();
  }

  openManual(): void {
    this.openShiftDialog(null, null);
  }

  openFromTemplate(template: ShiftTemplate): void {
    this.openShiftDialog(template, null);
  }

  private openShiftDialog(preset: ShiftTemplate | null, scheduled: Shift | null): void {
    if (this.isSaving()) return;
    this.dialogs
      .open(ShiftOpenDialogComponent, {
        staff: this.staff(),
        templates: this.templates(),
        preset,
        scheduled,
      })
      .closed.subscribe((value) => {
        const payload = value as OpenShiftRequest | undefined;
        if (!payload) return;
        this.isSaving.set(true);
        this.api.open(payload).subscribe({
          next: () => {
            this.isSaving.set(false);
            this.toasts.toast('Shift Opened');
            this.loadShifts();
            this.loadCurrentShift();
          },
          error: (err) => {
            this.isSaving.set(false);
            this.toasts.toast(showApiErrorToast(err, 'Failed to open shift'), { warn: true });
          },
        });
      });
  }

  openScheduledShift(shift: Shift): void {
    if (this.isSaving()) return;
    this.isSaving.set(true);
    this.api
      .open({
        templateId: shift.templateId,
        scheduledStartTime: shift.scheduledStartTime,
        scheduledEndTime: shift.scheduledEndTime,
        starting_cash_kobo: shift.startingCashKobo,
        assigned_staff_ids: shift.assignedStaffIds,
        note: shift.note,
      })
      .subscribe({
        next: () => {
          this.isSaving.set(false);
          this.toasts.toast('Shift Started');
          this.loadShifts();
          this.loadCurrentShift();
        },
        error: (err) => {
          this.isSaving.set(false);
          this.toasts.toast(showApiErrorToast(err, 'Failed to start shift'), { warn: true });
        },
      });
  }

  showCloseModal(shift: Shift): void {
    this.dialogs.open(ShiftCloseDialogComponent, { shift }).closed.subscribe((value) => {
      const payload = value as CloseShiftRequest | undefined;
      if (!payload) return;
      const variance = payload.actual_cash_kobo - (shift.expectedCashKobo ?? 0);
      const proceed = () => this.performCloseShift(shift, payload);
      if (variance !== 0) {
        void this.dialogs
          .confirm({
            title: 'The cash does not match',
            message: `${this.varianceExplanationFor(shift, payload.actual_cash_kobo)} Continue closing?`,
            confirmLabel: 'Yes, close shift',
          })
          .then((confirmed) => {
            if (confirmed) proceed();
          });
        return;
      }
      proceed();
    });
  }

  private performCloseShift(shift: Shift, payload: CloseShiftRequest): void {
    if (this.isSaving()) return;
    this.isSaving.set(true);
    this.api.close(shift.id, payload).subscribe({
      next: () => {
        this.isSaving.set(false);
        const variance = payload.actual_cash_kobo - (shift.expectedCashKobo ?? 0);
        this.toasts.toast(
          variance === 0
            ? 'Shift Closed'
            : `Shift closed. The cash did not match. ${this.varianceExplanationFor(shift, payload.actual_cash_kobo)}`,
        );
        this.loadShifts();
        this.loadCurrentShift();
      },
      error: (err) => {
        this.isSaving.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Failed to close shift'), { warn: true });
      },
    });
  }

  viewShiftReport(shift: Shift): void {
    if (shift.status !== 'closed') {
      this.toasts.toast('Report only available for closed shifts', { warn: true });
      return;
    }
    if (this.reportIds().has(shift.id)) return;
    this.reportIds.update((set) => new Set(set).add(shift.id));
    this.api
      .getShiftReport(shift.id)
      .pipe(
        finalize(() =>
          this.reportIds.update((set) => {
            const next = new Set(set);
            next.delete(shift.id);
            return next;
          }),
        ),
      )
      .subscribe({
        next: (report) => this.dialogs.open(ShiftReportDialogComponent, { report }),
        error: (err) =>
          this.toasts.toast(showApiErrorToast(err, 'Failed to load shift report'), { warn: true }),
      });
  }

  openTemplates(): void {
    this.dialogs.open(ShiftTemplateListDialogComponent, { templates: this.templates() });
  }

  staffNames(shift: Shift): string {
    return (shift.assignedStaff ?? []).map((user) => user.fullName).join(', ') || '—';
  }

  varianceKobo(shift: Shift): number {
    return (shift.actualCashKobo || 0) - (shift.expectedCashKobo || 0);
  }

  variancePrefix(shift: Shift): string {
    return this.varianceKobo(shift) >= 0 ? '+' : '';
  }

  varianceColor(shift: Shift): string {
    return this.varianceKobo(shift) >= 0 ? 'var(--good)' : 'var(--bad)';
  }

  varianceExplanationFor(shift: Shift, actualKoboOverride?: number): string {
    return varianceExplanation(this.currency, shift, actualKoboOverride);
  }

  statusTone(status: Shift['status']): 'good' | 'bad' | 'info' | 'neutral' {
    if (status === 'closed') return 'good';
    if (status === 'open') return 'info';
    if (status === 'cancelled') return 'bad';
    return 'neutral';
  }
}

@Component({
  selector: 'app-shift-template-list-dialog',
  imports: [UiBadgeComponent, UiButtonComponent, UiDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Shift Templates">
      @for (template of data.templates; track template.id) {
        <div class="shf-tpl">
          <span
            >{{ template.name }} <app-ui-badge tone="info">{{ template.type }}</app-ui-badge></span
          >
          <span>
            <app-ui-button size="sm" variant="ghost" (click)="edit(template)">Edit</app-ui-button>
            <app-ui-button
              size="sm"
              variant="ghost"
              [disabled]="deletingIds().has(template.id)"
              [loading]="deletingIds().has(template.id)"
              (click)="remove(template)"
              >Delete</app-ui-button
            >
          </span>
        </div>
      } @empty {
        <p>No templates yet.</p>
      }
      <div dialog-actions>
        <app-ui-button variant="secondary" (click)="close()">Close</app-ui-button>
        <app-ui-button (click)="edit(null)">New Template</app-ui-button>
      </div>
    </app-ui-dialog>
  `,
  styles: `
    .shf-tpl {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      padding: 12px 14px;
      margin-bottom: 8px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--card-2);
    }
    .shf-tpl > span:first-child {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-weight: 600;
    }
    p {
      color: var(--muted);
    }
  `,
})
export class ShiftTemplateListDialogComponent {
  readonly data = inject<{ templates: readonly ShiftTemplate[] }>(DIALOG_DATA);
  private readonly ref = inject(DialogRef);
  private readonly api = inject(ShiftsApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  /** Template ids with a delete in flight (#43). */
  readonly deletingIds = signal<ReadonlySet<string>>(new Set());

  close(): void {
    this.ref.close();
  }

  edit(template: ShiftTemplate | null): void {
    this.dialogs.open(ShiftTemplateDialogComponent, { template }).closed.subscribe((value) => {
      const payload = value as CreateShiftTemplateRequest | undefined;
      if (!payload) return;
      const request = template
        ? this.api.updateTemplate(template.id, payload)
        : this.api.createTemplate(payload);
      request.subscribe({
        next: () => {
          this.toasts.toast('Template saved');
          this.ref.close();
        },
        error: (err) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not save template'), { warn: true }),
      });
    });
  }

  remove(template: ShiftTemplate): void {
    if (this.deletingIds().has(template.id)) return;
    void this.dialogs
      .confirm({
        title: 'Delete template?',
        message: 'Shifts using this template will not be affected.',
        confirmLabel: 'Delete',
        tone: 'danger',
      })
      .then((confirmed) => {
        if (!confirmed || this.deletingIds().has(template.id)) return;
        this.setDeleting(template.id, true);
        this.api
          .deleteTemplate(template.id)
          .pipe(finalize(() => this.setDeleting(template.id, false)))
          .subscribe({
            next: () => {
              this.toasts.toast('Template deleted');
              this.ref.close();
            },
            error: (err) =>
              this.toasts.toast(showApiErrorToast(err, 'Could not delete template'), {
                warn: true,
              }),
          });
      });
  }

  private setDeleting(id: string, deleting: boolean): void {
    this.deletingIds.update((ids) => {
      const next = new Set(ids);
      if (deleting) next.add(id);
      else next.delete(id);
      return next;
    });
  }
}
