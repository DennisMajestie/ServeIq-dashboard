import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService, ENVIRONMENT_CONFIG } from '@ombria/shared';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import { RegisterComponent, RegisterDemoDialogComponent } from './register.component';

describe('RegisterComponent', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    await TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('validates step progression, password toggle, and opens the CDK demo dialog', () => {
    const dialogs = TestBed.inject(DialogService);
    const openSpy = vi.spyOn(dialogs, 'open').mockReturnValue({ closed: of(undefined) } as any);
    const fixture = TestBed.createComponent(RegisterComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    expect(comp.canProceed()).toBe(false);
    comp.businessName.set('Lagos Grill');
    comp.password.set('secret123');
    expect(comp.canProceed()).toBe(true);

    comp.showPassword.set(true);
    expect(comp.showPassword()).toBe(true);

    comp.playDemo();
    expect(openSpy).toHaveBeenCalledWith(RegisterDemoDialogComponent, {}, 'ui-dialog-panel');

    comp.nextStep();
    expect(comp.step()).toBe(2);
    expect(comp.canProceed()).toBe(false);
    fixture.destroy();
  });

  it('registers, auto-logs in, redirects to /setup, and guards against double submit', () => {
    const auth = TestBed.inject(AuthService);
    const router = TestBed.inject(Router);
    const toasts = TestBed.inject(ToastService);
    const registerSpy = vi.spyOn(auth, 'register').mockReturnValue(of({} as any));
    const loginSpy = vi
      .spyOn(auth, 'login')
      .mockReturnValue(of({ success: true, data: { access_token: 'tok' } }));
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const toastSpy = vi.spyOn(toasts, 'toast');

    const fixture = TestBed.createComponent(RegisterComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    comp.onSubmit();
    expect(toastSpy).toHaveBeenCalledWith('Please fill in all required fields to continue.', {
      warn: true,
    });
    expect(registerSpy).not.toHaveBeenCalled();

    comp.businessName.set('Lagos Grill');
    comp.password.set('secret123');
    comp.fullName.set('Ada Obi');
    comp.email.set('ada@grill.com');

    comp.isLoading.set(true);
    comp.onSubmit();
    expect(registerSpy).not.toHaveBeenCalled();

    comp.isLoading.set(false);
    comp.onSubmit();
    expect(registerSpy).toHaveBeenCalledWith({
      fullName: 'Ada Obi',
      email: 'ada@grill.com',
      password: 'secret123',
      businessName: 'Lagos Grill',
      businessType: 'restaurant',
    });
    expect(loginSpy).toHaveBeenCalledWith('ada@grill.com', 'secret123');
    vi.advanceTimersByTime(1000);
    expect(navSpy).toHaveBeenCalledWith(['/setup']);
    fixture.destroy();
  });

  it('surfaces 409 conflict messages and resets loading state on error', () => {
    const auth = TestBed.inject(AuthService);
    const toasts = TestBed.inject(ToastService);
    vi.spyOn(auth, 'register').mockReturnValue(
      throwError(() => ({ status: 409, error: { message: 'Email already in use' } })),
    );
    const toastSpy = vi.spyOn(toasts, 'toast');

    const fixture = TestBed.createComponent(RegisterComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;
    comp.businessName.set('Lagos Grill');
    comp.password.set('secret123');
    comp.fullName.set('Ada Obi');
    comp.email.set('ada@grill.com');

    comp.onSubmit();
    expect(comp.isLoading()).toBe(false);
    expect(toastSpy).toHaveBeenCalledWith('Email already in use', { warn: true });
    fixture.destroy();
  });

  it('step 1 requires an 8-character password (#56)', () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;
    comp.businessName.set('Lagos Grill');
    comp.password.set('short12');
    expect(comp.canProceed()).toBe(false);
    comp.nextStep();
    expect(comp.step()).toBe(1);

    comp.password.set('exactly8');
    expect(comp.canProceed()).toBe(true);
    comp.nextStep();
    expect(comp.step()).toBe(2);
    fixture.destroy();
  });

  it('releases isLoading when redirecting after register, including the /login fallback (#56)', () => {
    const auth = TestBed.inject(AuthService);
    const router = TestBed.inject(Router);
    vi.spyOn(auth, 'register').mockReturnValue(of({} as any));
    const loginSpy = vi
      .spyOn(auth, 'login')
      .mockReturnValue(of({ success: true, data: { access_token: 'tok' } }));
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(RegisterComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;
    comp.businessName.set('Lagos Grill');
    comp.password.set('secret123');
    comp.fullName.set('Ada Obi');
    comp.email.set('ada@grill.com');

    comp.onSubmit();
    // Still guarded during the redirect delay.
    expect(comp.isLoading()).toBe(true);
    vi.advanceTimersByTime(1000);
    expect(navSpy).toHaveBeenCalledWith(['/setup']);
    expect(comp.isLoading()).toBe(false);

    loginSpy.mockReturnValue(throwError(() => ({ serverMessage: 'Login failed' })));
    comp.onSubmit();
    expect(navSpy).toHaveBeenCalledWith(['/login']);
    expect(comp.isLoading()).toBe(false);
    fixture.destroy();
  });
});
