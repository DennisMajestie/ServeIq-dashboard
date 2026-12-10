import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ENVIRONMENT_CONFIG, Permission, Role, RolesApiService } from '@ombria/shared';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { RolesComponent } from './roles.component';

describe('RolesComponent', () => {
  const permission: Permission = {
    id: 'p-1',
    code: 'view_dashboard',
    name: 'View Dashboard',
    description: '',
    category: 'Dashboard',
  };
  const manager: Role = {
    id: 'r-1',
    name: 'Manager',
    description: '',
    is_system: false,
    permissions: [],
  };
  const owner: Role = {
    id: 'r-2',
    name: 'Owner',
    description: '',
    is_system: true,
    permissions: [permission],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RolesComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  function stubApis() {
    const api = TestBed.inject(RolesApiService);
    vi.spyOn(TestBed.inject(PermissionService), 'loadPermissions').mockReturnValue(
      of({ permissions: [] }),
    );
    const list = vi.spyOn(api, 'listRoles').mockReturnValue(of([manager, owner]));
    vi.spyOn(api, 'listPermissions').mockReturnValue(of([permission]));
    const update = vi.spyOn(api, 'updateRolePermissions').mockReturnValue(of(manager));
    return { api, list, update };
  }

  it('loads roles and groups permissions by category', () => {
    stubApis();
    const fixture = TestBed.createComponent(RolesComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.roles()).toEqual([manager, owner]);
    expect(fixture.componentInstance.categories()[0].name).toBe('Dashboard');
    fixture.destroy();
  });

  it('toggles permissions immutably and sends ids on save', () => {
    stubApis();
    const fixture = TestBed.createComponent(RolesComponent);
    fixture.detectChanges();

    fixture.componentInstance.togglePermission('p-1');
    expect(fixture.componentInstance.hasPermission('p-1')).toBe(true);
    fixture.componentInstance.saveRole();
    expect(TestBed.inject(RolesApiService).updateRolePermissions).toHaveBeenCalledWith('r-1', [
      'p-1',
    ]);
    fixture.destroy();
  });

  it('locks the Owner role', () => {
    stubApis();
    const fixture = TestBed.createComponent(RolesComponent);
    fixture.detectChanges();
    fixture.componentInstance.selectRole(owner);

    expect(fixture.componentInstance.isOwnerRole()).toBe(true);
    fixture.componentInstance.togglePermission('p-1');
    fixture.componentInstance.saveRole();
    expect(TestBed.inject(RolesApiService).updateRolePermissions).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('shows an error state with the server message when roles fail to load (#53)', () => {
    const { list } = stubApis();
    list.mockReturnValue(throwError(() => ({ serverMessage: 'Roles service unavailable' })));
    const fixture = TestBed.createComponent(RolesComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.loadError()).toBe('Roles service unavailable');
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[role="alert"]')?.textContent).toContain(
      'Roles service unavailable',
    );
    fixture.destroy();
  });

  it('toasts the server message when the permission list fails to load (#53)', () => {
    const { api } = stubApis();
    vi.spyOn(api, 'listPermissions').mockReturnValue(
      throwError(() => ({ serverMessage: 'Permissions unavailable' })),
    );
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const fixture = TestBed.createComponent(RolesComponent);
    fixture.detectChanges();

    expect(toastSpy).toHaveBeenCalledWith('Permissions unavailable', { warn: true });
    fixture.destroy();
  });

  it('toasts the server message on a failed save and blocks a second save in flight (#53)', () => {
    const { update } = stubApis();
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const pending = new Subject<Role>();
    update.mockReturnValue(pending);
    const fixture = TestBed.createComponent(RolesComponent);
    fixture.detectChanges();

    fixture.componentInstance.saveRole();
    fixture.componentInstance.saveRole();
    expect(update).toHaveBeenCalledTimes(1);

    pending.error({ serverMessage: 'Cannot remove the last admin permission' });
    expect(toastSpy).toHaveBeenCalledWith('Cannot remove the last admin permission', {
      warn: true,
    });
    expect(fixture.componentInstance.isSaving()).toBe(false);
    fixture.destroy();
  });
});
