import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AdminApiService, AdminBusiness, ENVIRONMENT_CONFIG } from '@ombria/shared';
import { describe, expect, it } from 'vitest';
import { environment } from '../../environments/environment';

describe('AdminApiService', () => {
  it('collects every page of businesses and leaves out empty user filters', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    });
    const api = TestBed.inject(AdminApiService);
    const http = TestBed.inject(HttpTestingController);
    let all: AdminBusiness[] = [];
    api.listAllBusinesses().subscribe((list) => (all = list));
    for (const [page, count] of [
      [1, 100],
      [2, 100],
      [3, 30],
    ]) {
      http
        .expectOne(
          (r) => r.params.get('page') === String(page) && r.params.get('per_page') === '100',
        )
        .flush({
          success: true,
          data: {
            data: Array.from({ length: count }, (_, i) => ({
              id: `${page}-${i}`,
              owner_name: 'A',
            })),
            total: 230,
            page,
            per_page: 100,
          },
        });
    }
    expect(all.length).toBe(230);
    expect(all[0].ownerName).toBe('A');

    api.searchUsers({ q: '', role: 'owner' }).subscribe();
    expect(http.expectOne((r) => r.url.endsWith('/admin/users')).request.params.keys()).toEqual([
      'role',
    ]);
    http.verify();
  });
});
