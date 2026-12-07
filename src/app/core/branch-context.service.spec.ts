import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ENVIRONMENT_CONFIG } from '@ombria/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../environments/environment';
import { BranchContextService } from './branch-context.service';

describe('BranchContextService', () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('loads branches and persists selected branch across service reload', () => {
    const service = TestBed.inject(BranchContextService);
    service.loadBranches();

    const req = httpMock.expectOne(`${environment.apiUrl}/api/v1/branches`);
    req.flush({
      success: true,
      data: [
        {
          id: 'br-1',
          business_id: 'biz-1',
          name: 'Victoria Island',
          address: '12 Adeola',
          phone_number: '080',
        },
        {
          id: 'br-2',
          business_id: 'biz-1',
          name: 'Ikeja GRA',
          address: '5 Joel',
          phone_number: '081',
        },
      ],
    });

    expect(service.branches().length).toBe(2);

    service.selectBranch('br-2');
    expect(service.activeBranchId()).toBe('br-2');
    expect(service.activeBranchName()).toBe('Ikeja GRA');
    expect(localStorage.getItem('activeBranchId')).toBe('br-2');
    expect(localStorage.getItem('branchId')).toBe('br-2');
    expect(localStorage.getItem('branchName')).toBe('Ikeja GRA');

    // Simulate reload with a fresh TestBed injector
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    const reloaded = TestBed.inject(BranchContextService);
    expect(reloaded.activeBranchId()).toBe('br-2');
    expect(reloaded.activeBranchName()).toBe('Ikeja GRA');
  });

  it('clears branchId and branchName when selecting All Branches', () => {
    localStorage.setItem('branchId', 'br-1');
    localStorage.setItem('branchName', 'VI');
    localStorage.setItem('activeBranchId', 'br-1');

    const service = TestBed.inject(BranchContextService);
    service.selectBranch('');

    expect(service.activeBranchId()).toBe('');
    expect(localStorage.getItem('activeBranchId')).toBe('');
    expect(localStorage.getItem('branchId')).toBeNull();
    expect(localStorage.getItem('branchName')).toBeNull();
  });
});
