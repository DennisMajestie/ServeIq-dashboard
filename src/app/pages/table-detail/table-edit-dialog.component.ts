import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Table, TablesApiService, showApiErrorToast } from '@ombria/shared';
import { finalize } from 'rxjs';
import { ToastService } from '../../core/toast.service';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';

export interface TableEditDialogData {
  readonly tableId: string;
  readonly tableNumber: string;
  readonly capacity: number;
}

@Component({
  selector: 'app-table-edit-dialog',
  imports: [UiButtonComponent, UiDialogComponent, UiFormFieldComponent, UiInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="'Edit Table ' + data.tableNumber">
      <form class="td-edit" (submit)="submit($event)" novalidate>
        <app-ui-form-field
          label="Table number"
          for="td-edit-number"
          [required]="true"
          [error]="numberError()"
        >
          <app-ui-input
            id="td-edit-number"
            placeholder="Table number"
            [value]="tableNumber()"
            [error]="numberError()"
            (valueChange)="tableNumber.set($event)"
          />
        </app-ui-form-field>

        <app-ui-form-field
          label="Capacity"
          for="td-edit-capacity"
          [required]="true"
          [error]="capacityError()"
        >
          <app-ui-input
            id="td-edit-capacity"
            type="number"
            placeholder="Capacity"
            [value]="capacity()"
            [error]="capacityError()"
            (valueChange)="capacity.set($event)"
          />
        </app-ui-form-field>

        <div dialog-actions>
          <app-ui-button variant="secondary" (click)="ref.close(undefined)">Cancel</app-ui-button>
          <app-ui-button [loading]="saving()" (click)="submit($event)">Save</app-ui-button>
        </div>
      </form>
    </app-ui-dialog>
  `,
  styles: `
    .td-edit {
      display: grid;
      gap: var(--gap);
      min-width: min(360px, 80vw);
      padding: 4px 0;
    }
  `,
})
export class TableEditDialogComponent {
  readonly ref = inject(DialogRef<Table | undefined>);
  readonly data = inject<TableEditDialogData>(DIALOG_DATA);
  private readonly tablesApi = inject(TablesApiService);
  private readonly toasts = inject(ToastService);

  readonly tableNumber = signal(this.data.tableNumber || '');
  readonly capacity = signal(this.data.capacity ? String(this.data.capacity) : '');
  readonly numberError = signal('');
  readonly capacityError = signal('');
  readonly saving = signal(false);

  submit(event: Event): void {
    event.preventDefault();
    if (this.saving()) return;
    const tableNumber = this.tableNumber();
    const parsedCapacity = parseInt(this.capacity(), 10);

    this.numberError.set(tableNumber ? '' : 'Table number is required');
    this.capacityError.set(parsedCapacity >= 1 ? '' : 'Capacity must be at least 1');
    if (!tableNumber || parsedCapacity < 1) return;

    this.saving.set(true);
    this.tablesApi
      .updateTable(this.data.tableId, { tableNumber, capacity: parsedCapacity })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (updated) => {
          this.ref.close(updated);
          this.toasts.toast('Table Updated');
        },
        error: (err: unknown) =>
          this.toasts.toast(showApiErrorToast(err, 'Update Failed'), { warn: true }),
      });
  }
}
