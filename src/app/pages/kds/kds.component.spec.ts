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
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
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

  it('bumps an item without an in-flight guard', () => {
    const api = stubApis();
    const fixture = TestBed.createComponent(KdsComponent);
    fixture.detectChanges();

    fixture.componentInstance.bumpItem(group.items[0]);
    fixture.componentInstance.bumpItem(group.items[0]);
    expect(api.bump).toHaveBeenCalledTimes(2);
    expect(fixture.componentInstance.done().length).toBe(2);
  });
});
