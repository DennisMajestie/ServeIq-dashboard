import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  Branch,
  BranchesApiService,
  ENVIRONMENT_CONFIG,
  MoniepointErpApiService,
  PosApiService,
  PosTerminal,
} from '@ombria/shared';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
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
      of({ ...branch, settings: { enabled_providers: ['paystack'], payment_providers: {} } }),
    );
    vi.spyOn(branches, 'getPlatformPaymentProviders').mockReturnValue(of([]));
    const updateSettings = vi.spyOn(branches, 'updateSettings').mockReturnValue(of(branch));
    vi.spyOn(erp, 'getCredential').mockReturnValue(of({ enrolled: false, credential: null }));
    vi.spyOn(erp, 'listPushes').mockReturnValue(of({ pushes: [] }));
    return { api, branches, erp, list, create, update, remove, updateSettings };
  }

  it('loads unscoped terminals and restores the active branch', () => {
    stubApis();
    const fixture = TestBed.createComponent(PosManagementComponent);
    fixture.detectChanges();
    fixture.destroy();

    expect(fixture.componentInstance.terminals()).toEqual([terminal]);
    expect(fixture.componentInstance.activeBranchId()).toBe('br-1');
    expect(fixture.componentInstance.sections.length).toBe(3);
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
});
