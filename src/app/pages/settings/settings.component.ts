import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { UiTabsComponent, UiTabItem } from '../../ui/tabs.component';
import { SettingsBranchSetupComponent } from './settings-branch-setup.component';
import { SettingsBrandingComponent } from './settings-branding.component';
import { SettingsDeliveryComponent } from './settings-delivery.component';
import { SettingsFormService } from './settings-form.service';
import { SettingsReservationsComponent } from './settings-reservations.component';
import { SettingsRewardsComponent } from './settings-rewards.component';
import { SettingsSecurityComponent } from './settings-security.component';
import { SettingsStaffComponent } from './settings-staff.component';
import { SettingsVerificationComponent } from './settings-verification.component';

@Component({
  selector: 'app-settings',
  imports: [
    UiTabsComponent,
    SettingsBranchSetupComponent,
    SettingsDeliveryComponent,
    SettingsReservationsComponent,
    SettingsRewardsComponent,
    SettingsBrandingComponent,
    SettingsStaffComponent,
    SettingsSecurityComponent,
    SettingsVerificationComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Settings</h1>
        <p>Manage branches, delivery, reservations and your account.</p>
      </div>
    </div>
    <app-ui-tabs [items]="sections" [(active)]="active" label="Settings sections" />
    <section class="card set-shell">
      @switch (active()) {
        @case ('branch-setup') {
          <app-settings-branch-setup />
        }
        @case ('delivery') {
          <app-settings-delivery />
        }
        @case ('reservations') {
          <app-settings-reservations />
        }
        @case ('rewards') {
          <app-settings-rewards />
        }
        @case ('branding') {
          <app-settings-branding />
        }
        @case ('staff') {
          <app-settings-staff />
        }
        @case ('security') {
          <app-settings-security />
        }
        @case ('verification') {
          <app-settings-verification />
        }
      }
    </section>
  `,
  styles: `
    app-ui-tabs {
      display: block;
      margin-bottom: var(--gap);
    }
    .phead h1 {
      color: var(--ink);
      font-weight: 700;
      letter-spacing: -0.03em;
    }
    .phead p {
      color: var(--muted);
    }
    .set-shell {
      display: grid;
      align-content: start;
      gap: var(--gap);
      min-height: 320px;
    }
  `,
})
export class SettingsComponent implements OnInit {
  readonly settings = inject(SettingsFormService);
  readonly sections: readonly UiTabItem[] = [
    { id: 'branch-setup', label: 'Branch Setup' },
    { id: 'delivery', label: 'Delivery' },
    { id: 'reservations', label: 'Reservations' },
    { id: 'rewards', label: 'Rewards' },
    { id: 'branding', label: 'Branding' },
    { id: 'staff', label: 'Staff' },
    { id: 'security', label: 'Security' },
    { id: 'verification', label: 'Verification' },
  ];
  readonly active = signal('branch-setup');

  ngOnInit(): void {
    this.settings.loadAll();
    const branchId = this.settings.selectedBranchId();
    this.settings.loadKds(branchId);
  }
}
