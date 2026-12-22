import { Dialog } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  GuardResult,
  Router,
  RouterStateSnapshot,
  provideRouter,
} from '@angular/router';
import { Ad, AdsApiService, ENVIRONMENT_CONFIG, UploadApiService } from '@ombria/shared';
import { Observable, Subject, firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { PermissionService } from '../../core/permission.service';
import { superAdminGuard } from '../../core/super-admin.guard';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import { AdsComponent } from './ads.component';

describe('AdsComponent', () => {
  let tick: () => void;

  const sampleAd: Ad = {
    id: 'ad-1',
    title: 'Weekend Brunch',
    imageUrl: 'https://cdn.example.com/brunch.jpg',
    linkUrl: 'https://example.com/brunch',
    isActive: true,
    sortOrder: 1,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
    tick = () => TestBed.inject(ApplicationRef).tick();
  });

  afterEach(() => {
    TestBed.inject(Dialog).closeAll();
  });

  it('loads ads, uploads image and creates ad via CDK dialog with double-submit guard, edits and deletes', async () => {
    const adsApi = TestBed.inject(AdsApiService);
    const uploadApi = TestBed.inject(UploadApiService);
    const dialogs = TestBed.inject(DialogService);
    const create$ = new Subject<Ad>();

    vi.spyOn(adsApi, 'getAll').mockReturnValue(of([sampleAd]));
    const uploadSpy = vi
      .spyOn(uploadApi, 'uploadFile')
      .mockReturnValue(of({ url: 'https://cdn.example.com/uploaded.png' }));
    const createSpy = vi.spyOn(adsApi, 'create').mockReturnValue(create$);
    const updateSpy = vi
      .spyOn(adsApi, 'update')
      .mockReturnValue(of({ ...sampleAd, title: 'Updated Brunch', isActive: false }));
    const deleteSpy = vi.spyOn(adsApi, 'remove').mockReturnValue(of(undefined));

    const fixture = TestBed.createComponent(AdsComponent);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Weekend Brunch');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('All Branches');

    // Create + upload + double-submit guard
    fixture.componentInstance.openCreateModal();
    tick();
    await new Promise((r) => setTimeout(r, 0));
    tick();

    const createDialog = document.querySelector('.ui-dialog[role="dialog"]');
    const saveBtn = createDialog?.querySelectorAll<HTMLElement>('[role="button"]')[2];
    saveBtn?.click();
    tick();
    expect(createDialog?.textContent).toContain('Title is required');

    const titleInput = createDialog?.querySelector<HTMLInputElement>('#ad-title input');
    const orderInput = createDialog?.querySelector<HTMLInputElement>('#ad-order input');
    const fileInput = createDialog?.querySelector<HTMLInputElement>('input[type="file"]');
    if (titleInput && orderInput && fileInput) {
      titleInput.value = 'Happy Hour';
      titleInput.dispatchEvent(new Event('input', { bubbles: true }));
      orderInput.value = '3';
      orderInput.dispatchEvent(new Event('input', { bubbles: true }));

      const file = new File(['img'], 'banner.png', { type: 'image/png' });
      Object.defineProperty(fileInput, 'files', { value: [file], configurable: true });
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
    tick();

    saveBtn?.click();
    saveBtn?.click();
    await new Promise((r) => setTimeout(r, 0));
    tick();

    expect(uploadSpy).toHaveBeenCalledTimes(1);
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(createSpy).toHaveBeenCalledWith({
      title: 'Happy Hour',
      image_url: 'https://cdn.example.com/uploaded.png',
      link_url: undefined,
      sort_order: 3,
    });

    create$.next({ id: 'ad-2', title: 'Happy Hour', isActive: true, sortOrder: 3 });
    create$.complete();
    tick();
    expect(fixture.componentInstance.ads().length).toBe(2);

    // Edit
    fixture.componentInstance.openEditModal(sampleAd);
    tick();
    await new Promise((r) => setTimeout(r, 0));
    tick();
    const editDialog = document.querySelector('.ui-dialog[role="dialog"]');
    const editSaveBtn = editDialog?.querySelectorAll<HTMLElement>('[role="button"]')[2];
    editSaveBtn?.click();
    await new Promise((r) => setTimeout(r, 0));
    tick();
    expect(updateSpy).toHaveBeenCalledWith('ad-1', {
      title: 'Weekend Brunch',
      image_url: 'https://cdn.example.com/brunch.jpg',
      link_url: 'https://example.com/brunch',
      is_active: true,
      sort_order: 1,
    });

    // Delete
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);
    await fixture.componentInstance.deleteAd(sampleAd);
    expect(deleteSpy).toHaveBeenCalledWith('ad-1');
    expect(fixture.componentInstance.ads().some((a) => a.id === 'ad-1')).toBe(false);
  });

  it('guards concurrent deletes for the same ad', async () => {
    const adsApi = TestBed.inject(AdsApiService);
    const dialogs = TestBed.inject(DialogService);
    const first$ = new Subject<void>();

    vi.spyOn(adsApi, 'getAll').mockReturnValue(of([sampleAd]));
    const removeSpy = vi
      .spyOn(adsApi, 'remove')
      .mockReturnValueOnce(first$)
      .mockReturnValue(of(undefined));
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true);

    const fixture = TestBed.createComponent(AdsComponent);
    fixture.detectChanges();

    // Two concurrent deletes for the same ad: only the first reaches the API.
    await Promise.all([
      fixture.componentInstance.deleteAd(sampleAd),
      fixture.componentInstance.deleteAd(sampleAd),
    ]);
    expect(removeSpy).toHaveBeenCalledTimes(1);

    first$.next();
    first$.complete();
    tick();
    expect(fixture.componentInstance.ads().some((a) => a.id === 'ad-1')).toBe(false);

    // Once released, the ad can be deleted again.
    await fixture.componentInstance.deleteAd(sampleAd);
    expect(removeSpy).toHaveBeenCalledTimes(2);
  });

  it('surfaces upload/load errors and enforces superAdminGuard', async () => {
    const adsApi = TestBed.inject(AdsApiService);
    const uploadApi = TestBed.inject(UploadApiService);
    const toasts = TestBed.inject(ToastService);
    const permissions = TestBed.inject(PermissionService);
    const router = TestBed.inject(Router);

    vi.spyOn(adsApi, 'getAll').mockReturnValue(throwError(() => new Error('500')));
    const toastSpy = vi.spyOn(toasts, 'toast');

    const fixture = TestBed.createComponent(AdsComponent);
    fixture.detectChanges();
    expect(toastSpy).toHaveBeenCalledWith('Failed to load advertisements', { warn: true });

    // Upload failure aborts create and shows dialog error
    vi.spyOn(uploadApi, 'uploadFile').mockReturnValue(throwError(() => new Error('upload err')));
    const createSpy = vi.spyOn(adsApi, 'create');

    fixture.componentInstance.openCreateModal();
    tick();
    await new Promise((r) => setTimeout(r, 0));
    tick();

    const dialog = document.querySelector('.ui-dialog[role="dialog"]');
    const titleInput = dialog?.querySelector<HTMLInputElement>('#ad-title input');
    const fileInput = dialog?.querySelector<HTMLInputElement>('input[type="file"]');
    if (titleInput && fileInput) {
      titleInput.value = 'Broken Ad';
      titleInput.dispatchEvent(new Event('input', { bubbles: true }));
      const file = new File(['bad'], 'bad.png', { type: 'image/png' });
      Object.defineProperty(fileInput, 'files', { value: [file], configurable: true });
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
    tick();

    dialog?.querySelectorAll<HTMLElement>('[role="button"]')[2]?.click();
    await new Promise((r) => setTimeout(r, 0));
    tick();
    expect(dialog?.textContent).toContain('Failed to upload image');
    expect(createSpy).not.toHaveBeenCalled();

    vi.spyOn(permissions, 'loadPermissions').mockReturnValue(of({ permissions: [] }));
    vi.spyOn(permissions, 'isSuperAdmin').mockReturnValue(false);
    expect(
      await TestBed.runInInjectionContext(() =>
        firstValueFrom(
          superAdminGuard(
            {} as ActivatedRouteSnapshot,
            {} as RouterStateSnapshot,
          ) as Observable<GuardResult>,
        ),
      ),
    ).toEqual(router.parseUrl('/dashboard'));
  });

  it('uploads multiple images as separate universal cards in one dialog', async () => {
    const adsApi = TestBed.inject(AdsApiService);
    const uploadApi = TestBed.inject(UploadApiService);

    vi.spyOn(adsApi, 'getAll').mockReturnValue(of([sampleAd]));
    let uploadCount = 0;
    const uploadSpy = vi.spyOn(uploadApi, 'uploadFile').mockImplementation(() =>
      of({ url: `https://cdn.example.com/card-${++uploadCount}.png` }),
    );
    const createSpy = vi.spyOn(adsApi, 'create').mockImplementation((payload) =>
      of({
        id: `ad-${payload.sort_order}`,
        title: payload.title,
        imageUrl: payload.image_url,
        isActive: true,
        sortOrder: payload.sort_order ?? 0,
      }),
    );

    const fixture = TestBed.createComponent(AdsComponent);
    fixture.detectChanges();

    fixture.componentInstance.openCreateModal();
    tick();
    await new Promise((r) => setTimeout(r, 0));
    tick();

    const dialog = document.querySelector('.ui-dialog[role="dialog"]');
    const fileInput = dialog?.querySelector<HTMLInputElement>('input[type="file"]');
    expect(fileInput?.multiple).toBe(true);
    if (fileInput) {
      const files = [
        new File(['a'], 'first.png', { type: 'image/png' }),
        new File(['b'], 'second.png', { type: 'image/png' }),
      ];
      Object.defineProperty(fileInput, 'files', { value: files, configurable: true });
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
    tick();

    dialog?.querySelectorAll<HTMLElement>('[role="button"]')[2]?.click();
    await new Promise((r) => setTimeout(r, 0));
    tick();

    expect(uploadSpy).toHaveBeenCalledTimes(2);
    expect(createSpy).toHaveBeenCalledTimes(2);
    expect(createSpy).toHaveBeenNthCalledWith(1, {
      title: 'first',
      image_url: 'https://cdn.example.com/card-1.png',
      link_url: undefined,
      sort_order: 0,
    });
    expect(createSpy).toHaveBeenNthCalledWith(2, {
      title: 'second',
      image_url: 'https://cdn.example.com/card-2.png',
      link_url: undefined,
      sort_order: 1,
    });
    expect(fixture.componentInstance.ads().length).toBe(3);
  });
});
