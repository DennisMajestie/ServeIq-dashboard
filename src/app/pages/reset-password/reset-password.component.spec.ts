import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { AuthService, ENVIRONMENT_CONFIG } from '@ombria/shared';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { ToastService } from '../../core/toast.service';
import { ResetPasswordComponent } from './reset-password.component';

describe('ResetPasswordComponent', () => {
  let queryParams$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  beforeEach(async () => {
    queryParams$ = new BehaviorSubject(convertToParamMap({ token: 'tok-123' }));
    await TestBed.configureTestingModule({
      imports: [ResetPasswordComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: queryParams$.value },
            queryParamMap: queryParams$.asObservable(),
          },
        },
      ],
    }).compileComponents();
  });

  it('validates password length, confirmation match, and missing token', () => {
    const auth = TestBed.inject(AuthService);
    const toasts = TestBed.inject(ToastService);
    const resetSpy = vi.spyOn(auth, 'resetPassword').mockReturnValue(of(void 0));
    const toastSpy = vi.spyOn(toasts, 'toast');

    const fixture = TestBed.createComponent(ResetPasswordComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    comp.password.set('short');
    comp.onSubmit();
    expect(toastSpy).toHaveBeenCalledWith('Password too short: Must be at least 8 characters', {
      warn: true,
    });
    expect(resetSpy).not.toHaveBeenCalled();

    comp.password.set('longenough1');
    comp.confirm.set('mismatch1');
    comp.onSubmit();
    expect(toastSpy).toHaveBeenCalledWith('Passwords do not match', { warn: true });
    expect(resetSpy).not.toHaveBeenCalled();

    queryParams$.next(convertToParamMap({}));
    expect(comp.token()).toBe('');
    comp.confirm.set('longenough1');
    comp.onSubmit();
    expect(resetSpy).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('resets password, guards double submit, navigates to /login, and surfaces errors', () => {
    const auth = TestBed.inject(AuthService);
    const router = TestBed.inject(Router);
    const toasts = TestBed.inject(ToastService);
    const resetSpy = vi.spyOn(auth, 'resetPassword').mockReturnValue(of(void 0));
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const toastSpy = vi.spyOn(toasts, 'toast');

    const fixture = TestBed.createComponent(ResetPasswordComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;
    comp.password.set('newpass123');
    comp.confirm.set('newpass123');

    comp.isLoading.set(true);
    comp.onSubmit();
    expect(resetSpy).not.toHaveBeenCalled();

    comp.isLoading.set(false);
    comp.onSubmit();
    expect(resetSpy).toHaveBeenCalledWith({ token: 'tok-123', password: 'newpass123' });
    expect(toastSpy).toHaveBeenCalledWith('Password Reset');
    expect(navSpy).toHaveBeenCalledWith(['/login']);

    resetSpy.mockReturnValue(throwError(() => ({ error: { message: 'Token expired' } })));
    comp.isLoading.set(false);
    comp.onSubmit();
    expect(comp.isLoading()).toBe(false);
    expect(toastSpy).toHaveBeenCalledWith('Token expired', { warn: true });
    fixture.destroy();
  });

  it('disables submit while either field is empty and clears loading on success (#57)', () => {
    const auth = TestBed.inject(AuthService);
    const router = TestBed.inject(Router);
    vi.spyOn(auth, 'resetPassword').mockReturnValue(of(void 0));
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(ResetPasswordComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;
    const button = () =>
      (fixture.nativeElement as HTMLElement).querySelector('app-ui-button') as HTMLElement;

    expect(button().hasAttribute('disabled')).toBe(true);
    comp.password.set('newpass123');
    fixture.detectChanges();
    expect(button().hasAttribute('disabled')).toBe(true);
    comp.confirm.set('newpass123');
    fixture.detectChanges();
    expect(button().hasAttribute('disabled')).toBe(false);

    comp.onSubmit();
    expect(navSpy).toHaveBeenCalledWith(['/login']);
    expect(comp.isLoading()).toBe(false);
    fixture.destroy();
  });
});
