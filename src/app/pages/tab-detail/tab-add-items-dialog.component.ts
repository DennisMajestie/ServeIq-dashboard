import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  WritableSignal,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  AddOrderItemsRequest,
  MenuApiService,
  MenuItem,
  OrdersApiService,
  groupCategoryNames,
  normalizeCategory,
  showApiErrorToast,
} from '@ombria/shared';
import { ToastService } from '../../core/toast.service';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiInputComponent } from '../../ui/input.component';
import { MoneyComponent } from '../../ui/money.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

export interface TabAddItemsDialogData {
  readonly tabId: string;
  readonly pending: WritableSignal<boolean>;
}

interface SelectedMenuItem {
  readonly menuItem: MenuItem;
  readonly quantity: number;
  readonly notes?: string;
}

@Component({
  selector: 'app-tab-add-items-dialog',
  imports: [
    MoneyComponent,
    UiButtonComponent,
    UiDialogComponent,
    UiFormFieldComponent,
    UiIconComponent,
    UiInputComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Add Items to Tab">
      <div class="td-add">
        @if (categories().length > 0) {
          <div class="td-add__cats" role="group" aria-label="Categories">
            @for (cat of categories(); track cat) {
              <button
                type="button"
                class="td-add__cat"
                [attr.aria-pressed]="selectedCategory() === cat"
                [class.td-add__cat--active]="selectedCategory() === cat"
                (click)="selectedCategory.set(cat)"
              >
                {{ cat }}
              </button>
            }
          </div>
        }

        <app-ui-form-field label="Search items" for="td-add-search">
          <app-ui-input
            id="td-add-search"
            placeholder="Search items..."
            [value]="searchQuery()"
            (valueChange)="searchQuery.set($event)"
          />
        </app-ui-form-field>

        @if (isLoadingMenu()) {
          <div class="td-add__grid" aria-busy="true">
            @for (i of [1, 2, 3, 4, 5, 6]; track i) {
              <app-ui-skeleton height="120px" />
            }
          </div>
        } @else {
          <div class="td-add__grid">
            @for (item of selectedCategoryItems(); track item.id) {
              <article class="td-add__card">
                @if (item.imageUrl) {
                  <img class="td-add__image" [src]="item.imageUrl" [alt]="item.name" />
                } @else {
                  <div class="td-add__image td-add__image--empty">
                    <app-ui-icon name="grid" [size]="28" />
                  </div>
                }
                <div class="td-add__info">
                  <h4>{{ item.name }}</h4>
                  <small class="muted">{{ item.category }}</small>
                  <span class="num td-add__price"><app-money [kobo]="item.priceKobo || 0" /></span>
                  <app-ui-button size="sm" (click)="addItemToSelection(item)">
                    <app-ui-icon name="plus" [size]="14" />
                    Add
                  </app-ui-button>
                </div>
              </article>
            }
            @if (menuLoadError(); as message) {
              <p class="muted td-add__empty" role="alert">
                {{ message }} Close and reopen Add Items to try again.
              </p>
            } @else if (selectedCategoryItems().length === 0) {
              <p class="muted td-add__empty">No items in this category</p>
            }
          </div>
        }
      </div>

      @if (selectedMenuItems().length > 0) {
        <div dialog-actions class="td-add__footer">
          <div class="td-add__selection">
            <h4>Selected Items ({{ selectedMenuItems().length }})</h4>
            <div class="td-add__selected-list">
              @for (s of selectedMenuItems(); track s.menuItem.id; let i = $index) {
                <div class="td-add__selected">
                  <span>{{ s.menuItem.name }} × {{ s.quantity }}</span>
                  <app-ui-button
                    variant="ghost"
                    size="sm"
                    aria-label="Remove selection"
                    (click)="removeItemFromSelection(i)"
                  >
                    <app-ui-icon name="close" [size]="14" />
                  </app-ui-button>
                </div>
              }
            </div>
          </div>
          <app-ui-button
            [disabled]="isAddingItems()"
            [loading]="isAddingItems()"
            (click)="confirmAddItems()"
          >
            {{ isAddingItems() ? 'Adding...' : 'Add to Tab' }}
          </app-ui-button>
        </div>
      }
    </app-ui-dialog>
  `,
  styles: `
    .td-add {
      display: grid;
      gap: 12px;
      min-width: min(520px, 84vw);
    }
    .td-add__cats {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .td-add__cat {
      padding: 6px 12px;
      border: 1px solid var(--line);
      border-radius: var(--r-sm);
      background: var(--card);
      color: var(--ink);
      font: inherit;
      font-size: var(--fs-sm);
      cursor: pointer;
    }
    .td-add__cat--active {
      background: var(--accent);
      color: var(--accent-ink);
      border-color: var(--accent);
      box-shadow: var(--shadow-sm);
      font-weight: 600;
    }
    .td-add__grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
      gap: 10px;
      max-height: 50vh;
      overflow-y: auto;
    }
    .td-add__card {
      display: grid;
      grid-template-rows: 90px auto;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--card);
      box-shadow: var(--shadow-sm);
      overflow: hidden;
    }
    .td-add__card:hover {
      border-color: var(--line-2);
      box-shadow: var(--shadow);
    }
    .td-add__image {
      width: 100%;
      height: 90px;
      object-fit: cover;
    }
    .td-add__image--empty {
      display: grid;
      place-items: center;
      background: var(--well);
      color: var(--muted);
    }
    .td-add__info {
      display: grid;
      gap: 4px;
      padding: 8px;
    }
    .td-add__info h4 {
      margin: 0;
      color: var(--ink);
      font-size: var(--fs-sm);
    }
    .td-add__price {
      color: var(--brand);
      font-size: var(--fs-lg);
      font-weight: 700;
    }
    .td-add__empty {
      grid-column: 1 / -1;
      padding: var(--pad) 0;
      text-align: center;
    }
    .td-add__footer {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .td-add__selection h4 {
      margin: 0 0 6px;
      color: var(--ink);
      font-size: var(--fs-sm);
    }
    .td-add__selected-list {
      display: grid;
      gap: 4px;
      max-height: 120px;
      overflow-y: auto;
    }
    .td-add__selected {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--muted);
      font-size: var(--fs-sm);
    }
    @media (max-width: 720px) {
      .td-add__grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `,
})
export class TabAddItemsDialogComponent implements OnInit {
  readonly data = inject<TabAddItemsDialogData>(DIALOG_DATA);
  private readonly ref = inject<DialogRef<boolean | undefined>>(DialogRef);
  private readonly menuApi = inject(MenuApiService);
  private readonly ordersApi = inject(OrdersApiService);
  private readonly toasts = inject(ToastService);

  readonly menuItems = signal<readonly MenuItem[]>([]);
  readonly categories = signal<readonly string[]>(['All']);
  readonly isLoadingMenu = signal(false);
  readonly isAddingItems = signal(false);
  /** Set when the menu fails to load, so a failure is not shown as an empty category. */
  readonly menuLoadError = signal<string | null>(null);
  readonly searchQuery = signal('');
  readonly selectedCategory = signal('All');
  readonly selectedMenuItems = signal<readonly SelectedMenuItem[]>([]);

  readonly selectedCategoryItems = computed(() => {
    const current = this.selectedCategory();
    const query = this.searchQuery().trim().toLowerCase();
    const key = current === 'All' ? null : normalizeCategory(current);
    return this.menuItems().filter(
      (item) =>
        (key === null || normalizeCategory(item.category) === key) &&
        (!query || (item.name ?? '').toLowerCase().includes(query)),
    );
  });

  ngOnInit(): void {
    this.loadMenuItems();
  }

  loadMenuItems(): void {
    this.isLoadingMenu.set(true);
    this.menuLoadError.set(null);
    this.menuApi.getAllItems().subscribe({
      next: (items) => {
        this.menuItems.set(items ?? []);
        this.categories.set(['All', ...groupCategoryNames((items ?? []).map((i) => i.category))]);
        this.isLoadingMenu.set(false);
      },
      error: (err: unknown) => {
        this.menuLoadError.set(showApiErrorToast(err, 'Could not load menu items.'));
        this.isLoadingMenu.set(false);
      },
    });
  }

  addItemToSelection(item: MenuItem): void {
    const existing = this.selectedMenuItems().find((s) => s.menuItem.id === item.id);
    if (existing) {
      this.selectedMenuItems.update((items) =>
        items.map((s) => (s.menuItem.id === item.id ? { ...s, quantity: s.quantity + 1 } : s)),
      );
      return;
    }
    this.selectedMenuItems.update((items) => [
      ...items,
      { menuItem: item, quantity: 1, notes: '' },
    ]);
  }

  removeItemFromSelection(index: number): void {
    this.selectedMenuItems.update((items) => items.filter((_, i) => i !== index));
  }

  updateItemQuantity(index: number, quantity: number): void {
    if (quantity <= 0) {
      this.removeItemFromSelection(index);
      return;
    }
    this.selectedMenuItems.update((items) =>
      items.map((s, i) => (i === index ? { ...s, quantity } : s)),
    );
  }

  confirmAddItems(): void {
    if (this.selectedMenuItems().length === 0 || this.isAddingItems()) return;

    this.isAddingItems.set(true);
    this.data.pending.set(true);
    const orderItems: AddOrderItemsRequest[] = this.selectedMenuItems().map((s) => ({
      menu_item_id: s.menuItem.id,
      quantity: s.quantity,
      notes: s.notes || '',
    }));

    this.ordersApi.addItems(this.data.tabId, orderItems).subscribe({
      next: () => {
        this.isAddingItems.set(false);
        this.data.pending.set(false);
        this.ref.close(true);
        this.toasts.toast('Items Added');
      },
      error: (err: unknown) => {
        this.isAddingItems.set(false);
        this.data.pending.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Failed to add items'), { warn: true });
      },
    });
  }

  close(): void {
    this.data.pending.set(false);
    this.ref.close(undefined);
  }
}
