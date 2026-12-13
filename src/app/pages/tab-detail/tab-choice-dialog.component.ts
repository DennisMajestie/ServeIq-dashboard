import { A11yModule } from '@angular/cdk/a11y';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';

export interface TabChoiceOption {
  readonly value: string;
  readonly label: string;
}

export interface TabChoiceDialogData {
  readonly title: string;
  readonly message?: string;
  readonly options: readonly TabChoiceOption[];
  readonly placeholder?: string;
  readonly confirmLabel?: string;
}

@Component({
  selector: 'app-tab-choice-dialog',
  imports: [A11yModule, UiButtonComponent, UiDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="data.title">
      @if (data.message) {
        <p class="td-choice__message">{{ data.message }}</p>
      }
      <select
        id="td-choice-select"
        class="td-choice__select"
        [value]="selected()"
        (change)="selected.set($any($event.target).value)"
      >
        <option value="">{{ data.placeholder || 'Select an option' }}</option>
        @for (option of data.options; track option.value) {
          <option [value]="option.value">{{ option.label }}</option>
        }
      </select>
      <div dialog-actions class="td-choice__actions">
        <app-ui-button variant="secondary" (click)="close(undefined)">Cancel</app-ui-button>
        <app-ui-button [disabled]="!selected()" (click)="close(selected())">
          {{ data.confirmLabel || 'Confirm' }}
        </app-ui-button>
      </div>
    </app-ui-dialog>
  `,
  styles: `
    .td-choice__message {
      margin: 0 0 12px;
      color: var(--muted);
      font-size: var(--fs-sm);
    }
    .td-choice__select {
      width: 100%;
      height: 42px;
      margin-bottom: var(--gap);
      padding: 0 12px;
      border: 1px solid var(--line-2);
      border-radius: var(--r-md);
      background: var(--well);
      color: var(--ink);
      font: inherit;
    }
    .td-choice__select:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 1px;
    }
    .td-choice__actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
  `,
})
export class TabChoiceDialogComponent {
  readonly data = inject<TabChoiceDialogData>(DIALOG_DATA);
  private readonly ref = inject<DialogRef<string | undefined>>(DialogRef);

  readonly selected = signal('');

  close(value: string | undefined): void {
    this.ref.close(value);
  }
}
