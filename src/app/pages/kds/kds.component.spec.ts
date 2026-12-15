import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  AuthService,
  BranchesApiService,
  ENVIRONMENT_CONFIG,
  OrderGroup,
  OrdersApiService,
  RealtimeSocketService,
} from '@ombria/shared';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import { KdsComponent, KdsPrepTimeDialogComponent } from './kds.component';

describe('KdsComponent', () => {
  const group: OrderGroup = {
    tabId: 'tab-1',
    createdAt: new Date().toISOString(),
    tableId: 't-1',
    tableNumber: '5',
    waiterId: 'w-1',
    waiterName: 'Ada',
    totalKobo: 100000,
    timerEndsAt: new Date(Date.now() + 300000).toISOString(),
    departmentName: 'Kitchen',
    items: [
      {
        id: 'o-1',
        menuItemId: 'm-1',
        menuItemName: 'Jollof',
        quantity: 2,
        unitPriceKobo: 50000,
        subtotalKobo: 100000,
        orderStatus: 'assigned_to_department',
        timerEndsAt: new Date(Date.now() + 300000).toISOString(),
      },
    ],
  };

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [KdsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  function stubApis() {
    const api = TestBed.inject(OrdersApiService);
    const auth = TestBed.inject(AuthService);
    const branches = TestBed.inject(BranchesApiService);
    const sockets = TestBed.inject(RealtimeSocketService);
    const socket = { on: vi.fn(), off: vi.fn(), emit: vi.fn() };
    vi.spyOn(auth, 'getMe').mockReturnValue(of({ id: 'chef-1', branchId: 'br-1' } as any));
    vi.spyOn(auth, 'getToken').mockReturnValue('token');
    vi.spyOn(branches, 'getFeatureFlags').mockReturnValue(of({ kds_enabled: true }));
    vi.spyOn(sockets, 'connect').mockResolvedValue(socket as any);
    vi.spyOn(sockets, 'disconnect').mockImplementation(() => undefined);
    const preparing = vi.spyOn(api, 'getPreparing').mockReturnValue(of([group]));
    const ready = vi.spyOn(api, 'getReadyForPickup').mockReturnValue(of([]));
    const crew = vi.spyOn(api, 'getKitchenCrew').mockReturnValue(of([]));
    const accept = vi.spyOn(api, 'acceptOrder').mockReturnValue(of(group.items[0] as any));
    const bump = vi.spyOn(api, 'bumpOrder').mockReturnValue(of(group.items[0] as any));
    return { api, auth, branches, sockets, socket, preparing, ready, crew, accept, bump };
  }

  it('shows the group prep timer on the preparing board', () => {
    stubApis();
    const fixture = TestBed.createComponent(KdsComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.groupTimer(group)).toBeGreaterThan(0);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.kds-timer')?.textContent?.trim(),
    ).toMatch(/^0[45]:[0-5]\d$/);
  });

  it('loads unscoped boards, crew and the branch-scoped feature flag', () => {
    stubApis();
    const fixture = TestBed.createComponent(KdsComponent);
    fixture.detectChanges();
    fixture.destroy();

    expect(fixture.componentInstance.stations().length).toBe(1);
    expect(fixture.componentInstance.stations()[0].name).toBe('Kitchen');
    expect(fixture.componentInstance.itemCount(fixture.componentInstance.stations()[0])).toBe(2);
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Kitchen Display');
  });

  it('subscribes to the orders room and three events, then tears them down', async () => {
    const api = stubApis();
    const fixture = TestBed.createComponent(KdsComponent);
    fixture.detectChanges();
    await Promise.resolve();

    expect(api.socket.emit).toHaveBeenCalledWith('subscribe:orders', { branchId: 'br-1' });
    expect(api.socket.on).toHaveBeenCalledTimes(3);
    fixture.destroy();
    expect(api.socket.off).toHaveBeenCalledTimes(3);
  });

  it('accepts an item with the chosen preparation time in seconds', async () => {
    const api = stubApis();
    const dialogs = TestBed.inject(DialogService);
    vi.spyOn(dialogs, 'open').mockImplementation((component: any) =>
      component === KdsPrepTimeDialogComponent
        ? ({ closed: of(600) } as any)
        : ({ closed: of(undefined) } as any),
    );
    const fixture = TestBed.createComponent(KdsComponent);
    fixture.detectChanges();

    fixture.componentInstance.acceptItem(group.items[0]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(api.accept).toHaveBeenCalledWith('o-1', { estimatedPreparationTimeSeconds: 600 });
  });

  it('blocks a second bump of the same item while the first is in flight', () => {
    const api = stubApis();
    const pending = new Subject<unknown>();
    api.bump.mockReturnValue(pending.asObservable() as any);
    const fixture = TestBed.createComponent(KdsComponent);
    fixture.detectChanges();

    fixture.componentInstance.bumpItem(group.items[0]);
    fixture.componentInstance.bumpItem(group.items[0]);
    expect(api.bump).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.busyItemIds().has('o-1')).toBe(true);

    pending.next(group.items[0]);
    pending.complete();
    expect(fixture.componentInstance.busyItemIds().has('o-1')).toBe(false);
    expect(fixture.componentInstance.done().length).toBe(1);
    fixture.componentInstance.bumpItem(group.items[0]);
    expect(api.bump).toHaveBeenCalledTimes(2);
  });

  it('shows the backend message when a bump fails and releases the guard', () => {
    const api = stubApis();
    api.bump.mockReturnValue(throwError(() => ({ serverMessage: 'Order already served' })));
    const toast = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const fixture = TestBed.createComponent(KdsComponent);
    fixture.detectChanges();

    fixture.componentInstance.bumpItem(group.items[0]);
    expect(toast).toHaveBeenCalledWith('Order already served', { warn: true });
    expect(fixture.componentInstance.busyItemIds().size).toBe(0);
  });

  it('blocks a second accept while the prep-time dialog is open', () => {
    const api = stubApis();
    const closed = new Subject<number | undefined>();
    const dialogs = TestBed.inject(DialogService);
    const open = vi.spyOn(dialogs, 'open').mockReturnValue({ closed } as any);
    const fixture = TestBed.createComponent(KdsComponent);
    fixture.detectChanges();

    fixture.componentInstance.acceptItem(group.items[0]);
    fixture.componentInstance.acceptItem(group.items[0]);
    expect(open).toHaveBeenCalledTimes(1);
    expect(api.accept).not.toHaveBeenCalled();
  });

  it('guards Bump All per station, keeps going after a failure and reports it', () => {
    const api = stubApis();
    const second = { ...group.items[0], id: 'o-2', menuItemName: 'Suya', orderStatus: 'preparing' };
    const station = { name: 'Kitchen', groups: [{ ...group, items: [group.items[0], second] }] };
    const first = new Subject<unknown>();
    api.bump.mockImplementation((id: string) =>
      id === 'o-1'
        ? (first.asObservable() as any)
        : throwError(() => ({ serverMessage: 'Item was voided' })),
    );
    const toast = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const fixture = TestBed.createComponent(KdsComponent);
    fixture.detectChanges();

    fixture.componentInstance.bumpAllStation(station as any);
    fixture.componentInstance.bumpAllStation(station as any);
    expect(api.bump).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.busyStations().has('Kitchen')).toBe(true);

    first.next(group.items[0]);
    first.complete();
    expect(api.bump).toHaveBeenCalledTimes(2);
    expect(fixture.componentInstance.busyStations().size).toBe(0);
    expect(fixture.componentInstance.busyItemIds().size).toBe(0);
    expect(toast).toHaveBeenCalledWith(
      '1 of 2 items could not be marked as done (Suya: Item was voided)',
      { warn: true },
    );
  });

  it('surfaces a board load error once per failure streak', () => {
    const api = stubApis();
    api.ready.mockReturnValue(throwError(() => ({ serverMessage: 'Kitchen offline' })));
    const toast = vi.spyOn(TestBed.inject(ToastService), 'toast');
    const fixture = TestBed.createComponent(KdsComponent);
    fixture.detectChanges();

    fixture.componentInstance.loadAll();
    fixture.componentInstance.loadAll();
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith('Kitchen offline', { warn: true });

    api.ready.mockReturnValue(of([]));
    fixture.componentInstance.loadAll();
    api.ready.mockReturnValue(throwError(() => ({ serverMessage: 'Kitchen offline' })));
    fixture.componentInstance.loadAll();
    expect(toast).toHaveBeenCalledTimes(2);
  });
});
