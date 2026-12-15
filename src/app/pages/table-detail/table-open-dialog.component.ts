import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Tab, TabsApiService, showApiErrorToast } from '@ombria/shared';
import { finalize } from 'rxjs';
import { ToastService } from '../../core/toast.service';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';

export interface TableOpenDialogData {
  readonly tableId: string;
  readonly tableNumber: string;
}

@Component({
  selector: 'app-table-open-dialog',
  imports: [UiButtonComponent, UiDialogComponent, UiFormFieldComponent, UiInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="'Open a tab for Table ' + data.tableNumber">
      <form class="td-open" (submit)="submit($event)" novalidate>
        <app-ui-form-field
          label="How many guests?"
          for="td-open-guests"
          [required]="true"
          [error]="error()"
        >
          <app-ui-input
            id="td-open-guests"
            type="number"
            [value]="guests()"
            [error]="error()"
            (valueChange)="guests.set($event)"
          />
        </app-ui-form-field>
        <div dialog-actions>
          <app-ui-button variant="secondary" (click)="ref.close(undefined)">Cancel</app-ui-button>
          <app-ui-button [loading]="saving()" (click)="submit($event)">Open tab</app-ui-button>
        </div>
      </form>
    </app-ui-dialog>
  `,
  styles: `
    .td-open {
      display: grid;
      gap: var(--gap);
      min-width: min(340px, 80vw);
      padding: 4px 0;
    }
  `,
})
export class TableOpenDialogComponent {
  readonly ref = inject(DialogRef<Tab | undefined>);
  readonly data = inject<TableOpenDialogData>(DIALOG_DATA);
  private readonly tabsApi = inject(TabsApiService);
  private readonly toasts = inject(ToastService);

  readonly guests = signal('1');
  readonly error = signal('');
  readonly saving = signal(false);

  submit(event: Event): void {
    event.preventDefault();
    if (this.saving()) return;
    const partySize = Number(this.guests());
    const valid = Number.isInteger(partySize) && partySize >= 1;
    this.error.set(valid ? '' : 'Enter 1 or more guests');
    if (!valid) return;

    this.saving.set(true);
    this.tabsApi
      .createTab({ tableId: this.data.tableId, partySize })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (tab) => this.ref.close(tab),
        error: (err: unknown) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not open a tab'), { warn: true }),
      });
  }
}
