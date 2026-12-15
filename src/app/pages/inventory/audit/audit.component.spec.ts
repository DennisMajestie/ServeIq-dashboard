import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuditEntry, ENVIRONMENT_CONFIG, InventoryApiService } from '@ombria/shared';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../../environments/environment';
import { AuditComponent } from './audit.component';

describe('AuditComponent', () => {
  const entry: AuditEntry = {
    id: 'a-1',
    itemName: 'Flour',
    initialStock: 10,
    totalRestocked: 5,
    totalIn: 15,
    totalSold: 8,
    bookBalance: 7,
    actualBalance: 5,
    slippage: -2,
    lastRestockDate: '2026-01-01T00:00:00Z',
    status: 'Shortage',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AuditComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  it('loads unscoped audit entries and maps status tones', () => {
    const api = TestBed.inject(InventoryApiService);
    const audit = vi.spyOn(api, 'getAudit').mockReturnValue(of([entry]));
    const fixture = TestBed.createComponent(AuditComponent);
    fixture.detectChanges();

    expect(audit).toHaveBeenCalledTimes(1);
    expect(audit).toHaveBeenCalledWith();
    expect(fixture.componentInstance.entries()).toEqual([entry]);
    expect(fixture.componentInstance.statusTone(entry.status)).toBe('bad');
    expect(fixture.componentInstance.slippage(entry)).toBe('-2');
  });

  it('refreshes on demand', () => {
    const api = TestBed.inject(InventoryApiService);
    const audit = vi.spyOn(api, 'getAudit').mockReturnValue(of([]));
    const fixture = TestBed.createComponent(AuditComponent);
    fixture.detectChanges();
    fixture.componentInstance.load();
    expect(audit).toHaveBeenCalledTimes(2);
  });

  it('shows the failure instead of an empty audit (#39)', () => {
    const api = TestBed.inject(InventoryApiService);
    vi.spyOn(api, 'getAudit').mockReturnValue(throwError(() => ({ serverMessage: 'Audit down.' })));
    const fixture = TestBed.createComponent(AuditComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.isLoading()).toBe(false);
    expect(fixture.componentInstance.entries()).toEqual([]);
    expect(fixture.componentInstance.loadError()).toBe('Audit down.');
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Could not load the stock check');
    expect(text).not.toContain('No audit records');
  });

  it('retries from the alert after a failure, then shows the entries', () => {
    const api = TestBed.inject(InventoryApiService);
    const audit = vi
      .spyOn(api, 'getAudit')
      .mockReturnValueOnce(throwError(() => ({ serverMessage: 'Audit down.' })))
      .mockReturnValue(of([entry]));
    const fixture = TestBed.createComponent(AuditComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const retry = el.querySelector('app-ui-alert [alertAction]') as HTMLElement;
    expect(retry.textContent).toContain('Try Again');
    retry.click();
    fixture.detectChanges();
    expect(audit).toHaveBeenCalledTimes(2);
    expect(fixture.componentInstance.loadError()).toBeNull();
    expect(el.querySelector('app-ui-alert')).toBeNull();
  });
});
