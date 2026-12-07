import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import {
  BranchesApiService,
  CreateMenuItemRequest,
  MenuApiService,
  MenuItem,
  UploadApiService,
  showApiErrorToast,
} from '@ombria/shared';
import { catchError, of } from 'rxjs';
import { ToastService } from '../../core/toast.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { DialogService } from '../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { UiFileUploadComponent } from '../../ui/file-upload.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiInputComponent } from '../../ui/input.component';
import { MoneyComponent } from '../../ui/money.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

export interface MenuPromptData {
  readonly title: string;
  readonly label: string;
  readonly existing: readonly string[];
}

@Component({
  selector: 'app-menu-prompt-dialog',
  imports: [UiButtonComponent, UiDialogComponent, UiFormFieldComponent, UiInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="data.title">
      <app-ui-form-field [label]="data.label" for="menu-prompt">
        <app-ui-input id="menu-prompt" [value]="value()" (valueChange)="value.set($event)" />
      </app-ui-form-field>
      @if (error()) {
        <p class="menu-error" role="alert">{{ error() }}</p>
      }
      <div dialog-actions class="menu-actions">
        <app-ui-button variant="secondary" (click)="close(undefined)">Cancel</app-ui-button>
        <app-ui-button [disabled]="!value().trim()" (click)="confirm()">Add</app-ui-button>
      </div>
    </app-ui-dialog>
  `,
  styles: `
    .menu-error {
      color: var(--bad);
      font-size: var(--fs-sm);
    }
    .menu-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
  `,
})
export class MenuPromptDialogComponent {
  readonly data = inject<MenuPromptData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef<string | undefined>);
  readonly value = signal('');
  readonly error = signal('');

  close(value: string | undefined): void {
    this.ref.close(value);
  }

  confirm(): void {
    const name = this.value().trim();
    if (this.data.existing.some((item) => item.toLowerCase() === name.toLowerCase())) {
      this.error.set('That name already exists.');
      return;
    }
    this.close(name);
  }
}

export interface MenuItemDialogData {
  readonly categories: readonly string[];
  readonly units: readonly string[];
}

@Component({
  selector: 'app-menu-item-dialog',
  imports: [
    UiButtonComponent,
    UiDialogComponent,
    UiFileUploadComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiSelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Add New Menu Item">
      <form class="menu-form" (submit)="submit($event)" novalidate>
        @if (error()) {
          <p class="menu-error" role="alert">{{ error() }}</p>
        }
        <app-ui-form-field label="Name" for="menu-name" [required]="true">
          <app-ui-input
            id="menu-name"
            [value]="name()"
            [disabled]="submitting()"
            (valueChange)="name.set($event)"
          />
        </app-ui-form-field>
        <app-ui-form-field label="Category" for="menu-category" [required]="true">
          <app-ui-select
            id="menu-category"
            [options]="categoryOptions()"
            [value]="category()"
            [disabled]="submitting()"
            (valueChange)="onCategory($event)"
          />
        </app-ui-form-field>
        <app-ui-form-field label="Price (₦)" for="menu-price" [required]="true">
          <app-ui-input
            id="menu-price"
            type="number"
            [value]="price()"
            [disabled]="submitting()"
            (valueChange)="price.set($event)"
          />
        </app-ui-form-field>
        <app-ui-form-field label="Unit" for="menu-unit" [required]="true">
          <app-ui-select
            id="menu-unit"
            [options]="unitOptions()"
            [value]="unit()"
            [disabled]="submitting()"
            (valueChange)="onUnit($event)"
          />
        </app-ui-form-field>
        <app-ui-form-field label="Preparation" for="menu-prep">
          <app-ui-select
            id="menu-prep"
            [options]="prepOptions"
            [value]="prepType()"
            [disabled]="submitting()"
            (valueChange)="onPrep($event)"
          />
        </app-ui-form-field>
        <app-ui-file-upload
          accept="image/*"
          [disabled]="submitting()"
          (filesChange)="onImage($event)"
        />
        @if (imageUrl()) {
          <img class="menu-preview" [src]="imageUrl()" alt="Selected item" />
        }
        <div dialog-actions class="menu-actions">
          <app-ui-button variant="secondary" (click)="close(undefined)">Cancel</app-ui-button>
          <app-ui-button
            [disabled]="submitting()"
            [loading]="submitting()"
            (click)="submit($event)"
          >
            {{ submitting() ? 'Saving...' : 'Add Item' }}
          </app-ui-button>
        </div>
      </form>
    </app-ui-dialog>
  `,
  styles: `
    .menu-form {
      display: grid;
      gap: 12px;
      min-width: min(420px, 84vw);
    }
    .menu-error {
      margin: 0;
      color: var(--bad);
      font-size: var(--fs-sm);
    }
    .menu-preview {
      max-height: 120px;
      object-fit: cover;
      border-radius: var(--r-md);
    }
    .menu-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
  `,
})
export class MenuItemDialogComponent {
  readonly data = inject<MenuItemDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef<MenuItem | undefined>);
  private readonly dialogs = inject(DialogService);
  private readonly menuApi = inject(MenuApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly uploads = inject(UploadApiService);
  private readonly toasts = inject(ToastService);

  readonly categories = signal<readonly string[]>(this.data.categories);
  readonly units = signal<readonly string[]>(this.data.units);
  readonly name = signal('');
  readonly category = signal('');
  readonly price = signal('');
  readonly unit = signal('');
  readonly prepType = signal<'instant' | 'cook'>('instant');
  readonly imageFile = signal<File | null>(null);
  readonly imageUrl = signal('');
  readonly error = signal('');
  readonly submitting = signal(false);
  readonly prepOptions: readonly UiOption[] = [
    { value: 'instant', label: 'Instant' },
    { value: 'cook', label: 'Cook to order' },
  ];

  readonly categoryOptions = computed<readonly UiOption[]>(() => [
    ...this.categories().map((value) => ({ value, label: value })),
    { value: '__add_category__', label: '+ New Category' },
  ]);
  readonly unitOptions = computed<readonly UiOption[]>(() => [
    ...this.units().map((value) => ({ value, label: value })),
    { value: '__add_unit__', label: '+ New Unit' },
  ]);

  close(value: MenuItem | undefined): void {
    this.ref.close(value);
  }

  onCategory(value: string): void {
    if (value !== '__add_category__') {
      this.category.set(value);
      return;
    }
    this.dialogs
      .open(MenuPromptDialogComponent, {
        title: 'New Category',
        label: 'Category name',
        existing: this.categories(),
      })
      .closed.subscribe((value) => {
        const name = typeof value === 'string' ? value : '';
        if (!name) return;
        this.categories.update((list) => [...list, name]);
        this.category.set(name);
        this.menuApi.createCategory(name).subscribe({
          error: (err) =>
            this.toasts.toast(showApiErrorToast(err, 'Could not create category'), { warn: true }),
        });
      });
  }

  onUnit(value: string): void {
    if (value !== '__add_unit__') {
      this.unit.set(value);
      return;
    }
    this.dialogs
      .open(MenuPromptDialogComponent, {
        title: 'New Unit',
        label: 'Unit name',
        existing: this.units(),
      })
      .closed.subscribe((value) => {
        const name = typeof value === 'string' ? value : '';
        if (!name) return;
        this.units.update((list) => [...list, name]);
        this.unit.set(name);
        this.menuApi.createUnit(name).subscribe({
          error: (err) =>
            this.toasts.toast(showApiErrorToast(err, 'Could not create unit'), { warn: true }),
        });
      });
  }

  onPrep(value: string): void {
    if (value === 'instant' || value === 'cook') this.prepType.set(value);
  }

  onImage(files: readonly File[]): void {
    const file = files[0];
    if (!file) return;
    this.imageFile.set(file);
    const reader = new FileReader();
    reader.onload = () => this.imageUrl.set(String(reader.result ?? ''));
    reader.readAsDataURL(file);
  }

  submit(event: Event): void {
    event.preventDefault();
    if (this.submitting()) return;
    if (!this.name().trim() || !this.category() || !this.price() || !this.unit()) {
      this.error.set('Fill in name, category, price and unit.');
      return;
    }
    const naira = Number(this.price());
    if (!Number.isFinite(naira) || naira < 0) {
      this.error.set('Enter a valid price.');
      return;
    }
    this.submitting.set(true);
    this.error.set('');
    const stored = localStorage.getItem('branchId') || '';
    const branch$ = stored
      ? of([{ id: stored }])
      : this.branchesApi.list().pipe(catchError(() => of([] as { id: string }[])));
    branch$.subscribe((branches) => {
      const branchId = stored || branches[0]?.id || '';
      if (branchId) localStorage.setItem('branchId', branchId);
      const finish = (imageUrl: string | undefined) => {
        const payload: CreateMenuItemRequest = {
          branchId,
          name: this.name().trim(),
          category: this.category(),
          priceKobo: Math.round(naira * 100),
          unit: this.unit(),
          prepType: this.prepType(),
          imageUrl,
        };
        this.menuApi.createItem(payload).subscribe({
          next: (item) => {
            this.submitting.set(false);
            this.toasts.toast('Menu item added');
            this.close(item);
          },
          error: (err) => {
            this.submitting.set(false);
            this.error.set(showApiErrorToast(err, 'Could not add menu item'));
          },
        });
      };
      const file = this.imageFile();
      if (!file) {
        finish(undefined);
        return;
      }
      this.uploads.uploadFile(file).subscribe({
        next: (result) => finish(result.url),
        error: () => finish(undefined),
      });
    });
  }
}

const DEFAULT_CATEGORIES = ['Main Course', 'Starters', 'Drinks', 'Desserts'];
const DEFAULT_UNITS = ['Plate', 'Piece', 'Bottle', 'Cup'];

@Component({
  selector: 'app-menu-management',
  imports: [
    MoneyComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiEmptyStateComponent,
    UiFileUploadComponent,
    UiIconComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Menu Management</h1>
        <p>Manage items, categories and availability.</p>
      </div>
      <div class="menu-head-actions">
        <app-ui-file-upload accept=".csv" (filesChange)="importCsv($event)" />
        <app-ui-button variant="secondary" (click)="goTo('/inventory')"
          >Add to Inventory</app-ui-button
        >
        <app-ui-button (click)="openAddModal()">Add Item</app-ui-button>
      </div>
    </div>

    <div class="menu-categories" role="group" aria-label="Categories">
      @for (category of categories(); track category) {
        <button
          type="button"
          class="menu-category"
          [class.menu-category--active]="selectedCategory() === category"
          (click)="selectCategory(category)"
        >
          {{ category }}
        </button>
      }
    </div>

    @if (isLoading()) {
      <section class="card menu-loading" aria-busy="true">
        @for (line of [0, 1, 2]; track line) {
          <app-ui-skeleton height="56px" />
        }
      </section>
    } @else {
      <section class="card menu-table">
        @for (item of menuItems(); track item.id) {
          <div class="menu-row">
            <span
              ><strong>{{ item.name }}</strong> <span class="muted">{{ item.category }}</span></span
            >
            <span class="num"><app-money [kobo]="item.priceKobo" /></span>
            <app-ui-badge [tone]="item.isAvailable ? 'good' : 'neutral'">
              {{ item.isAvailable ? 'Available' : 'Unavailable' }}
            </app-ui-badge>
            <div class="menu-row__actions">
              <app-ui-button variant="ghost" size="sm" (click)="toggleAvailability(item)">
                {{ item.isAvailable ? 'Mark Unavailable' : 'Mark Available' }}
              </app-ui-button>
              <app-ui-button variant="ghost" size="sm" (click)="deleteItem(item)">
                <app-ui-icon name="trash" [size]="14" /> Delete
              </app-ui-button>
            </div>
          </div>
        } @empty {
          <app-ui-empty-state title="No menu items" message="Add an item to get started." />
        }
      </section>
    }
  `,
  styles: `
    .menu-head-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
    }
    .menu-categories {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 16px;
    }
    .menu-category {
      border: 1px solid var(--line);
      background: var(--surface);
      color: var(--muted);
      border-radius: var(--r-full);
      padding: 8px 14px;
      cursor: pointer;
    }
    .menu-category--active {
      color: var(--accent);
      border-color: var(--accent);
    }
    .menu-loading {
      display: grid;
      gap: 10px;
      padding: 16px;
    }
    .menu-table {
      display: grid;
    }
    .menu-row {
      display: grid;
      grid-template-columns: minmax(0, 2fr) auto auto auto;
      gap: 12px;
      align-items: center;
      padding: 12px 0;
      border-bottom: 1px solid var(--line);
    }
    .menu-row:last-child {
      border-bottom: 0;
    }
    .menu-row__actions {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    @media (max-width: 720px) {
      .menu-row {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class MenuManagementComponent implements OnInit {
  private readonly menuApi = inject(MenuApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);

  readonly selectedCategory = signal('All');
  readonly isLoading = signal(true);
  readonly items = signal<readonly MenuItem[]>([]);
  readonly apiCategories = signal<readonly string[]>([]);
  readonly apiUnits = signal<readonly string[]>([]);

  readonly categories = computed<readonly string[]>(() => {
    const set = new Set<string>(['All', ...DEFAULT_CATEGORIES, ...this.apiCategories()]);
    this.items().forEach((item) => set.add(item.category));
    return [...set];
  });
  readonly menuItems = computed(() => {
    const category = this.selectedCategory();
    return category === 'All'
      ? this.items()
      : this.items().filter((item) => item.category === category);
  });

  ngOnInit(): void {
    this.loadMenu();
    this.loadCategoriesAndUnits();
  }

  loadMenu(): void {
    this.menuApi.getAllItems().subscribe({
      next: (items) => {
        this.items.set(items ?? []);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Failed to load menu'), { warn: true });
      },
    });
  }

  loadCategoriesAndUnits(): void {
    this.menuApi
      .getCategories()
      .pipe(catchError(() => of([])))
      .subscribe((categories) => this.apiCategories.set((categories ?? []).map((c) => c.name)));
    this.menuApi
      .getUnits()
      .pipe(catchError(() => of([])))
      .subscribe((units) => this.apiUnits.set((units ?? []).map((u) => u.name)));
  }

  selectCategory(category: string): void {
    this.selectedCategory.set(category);
  }

  goTo(path: string): void {
    void this.router.navigateByUrl(path);
  }

  openAddModal(): void {
    this.dialogs
      .open(MenuItemDialogComponent, {
        categories: this.categories().filter((c) => c !== 'All'),
        units: this.apiUnits().length ? this.apiUnits() : DEFAULT_UNITS,
      })
      .closed.subscribe((value) => {
        const item = value as MenuItem | undefined;
        if (item) this.items.update((list) => [...list, item]);
      });
  }

  toggleAvailability(item: MenuItem): void {
    this.menuApi.toggleAvailability(item.id).subscribe(() => {
      this.items.update((list) =>
        list.map((i) => (i.id === item.id ? { ...i, isAvailable: !item.isAvailable } : i)),
      );
    });
  }

  deleteItem(item: MenuItem): void {
    void this.dialogs
      .confirm({
        title: 'Delete item?',
        message: `Delete ${item.name}?`,
        confirmLabel: 'Delete',
        tone: 'danger',
      })
      .then((confirmed) => {
        if (!confirmed) return;
        this.menuApi.deleteItem(item.id).subscribe({
          next: () => this.items.update((list) => list.filter((i) => i.id !== item.id)),
          error: (err) =>
            this.toasts.toast(showApiErrorToast(err, 'Could not delete item'), { warn: true }),
        });
      });
  }

  importCsv(files: readonly File[]): void {
    const file = files[0];
    if (!file) return;
    this.menuApi.importCsv(file).subscribe({
      next: (result) => {
        this.toasts.toast(`Imported ${result.imported} items. ${result.errors.length} errors.`);
        this.loadMenu();
      },
      error: (err) => this.toasts.toast(showApiErrorToast(err, 'Import failed'), { warn: true }),
    });
  }
}
