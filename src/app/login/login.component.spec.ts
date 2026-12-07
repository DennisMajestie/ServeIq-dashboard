import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService, ENVIRONMENT_CONFIG } from '@ombria/shared';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../environments/environment';
import { PermissionService } from '../core/permission.service';
import { ThemeService } from '../core/theme.service';
import { DialogService } from '../ui/dialog.service';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  it('shows the ServeIQ logo for the active theme', () => {
    const theme = TestBed.inject(ThemeService);
    const original = theme.mode();
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    const logo = (fixture.nativeElement as HTMLElement).querySelector('img.logo') as HTMLImageElement;

    theme.set('light');
    fixture.detectChanges();
    expect(logo.getAttribute('src')).toBe('/serveiq-logo.png');

    theme.set('dark');
    fixture.detectChanges();
    expect(logo.getAttribute('src')).toBe('/serveiq-dark-logo.png');

    theme.set(original);
  });

  it('blocks empty submissions and guards against double submit', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const auth = TestBed.inject(AuthService);
    const dialogs = TestBed.inject(DialogService);
    const login = vi
      .spyOn(auth, 'login')
      .mockReturnValue(of({ success: true, data: { access_token: 'x' } }));
    const open = vi.spyOn(dialogs, 'open');
    fixture.detectChanges();

    fixture.componentInstance.onSubmit(new Event('submit'));
    expect(login).not.toHaveBeenCalled();
    expect(open).toHaveBeenCalled();

    fixture.componentInstance.email.set('a@b.com');
    fixture.componentInstance.password.set('secret');
    fixture.componentInstance.isLoading.set(true);
    fixture.componentInstance.onSubmit(new Event('submit'));
    expect(login).not.toHaveBeenCalled();
  });

  it('redirects each role to its dashboard after a successful login', async () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const auth = TestBed.inject(AuthService);
    const router = TestBed.inject(Router);
    const permissions = TestBed.inject(PermissionService);
    vi.spyOn(auth, 'login').mockReturnValue(of({ success: true, data: { access_token: 'x' } }));
    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();

    for (const [role, target] of [
      ['super_admin', '/admin/dashboard'],
      ['rider', '/delivery'],
      ['owner', '/dashboard'],
    ]) {
      localStorage.setItem('userRole', role);
      fixture.componentInstance.email.set('a@b.com');
      fixture.componentInstance.password.set('secret');
      fixture.componentInstance.onSubmit(new Event('submit'));
      await fixture.whenStable();
      expect(navigate).toHaveBeenCalledWith(target);
    }
  });
});
