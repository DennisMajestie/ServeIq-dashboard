import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  AuthService,
  ENVIRONMENT_CONFIG,
  RealtimeSocketService,
  Table,
  TablesApiService,
  User,
  UserApiService,
  WaiterCallDto,
  WaiterCallsApiService,
} from '@ombria/shared';
import { of, Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { WaiterCallsComponent } from './waiter-calls.component';

describe('WaiterCallsComponent', () => {
  const call: WaiterCallDto = {
    id: 'c-1',
    tableId: 't-1',
    status: 'pending',
    assignedWaiter: null,
    createdAt: new Date().toISOString(),
  };
  const table: Table = {
    id: 't-1',
    branchId: 'br-1',
    tableNumber: '5',
    capacity: 4,
    status: 'occupied',
    isVip: false,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WaiterCallsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  function stubApis() {
    const api = TestBed.inject(WaiterCallsApiService);
    const tables = TestBed.inject(TablesApiService);
    const users = TestBed.inject(UserApiService);
    const sockets = TestBed.inject(RealtimeSocketService);
    const auth = TestBed.inject(AuthService);
    vi.spyOn(auth, 'getToken').mockReturnValue('token');
    vi.spyOn(sockets, 'connect').mockResolvedValue({ on: vi.fn(), off: vi.fn() } as any);
    const allTables = vi.spyOn(tables, 'getAllTables').mockReturnValue(of([table]));
    const waiters = vi.spyOn(users, 'listWaiters').mockReturnValue(of([] as User[]));
    const active = vi.spyOn(api, 'getActive').mockReturnValue(of([call]));
    const queue = vi.spyOn(api, 'getQueue').mockReturnValue(of([]));
    const resolve = vi.spyOn(api, 'resolve').mockReturnValue(of(call));
    const cancel = vi.spyOn(api, 'cancel').mockReturnValue(of(call));
    const reassign = vi.spyOn(api, 'reassign').mockReturnValue(of(call));
    return {
      api,
      tables,
      users,
      sockets,
      auth,
      allTables,
      waiters,
      active,
      queue,
      resolve,
      cancel,
      reassign,
    };
  }

  it('loads unscoped active calls, queue, tables and waiters', () => {
    stubApis();
    const fixture = TestBed.createComponent(WaiterCallsComponent);
    fixture.detectChanges();
    fixture.destroy();

    expect(fixture.componentInstance.active()).toEqual([call]);
    expect(fixture.componentInstance.tableLabel(call)).toBe('5');
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Active Calls');
  });

  it('subscribes to all seven realtime events and removes them on destroy', async () => {
    const api = stubApis();
    const socket = { on: vi.fn(), off: vi.fn() };
    vi.mocked(api.sockets.connect).mockResolvedValue(socket as any);
    const fixture = TestBed.createComponent(WaiterCallsComponent);
    fixture.detectChanges();
    await Promise.resolve();

    expect(socket.on).toHaveBeenCalledTimes(7);
    fixture.destroy();
    expect(socket.off).toHaveBeenCalledTimes(7);
  });

  it('guards resolve with busyId and reassign requires a waiter', () => {
    const api = stubApis();
    const pending = new Subject<WaiterCallDto>();
    api.resolve.mockReturnValue(pending.asObservable());
    const fixture = TestBed.createComponent(WaiterCallsComponent);
    fixture.detectChanges();

    fixture.componentInstance.resolveCall(call);
    fixture.componentInstance.resolveCall(call);
    expect(api.resolve).toHaveBeenCalledTimes(1);
    pending.next(call);
    pending.complete();

    fixture.componentInstance.openReassign(call);
    fixture.componentInstance.confirmReassign(call);
    expect(api.reassign).not.toHaveBeenCalled();
  });
});
