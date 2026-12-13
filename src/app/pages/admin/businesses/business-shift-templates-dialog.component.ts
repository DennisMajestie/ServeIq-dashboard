import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import {
  AdminApiService,
  AdminBusiness,
  CreateShiftTemplateRequest,
  ShiftTemplate,
  ShiftType,
  showApiErrorToast,
} from '@ombria/shared';
import { finalize } from 'rxjs';
import { ToastService } from '../../../core/toast.service';
import { UiButtonComponent } from '../../../ui/button.component';
import { UiCheckboxComponent } from '../../../ui/checkbox.component';
import { UiDialogComponent } from '../../../ui/dialog.component';
import { DialogService } from '../../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../../ui/empty-state.component';
import { UiFormFieldComponent } from '../../../ui/form-field.component';
import { UiInputComponent } from '../../../ui/input.component';
import { UiOption, UiSelectComponent } from '../../../ui/select.component';

export interface BusinessShiftTemplatesDialogData {
  readonly business: AdminBusiness;
}

const DAYS_OF_WEEK = [
  { value: 0, label: 'Sun' },
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
] as const;

const SHIFT_TYPE_OPTIONS: readonly UiOption[] = [
  { value: 'morning', label: 'Morning' },
  { value: 'evening', label: 'Evening' },
  { value: 'night', label: 'Night' },
  { value: 'split', label: 'Split' },
  { value: 'custom', label: 'Custom' },
];

