import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BranchesApiService, ENVIRONMENT_CONFIG, UserApiService } from '@ombria/shared';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../environments/environment';
import { rankArenaRows, StaffCompetitionService } from './staff-competition.service';

describe('StaffCompetitionService', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  it('ranks rows by value and breaks ties by name', () => {
    const ranked = rankArenaRows([
      { id: 'b', name: 'B', value: 10, detail: '' },
      { id: 'a', name: 'A', value: 30, detail: '' },
      { id: 'c', name: 'C', value: 10, detail: '' },
    ]);
    expect(ranked.map((row) => row.id)).toEqual(['a', 'b', 'c']);
    expect(ranked.map((row) => row.rank)).toEqual([1, 2, 3]);
  });

  it('does not fabricate a leader when there is no revenue', () => {
    const branches = TestBed.inject(BranchesApiService);
    vi.spyOn(TestBed.inject(UserApiService), 'listStaff').mockReturnValue(
      of([{ id: 'w1', fullName: 'Ada', role: 'waiter' }]) as any,
    );
    vi.spyOn(branches, 'getStats').mockReturnValue(
      of({
        waiterPerformance: [
          { waiter: { id: 'w1', fullName: 'Ada' }, revenueKobo: 0, tabsCount: 3 },
        ],
      }) as any,
    );

    const service = TestBed.inject(StaffCompetitionService);
    service.load();
    expect(service.entries()).toEqual([]);
  });

  it('ranks only real waiters by their revenue share', () => {
    const branches = TestBed.inject(BranchesApiService);
    const users = TestBed.inject(UserApiService);
    vi.spyOn(branches, 'getStats').mockReturnValue(
      of({
        waiterPerformance: [
          { waiter: { id: 'w1', fullName: 'Ada', role: 'waiter' }, revenueKobo: 3000, tabsCount: 3 },
          { waiter: { id: 'c1', fullName: 'Chef', role: 'chef' }, revenueKobo: 9000, tabsCount: 9 },
          { waiter: { id: 'w2', fullName: 'Eben', role: 'waiter' }, revenueKobo: 1000, tabsCount: 1 },
        ],
      }) as any,
    );
    vi.spyOn(users, 'listStaff').mockReturnValue(
      of([
        { id: 'w1', fullName: 'Ada', role: 'waiter' },
        { id: 'w2', fullName: 'Eben', role: 'waiter' },
        { id: 'c1', fullName: 'Chef', role: 'chef' },
      ]) as any,
    );

    const service = TestBed.inject(StaffCompetitionService);
    service.setRole('waiter');
    service.load();

    expect(service.entries().map((entry) => entry.id)).toEqual(['w1', 'w2']);
    expect(service.entries()[0].value).toBe(75);
    expect(service.entries()[1].detail).toBe('1 tabs today');
  });
});
