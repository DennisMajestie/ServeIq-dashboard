import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';

export interface CreateWaiterDialogData {
  readonly branches: readonly { id: string; name: string }[];
  readonly branchId: string;
}

@Component({
  selector: 'app-create-waiter-dialog',
  imports: [
    UiButtonComponent,
    UiDialogComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiSelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Add Staff Member">
      <form class="set-form" (submit)="submit($event)" novalidate>
        <app-ui-form-field label="Full name" for="cw-name" [required]="true">
          <app-ui-input id="cw-name" [value]="name()" (valueChange)="name.set($event)" />
        </app-ui-form-field>
        <app-ui-form-field label="Email" for="cw-email">
          <app-ui-input
            id="cw-email"
            type="email"
            [value]="email()"
            (valueChange)="email.set($event)"
          />
        </app-ui-form-field>
        <app-ui-form-field label="Phone" for="cw-phone">
          <app-ui-input id="cw-phone" [value]="phone()" (valueChange)="phone.set($event)" />
        </app-ui-form-field>
        <app-ui-form-field label="Role" for="cw-role">
          <app-ui-select
            id="cw-role"
            [options]="roles"
            [value]="role()"
            (valueChange)="role.set($event)"
          />
        </app-ui-form-field>
        <app-ui-form-field label="Branch" for="cw-branch">
          <app-ui-select
            id="cw-branch"
            [options]="branchOptions"
            [value]="branch()"
            (valueChange)="branch.set($event)"
          />
        </app-ui-form-field>
        <div dialog-actions class="set-actions">
          <app-ui-button variant="secondary" (click)="close(undefined)">Cancel</app-ui-button>
          <app-ui-button [disabled]="!name().trim() || !branch()" (click)="submit($event)"
            >Create</app-ui-button
          >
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
export class CreateWaiterDialogComponent {
  readonly data = inject<CreateWaiterDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef<any | undefined>);
  readonly roles: readonly UiOption[] = [
    { value: 'waiter', label: 'Waiter' },
    { value: 'supervisor', label: 'Supervisor' },
    { value: 'manager', label: 'Manager' },
    { value: 'chef', label: 'Chef' },
    { value: 'cashier', label: 'Cashier' },
    { value: 'rider', label: 'Rider' },
  ];
  readonly name = signal('');
  readonly email = signal('');
  readonly phone = signal('');
  readonly role = signal('waiter');
  readonly branch = signal(this.data.branchId);
  readonly branchOptions: readonly UiOption[] = this.data.branches.map((item) => ({
    value: item.id,
    label: item.name,
  }));

  close(value: any | undefined): void {
    this.ref.close(value);
  }

  submit(event: Event): void {
    event.preventDefault();
    if (!this.name().trim() || !this.branch()) return;
    this.close({
      fullName: this.name().trim(),
      email: this.email() || undefined,
      phone: this.phone() || undefined,
      role: this.role(),
      branchId: this.branch(),
    });
  }
}
