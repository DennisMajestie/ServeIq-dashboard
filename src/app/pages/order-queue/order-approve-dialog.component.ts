import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Department } from '@ombria/shared';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';

export interface OrderApproveDialogData {
  readonly departments: readonly Department[];
}

export interface OrderApproveResult {
  readonly department: string;
  readonly estimatedPreparationTimeSeconds: number;
}

@Component({
  selector: 'app-order-approve-dialog',
  imports: [
    UiButtonComponent,
    UiDialogComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiSelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Approve Order">
      <app-ui-form-field label="Department" for="oq-dept" [required]="true">
        <app-ui-select
          id="oq-dept"
          [options]="departmentOptions"
          [value]="department()"
          (valueChange)="department.set($event)"
        />
      </app-ui-form-field>
      <div class="oq-presets">
        @for (minutes of presets; track minutes) {
          <app-ui-button size="sm" variant="secondary" (click)="choose(minutes)">
            {{ minutes }} min
          </app-ui-button>
        }
      </div>
      <app-ui-form-field label="Estimated preparation time (minutes)" for="oq-minutes">
        <app-ui-input
          id="oq-minutes"
          type="number"
          [value]="minutes()"
          (valueChange)="minutes.set($event)"
        />
      </app-ui-form-field>
      @if (error()) {
        <p class="oq-error" role="alert">{{ error() }}</p>
      }
      <div dialog-actions class="oq-actions">
        <app-ui-button variant="secondary" (click)="close(undefined)">Cancel</app-ui-button>
        <app-ui-button (click)="submit()">Approve</app-ui-button>
      </div>
    </app-ui-dialog>
  `,
  styles: `
    .oq-presets {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: var(--gap);
      padding: 10px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--well);
    }
    .oq-presets app-ui-button {
      min-height: 34px;
    }
    .oq-error {
      margin: 0;
      padding: 10px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .oq-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class OrderApproveDialogComponent {
  readonly data = inject<OrderApproveDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef<OrderApproveResult | undefined>);
  readonly presets = [5, 10, 15, 25];
  readonly department = signal('');
  readonly minutes = signal('5');
  readonly error = signal('');
  readonly departmentOptions: readonly UiOption[] = [
    { value: '', label: 'Select department...' },
    ...this.data.departments.map((dept) => ({ value: dept.id, label: dept.name })),
  ];

  close(value: OrderApproveResult | undefined): void {
    this.ref.close(value);
  }

  choose(minutes: number): void {
    this.minutes.set(String(minutes));
  }

  submit(): void {
    const department = this.department();
    if (!department) {
      this.error.set('Please select a department');
      return;
    }
    const value = Number(this.minutes());
    if (!Number.isFinite(value) || value <= 0) {
      this.error.set('Choose a preparation time greater than zero');
      return;
    }
    this.close({ department, estimatedPreparationTimeSeconds: Math.round(value * 60) });
  }
}
