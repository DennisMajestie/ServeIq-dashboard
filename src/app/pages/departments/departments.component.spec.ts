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
import { DepartmentsApiService, ENVIRONMENT_CONFIG } from '@ombria/shared';
import { Observable, Subject, firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { permissionGuard } from '../../core/permission.guard';
import { PermissionService } from '../../core/permission.service';
import { DialogService } from '../../ui/dialog.service';
import { DepartmentsComponent } from './departments.component';

describe('DepartmentsComponent', () => {
  let tick: () => void;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DepartmentsComponent],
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

  it('loads departments, creates via CDK dialog with double-submit guard, edits and deletes', async () => {
    const api = TestBed.inject(DepartmentsApiService);
    const dialogs = TestBed.inject(DialogService);
    const create$ = new Subject<{
      id: string;
      branchId: string;
      name: string;
      isActive: boolean;
    }>();

    vi.spyOn(api, 'getAll').mockReturnValue(
      of([{ id: 'd-1', branchId: 'br-1', name: 'Kitchen', isActive: true }]),
    );
    const createSpy = vi.spyOn(api, 'create').mockReturnValue(create$);
    const updateSpy = vi
      .spyOn(api, 'update')
      .mockReturnValue(of({ id: 'd-1', branchId: 'br-1', name: 'Hot Kitchen', isActive: false }));
    const removeSpy = vi.spyOn(api, 'remove').mockReturnValue(of(undefined));

    const fixture = TestBed.createComponent(DepartmentsComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Kitchen');
    expect(host.textContent).toContain('Active');

    // Open create modal
    fixture.componentInstance.openCreateModal();
    tick();
    await new Promise((r) => setTimeout(r, 0));
    tick();

    const dialog = document.querySelector('.ui-dialog[role="dialog"]');
    expect(dialog).toBeTruthy();

    // Empty name validation
    const saveBtn = dialog?.querySelectorAll<HTMLElement>('[role="button"]')[1];
    saveBtn?.click();
    tick();
    expect(dialog?.textContent).toContain('Department name is required');
    expect(createSpy).not.toHaveBeenCalled();

    const input = dialog?.querySelector<HTMLInputElement>('input');
    if (input) {
      input.value = 'Bar';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    tick();

    // Double submit sends only once
    saveBtn?.click();
    saveBtn?.click();
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(createSpy).toHaveBeenCalledWith('Bar');

    create$.next({ id: 'd-2', branchId: 'br-1', name: 'Bar', isActive: true });
    create$.complete();
    tick();
    expect(fixture.componentInstance.departments().length).toBe(2);

    // Edit department
    fixture.componentInstance.onRowAction({
      action: 'edit',
      row: { ...fixture.componentInstance.departments()[0] },
    });
    tick();
    await new Promise((r) => setTimeout(r, 0));
    tick();

    const editDialog = document.querySelector('.ui-dialog[role="dialog"]');
    const editInput = editDialog?.querySelector<HTMLInputElement>(
      'input[type="text"], input:not([type="checkbox"])',
    );
    if (editInput) {
      editInput.value = 'Hot Kitchen';
      editInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const activeBox = editDialog?.querySelector<HTMLInputElement>('input[type="checkbox"]');
    activeBox?.click();
    tick();
    editDialog?.querySelectorAll<HTMLElement>('[role="button"]')[1]?.click();
    tick();
    expect(updateSpy).toHaveBeenCalledWith('d-1', { name: 'Hot Kitchen', is_active: false });

    // Delete department
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    await fixture.componentInstance.deleteDepartment(fixture.componentInstance.departments()[0]);
    expect(removeSpy).toHaveBeenCalledWith('d-1');
  });

  it('blocks a second delete for the same row while one is in flight', async () => {
    const api = TestBed.inject(DepartmentsApiService);
    const dialogs = TestBed.inject(DialogService);
    const remove$ = new Subject<void>();

    vi.spyOn(api, 'getAll').mockReturnValue(
      of([{ id: 'd-1', branchId: 'br-1', name: 'Kitchen', isActive: true }]),
    );
    const removeSpy = vi.spyOn(api, 'remove').mockReturnValue(remove$);
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);

    const fixture = TestBed.createComponent(DepartmentsComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const dept = fixture.componentInstance.departments()[0];
    const first = fixture.componentInstance.deleteDepartment(dept);
    const second = fixture.componentInstance.deleteDepartment(dept);
    await Promise.all([first, second]);

    expect(removeSpy).toHaveBeenCalledTimes(1);

    remove$.next(undefined);
    remove$.complete();
    await Promise.all([first, second]);

    expect(fixture.componentInstance.departments().length).toBe(0);
  });

  it('surfaces load errors cleanly', async () => {
    const api = TestBed.inject(DepartmentsApiService);
    vi.spyOn(api, 'getAll').mockReturnValue(throwError(() => new Error('Network error')));

    const fixture = TestBed.createComponent(DepartmentsComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.loadError()).toBe('Failed to load departments');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Failed to load departments',
    );
  });

  it('enforces view_departments permission via route guard', async () => {
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);
    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
    vi.spyOn(permissions, 'hasPermission').mockImplementation(
      (code) => code === 'view_departments',
    );

    const guard = permissionGuard('view_departments');
    const allowed = await TestBed.runInInjectionContext(() =>
      firstValueFrom(
        guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot) as Observable<GuardResult>,
      ),
    );
    expect(allowed).toBe(true);

    vi.spyOn(permissions, 'hasPermission').mockReturnValue(false);
    const denied = await TestBed.runInInjectionContext(() =>
      firstValueFrom(
        guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot) as Observable<GuardResult>,
      ),
    );
    expect(denied).toEqual(router.createUrlTree(['/login']));
  });
});
