import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  GuardResult,
  Router,
  RouterStateSnapshot,
  provideRouter,
} from '@angular/router';
import { AiApiService, ENVIRONMENT_CONFIG, GenerateLogicResponse } from '@ombria/shared';
import { Observable, Subject, firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { getNavItemsForContext } from '../../core/nav.config';
import { PermissionService } from '../../core/permission.service';
import { superAdminGuard } from '../../core/super-admin.guard';
import { AutopilotComponent } from './autopilot.component';

describe('AutopilotComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AutopilotComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends prompts via AiApiService.generateLogic with aiLoading double-submit guard and appends responses', () => {
    const aiApi = TestBed.inject(AiApiService);
    const pending$ = new Subject<GenerateLogicResponse>();
    const generateSpy = vi.spyOn(aiApi, 'generateLogic').mockReturnValue(pending$);

    const fixture = TestBed.createComponent(AutopilotComponent);
    fixture.detectChanges();

    fixture.componentInstance.prompt.set('  Optimize dinner shift staffing  ');
    fixture.componentInstance.sendPrompt();
    fixture.componentInstance.prompt.set('Second prompt while loading');
    fixture.componentInstance.sendPrompt();

    expect(generateSpy).toHaveBeenCalledTimes(1);
    expect(generateSpy).toHaveBeenCalledWith('Optimize dinner shift staffing');
    expect(fixture.componentInstance.aiLoading()).toBe(true);
    expect(fixture.componentInstance.messages().length).toBe(1);

    pending$.next({ success: true, data: 'Assign 2 runners during peak hours.' });
    pending$.complete();
    fixture.detectChanges();

    expect(fixture.componentInstance.aiLoading()).toBe(false);
    expect(fixture.componentInstance.messages().length).toBe(2);
    expect(fixture.componentInstance.stats().chats).toBe(2);
    expect(fixture.componentInstance.stats().successRate).toBe(100);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Assign 2 runners during peak hours.',
    );
  });

  it('runs API analysis, handles error fallback text, clears results, and enforces superAdminGuard + nav', async () => {
    const aiApi = TestBed.inject(AiApiService);
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);

    vi.spyOn(aiApi, 'analyzeApi').mockReturnValueOnce(
      of({ success: true, data: '42 endpoints healthy' }),
    );

    const fixture = TestBed.createComponent(AutopilotComponent);
    fixture.detectChanges();

    fixture.componentInstance.analyzeApi();
    fixture.detectChanges();
    expect(fixture.componentInstance.analysisResult()).toBe('42 endpoints healthy');
    expect(fixture.componentInstance.stats().analyses).toBe(1);

    // Clear analysis
    const clearBtn = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('[role="button"]'),
    ).find((el) => el.textContent?.trim() === 'Clear') as HTMLElement | undefined;
    clearBtn?.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.analysisResult()).toBeNull();

    // Error fallback strings used when the error carries no message
    vi.spyOn(aiApi, 'generateLogic').mockReturnValue(throwError(() => ({})));
    vi.spyOn(aiApi, 'analyzeApi').mockReturnValueOnce(throwError(() => ({})));
    fixture.componentInstance.prompt.set('Check tables');
    fixture.componentInstance.sendPrompt();
    expect(fixture.componentInstance.messages().at(-1)?.content).toBe(
      'Error: Could not reach the AI service.',
    );
    fixture.componentInstance.analyzeApi();
    expect(fixture.componentInstance.analysisResult()).toBe('Error: Could not analyze the API.');

    // Backend messages are shown inline when present (#62)
    vi.spyOn(aiApi, 'generateLogic').mockReturnValue(
      throwError(() => ({ serverMessage: 'AI quota exceeded' })),
    );
    vi.spyOn(aiApi, 'analyzeApi').mockReturnValueOnce(
      throwError(() => ({ serverMessage: 'Analyzer offline' })),
    );
    fixture.componentInstance.prompt.set('Check tables');
    fixture.componentInstance.sendPrompt();
    expect(fixture.componentInstance.messages().at(-1)?.content).toBe('Error: AI quota exceeded');
    fixture.componentInstance.analyzeApi();
    expect(fixture.componentInstance.analysisResult()).toBe('Error: Analyzer offline');

    // Super admin guard & nav visibility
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

    vi.spyOn(permissions, 'isSuperAdmin').mockReturnValue(false);
    expect(
      await TestBed.runInInjectionContext(() =>
        firstValueFrom(
          superAdminGuard(
            {} as ActivatedRouteSnapshot,
            {} as RouterStateSnapshot,
          ) as Observable<GuardResult>,
        ),
      ),
    ).toEqual(router.createUrlTree(['/dashboard']));

    const ownerNav = getNavItemsForContext({ role: 'owner', hasPermission: () => true });
    expect(ownerNav.some((i) => i.id === 'autopilot')).toBe(false);

    const adminNav = getNavItemsForContext({ role: 'super_admin', hasPermission: () => true });
    expect(adminNav.some((i) => i.id === 'autopilot')).toBe(true);
  });
});
