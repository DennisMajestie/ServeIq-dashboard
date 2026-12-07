import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ENVIRONMENT_CONFIG,
  TablesApiService,
  TabsApiService,
  UserApiService,
} from '@ombria/shared';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../environments/environment';
import { ShellSearchResult, ShellSearchService } from './shell-search.service';

describe('ShellSearchService', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    });
  });

  it('skips API calls for queries shorter than 2 characters', () => {
    const tablesApi = TestBed.inject(TablesApiService);
    const tabsApi = TestBed.inject(TabsApiService);
    const userApi = TestBed.inject(UserApiService);
    const tablesSpy = vi.spyOn(tablesApi, 'getAllTables');
    const tabsSpy = vi.spyOn(tabsApi, 'getAllTabsUnpaginated');
    const staffSpy = vi.spyOn(userApi, 'listWaiters');

    const service = TestBed.inject(ShellSearchService);
    let results: ShellSearchResult[] = [];
    service.search('a').subscribe((r) => (results = r));

    expect(results).toEqual([]);
    expect(tablesSpy).not.toHaveBeenCalled();
    expect(tabsSpy).not.toHaveBeenCalled();
    expect(staffSpy).not.toHaveBeenCalled();
  });

  it('searches tables, staff and tabs with 300ms debounce and tolerates partial failures', async () => {
    vi.useFakeTimers();
    try {
      const tablesApi = TestBed.inject(TablesApiService);
      const tabsApi = TestBed.inject(TabsApiService);
      const userApi = TestBed.inject(UserApiService);

      vi.spyOn(tablesApi, 'getAllTables').mockReturnValue(
        of([
          {
            id: 't1',
            branchId: 'b1',
            tableNumber: '04',
            capacity: 4,
            label: 'Patio Ada',
            status: 'occupied',
          },
        ]),
      );
      vi.spyOn(tabsApi, 'getAllTabsUnpaginated').mockReturnValue(
        throwError(() => new Error('forbidden')),
      );
      vi.spyOn(userApi, 'listWaiters').mockReturnValue(
        of([
          {
            id: 'u1',
            fullName: 'Ada Lovelace',
            email: 'ada@serveiq.io',
            role: 'waiter',
          },
        ]),
      );

      const service = TestBed.inject(ShellSearchService);
      const query$ = new Subject<string>();
      const emissions: ShellSearchResult[][] = [];
      service.connectSearch(query$).subscribe((r) => emissions.push(r));

      query$.next('ad');
      await vi.advanceTimersByTimeAsync(299);
      expect(emissions.length).toBe(0);

      await vi.advanceTimersByTimeAsync(1);
      expect(emissions.length).toBe(1);
      expect(emissions[0]).toEqual([
        {
          id: 'table-t1',
          type: 'table',
          label: 'Patio Ada',
          subtitle: 'occupied',
          route: '/tables',
        },
        {
          id: 'staff-u1',
          type: 'staff',
          label: 'Ada Lovelace',
          subtitle: 'waiter',
          route: '/staff',
        },
      ]);
    } finally {
      vi.useRealTimers();
    }
  });
});
