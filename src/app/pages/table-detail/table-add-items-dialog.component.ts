import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  MenuItem,
  MenuApiService,
  OrdersApiService,
  groupCategoryNames,
  normalizeCategory,
  showApiErrorToast,
} from '@ombria/shared';
import { catchError, finalize, of } from 'rxjs';
import { ToastService } from '../../core/toast.service';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { DialogService } from '../../ui/dialog.service';
import { UiInputComponent } from '../../ui/input.component';
import { MoneyComponent } from '../../ui/money.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

export interface TableAddItemsData {
  readonly tabId: string | null;
}

interface Selection {
  readonly menuItem: MenuItem;
  quantity: number;
  notes?: string;
}

@Component({
  selector: 'app-table-add-items-dialog',
  imports: [
    MoneyComponent,
    UiButtonComponent,
    UiDialogComponent,
    UiInputComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Add Items">
      <div class="td-add">
        @if (categories().length > 0) {
          <div class="td-add__cats" role="group" aria-label="Menu categories">
            @for (cat of categories(); track cat) {
              <button
                type="button"
                class="chip"
                [attr.aria-pressed]="selectedCategory() === cat"
                (click)="selectedCategory.set(cat)"
              >
                {{ cat }}
              </button>
            }
          </div>
        }

        <app-ui-input
          id="td-add-search"
          type="text"
          placeholder="Search items..."
          [value]="searchQuery()"
          (valueChange)="searchQuery.set($event)"
        />

        @if (isLoadingMenu()) {
          <div class="td-add__grid" aria-busy="true">
            @for (i of [1, 2, 3, 4, 5, 6]; track i) {
              <app-ui-skeleton height="100px" />
            }
          </div>
        } @else {
          <div class="td-add__grid">
            @for (item of filteredMenuItems(); track item.id) {
              <div class="td-add__card">
                <h4>{{ item.name }}</h4>
                <span class="muted">{{ item.category }}</span>
                <strong class="num"><app-money [kobo]="item.priceKobo || 0" /></strong>
                <app-ui-button variant="secondary" size="sm" (click)="addItemToSelection(item)">
                  + Add
                </app-ui-button>
              </div>
            } @empty {
              <p class="td-add__empty">No items found</p>
            }
          </div>
        }

        @if (selectedMenuItems().length > 0) {
          <div class="td-add__selected">
            <h4>Selected Items ({{ selectedMenuItems().length }})</h4>
            <div class="td-add__chips">
              @for (selection of selectedMenuItems(); track selection.menuItem.id; let i = $index) {
                <span class="td-add__chip">
                  {{ selection.menuItem.name }} × {{ selection.quantity }}
                  <button
                    type="button"
                    class="td-add__chip-remove"
                    [attr.aria-label]="'Remove ' + selection.menuItem.name"
                    (click)="removeItemFromSelection(i)"
                  >
                    ×
                  </button>
                </span>
              }
            </div>
          </div>
        }
      </div>

      <div dialog-actions>
        <app-ui-button variant="secondary" (click)="ref.close(false)">Cancel</app-ui-button>
        <app-ui-button
          [disabled]="isAddingItems() || selectedMenuItems().length === 0"
          [loading]="isAddingItems()"
          (click)="confirmAddItems()"
        >
          {{ isAddingItems() ? 'Adding...' : 'Add to Tab' }}
        </app-ui-button>
      </div>
    </app-ui-dialog>
  `,
  styles: `
    .td-add {
      display: grid;
      gap: 12px;
      min-width: min(620px, 80vw);
    }
    .td-add__cats {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .chip {
      padding: 6px 14px;
      border-radius: var(--r-full);
      border: 1px solid var(--line);
      background: var(--well);
      color: var(--ink);
      font: inherit;
      font-size: var(--fs-sm);
      font-weight: 600;
      cursor: pointer;
    }
    .chip[aria-pressed='true'] {
      background: var(--accent);
      color: var(--accent-ink);
      border-color: var(--accent);
      box-shadow: var(--shadow-sm);
    }
    .td-add__grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      max-height: 42vh;
      overflow-y: auto;
    }
    .td-add__card {
      display: grid;
      gap: 6px;
      justify-items: start;
      padding: 12px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--card-2);
      box-shadow: var(--shadow-sm);
      font-size: var(--fs-sm);
    }
    .td-add__card h4 {
      margin: 0;
      color: var(--ink);
      font-weight: 600;
    }
    .td-add__empty {
      grid-column: 1 / -1;
      text-align: center;
      padding: 24px 0;
      color: var(--muted);
    }
    .td-add__selected h4 {
      margin: 0 0 8px;
      font-size: var(--fs-sm);
      color: var(--ink);
    }
    .td-add__chips {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .td-add__chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: var(--r-full);
      background: var(--accent-soft);
      color: var(--accent-text);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .td-add__chip-remove {
      background: none;
      border: 0;
      color: var(--bad);
      cursor: pointer;
      font-size: var(--fs-md);
      line-height: 1;
      padding: 0;
    }
    @media (max-width: 720px) {
      .td-add {
        min-width: 0;
      }
      .td-add__grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `,
})
export class TableAddItemsDialogComponent implements OnInit {
  readonly ref = inject(DialogRef<boolean>);
  readonly data = inject<TableAddItemsData>(DIALOG_DATA);
  private readonly menuApi = inject(MenuApiService);
  private readonly ordersApi = inject(OrdersApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);

  readonly menuItems = signal<MenuItem[]>([]);
  readonly categories = signal<string[]>(['All']);
  readonly selectedCategory = signal('All');
  readonly searchQuery = signal('');
  readonly selectedMenuItems = signal<Selection[]>([]);
  readonly isLoadingMenu = signal(false);
  readonly isAddingItems = signal(false);

  readonly filteredMenuItems = computed(() => {
    let items = this.menuItems();
    const category = this.selectedCategory();
    if (category !== 'All') {
      items = items.filter(
        (item) => normalizeCategory(item.category) === normalizeCategory(category),
      );
    }
    const query = this.searchQuery().toLowerCase();
    if (query) {
      items = items.filter((item) => item.name.toLowerCase().includes(query));
    }
    return items;
  });

  ngOnInit(): void {
    this.loadMenuItems();
  }

  loadMenuItems(): void {
    this.isLoadingMenu.set(true);
    this.menuApi
      .getAllItems()
      .pipe(
        catchError((err: unknown) => {
          this.toasts.toast(showApiErrorToast(err, 'Could not load menu items'), { warn: true });
          return of([] as MenuItem[]);
        }),
        finalize(() => this.isLoadingMenu.set(false)),
      )
      .subscribe((items) => {
        const menu = Array.isArray(items) ? items : [];
        this.menuItems.set(menu);
        this.categories.set(['All', ...groupCategoryNames(menu.map((item) => item.category))]);
      });
  }

  addItemToSelection(item: MenuItem): void {
    const existing = this.selectedMenuItems().find(
      (selection) => selection.menuItem.id === item.id,
    );
    if (existing) {
      this.selectedMenuItems.update((list) =>
        list.map((selection) =>
          selection.menuItem.id === item.id
            ? { ...selection, quantity: selection.quantity + 1 }
            : selection,
        ),
      );
      return;
    }
    this.selectedMenuItems.update((list) => [...list, { menuItem: item, quantity: 1 }]);
  }

  removeItemFromSelection(index: number): void {
    this.selectedMenuItems.update((list) => list.filter((_, i) => i !== index));
  }

  confirmAddItems(): void {
    if (this.isAddingItems()) return;
    if (this.selectedMenuItems().length === 0) return;

    const tabId = this.data.tabId;
    if (!tabId) {
      this.dialogs.open(UiDialogComponent, { title: 'Open a tab first' });
      return;
    }

    this.isAddingItems.set(true);
    const items = this.selectedMenuItems().map((selection) => ({
      menu_item_id: selection.menuItem.id,
      quantity: selection.quantity,
      notes: selection.notes || '',
    }));

    this.ordersApi
      .addItems(tabId, items)
      .pipe(finalize(() => this.isAddingItems.set(false)))
      .subscribe({
        next: () => {
          this.ref.close(true);
          this.toasts.toast('Items Added');
        },
        error: (err: unknown) =>
          this.toasts.toast(showApiErrorToast(err, 'Failed to add items'), { warn: true }),
      });
  }
}
