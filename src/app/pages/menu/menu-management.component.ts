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
  ENVIRONMENT_CONFIG,
  BranchesApiService,
  CreateMenuItemRequest,
  MenuApiService,
  MenuItem,
  UploadApiService,
  resolveImageUrl,
  showApiErrorToast,
} from '@ombria/shared';
import { Observable, catchError, finalize, map, of, switchMap } from 'rxjs';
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
import { UiTextareaComponent } from '../../ui/textarea.component';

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
      margin: 0;
      padding: 8px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .menu-actions {
      display: flex;
      justify-content: flex-end;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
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
  /** Set to edit an existing item; omitted to add a new one. */
  readonly item?: MenuItem;
}

/** Matches the limit the backend enforces. */
const MAX_DESCRIPTION = 500;

@Component({
  selector: 'app-menu-item-dialog',
  imports: [
    UiButtonComponent,
    UiDialogComponent,
    UiFileUploadComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiSelectComponent,
    UiTextareaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="isEdit ? 'Edit Menu Item' : 'Add New Menu Item'">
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
        <app-ui-form-field label="Description" for="menu-description">
          <app-ui-textarea
            id="menu-description"
            [rows]="3"
            placeholder="What's in it, how spicy it is, any allergens"
            [value]="description()"
            [disabled]="submitting()"
            (valueChange)="description.set($event)"
          />
          <small class="muted">Guests see this on your public menu.</small>
        </app-ui-form-field>
        <app-ui-form-field label="Category" for="menu-category" [required]="true">
          <app-ui-select
            id="menu-category"
            [options]="categoryOptions()"
            [value]="category()"
            [disabled]="submitting() || creatingCategory()"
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
            [disabled]="submitting() || creatingUnit()"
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
            {{ submitting() ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Item' }}
          </app-ui-button>
        </div>
      </form>
    </app-ui-dialog>
  `,
  styles: `
    .menu-form {
      display: grid;
      gap: 14px;
      min-width: min(420px, 84vw);
    }
    .menu-error {
      margin: 0;
      padding: 8px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .menu-preview {
      display: block;
      width: 100%;
      max-height: 120px;
      object-fit: cover;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--well);
    }
    .menu-actions {
      display: flex;
      justify-content: flex-end;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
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
  private readonly item = this.data.item;
  readonly isEdit = !!this.item;
  readonly name = signal(this.item?.name ?? '');
  readonly description = signal(this.item?.description ?? '');
  readonly category = signal(this.item?.category ?? '');
  readonly price = signal(this.item ? String(this.item.priceKobo / 100) : '');
  readonly unit = signal(this.item?.unit ?? '');
  readonly prepType = signal<'instant' | 'cook'>(this.item?.prepType ?? 'instant');
  readonly imageFile = signal<File | null>(null);
  readonly imageUrl = signal('');
  readonly error = signal('');
  readonly submitting = signal(false);
  readonly creatingCategory = signal(false);
  readonly creatingUnit = signal(false);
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
    if (this.creatingCategory()) return;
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
        this.creatingCategory.set(true);
        this.menuApi
          .createCategory(name)
          .pipe(finalize(() => this.creatingCategory.set(false)))
          .subscribe({
            error: (err) =>
              this.toasts.toast(showApiErrorToast(err, 'Could not create category'), {
                warn: true,
              }),
          });
      });
  }

  onUnit(value: string): void {
    if (value !== '__add_unit__') {
      this.unit.set(value);
      return;
    }
    if (this.creatingUnit()) return;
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
        this.creatingUnit.set(true);
        this.menuApi
          .createUnit(name)
          .pipe(finalize(() => this.creatingUnit.set(false)))
          .subscribe({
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
    const description = this.description().trim();
    if (description.length > MAX_DESCRIPTION) {
      this.error.set(`Keep the description under ${MAX_DESCRIPTION} characters.`);
      return;
    }
    this.submitting.set(true);
    this.error.set('');
    if (this.item) {
      this.saveChanges(this.item, naira, description);
      return;
    }
    const stored = localStorage.getItem('branchId') || '';
    const branch$: Observable<readonly { id: string }[]> = stored
      ? of([{ id: stored }])
      : this.branchesApi.list().pipe(
          catchError((err: unknown) => {
            this.toasts.toast(showApiErrorToast(err, 'Could not look up your branch'), {
              warn: true,
            });
            return of([] as { id: string }[]);
          }),
        );
    branch$
      .pipe(
        switchMap((branches) => {
          const branchId = stored || branches[0]?.id || '';
          if (branchId) localStorage.setItem('branchId', branchId);
          return this.uploadImage().pipe(
            switchMap((imageUrl) => {
              const payload: CreateMenuItemRequest = {
                branchId,
                name: this.name().trim(),
                ...(description ? { description } : {}),
                category: this.category(),
                priceKobo: Math.round(naira * 100),
                unit: this.unit(),
                prepType: this.prepType(),
                imageUrl,
              };
              return this.menuApi.createItem(payload);
            }),
          );
        }),
        finalize(() => this.submitting.set(false)),
      )
      .subscribe({
        next: (item) => {
          this.toasts.toast('Menu item added');
          this.close(item);
        },
        error: (err: unknown) => {
          this.error.set(showApiErrorToast(err, 'Could not add menu item'));
        },
      });
  }

  private saveChanges(item: MenuItem, naira: number, description: string): void {
    this.uploadImage()
      .pipe(
        switchMap((imageUrl) =>
          this.menuApi.updateItem(item.id, {
            name: this.name().trim(),
            description,
            category: this.category(),
            priceKobo: Math.round(naira * 100),
            unit: this.unit(),
            prepType: this.prepType(),
            ...(imageUrl ? { imageUrl } : {}),
          }),
        ),
        finalize(() => this.submitting.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.toasts.toast('Menu item saved');
          this.close({ ...item, ...updated });
        },
        error: (err: unknown) => {
          this.error.set(showApiErrorToast(err, 'Could not save menu item'));
        },
      });
  }

  /** Uploads the selected image; on failure the item is still saved without one, as before. */
  private uploadImage(): Observable<string | undefined> {
    const file = this.imageFile();
    if (!file) return of(undefined);
    return this.uploads.uploadFile(file).pipe(
      map((result): string | undefined => result.url),
      catchError((err: unknown) => {
        this.toasts.toast(
          showApiErrorToast(err, 'Could not upload the image. Saving the item without it.'),
          { warn: true },
        );
        return of(undefined);
      }),
    );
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
        <div class="seg seg--accent" role="group" aria-label="Menu view">
          <span
            class="menu-view__thumb"
            [class.menu-view__thumb--list]="view() === 'list'"
            aria-hidden="true"
          ></span>
          <button
            type="button"
            [attr.aria-pressed]="view() === 'grid'"
            (click)="setView('grid')"
            title="Grid view"
          >
            <app-ui-icon name="grid" [size]="16" /> Grid
          </button>
          <button
            type="button"
            [attr.aria-pressed]="view() === 'list'"
            (click)="setView('list')"
            title="List view"
          >
            <app-ui-icon name="list" [size]="16" /> List
          </button>
        </div>
        <app-ui-button variant="secondary" (click)="goTo('/inventory')"
          >Add to Inventory</app-ui-button
        >
        <app-ui-button variant="secondary" (click)="goTo('/menu/bulk-add')">Bulk Add</app-ui-button>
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
    } @else if (view() === 'grid') {
      <section class="menu-grid" aria-label="Menu items">
        @for (item of menuItems(); track item.id) {
          <article class="card menu-card">
            <div class="menu-card__media">
              @if (item.imageUrl) {
                <img class="menu-card__img" [src]="imageSrc(item)" [alt]="item.name" />
              } @else {
                <div class="menu-card__placeholder" aria-hidden="true">
                  {{ item.name.charAt(0) }}
                </div>
              }
            </div>
            <div class="menu-card__body">
              <div class="menu-card__title">
                <strong>{{ item.name }}</strong>
                <span class="muted">{{ item.category }}</span>
              </div>
              <div class="menu-card__meta">
                <span class="num menu-card__price"><app-money [kobo]="item.priceKobo" /></span>
                <app-ui-badge [tone]="item.isAvailable ? 'good' : 'neutral'">
                  {{ item.isAvailable ? 'Available' : 'Unavailable' }}
                </app-ui-badge>
              </div>
            </div>
            <footer class="row-actions menu-card__actions">
              <app-ui-button
                [icon]="item.isAvailable ? 'ban' : 'check'"
                [variant]="item.isAvailable ? 'warning' : 'success'"
                size="sm"
                [disabled]="togglingIds().has(item.id)"
                [loading]="togglingIds().has(item.id)"
                (click)="toggleAvailability(item)"
              >
                {{ item.isAvailable ? 'Mark Unavailable' : 'Mark Available' }}
              </app-ui-button>
              <app-ui-button
                icon="edit"
                variant="secondary"
                size="sm"
                [attr.aria-label]="'Edit ' + item.name"
                (click)="editItem(item)"
              >
                Edit
              </app-ui-button>
              <app-ui-button
                icon="trash"
                variant="danger"
                size="sm"
                [disabled]="deletingIds().has(item.id)"
                [loading]="deletingIds().has(item.id)"
                (click)="deleteItem(item)"
              >
                Delete
              </app-ui-button>
            </footer>
          </article>
        } @empty {
          <app-ui-empty-state title="No menu items" message="Add an item to get started." />
        }
      </section>
    } @else {
      <section class="card menu-table">
        @for (item of menuItems(); track item.id) {
          <div class="menu-row">
            <span class="menu-row__name">
              @if (item.imageUrl) {
                <img class="menu-row__img" [src]="imageSrc(item)" [alt]="item.name" />
              } @else {
                <span class="menu-row__img menu-row__img--empty" aria-hidden="true">{{
                  item.name.charAt(0)
                }}</span>
              }
              <span>
                <strong>{{ item.name }}</strong>
                <small class="muted">{{ item.category }}</small>
              </span>
            </span>
            <span class="num menu-row__price"><app-money [kobo]="item.priceKobo" /></span>
            <app-ui-badge [tone]="item.isAvailable ? 'good' : 'neutral'">
              {{ item.isAvailable ? 'Available' : 'Unavailable' }}
            </app-ui-badge>
            <div class="row-actions menu-row__actions">
              <app-ui-button
                [icon]="item.isAvailable ? 'ban' : 'check'"
                [variant]="item.isAvailable ? 'warning' : 'success'"
                size="sm"
                [disabled]="togglingIds().has(item.id)"
                [loading]="togglingIds().has(item.id)"
                (click)="toggleAvailability(item)"
              >
                {{ item.isAvailable ? 'Mark Unavailable' : 'Mark Available' }}
              </app-ui-button>
              <app-ui-button
                icon="edit"
                variant="secondary"
                size="sm"
                [attr.aria-label]="'Edit ' + item.name"
                (click)="editItem(item)"
              >
                Edit
              </app-ui-button>
              <app-ui-button
                icon="trash"
                variant="danger"
                size="sm"
                [disabled]="deletingIds().has(item.id)"
                [loading]="deletingIds().has(item.id)"
                (click)="deleteItem(item)"
              >
                Delete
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
      gap: 10px;
      flex-wrap: wrap;
      align-items: center;
    }
    .menu-view__thumb {
      position: absolute;
      top: 3px;
      bottom: 3px;
      left: 3px;
      width: calc(50% - 3px);
      border-radius: var(--r-sm);
      background: var(--accent);
      transition: transform 0.38s var(--ease);
      pointer-events: none;
    }
    .menu-view__thumb--list {
      transform: translateX(100%);
    }
    .menu-categories {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: var(--gap);
    }
    .menu-category {
      border: 1px solid var(--line);
      background: var(--card-2);
      color: var(--muted);
      border-radius: var(--r-full);
      padding: 9px 16px;
      cursor: pointer;
      font-size: var(--fs-md);
      font-weight: 600;
      transition:
        background-color 0.18s var(--ease),
        color 0.18s var(--ease),
        border-color 0.18s var(--ease);
    }
    .menu-category:hover {
      color: var(--ink);
      border-color: var(--line-2);
    }
    .menu-category--active,
    .menu-category--active:hover {
      color: var(--accent-ink);
      border-color: var(--accent);
      background: var(--accent);
      box-shadow: var(--shadow-sm);
    }
    .menu-loading {
      display: grid;
      gap: 10px;
      padding: 16px;
    }
    .menu-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
      gap: var(--gap);
      align-items: start;
    }
    .menu-card {
      display: grid;
      gap: 0;
      padding: 0;
      overflow: hidden;
      border-radius: var(--r-lg);
      box-shadow: var(--shadow);
      transition:
        transform 0.18s var(--ease),
        box-shadow 0.18s var(--ease);
    }
    .menu-card:hover {
      transform: translateY(-2px);
      box-shadow: var(--shadow-lg);
    }
    .menu-card__media {
      aspect-ratio: 4 / 3;
      display: grid;
      place-items: center;
      overflow: hidden;
      background: var(--well);
      border-bottom: 1px solid var(--line);
    }
    .menu-card__img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .menu-card__placeholder {
      width: 100%;
      height: 100%;
      display: grid;
      place-items: center;
      background: var(--card-2);
      color: var(--muted);
      font-size: var(--fs-3xl);
      font-weight: 700;
    }
    .menu-card__body {
      display: grid;
      gap: 10px;
      padding: 14px 16px 12px;
    }
    .menu-card__title {
      display: grid;
      gap: 4px;
    }
    .menu-card__title strong {
      font-size: var(--fs-lg);
      letter-spacing: -0.01em;
    }
    .menu-card__meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
    }
    .menu-card__price,
    .menu-row__price {
      font-weight: 700;
      color: var(--accent-text);
      white-space: nowrap;
    }
    .menu-card__price {
      font-size: var(--fs-xl);
    }
    .menu-card__actions {
      padding: 12px 16px 16px;
      border-top: 1px solid var(--line);
      flex-wrap: wrap;
    }
    .menu-table {
      display: grid;
      overflow: hidden;
      border-radius: var(--r-lg);
    }
    .menu-row {
      display: grid;
      grid-template-columns: minmax(0, 2fr) auto auto auto;
      gap: 16px;
      align-items: center;
      padding: 14px 16px;
      border-bottom: 1px solid var(--line);
      transition: background-color 0.18s var(--ease);
    }
    .menu-row:hover {
      background: var(--card-2);
    }
    .menu-row:last-child {
      border-bottom: 0;
    }
    .menu-row__name {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
    }
    .menu-row__name > span:last-child {
      display: grid;
      gap: 4px;
      min-width: 0;
    }
    .menu-row__img {
      width: 52px;
      height: 52px;
      border-radius: var(--r-md);
      object-fit: cover;
      flex: none;
      background: var(--well);
      border: 1px solid var(--line);
    }
    .menu-row__img--empty {
      display: grid;
      place-items: center;
      color: var(--muted);
      font-weight: 700;
    }
    .menu-row__price {
      font-size: var(--fs-lg);
    }
    .menu-row__actions {
      justify-content: flex-end;
      flex-wrap: wrap;
    }
    @media (max-width: 720px) {
      .menu-row {
        grid-template-columns: 1fr;
        gap: 10px;
      }
      .menu-card__actions,
      .menu-row__actions {
        justify-content: flex-start;
        width: 100%;
      }
    }
  `,
})
export class MenuManagementComponent implements OnInit {
  private readonly menuApi = inject(MenuApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);
  private readonly env = inject(ENVIRONMENT_CONFIG);

  readonly view = signal<'grid' | 'list'>('grid');
  readonly selectedCategory = signal('All');
  readonly isLoading = signal(true);
  readonly items = signal<readonly MenuItem[]>([]);
  readonly apiCategories = signal<readonly string[]>([]);
  readonly apiUnits = signal<readonly string[]>([]);
  readonly togglingIds = signal<ReadonlySet<string>>(new Set());
  readonly deletingIds = signal<ReadonlySet<string>>(new Set());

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
      .pipe(catchError((err: unknown) => this.loadFailed(err, 'Could not load categories', [])))
      .subscribe((categories) => this.apiCategories.set((categories ?? []).map((c) => c.name)));
    this.menuApi
      .getUnits()
      .pipe(catchError((err: unknown) => this.loadFailed(err, 'Could not load units', [])))
      .subscribe((units) => this.apiUnits.set((units ?? []).map((u) => u.name)));
  }

  private loadFailed<T>(err: unknown, fallback: string, value: T): Observable<T> {
    this.toasts.toast(showApiErrorToast(err, fallback), { warn: true });
    return of(value);
  }

  selectCategory(category: string): void {
    this.selectedCategory.set(category);
  }

  setView(view: 'grid' | 'list'): void {
    this.view.set(view);
  }

  imageSrc(item: MenuItem): string {
    return resolveImageUrl(item.imageUrl, this.env.apiUrl);
  }

  goTo(path: string): void {
    void this.router.navigateByUrl(path);
  }

  editItem(item: MenuItem): void {
    const units = this.apiUnits().length ? this.apiUnits() : DEFAULT_UNITS;
    this.dialogs
      .open(MenuItemDialogComponent, {
        item,
        categories: this.categories().filter((c) => c !== 'All'),
        // Keep the item's own unit selectable even if it is not on the list.
        units: item.unit && !units.includes(item.unit) ? [...units, item.unit] : units,
      })
      .closed.subscribe((value) => {
        const updated = value as MenuItem | undefined;
        if (!updated) return;
        this.items.update((list) => list.map((i) => (i.id === updated.id ? updated : i)));
      });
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
    if (this.togglingIds().has(item.id)) return;
    this.togglingIds.update((ids) => withId(ids, item.id));
    this.menuApi
      .toggleAvailability(item.id)
      .pipe(finalize(() => this.togglingIds.update((ids) => withoutId(ids, item.id))))
      .subscribe({
        next: () =>
          this.items.update((list) =>
            list.map((i) => (i.id === item.id ? { ...i, isAvailable: !item.isAvailable } : i)),
          ),
        error: (err: unknown) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not update availability'), {
            warn: true,
          }),
      });
  }

  deleteItem(item: MenuItem): void {
    if (this.deletingIds().has(item.id)) return;
    void this.dialogs
      .confirm({
        title: 'Delete item?',
        message: `Delete ${item.name}?`,
        confirmLabel: 'Delete',
        tone: 'danger',
      })
      .then((confirmed) => {
        if (!confirmed || this.deletingIds().has(item.id)) return;
        this.deletingIds.update((ids) => withId(ids, item.id));
        this.menuApi
          .deleteItem(item.id)
          .pipe(finalize(() => this.deletingIds.update((ids) => withoutId(ids, item.id))))
          .subscribe({
            next: () => this.items.update((list) => list.filter((i) => i.id !== item.id)),
            error: (err) =>
              this.toasts.toast(showApiErrorToast(err, 'Could not delete item'), { warn: true }),
          });
      });
  }
}

function withId(ids: ReadonlySet<string>, id: string): ReadonlySet<string> {
  return new Set(ids).add(id);
}

function withoutId(ids: ReadonlySet<string>, id: string): ReadonlySet<string> {
  const next = new Set(ids);
  next.delete(id);
  return next;
}
