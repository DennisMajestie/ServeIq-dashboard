import { DIALOG_DATA, Dialog, DialogRef } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  GuardResult,
  RouterStateSnapshot,
  provideRouter,
} from '@angular/router';
import { AdminApiService, AdminPaymentProvider, ENVIRONMENT_CONFIG } from '@ombria/shared';
import { Observable, Subject, firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../../environments/environment';
import { PermissionService } from '../../../core/permission.service';
import { superAdminGuard } from '../../../core/super-admin.guard';
import { ToastService } from '../../../core/toast.service';
import { DialogService } from '../../../ui/dialog.service';
import {
  PaymentProviderDialogComponent,
  PaymentProvidersComponent,
} from './payment-providers.component';

describe('PaymentProvidersComponent', () => {
  let tick: () => void;

  const sampleProvider: AdminPaymentProvider = {
    id: 'pp-1',
    name: 'paystack',
    label: 'Paystack',
    type: 'webhook',
    verification_method: 'hmac-sha512',
    verificationMethod: 'hmac-sha512',
    config: {},
    is_active: true,
    isActive: true,
    created_at: '2026-03-01T10:00:00Z',
    updated_at: '2026-03-01T10:00:00Z',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentProvidersComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
    tick = () => TestBed.inject(ApplicationRef).tick();
  });

  afterEach(() => {
    TestBed.inject(Dialog).closeAll();
  });

  it('loads providers, creates via CDK dialog with double-submit guard, edits, toggles, and deletes', async () => {
    const adminApi = TestBed.inject(AdminApiService);
    const dialogs = TestBed.inject(DialogService);
    const create$ = new Subject<AdminPaymentProvider>();

    const listSpy = vi
      .spyOn(adminApi, 'listPaymentProviders')
      .mockReturnValue(of([sampleProvider]));
    const createSpy = vi.spyOn(adminApi, 'createPaymentProvider').mockReturnValue(create$);
    const updateSpy = vi
      .spyOn(adminApi, 'updatePaymentProvider')
      .mockReturnValue(of(sampleProvider));
    const deleteSpy = vi
      .spyOn(adminApi, 'deletePaymentProvider')
      .mockReturnValue(of({ id: 'pp-1' }));

    const fixture = TestBed.createComponent(PaymentProvidersComponent);
    fixture.detectChanges();

    expect(listSpy).toHaveBeenCalledTimes(1);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Paystack');
    expect(text).toContain('HMAC-SHA512');

    // Create + validation + double-submit guard
    fixture.componentInstance.openCreate();
    tick();
    await new Promise((r) => setTimeout(r, 0));
    tick();

    const createDialog = document.querySelector('.ui-dialog[role="dialog"]');
    const saveBtn = createDialog?.querySelectorAll<HTMLElement>('[role="button"]')[1];
    saveBtn?.click();
    tick();
    expect(createDialog?.textContent).toContain('Name and label are required');

    const nameInput = createDialog?.querySelector<HTMLInputElement>('#pp-name input');
    const labelInput = createDialog?.querySelector<HTMLInputElement>('#pp-label input');
    if (nameInput && labelInput) {
      nameInput.value = 'stripe';
      nameInput.dispatchEvent(new Event('input', { bubbles: true }));
      labelInput.value = 'Stripe';
      labelInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    tick();

    saveBtn?.click();
    saveBtn?.click();
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(createSpy).toHaveBeenCalledWith({
      name: 'stripe',
      label: 'Stripe',
      type: 'manual',
      verification_method: undefined,
    });

    create$.next(sampleProvider);
    create$.complete();
    tick();
    expect(listSpy).toHaveBeenCalledTimes(2);

    // Edit omits key and sends label/type/verification
    fixture.componentInstance.edit(sampleProvider);
    tick();
    await new Promise((r) => setTimeout(r, 0));
    tick();
    const editDialog = document.querySelector('.ui-dialog[role="dialog"]');
    const editLabel = editDialog?.querySelector<HTMLInputElement>('#pp-label input');
    if (editLabel) {
      editLabel.value = 'Paystack NG';
      editLabel.dispatchEvent(new Event('input', { bubbles: true }));
    }
    tick();
    editDialog?.querySelectorAll<HTMLElement>('[role="button"]')[1]?.click();
    tick();
    expect(updateSpy).toHaveBeenCalledWith('pp-1', {
      label: 'Paystack NG',
      type: 'webhook',
      verification_method: 'hmac-sha512',
    });

    // Toggle & delete
    fixture.componentInstance.toggleActive(sampleProvider);
    expect(updateSpy).toHaveBeenCalledWith('pp-1', { is_active: false });

    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    await fixture.componentInstance.remove(sampleProvider);
    expect(deleteSpy).toHaveBeenCalledWith('pp-1');
  });

  it('surfaces a load error and guards concurrent toggle/delete per provider', async () => {
    const adminApi = TestBed.inject(AdminApiService);
    const dialogs = TestBed.inject(DialogService);
    const toasts = TestBed.inject(ToastService);
    const toastSpy = vi.spyOn(toasts, 'toast');

    vi.spyOn(adminApi, 'listPaymentProviders').mockReturnValue(throwError(() => ({ status: 500 })));
    const toggleSubject = new Subject<AdminPaymentProvider>();
    const toggleSpy = vi
      .spyOn(adminApi, 'updatePaymentProvider')
      .mockReturnValue(toggleSubject.asObservable());
    const deleteSubject = new Subject<{ id: string }>();
    const deleteSpy = vi
      .spyOn(adminApi, 'deletePaymentProvider')
      .mockReturnValue(deleteSubject.asObservable());

    const fixture = TestBed.createComponent(PaymentProvidersComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const loadMessages = toastSpy.mock.calls.map((call) => call[0]);
    expect(loadMessages).toContain('Failed to load payment providers');
    expect(fixture.componentInstance.isLoading()).toBe(false);

    // Double toggle for the same provider only fires once while in-flight.
    fixture.componentInstance.toggleActive(sampleProvider);
    fixture.componentInstance.toggleActive(sampleProvider);
    expect(toggleSpy).toHaveBeenCalledTimes(1);
    toggleSubject.next(sampleProvider);
    toggleSubject.complete();
    fixture.componentInstance.toggleActive(sampleProvider);
    expect(toggleSpy).toHaveBeenCalledTimes(2);

    // Double delete for the same provider only fires the request once.
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    const first = fixture.componentInstance.remove(sampleProvider);
    const second = fixture.componentInstance.remove(sampleProvider);
    await new Promise((r) => setTimeout(r, 0));
    expect(deleteSpy).toHaveBeenCalledTimes(1);
    deleteSubject.next({ id: 'pp-1' });
    deleteSubject.complete();
    await Promise.all([first, second]);
    expect(deleteSpy).toHaveBeenCalledTimes(1);
  });

  it('surfaces errors via ToastService and enforces superAdminGuard', async () => {
    const adminApi = TestBed.inject(AdminApiService);
    const toasts = TestBed.inject(ToastService);
    const permissions = TestBed.inject(PermissionService);

    vi.spyOn(adminApi, 'listPaymentProviders').mockReturnValue(of([sampleProvider]));
    vi.spyOn(adminApi, 'updatePaymentProvider').mockReturnValue(throwError(() => new Error('500')));
    const toastSpy = vi.spyOn(toasts, 'toast');

    const fixture = TestBed.createComponent(PaymentProvidersComponent);
    fixture.detectChanges();
    fixture.componentInstance.toggleActive(sampleProvider);
    expect(toastSpy).toHaveBeenCalledWith('Update Failed', { warn: true });

    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
    vi.spyOn(permissions, 'isSuperAdmin').mockReturnValue(true);
    expect(
      await TestBed.runInInjectionContext(() =>
        firstValueFrom(
          superAdminGuard(
            {} as ActivatedRouteSnapshot,
            {} as RouterStateSnapshot,
          ) as Observable<GuardResult>,
        ),
      ),
    ).toBe(true);
  });
});

describe('PaymentProviderDialogComponent provider key', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentProviderDialogComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
        { provide: DIALOG_DATA, useValue: { provider: null } },
        { provide: DialogRef, useValue: { close: vi.fn() } },
      ],
    }).compileComponents();
  });

  it('accepts only lowercase keys so branch settings survive key-case conversion', () => {
    const create = vi
      .spyOn(TestBed.inject(AdminApiService), 'createPaymentProvider')
      .mockReturnValue(of({} as AdminPaymentProvider));
    const dialog = TestBed.createComponent(PaymentProviderDialogComponent).componentInstance;
    dialog.label.set('OPay');

    for (const bad of ['OPay', 'opay-ng', '2opay', 'op ay']) {
      dialog.name.set(bad);
      dialog.submit(new Event('submit'));
      expect(dialog.error()).toContain('lowercase');
    }
    expect(create).not.toHaveBeenCalled();

    dialog.name.set('opay_ng');
    dialog.submit(new Event('submit'));
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ name: 'opay_ng' }));
  });
});