@Component({
  selector: 'app-business-shift-templates-dialog',
  imports: [
    UiButtonComponent,
    UiCheckboxComponent,
    UiDialogComponent,
    UiEmptyStateComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiSelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="'Shift Templates — ' + data.business.name">
      @if (!editing()) {
        <div class="tpl-list">
          @for (tpl of templates(); track tpl.id) {
            <div class="tpl-row">
              <span class="tpl-dot" [style.background]="tpl.color"></span>
              <div class="tpl-info">
                <strong>{{ tpl.name }}</strong>
                <small class="muted">
                  {{ tpl.scheduledStartTime }} - {{ tpl.scheduledEndTime }} •
                  {{ getDaysString(tpl.daysOfWeek) }}
                </small>
              </div>
              <div class="tpl-actions">
                <app-ui-button variant="ghost" size="sm" (click)="editTemplate(tpl)">
                  Edit
                </app-ui-button>
                <app-ui-button
                  variant="danger"
                  size="sm"
                  [loading]="deletingIds().has(tpl.id)"
                  (click)="deleteTemplate(tpl)"
                >
                  Delete
                </app-ui-button>
              </div>
            </div>
          } @empty {
            <app-ui-empty-state
              title="No shift templates"
              message="No shift templates yet for this business."
            />
          }

          <app-ui-button variant="secondary" (click)="newTemplate()">
            + New Shift Template
          </app-ui-button>
        </div>
      } @else {
        <form class="tpl-form" (submit)="onSubmit($event)">
          <app-ui-form-field label="Name" for="tpl-name" [required]="true">
            <app-ui-input
              id="tpl-name"
              placeholder="e.g., Morning Shift"
              [value]="name()"
              (valueChange)="name.set($event)"
            />
          </app-ui-form-field>

          <div class="tpl-grid">
            <app-ui-form-field label="Type" for="tpl-type">
              <app-ui-select
                id="tpl-type"
                [options]="typeOptions"
                [value]="type()"
                (valueChange)="onType($event)"
              />
            </app-ui-form-field>
            <app-ui-form-field label="Color" for="tpl-color">
              <input
                id="tpl-color"
                type="color"
                class="color-input"
                [value]="color()"
                (input)="color.set($any($event.target).value)"
              />
            </app-ui-form-field>
          </div>

          <div class="tpl-grid">
            <app-ui-form-field label="Start Time" for="tpl-start">
              <app-ui-input
                id="tpl-start"
                type="time"
                [value]="scheduledStartTime()"
                (valueChange)="scheduledStartTime.set($event)"
              />
            </app-ui-form-field>
            <app-ui-form-field label="End Time" for="tpl-end">
              <app-ui-input
                id="tpl-end"
                type="time"
                [value]="scheduledEndTime()"
                (valueChange)="scheduledEndTime.set($event)"
              />
            </app-ui-form-field>
          </div>

          <div class="days-field">
            <span class="days-label">Days of Week</span>
            <div class="days-grid">
              @for (day of daysOfWeek; track day.value) {
                <app-ui-checkbox
                  [label]="day.label"
                  [checked]="daysOfWeekSelected().includes(day.value)"
                  (checkedChange)="toggleDay(day.value, $event)"
                />
              }
            </div>
          </div>

          <div class="tpl-form__actions">
            <app-ui-button variant="secondary" (click)="cancelEdit()">Cancel</app-ui-button>
            <app-ui-button
              [disabled]="isSaving() || !name().trim()"
              [loading]="isSaving()"
              (click)="saveTemplate()"
            >
              {{ editingId() ? 'Update' : 'Create' }}
            </app-ui-button>
          </div>
        </form>
      }
    </app-ui-dialog>
  `,
  styles: `
    .tpl-list,
    .tpl-form {
      display: grid;
      gap: 12px;
      min-width: min(460px, 80vw);
    }
    .tpl-row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px;
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      box-shadow: var(--shadow-sm);
    }
    .tpl-dot {
      width: 12px;
      height: 12px;
      border-radius: var(--r-full);
      flex-shrink: 0;
      box-shadow: 0 0 0 2px var(--card-2);
    }
    .tpl-info {
      display: grid;
      gap: 2px;
      flex: 1;
      min-width: 0;
    }
    .tpl-info strong {
      color: var(--ink);
    }
    .tpl-actions {
      display: flex;
      gap: 6px;
    }
    .tpl-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .color-input {
      width: 100%;
      height: 40px;
      padding: 4px;
      border: 1px solid var(--line-2);
      border-radius: var(--r-sm);
      background: var(--sheet);
    }
    .days-field {
      display: grid;
      gap: 8px;
    }
    .days-label {
      font-size: var(--fs-sm);
      font-weight: 600;
      color: var(--ink);
    }
    .days-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }
    .tpl-form__actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 4px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class BusinessShiftTemplatesDialogComponent implements OnInit {
  readonly data = inject<BusinessShiftTemplatesDialogData>(DIALOG_DATA);
  readonly ref = inject(DialogRef);
  private readonly adminApi = inject(AdminApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);

  readonly daysOfWeek = DAYS_OF_WEEK;
  readonly typeOptions = SHIFT_TYPE_OPTIONS;

  readonly templates = signal<ShiftTemplate[]>([]);
  readonly editing = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly isSaving = signal(false);
  /** Template ids with a delete in flight (#61 double-submit guard). */
  readonly deletingIds = signal<ReadonlySet<string>>(new Set());

  readonly name = signal('');
  readonly type = signal<ShiftType>('morning');
  readonly scheduledStartTime = signal('07:00');
  readonly scheduledEndTime = signal('15:00');
  readonly daysOfWeekSelected = signal<number[]>([1, 2, 3, 4, 5]);
  readonly color = signal('#22c55e');

  ngOnInit(): void {
    this.loadTemplates();
  }

  loadTemplates(): void {
    this.adminApi.listBusinessShiftTemplates(this.data.business.id).subscribe({
      next: (data) => this.templates.set(data || []),
      error: (err: unknown) => {
        this.templates.set([]);
        this.toasts.toast(showApiErrorToast(err, 'Could not load shift templates.'), {
          warn: true,
        });
      },
    });
  }

  newTemplate(): void {
    this.editing.set(true);
    this.editingId.set(null);
    this.name.set('');
    this.type.set('morning');
    this.scheduledStartTime.set('07:00');
    this.scheduledEndTime.set('15:00');
    this.daysOfWeekSelected.set([1, 2, 3, 4, 5]);
    this.color.set('#22c55e');
  }

  editTemplate(template: ShiftTemplate): void {
    this.editing.set(true);
    this.editingId.set(template.id || null);
    this.name.set(template.name);
    this.type.set(template.type);
    this.scheduledStartTime.set(template.scheduledStartTime);
    this.scheduledEndTime.set(template.scheduledEndTime);
    this.daysOfWeekSelected.set([...template.daysOfWeek]);
    this.color.set(template.color);
  }

  cancelEdit(): void {
    this.editing.set(false);
    this.editingId.set(null);
  }

  onType(value: string): void {
    this.type.set(value as ShiftType);
  }

  toggleDay(dayValue: number, checked: boolean): void {
    this.daysOfWeekSelected.update((days) =>
      checked
        ? days.includes(dayValue)
          ? days
          : [...days, dayValue]
        : days.filter((d) => d !== dayValue),
    );
  }

  onSubmit(event: Event): void {
    event.preventDefault();
    this.saveTemplate();
  }

  saveTemplate(): void {
    if (this.isSaving()) return;
    if (!this.name().trim()) return;

    this.isSaving.set(true);
    const payload: CreateShiftTemplateRequest = {
      name: this.name(),
      type: this.type(),
      scheduledStartTime: this.scheduledStartTime(),
      scheduledEndTime: this.scheduledEndTime(),
      daysOfWeek: this.daysOfWeekSelected(),
      color: this.color(),
    };

    const id = this.editingId();
    const request = id
      ? this.adminApi.updateBusinessShiftTemplate(this.data.business.id, id, payload)
      : this.adminApi.createBusinessShiftTemplate(this.data.business.id, payload);

    request.subscribe({
      next: () => {
        this.isSaving.set(false);
        this.editing.set(false);
        this.editingId.set(null);
        this.loadTemplates();
        this.toasts.toast('Shift template saved');
      },
      error: (err: unknown) => {
        this.isSaving.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Failed to save template'), { warn: true });
      },
    });
  }

  async deleteTemplate(template: ShiftTemplate): Promise<void> {
    // Guard against concurrent deletes for the same template (double-click).
    if (this.deletingIds().has(template.id)) return;
    const confirmed = await this.dialogs.confirm({
      title: 'Delete Template?',
      message: `This will delete "${template.name}".`,
      confirmLabel: 'Yes, delete',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (!confirmed || this.deletingIds().has(template.id)) return;
    this.setDeleting(template.id, true);

    this.adminApi
      .deleteBusinessShiftTemplate(this.data.business.id, template.id)
      .pipe(finalize(() => this.setDeleting(template.id, false)))
      .subscribe({
        next: () => {
          this.loadTemplates();
          this.toasts.toast('Template Deleted');
        },
        error: (err: unknown) => {
          this.toasts.toast(showApiErrorToast(err, 'Failed to delete template'), { warn: true });
        },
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

  getDaysString(days: number[]): string {
    if (!days?.length) return '—';
    if (days.length === 7) return 'Daily';
    if (days.length === 5 && days.every((d) => d >= 1 && d <= 5)) return 'Mon-Fri';
    if (days.length === 2 && days.includes(0) && days.includes(6)) return 'Weekends';
    return days.map((d) => this.daysOfWeek.find((w) => w.value === d)?.label).join(', ');
  }
}
