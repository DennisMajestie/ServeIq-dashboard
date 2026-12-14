import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  Branch,
  BranchesApiService,
  CheckoutApiService,
  ENVIRONMENT_CONFIG,
  MoniepointErpApiService,
  PosApiService,
  PosTerminal,
} from '@ombria/shared';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { ToastService } from '../../core/toast.service';
import { BranchContextService } from '../../core/branch-context.service';
import { PermissionService } from '../../core/permission.service';
import { DialogService } from '../../ui/dialog.service';
import { PosManagementComponent, PosTerminalDialogComponent } from './pos-management.component';

describe('PosManagementComponent', () => {
  const terminal: PosTerminal = {
    id: 'p-1',
    label: 'Counter 1',
    isActive: true,
    serialNumber: 'SN-1',
  };
  const branch: Branch = {
    id: 'br-1',
    businessId: 'b-1',
    name: 'Main',
    address: '',
    phoneNumber: '',
  };

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [PosManagementComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  function stubApis() {
    const api = TestBed.inject(PosApiService);
    const branches = TestBed.inject(BranchesApiService);
    const erp = TestBed.inject(MoniepointErpApiService);
    const list = vi.spyOn(api, 'getAll').mockReturnValue(of([terminal]));
    const create = vi.spyOn(api, 'create').mockReturnValue(of(terminal));
    const update = vi.spyOn(api, 'update').mockReturnValue(of(terminal));
    const remove = vi.spyOn(api, 'remove').mockReturnValue(of(void 0));
    vi.spyOn(branches, 'list').mockReturnValue(of([branch]));
    vi.spyOn(branches, 'getById').mockReturnValue(
      of({ ...branch, settings: { enabled_providers: ['paystack'], payment_providers: [] } }),
    );
    vi.spyOn(branches, 'getPlatformPaymentProviders').mockReturnValue(of([]));
    const updateSettings = vi.spyOn(branches, 'updateSettings').mockReturnValue(of(branch));
    vi.spyOn(erp, 'getCredential').mockReturnValue(of({ enrolled: false, credential: null }));
    vi.spyOn(erp, 'listPushes').mockReturnValue(of({ pushes: [] }));
    const checkout = TestBed.inject(CheckoutApiService);
    vi.spyOn(checkout, 'attention').mockReturnValue(of([]));
    vi.spyOn(checkout, 'providers').mockReturnValue(of([]));
    const canEdit = vi.spyOn(TestBed.inject(PermissionService), 'isManagerOrOwner');
    canEdit.mockReturnValue(true);
    return { api, branches, erp, list, create, update, remove, updateSettings, canEdit };
  }

  it('loads unscoped terminals and restores the active branch', () => {
    stubApis();
    const fixture = TestBed.createComponent(PosManagementComponent);
    fixture.detectChanges();
    fixture.destroy();

    expect(fixture.componentInstance.terminals()).toEqual([terminal]);
    expect(fixture.componentInstance.activeBranchId()).toBe('br-1');
    expect(fixture.componentInstance.sections.length).toBe(4);
  });

  it('uses the app-wide branch and switches it, header included, from the picker', () => {
    const { branches } = stubApis();
    const second = { ...branch, id: 'br-2', name: 'Lekki' };
    vi.spyOn(branches, 'list').mockReturnValue(of([branch, second]));
    localStorage.setItem('activeBranchId', 'br-1');
    localStorage.setItem('branchId', 'br-2');
    const context = TestBed.inject(BranchContextService);
    context.syncFromStorage();

    const fixture = TestBed.createComponent(PosManagementComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.activeBranchId()).toBe('br-2');

    fixture.componentInstance.setActiveBranch('br-1');
    expect(context.activeBranchId()).toBe('br-1');
    expect(context.activeBranchName()).toBe(branch.name);
    expect(localStorage.getItem('branchId')).toBe('br-1');
    expect(localStorage.getItem('activeBranchId')).toBe('br-1');
  });

  it('opens the terminal dialog with snake_case payload', () => {
    const api = stubApis();
    const dialogs = TestBed.inject(DialogService);
    vi.spyOn(dialogs, 'open').mockReturnValue({
      closed: of({
        label: 'Counter 2',
        is_active: true,
        serial_number: 'SN-2',
        account_number: '123',
      }),
    } as any);
    const fixture = TestBed.createComponent(PosManagementComponent);
    fixture.detectChanges();

    fixture.componentInstance.addTerminal();
    expect(dialogs.open).toHaveBeenCalledWith(PosTerminalDialogComponent, { terminal: null });
    expect(api.create).toHaveBeenCalledWith({
      label: 'Counter 2',
      is_active: true,
      serial_number: 'SN-2',
      account_number: '123',
    });
  });

  it('writes payment and takeaway settings together', () => {
    const api = stubApis();
    const fixture = TestBed.createComponent(PosManagementComponent);
    fixture.detectChanges();

    fixture.componentInstance.savePaymentSettings();
    expect(api.updateSettings).toHaveBeenCalledWith(
      'br-1',
      expect.objectContaining({
        settings: expect.objectContaining({
          payment_provider: 'paystack',
          enabled_providers: expect.arrayContaining(['manual', 'paystack']),
          takeaway_payment_policy: 'prepay',
        }),
      }),
    );
  });

  it('surfaces branch, provider and payment-settings load failures', () => {
    const { branches } = stubApis();
    const toasts = TestBed.inject(ToastService);
    const toast = vi.spyOn(toasts, 'toast');
    vi.mocked(branches.list).mockReturnValue(
      throwError(() => ({ serverMessage: 'Branches down' })),
    );
    vi.mocked(branches.getPlatformPaymentProviders).mockReturnValue(
      throwError(() => new Error('x')),
    );
    const fixture = TestBed.createComponent(PosManagementComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.branches()).toEqual([]);
    expect(fixture.componentInstance.providers()).toEqual([]);
    expect(toast).toHaveBeenCalledWith('Branches down', { warn: true });
    expect(toast).toHaveBeenCalledWith(expect.any(String), { warn: true });
    expect(toast).toHaveBeenCalledTimes(2);

    vi.mocked(branches.getById).mockReturnValue(throwError(() => new Error('x')));
    fixture.componentInstance.setActiveBranch('br-1');
    expect(toast).toHaveBeenCalledTimes(3);
    expect(toast.mock.calls.every(([, opts]) => (opts as any)?.warn === true)).toBe(true);
  });

  it('guards payment settings save while in flight and releases on failure', () => {
    const { branches } = stubApis();
    const pending = new Subject<Branch>();
    vi.mocked(branches.updateSettings).mockReturnValue(pending);
    const fixture = TestBed.createComponent(PosManagementComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.savePaymentSettings();
    component.savePaymentSettings();
    expect(branches.updateSettings).toHaveBeenCalledTimes(1);
    expect(component.isSavingPayment()).toBe(true);

    pending.error(new Error('fail'));
    expect(component.isSavingPayment()).toBe(false);

    vi.mocked(branches.updateSettings).mockReturnValue(of(branch));
    component.savePaymentSettings();
    expect(branches.updateSettings).toHaveBeenCalledTimes(2);
    expect(component.isSavingPayment()).toBe(false);
  });

  it('does not load the unreachable Moniepoint ERP section', () => {
    const { erp } = stubApis();
    TestBed.createComponent(PosManagementComponent).detectChanges();
    expect(erp.getCredential).not.toHaveBeenCalled();
    expect(erp.listPushes).not.toHaveBeenCalled();
  });

  it('makes payment settings read-only for roles below manager', async () => {
    const { canEdit, updateSettings } = stubApis();
    canEdit.mockReturnValue(false);
    vi.mocked(TestBed.inject(BranchesApiService).getPlatformPaymentProviders).mockReturnValue(
      of([{ name: 'opay', label: 'OPay', type: 'webhook' }] as any),
    );
    const fixture = TestBed.createComponent(PosManagementComponent);
    fixture.detectChanges();
    fixture.componentInstance.activeSection.set('payment-webhooks');
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.textContent).toContain('Only owners and managers can change payment settings.');
    expect(
      Array.from(host.querySelectorAll('app-ui-button')).some((b) =>
        (b.textContent ?? '').includes('Save Payment Settings'),
      ),
    ).toBe(false);
    const account = host.querySelector<HTMLInputElement>('#pos-account-opay');
    expect(account?.disabled).toBe(true);

    await fixture.componentInstance.savePaymentSettings();
    expect(updateSettings).not.toHaveBeenCalled();
  });

  it('blocks saving an account number that is not 10 digits', async () => {
    const { updateSettings } = stubApis();
    vi.mocked(TestBed.inject(BranchesApiService).getPlatformPaymentProviders).mockReturnValue(
      of([{ name: 'opay', label: 'OPay', type: 'webhook' }] as any),
    );
    const toast = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const fixture = TestBed.createComponent(PosManagementComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.setProviderField('opay', 'account_number', '12345');
    expect(component.accountNumberError('opay')).toBe('Account number must be exactly 10 digits.');
    await component.savePaymentSettings();
    expect(updateSettings).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith('Fix the account number for OPay first.', { warn: true });

    component.setProviderField('opay', 'account_number', '');
    expect(component.accountNumberError('opay')).toBe('');
  });

  it('asks for confirmation before changing a payment account and sends it trimmed', async () => {
    const { branches, updateSettings } = stubApis();
    vi.mocked(branches.getById).mockReturnValue(
      of({
        ...branch,
        settings: {
          enabled_providers: ['opay'],
          payment_providers: [
            {
              name: 'opay',
              label: 'OPay',
              type: 'webhook',
              verification_method: 'hmac-sha512',
              config: { account_number: '0123456789', webhook_secret: '••••1234' },
            },
          ],
        },
      }),
    );
    vi.mocked(branches.getPlatformPaymentProviders).mockReturnValue(
      of([
        { name: 'opay', label: 'OPay', type: 'webhook', verificationMethod: 'hmac-sha512' },
      ] as any),
    );
    const confirm = vi.spyOn(TestBed.inject(DialogService), 'confirm');
    const fixture = TestBed.createComponent(PosManagementComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    // Unchanged account: no confirmation needed.
    await component.savePaymentSettings();
    expect(confirm).not.toHaveBeenCalled();
    expect(updateSettings).toHaveBeenCalledTimes(1);

    component.setProviderField('opay', 'account_number', ' 9876543210 ');
    confirm.mockResolvedValueOnce(false);
    await component.savePaymentSettings();
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Change payment account?',
        message: expect.stringContaining('opay: 0123456789 → 9876543210'),
      }),
    );
    expect(updateSettings).toHaveBeenCalledTimes(1);

    confirm.mockResolvedValueOnce(true);
    await component.savePaymentSettings();
    expect(updateSettings).toHaveBeenCalledTimes(2);
    expect(updateSettings).toHaveBeenLastCalledWith(
      'br-1',
      expect.objectContaining({
        settings: expect.objectContaining({
          // The list the server reads. Anything else is ignored without an error.
          payment_providers: [
            {
              name: 'opay',
              label: 'OPay',
              type: 'webhook',
              verification_method: 'hmac-sha512',
              config: { account_number: '9876543210', webhook_secret: '••••1234' },
            },
          ],
        }),
      }),
    );

    // Saved: the same value no longer asks again.
    await component.savePaymentSettings();
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it('guards terminal create while in flight', () => {
    const api = stubApis();
    const pending = new Subject<PosTerminal>();
    api.create.mockReturnValue(pending);
    const dialogs = TestBed.inject(DialogService);
    vi.spyOn(dialogs, 'open').mockReturnValue({ closed: of({ label: 'Counter 2' }) } as any);
    const fixture = TestBed.createComponent(PosManagementComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.addTerminal();
    expect(component.isCreatingTerminal()).toBe(true);
    component.addTerminal();
    expect(dialogs.open).toHaveBeenCalledTimes(1);
    expect(api.create).toHaveBeenCalledTimes(1);

    pending.error(new Error('fail'));
    expect(component.isCreatingTerminal()).toBe(false);
  });

  it('guards terminal edit per row and disables that row while in flight', () => {
    const api = stubApis();
    const pending = new Subject<PosTerminal>();
    api.update.mockReturnValue(pending);
    const dialogs = TestBed.inject(DialogService);
    vi.spyOn(dialogs, 'open').mockReturnValue({ closed: of({ label: 'Renamed' }) } as any);
    const fixture = TestBed.createComponent(PosManagementComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.editTerminal(terminal);
    expect(component.isTerminalBusy('p-1')).toBe(true);
    expect(component.isTerminalBusy('p-2')).toBe(false);
    component.editTerminal(terminal);
    expect(api.update).toHaveBeenCalledTimes(1);

    fixture.detectChanges();
    const rowButtons = Array.from(
      fixture.nativeElement.querySelectorAll('tbody .row-actions app-ui-button'),
    ) as HTMLElement[];
    expect(rowButtons.length).toBe(2);
    expect(rowButtons.every((button) => button.hasAttribute('disabled'))).toBe(true);

    pending.next(terminal);
    pending.complete();
    expect(component.isTerminalBusy('p-1')).toBe(false);
  });

  it('guards terminal delete per row and releases on failure', async () => {
    const api = stubApis();
    const pending = new Subject<void>();
    api.remove.mockReturnValue(pending);
    const toasts = TestBed.inject(ToastService);
    const toast = vi.spyOn(toasts, 'toast');
    const dialogs = TestBed.inject(DialogService);
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    const fixture = TestBed.createComponent(PosManagementComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.deleteTerminal(terminal);
    await Promise.resolve();
    await Promise.resolve();
    expect(component.isTerminalBusy('p-1')).toBe(true);
    component.deleteTerminal(terminal);
    await Promise.resolve();
    await Promise.resolve();
    expect(dialogs.confirm).toHaveBeenCalledTimes(1);
    expect(api.remove).toHaveBeenCalledTimes(1);

    pending.error({ serverMessage: 'In use' });
    expect(component.isTerminalBusy('p-1')).toBe(false);
    expect(toast).toHaveBeenCalledWith('In use', { warn: true });
  });
});
