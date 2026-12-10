import { HttpClient } from '@angular/common/http';
import { HTTP_INTERCEPTORS } from '@angular/common/http';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';
import { ENVIRONMENT_CONFIG } from './environment.token';

describe('AuthInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let router: Router;
  let auth: AuthService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        AuthService,
        { provide: ENVIRONMENT_CONFIG, useValue: { apiUrl: 'https://test-api.com' } },
        { provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true },
        provideRouter([]),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    auth = TestBed.inject(AuthService);
    vi.spyOn(auth, 'serverLogout').mockReturnValue(of(undefined));
  });

  it('maps a 402 body to client-side billing navigation with the backend reason', async () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    http.get('/api/v1/anything').subscribe({ error: () => undefined });

    httpMock.expectOne('/api/v1/anything').flush(
      { reason: 'SUBSCRIPTION_EXPIRED', suggested_action: 'renew' },
      { status: 402, statusText: 'Payment Required' },
    );

    expect(navigate).toHaveBeenCalledWith(
      ['/billing'],
      expect.objectContaining({
        queryParams: { reason: 'SUBSCRIPTION_EXPIRED', suggested_action: 'renew' },
        replaceUrl: true,
      }),
    );
    httpMock.verify();
  });

  it('does not attempt a refresh for impersonation tokens on 401', () => {
    localStorage.setItem('impersonating', 'Bistro');
    vi.spyOn(auth, 'getToken').mockReturnValue('impersonation-token');
    const refresh = vi.spyOn(auth, 'refreshToken');
    const logout = vi.spyOn(auth, 'logout').mockImplementation(() => undefined);

    http.get('/api/v1/anything').subscribe({ error: () => undefined });
    httpMock
      .expectOne('/api/v1/anything')
      .flush({ message: 'unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    expect(refresh).not.toHaveBeenCalled();
    expect(logout).toHaveBeenCalled();
    httpMock.verify();
  });
});
