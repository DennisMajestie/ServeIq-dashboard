import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ENVIRONMENT_CONFIG, MenuApiService, MenuItem, UploadApiService } from '@ombria/shared';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../../environments/environment';
import { BranchContextService } from '../../../core/branch-context.service';
import { MenuBulkAddComponent } from './menu-bulk-add.component';

const CSV = [
  'name,category,price,unit,prep_type,cost_price,quantity_in_stock',
  'Jollof Rice,Main Course,3500,Plate,cook,1800,',
  'Heineken,Drinks,1500,bottle,instant,900,48',
  'Suya,Grill,abc,Stick,,,',
  'Fried Rice,Main Course,3000,Plate,,,',
].join('\n');

describe('MenuBulkAddComponent', () => {
  let api: MenuApiService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MenuBulkAddComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
    api = TestBed.inject(MenuApiService);
    vi.spyOn(api, 'getAllItems').mockReturnValue(of([{ name: 'Fried Rice' } as MenuItem]));
    vi.spyOn(api, 'getCategories').mockReturnValue(of([{ id: 'c1', name: 'Main Course' } as any]));
    vi.spyOn(api, 'getUnits').mockReturnValue(
      of([
        { id: 'u1', name: 'Plate' },
        { id: 'u2', name: 'Bottle' },
      ] as any),
    );
    TestBed.inject(BranchContextService).activeBranchId.set('br-1');
  });

  function setup() {
    const fixture = TestBed.createComponent(MenuBulkAddComponent);
    fixture.detectChanges();
    fixture.componentInstance.load(CSV);
    fixture.detectChanges();
    return { fixture, page: fixture.componentInstance };
  }

  it('previews rows, marks problems, and skips items already on the menu', () => {
    const { fixture, page } = setup();
    expect(page.counts()).toEqual({ ready: 2, invalid: 1, skipped: 1, done: 0, failed: 0 });
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Price "abc" is not a number.');
    expect(text).toContain('Already on the menu.');
    expect(text).toContain('Add 2 Items');
  });

  it('creates new categories and units once, then each valid item with kobo prices', () => {
    const { page } = setup();
    const createCategory = vi.spyOn(api, 'createCategory').mockReturnValue(of({} as any));
    const createUnit = vi.spyOn(api, 'createUnit').mockReturnValue(of({} as any));
    const createItem = vi.spyOn(api, 'createItem').mockReturnValue(of({} as MenuItem));

    page.addItems();

    expect(createCategory.mock.calls).toEqual([['Drinks']]);
    expect(createUnit).not.toHaveBeenCalled(); // "bottle" matches the existing "Bottle"
    expect(createItem).toHaveBeenCalledTimes(2);
    expect(createItem).toHaveBeenCalledWith({
      branchId: 'br-1',
      name: 'Jollof Rice',
      category: 'Main Course',
      priceKobo: 350000,
      unit: 'Plate',
      prepType: 'cook',
      costPriceKobo: 180000,
    });
    expect(createItem).toHaveBeenCalledWith({
      branchId: 'br-1',
      name: 'Heineken',
      category: 'Drinks',
      priceKobo: 150000,
      unit: 'Bottle',
      prepType: 'instant',
      costPriceKobo: 90000,
      trackStock: true,
      quantityInStock: 48,
    });
    expect(page.counts().done).toBe(2);
    expect(page.runMessage()).toBe('Added 2 items to the menu.');
  });

  it('keeps going when one item fails, shows why, and retries only the failed one', () => {
    const { fixture, page } = setup();
    vi.spyOn(api, 'createCategory').mockReturnValue(of({} as any));
    const createItem = vi
      .spyOn(api, 'createItem')
      .mockImplementation((req) =>
        req.name === 'Heineken'
          ? throwError(() => ({ serverMessage: 'Barcode already used' }))
          : of({} as MenuItem),
      );

    page.addItems();
    fixture.detectChanges();

    expect(page.counts()).toMatchObject({ done: 1, failed: 1 });
    expect(page.runMessage()).toContain('Added 1 of 2 items. 1 failed');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Barcode already used');

    createItem.mockClear();
    createItem.mockReturnValue(of({} as MenuItem));
    page.retryFailed();
    expect(createItem).toHaveBeenCalledTimes(1);
    expect(createItem.mock.calls[0][0].name).toBe('Heineken');
    expect(page.counts()).toMatchObject({ done: 2, failed: 0 });
  });

  it('ignores a second Add while a run is in progress', () => {
    const { page } = setup();
    vi.spyOn(api, 'createCategory').mockReturnValue(of({} as any));
    const pending = new Subject<MenuItem>();
    const createItem = vi.spyOn(api, 'createItem').mockReturnValue(pending);

    page.addItems();
    page.addItems();
    expect(createItem).toHaveBeenCalledTimes(2); // the two rows, once each
    expect(page.running()).toBe(true);

    pending.next({} as MenuItem);
    pending.complete();
    expect(page.running()).toBe(false);
  });

  it('adds nothing and says why when a new category cannot be created', () => {
    const { page } = setup();
    vi.spyOn(api, 'createCategory').mockReturnValue(
      throwError(() => ({ serverMessage: 'Category limit reached' })),
    );
    const createItem = vi.spyOn(api, 'createItem');

    page.addItems();

    expect(createItem).not.toHaveBeenCalled();
    expect(page.runMessage()).toBe('Nothing was added. Category limit reached');
    expect(page.running()).toBe(false);
  });

  it('lets a fixed row through after editing it', () => {
    const { page } = setup();
    const suya = page.view().find((r) => r.draft.name === 'Suya')!;
    page.edit(suya.id, 'price', '2500');
    expect(page.counts().ready).toBe(3);
  });

  it('rejects non-CSV files before reading them', () => {
    const { page } = setup();
    page.onFiles([new File(['x'], 'menu.xlsx')]);
    expect(page.fileError()).toContain('Choose a .csv file');
  });

  describe('photos', () => {
    const PHOTO_CSV = [
      'name,category,price,unit,image_url',
      'Zobo,Main Course,800,Plate,',
      'Chapman,Main Course,1200,Plate,https://cdn.example.com/chapman.jpg',
    ].join('\n');

    beforeEach(() => {
      vi.stubGlobal(
        'URL',
        Object.assign(URL, { createObjectURL: () => 'blob:preview', revokeObjectURL: vi.fn() }),
      );
    });

    function photoEvent(file: File): Event {
      const input = document.createElement('input');
      Object.defineProperty(input, 'files', { value: [file] });
      return { target: input } as unknown as Event;
    }

    it('uploads a picked photo first and sends its URL; keeps a CSV image link as is', () => {
      const fixture = TestBed.createComponent(MenuBulkAddComponent);
      fixture.detectChanges();
      const page = fixture.componentInstance;
      page.load(PHOTO_CSV);
      const zobo = page.view().find((r) => r.draft.name === 'Zobo')!;
      page.onPhoto(zobo.id, photoEvent(new File(['img'], 'zobo.jpg', { type: 'image/jpeg' })));
      fixture.detectChanges();
      expect(page.photoSrc(zobo)).toBe('blob:preview');

      const upload = vi
        .spyOn(TestBed.inject(UploadApiService), 'uploadFile')
        .mockReturnValue(of({ url: '/uploads/zobo.jpg' }));
      const createItem = vi.spyOn(api, 'createItem').mockReturnValue(of({} as MenuItem));
      page.addItems();

      expect(upload).toHaveBeenCalledTimes(1);
      expect(createItem).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Zobo', imageUrl: '/uploads/zobo.jpg' }),
      );
      expect(createItem).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Chapman',
          imageUrl: 'https://cdn.example.com/chapman.jpg',
        }),
      );
      expect(page.counts().done).toBe(2);
    });

    it('saves the item without the photo when the upload fails, and says so', () => {
      const fixture = TestBed.createComponent(MenuBulkAddComponent);
      fixture.detectChanges();
      const page = fixture.componentInstance;
      page.load(PHOTO_CSV);
      const zobo = page.view().find((r) => r.draft.name === 'Zobo')!;
      page.onPhoto(zobo.id, photoEvent(new File(['img'], 'zobo.jpg', { type: 'image/jpeg' })));
      vi.spyOn(TestBed.inject(UploadApiService), 'uploadFile').mockReturnValue(
        throwError(() => ({ serverMessage: 'File too large' })),
      );
      const createItem = vi.spyOn(api, 'createItem').mockReturnValue(of({} as MenuItem));

      page.addItems();
      fixture.detectChanges();

      const zoboCall = createItem.mock.calls.find((c) => c[0].name === 'Zobo')![0];
      expect(zoboCall.imageUrl).toBeUndefined();
      expect(page.view().find((r) => r.id === zobo.id)!.message).toBe(
        'Saved without the photo: File too large',
      );
      expect(page.counts().done).toBe(2);
    });

    it('matches a batch of photos by dish name and lets the rest be assigned', () => {
      const fixture = TestBed.createComponent(MenuBulkAddComponent);
      fixture.detectChanges();
      const page = fixture.componentInstance;
      page.load(PHOTO_CSV);
      const [zobo, chapman] = page.view();
      const img = (name: string) => new File(['img'], name, { type: 'image/jpeg' });

      page.onPhotoBatch([img('ZOBO.jpg'), img('IMG_2041.jpg'), new File(['x'], 'notes.txt')]);
      fixture.detectChanges();

      expect(page.photos().has(zobo.id)).toBe(true);
      expect(page.loosePhotos().map((p) => p.file.name)).toEqual(['IMG_2041.jpg']);
      expect(page.photoMessage()).toBe(
        'Matched 1 of 2 photos. 1 need a dish chosen below. 1 skipped (not an image, or larger than 5 MB).',
      );
      expect(page.rowsWithoutPhoto().map((r) => r.id)).toEqual([chapman.id]);

      page.assignLoose(page.loosePhotos()[0].key, String(chapman.id));
      expect(page.photos().get(chapman.id)?.file.name).toBe('IMG_2041.jpg');
      expect(page.loosePhotos()).toEqual([]);
    });

    it('refuses non-image files', () => {
      const fixture = TestBed.createComponent(MenuBulkAddComponent);
      fixture.detectChanges();
      const page = fixture.componentInstance;
      page.load(PHOTO_CSV);
      const id = page.view()[0].id;
      page.onPhoto(id, photoEvent(new File(['x'], 'menu.pdf', { type: 'application/pdf' })));
      expect(page.photos().has(id)).toBe(false);
    });
  });
});
