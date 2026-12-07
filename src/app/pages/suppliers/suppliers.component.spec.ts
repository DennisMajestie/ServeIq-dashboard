import { Dialog } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  GuardResult,
  Router,
  RouterStateSnapshot,
  provideRouter,
} from '@angular/router';
import { ENVIRONMENT_CONFIG, SuppliersApiService } from '@ombria/shared';
import { Observable, Subject, firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { permissionGuard } from '../../core/permission.guard';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import { SuppliersComponent } from './suppliers.component';

describe('SuppliersComponent', () => {
  let tick: () => void;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SuppliersComponent],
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

  it('loads suppliers, creates with double-submit guard, edits and deletes', async () => {
    const api = TestBed.inject(SuppliersApiService);
    const dialogs = TestBed.inject(DialogService);
    const create$ = new Subject<{
      id: string;
      businessId: string;
      name: string;
      createdAt: Date;
    }>();

    vi.spyOn(api, 'list').mockReturnValue(
      of([
        {
          id: 's-1',
          businessId: 'b-1',
          name: 'Fresh Farms',
          contactPerson: 'Musa',
          phone: '0801',
          createdAt: new Date(),
        },
      ]),
    );
    const createSpy = vi.spyOn(api, 'create').mockReturnValue(create$);
    const updateSpy = vi
      .spyOn(api, 'update')
      .mockReturnValue(
        of({ id: 's-1', businessId: 'b-1', name: 'Fresh Farms Ltd', createdAt: new Date() }),
      );
    const removeSpy = vi.spyOn(api, 'removeById').mockReturnValue(of(undefined));

    const fixture = TestBed.createComponent(SuppliersComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Fresh Farms');
    expect(fixture.componentInstance.getInitials('Fresh Farms')).toBe('FF');

    fixture.componentInstance.openCreateModal();
    tick();
    await new Promise((r) => setTimeout(r, 0));
    tick();

    const dialog = document.querySelector('.ui-dialog[role="dialog"]');
    const saveBtn = dialog?.querySelectorAll<HTMLElement>('[role="button"]')[1];
    saveBtn?.click();
    tick();
    expect(dialog?.textContent).toContain('Name is required');
    expect(createSpy).not.toHaveBeenCalled();

    const nameInput = dialog?.querySelector<HTMLInputElement>('#sup-name input');
    if (nameInput) {
      nameInput.value = 'Dairy Co';
      nameInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    tick();

    saveBtn?.click();
    saveBtn?.click();
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(createSpy).toHaveBeenCalledWith(expect.objectContaining({ name: 'Dairy Co' }));

    create$.next({ id: 's-2', businessId: 'b-1', name: 'Dairy Co', createdAt: new Date() });
    create$.complete();
    tick();
    expect(fixture.componentInstance.suppliers().length).toBe(2);

    // Edit supplier
    fixture.componentInstance.openEditModal(fixture.componentInstance.suppliers()[0]);
    tick();
    await new Promise((r) => setTimeout(r, 0));
    tick();

    const editDialog = document.querySelector('.ui-dialog[role="dialog"]');
    const editName = editDialog?.querySelector<HTMLInputElement>('#sup-name input');
    if (editName) {
      editName.value = 'Fresh Farms Ltd';
      editName.dispatchEvent(new Event('input', { bubbles: true }));
    }
    tick();
    editDialog?.querySelectorAll<HTMLElement>('[role="button"]')[1]?.click();
    tick();
    expect(updateSpy).toHaveBeenCalledWith(
      's-1',
      expect.objectContaining({ name: 'Fresh Farms Ltd' }),
    );

    // Delete supplier
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    await fixture.componentInstance.deleteSupplier(fixture.componentInstance.suppliers()[0]);
    expect(removeSpy).toHaveBeenCalledWith('s-1');
  });

  it('blocks a second delete for the same row while one is in flight', async () => {
    const api = TestBed.inject(SuppliersApiService);
    const dialogs = TestBed.inject(DialogService);
    const remove$ = new Subject<void>();

    vi.spyOn(api, 'list').mockReturnValue(
      of([
        {
          id: 's-1',
          businessId: 'b-1',
          name: 'Fresh Farms',
          createdAt: new Date(),
        },
      ]),
    );
    const removeSpy = vi.spyOn(api, 'removeById').mockReturnValue(remove$);
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);

    const fixture = TestBed.createComponent(SuppliersComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const supplier = fixture.componentInstance.suppliers()[0];
    const first = fixture.componentInstance.deleteSupplier(supplier);
    const second = fixture.componentInstance.deleteSupplier(supplier);
    await Promise.all([first, second]);

    expect(removeSpy).toHaveBeenCalledTimes(1);

    remove$.next(undefined);
    remove$.complete();
    await Promise.all([first, second]);

    expect(fixture.componentInstance.suppliers().length).toBe(0);
  });

  it('surfaces load errors via toast and guards route with manage_suppliers permission', async () => {
    const api = TestBed.inject(SuppliersApiService);
    const toasts = TestBed.inject(ToastService);
    const toastSpy = vi.spyOn(toasts, 'toast');
    vi.spyOn(api, 'list').mockReturnValue(throwError(() => new Error('500')));

    const fixture = TestBed.createComponent(SuppliersComponent);
    fixture.detectChanges();
    expect(toastSpy).toHaveBeenCalledWith('Failed to load suppliers', { warn: true });

    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);
    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
    vi.spyOn(permissions, 'hasPermission').mockImplementation((c) => c === 'manage_suppliers');
    const guard = permissionGuard('manage_suppliers');
    expect(
      await TestBed.runInInjectionContext(() =>
        firstValueFrom(
          guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot) as Observable<GuardResult>,
        ),
      ),
    ).toBe(true);

    vi.spyOn(permissions, 'hasPermission').mockReturnValue(false);
    expect(
      await TestBed.runInInjectionContext(() =>
        firstValueFrom(
          guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot) as Observable<GuardResult>,
        ),
      ),
    ).toEqual(router.createUrlTree(['/login']));
  });
});
