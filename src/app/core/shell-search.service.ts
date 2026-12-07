import { Injectable, inject } from '@angular/core';
import { TablesApiService, TabsApiService, UserApiService } from '@ombria/shared';
import { Observable, forkJoin, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, map, switchMap } from 'rxjs/operators';

export type ShellSearchResultType = 'table' | 'staff' | 'order';

export interface ShellSearchResult {
  readonly id: string;
  readonly type: ShellSearchResultType;
  readonly label: string;
  readonly subtitle: string;
  readonly route: string;
}

@Injectable({ providedIn: 'root' })
export class ShellSearchService {
  private readonly tablesApi = inject(TablesApiService);
  private readonly tabsApi = inject(TabsApiService);
  private readonly userApi = inject(UserApiService);

  connectSearch(query$: Observable<string>): Observable<ShellSearchResult[]> {
    return query$.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap((query) => this.search(query)),
    );
  }

  search(query: string): Observable<ShellSearchResult[]> {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return of([]);
    }
    const q = trimmed.toLowerCase();
    return forkJoin({
      tables: this.tablesApi.getAllTables().pipe(catchError(() => of([]))),
      tabs: this.tabsApi.getAllTabsUnpaginated().pipe(catchError(() => of([]))),
      staff: this.userApi.listWaiters().pipe(catchError(() => of([]))),
    }).pipe(
      map(({ tables, tabs, staff }) => {
        const results: ShellSearchResult[] = [];
        for (const t of tables || []) {
          if (
            (t.label || '').toLowerCase().includes(q) ||
            (t.tableNumber || '').toLowerCase().includes(q) ||
            (t.status || '').toLowerCase().includes(q)
          ) {
            results.push({
              id: `table-${t.id}`,
              type: 'table',
              label: t.label || `Table ${t.tableNumber}`,
              subtitle: t.status,
              route: '/tables',
            });
          }
        }
        for (const s of staff || []) {
          if (
            (s.fullName || '').toLowerCase().includes(q) ||
            (s.email || '').toLowerCase().includes(q)
          ) {
            results.push({
              id: `staff-${s.id}`,
              type: 'staff',
              label: s.fullName || s.email,
              subtitle: s.role || 'Staff',
              route: '/staff',
            });
          }
        }
        for (const tab of tabs || []) {
          if (
            (tab.id || '').toLowerCase().includes(q) ||
            (tab.status || '').toLowerCase().includes(q)
          ) {
            results.push({
              id: `tab-${tab.id}`,
              type: 'order',
              label: `Tab #${(tab.id || '').slice(0, 8)}`,
              subtitle: tab.status,
              route: '/tables',
            });
          }
        }
        return results.slice(0, 10);
      }),
    );
  }
}
