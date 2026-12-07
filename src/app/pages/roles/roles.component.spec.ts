import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ENVIRONMENT_CONFIG, Permission, Role, RolesApiService } from '@ombria/shared';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { PermissionService } from '../../core/permission.service';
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
});
