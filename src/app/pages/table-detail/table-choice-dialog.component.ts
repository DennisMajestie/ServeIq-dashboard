import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';

export interface TableChoiceDialogData {
  readonly options: readonly UiOption[];
}

@Component({
  selector: 'app-table-choice-dialog',
  imports: [UiButtonComponent, UiDialogComponent, UiFormFieldComponent, UiSelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Merge Into Tab">
      <div class="td-choice">
        <p>
          All orders from this tab will move onto the selected tab, and this table will be released.
        </p>
        <app-ui-form-field label="Target tab" for="td-choice-target" [required]="true">
          <app-ui-select
            id="td-choice-target"
            placeholder="Select a target tab"
            [options]="data.options"
            [value]="selected()"
            (valueChange)="selected.set($event)"
          />
        </app-ui-form-field>
      </div>

      <div dialog-actions>
        <app-ui-button variant="secondary" (click)="ref.close(undefined)">Cancel</app-ui-button>
        <app-ui-button [disabled]="!selected()" (click)="ref.close(selected())"
          >Merge</app-ui-button
        >
      </div>
    </app-ui-dialog>
  `,
  styles: `
    .td-choice {
      display: grid;
      gap: 12px;
      min-width: min(380px, 80vw);
      padding: 4px 0;
    }
    p {
      margin: 0;
      padding: 10px 12px;
      border-radius: var(--r-md);
      background: var(--card-2);
      color: var(--muted);
      font-size: var(--fs-sm);
    }
  `,
})
export class TableChoiceDialogComponent {
  readonly ref = inject(DialogRef<string | undefined>);
  readonly data = inject<TableChoiceDialogData>(DIALOG_DATA);

  readonly selected = signal('');
}
