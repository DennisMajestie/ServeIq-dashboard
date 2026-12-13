import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Branch } from '@ombria/shared';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';

export interface BranchDialogData {
  readonly branch: Branch | null;
}

@Component({
  selector: 'app-branch-dialog',
  imports: [UiButtonComponent, UiDialogComponent, UiFormFieldComponent, UiInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="data.branch ? 'Edit Branch' : 'Add Branch'">
      <form class="set-form" (submit)="submit($event)" novalidate>
        <app-ui-form-field label="Name" for="br-name" [required]="true">
          <app-ui-input id="br-name" [value]="name()" (valueChange)="name.set($event)" />
        </app-ui-form-field>
        <app-ui-form-field label="Address" for="br-address">
          <app-ui-input id="br-address" [value]="address()" (valueChange)="address.set($event)" />
        </app-ui-form-field>
        <app-ui-form-field label="Phone" for="br-phone">
          <app-ui-input id="br-phone" [value]="phone()" (valueChange)="phone.set($event)" />
        </app-ui-form-field>
        <app-ui-form-field label="Location" for="br-location">
          <app-ui-input
            id="br-location"
            [value]="location()"
            (valueChange)="location.set($event)"
          />
        </app-ui-form-field>
        <div dialog-actions class="set-actions">
          <app-ui-button variant="secondary" (click)="close(undefined)">Cancel</app-ui-button>
          <app-ui-button [disabled]="!name().trim()" (click)="submit($event)">Save</app-ui-button>
        </div>
      </form>
    </app-ui-dialog>
  `,
  styles: `
    .set-form {
      display: grid;
      gap: 14px;
      min-width: min(420px, 84vw);
    }
    .set-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 4px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class BranchDialogComponent {
  readonly data = inject<BranchDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef<any | undefined>);
  readonly name = signal(this.data.branch?.name ?? '');
  readonly address = signal(this.data.branch?.address ?? '');
  readonly phone = signal(this.data.branch?.phoneNumber ?? '');
  readonly location = signal(this.data.branch?.location ?? '');

  close(value: any | undefined): void {
    this.ref.close(value);
  }

  submit(event: Event): void {
    event.preventDefault();
    if (!this.name().trim()) return;
    this.close({
      name: this.name().trim(),
      address: this.address(),
      phoneNumber: this.phone(),
      location: this.location(),
    });
  }
}
