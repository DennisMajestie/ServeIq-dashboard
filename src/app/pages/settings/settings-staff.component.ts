import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DialogService } from '../../ui/dialog.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { CreateWaiterDialogComponent } from './create-waiter-dialog.component';
import { PinResultDialogComponent } from './pin-result-dialog.component';
import { SettingsFormService } from './settings-form.service';

@Component({
  selector: 'app-settings-staff',
  imports: [UiBadgeComponent, UiButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="set-section">
      <h2>Staff Management</h2>
      <div class="set-card">
        @for (user of settings.staff(); track user.id) {
          <div class="set-row">
            <span
              ><strong>{{ user.fullName }}</strong>
              <app-ui-badge tone="info">{{ user.role }}</app-ui-badge></span
            >
            <span class="muted">{{ user.email }}</span>
            <span class="set-status">{{ user.isActive === false ? 'Inactive' : 'Active' }}</span>
            <div class="set-actions">
              <app-ui-button
                size="sm"
                variant="ghost"
                [disabled]="settings.pinResetIds().has(user.id)"
                [loading]="settings.pinResetIds().has(user.id)"
                (click)="resetPin(user)"
                >Reset PIN</app-ui-button
              >
              <app-ui-button
                size="sm"
                variant="ghost"
                [disabled]="settings.statusChangeIds().has(user.id)"
                [loading]="settings.statusChangeIds().has(user.id)"
                (click)="toggle(user)"
              >
                {{ user.isActive === false ? 'Activate' : 'Deactivate' }}
              </app-ui-button>
            </div>
          </div>
        }
        <app-ui-button variant="secondary" (click)="create()">Add Staff Member</app-ui-button>
      </div>
    </div>
  `,
  styles: `
    .set-section {
      display: grid;
      gap: var(--gap);
    }
    .set-card {
      display: grid;
      gap: 8px;
      padding: 20px;
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: var(--r-lg);
      box-shadow: var(--shadow-sm);
    }
    h2 {
      margin: 0;
      font-size: var(--fs-2xl);
      font-weight: 700;
      color: var(--ink);
      letter-spacing: -0.02em;
    }
    .set-row {
      display: grid;
      grid-template-columns: minmax(0, 2fr) 1fr auto auto;
      gap: 10px;
      align-items: center;
      flex-wrap: wrap;
      padding: 12px 0;
      border-bottom: 1px solid var(--line);
    }
    .set-row strong {
      color: var(--ink);
    }
    .set-status {
      justify-self: start;
      padding: 3px 10px;
      border: 1px solid var(--line);
      border-radius: var(--r-full);
      background: var(--well);
      color: var(--ink-2);
      font-size: var(--fs-xs);
      font-weight: 600;
    }
    .set-actions {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    @media (max-width: 720px) {
      .set-row {
        grid-template-columns: 1fr;
      }
      .set-actions {
        margin-top: 4px;
      }
    }
  `,
})
export class SettingsStaffComponent {
  readonly settings = inject(SettingsFormService);
  private readonly dialogs = inject(DialogService);
  readonly branchId = computed(() => this.settings.selectedBranchId());

  create(): void {
    this.dialogs
      .open(CreateWaiterDialogComponent, {
        branches: this.settings.branches().map((branch) => ({ id: branch.id, name: branch.name })),
        branchId: this.branchId(),
      })
      .closed.subscribe((payload: any) => {
        if (payload)
          this.settings.createWaiter(payload, (pin) => {
            if (pin) this.dialogs.open(PinResultDialogComponent, { pin });
          });
      });
  }

  resetPin(user: { id: string; fullName?: string }): void {
    if (this.settings.pinResetIds().has(user.id)) return;
    void this.dialogs
      .confirm({
        title: 'Reset PIN?',
        message: `A new 4-digit PIN will be generated for ${user.fullName || 'this staff member'}.`,
        confirmLabel: 'Reset PIN',
        tone: 'primary',
      })
      .then((confirmed) => {
        if (!confirmed) return;
        this.settings.resetPin(user.id, (pin) =>
          this.dialogs.open(PinResultDialogComponent, { pin }),
        );
      });
  }

  toggle(user: { id: string; isActive?: boolean }): void {
    if (this.settings.statusChangeIds().has(user.id)) return;
    if (user.isActive === false) {
      this.settings.reactivate(user.id, () => this.settings.loadAll());
      return;
    }
    void this.dialogs
      .confirm({
        title: 'Deactivate staff member?',
        message: 'They will be logged out immediately.',
        confirmLabel: 'Deactivate',
        tone: 'danger',
      })
      .then((confirmed) => {
        if (confirmed) this.settings.deactivate(user.id, () => undefined);
      });
  }
}
