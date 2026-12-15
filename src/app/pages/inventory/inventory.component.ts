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
  InventoryApiService,
  MenuItem,
  RestockRequest,
  StockMovement,
  SuppliersApiService,
  showApiErrorToast,
} from '@ombria/shared';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { ToastService } from '../../core/toast.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { DialogService } from '../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';
import { MoneyComponent } from '../../ui/money.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

export interface InventoryItemDialogData {
  readonly item: MenuItem | null;
  readonly suppliers: readonly { id: string; name: string }[];
}

@Component({
  selector: 'app-inventory-item-dialog',
  imports: [
    UiButtonComponent,
    UiDialogComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiSelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="data.item ? 'Edit Inventory Item' : 'Add Inventory Item'">
      <form class="inv-form" (submit)="submit($event)" novalidate>
        @if (error()) {
          <p class="inv-error" role="alert">{{ error() }}</p>
        }
        <app-ui-form-field label="Name" for="inv-name" [required]="true">
          <app-ui-input
            id="inv-name"
            [value]="name()"
            [disabled]="submitting()"
            (valueChange)="name.set($event)"
          />
        </app-ui-form-field>
        <app-ui-form-field label="Track stock" for="inv-track">
          <app-ui-select
            id="inv-track"
            [options]="trackOptions"
            [value]="track()"
            [disabled]="submitting()"
            (valueChange)="onTrack($event)"
          />
        </app-ui-form-field>
        @if (track()) {
          <div class="inv-grid">
            <app-ui-form-field label="Quantity in stock" for="inv-qty">
              <app-ui-input
                id="inv-qty"
                type="number"
                [value]="qty()"
                [disabled]="submitting()"
                (valueChange)="qty.set($event)"
              />
            </app-ui-form-field>
            <app-ui-form-field label="Warn me when stock falls to" for="inv-reorder">
              <app-ui-input
                id="inv-reorder"
                type="number"
                [value]="reorder()"
                [disabled]="submitting()"
                (valueChange)="reorder.set($event)"
              />
            </app-ui-form-field>
            <app-ui-form-field label="Cost price (₦)" for="inv-cost">
              <app-ui-input
                id="inv-cost"
                type="number"
                [value]="cost()"
                [disabled]="submitting()"
                (valueChange)="cost.set($event)"
              />
            </app-ui-form-field>
            <app-ui-form-field label="Selling price (₦)" for="inv-price">
              <app-ui-input
                id="inv-price"
                type="number"
                [value]="price()"
                [disabled]="submitting()"
                (valueChange)="price.set($event)"
              />
            </app-ui-form-field>
            <app-ui-form-field label="Supplier" for="inv-supplier">
              <app-ui-select
                id="inv-supplier"
                [options]="supplierOptions"
                [value]="supplierId()"
                [disabled]="submitting()"
                (valueChange)="supplierId.set($event)"
              />
            </app-ui-form-field>
          </div>
        }
        <app-ui-form-field label="Barcode" for="inv-barcode">
          <app-ui-input
            id="inv-barcode"
            [value]="barcode()"
            [disabled]="submitting()"
            (valueChange)="barcode.set($event)"
          />
        </app-ui-form-field>
        <div dialog-actions class="inv-actions">
          <app-ui-button variant="secondary" (click)="close(undefined)">Cancel</app-ui-button>
          <app-ui-button
            [disabled]="submitting()"
            [loading]="submitting()"
            (click)="submit($event)"
          >
            {{ submitting() ? 'Saving...' : 'Save' }}
          </app-ui-button>
        </div>
      </form>
    </app-ui-dialog>
  `,
  styles: `
    .inv-form {
      display: grid;
      gap: 14px;
      min-width: min(440px, 84vw);
    }
    .inv-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      padding: 12px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--well);
    }
    .inv-error {
      margin: 0;
      padding: 8px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .inv-actions {
      display: flex;
      justify-content: flex-end;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
    @media (max-width: 600px) {
      .inv-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class InventoryItemDialogComponent {
  readonly data = inject<InventoryItemDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef<MenuItem | undefined>);
  private readonly api = inject(InventoryApiService);
  readonly trackOptions: readonly UiOption[] = [
    { value: 'true', label: 'Yes' },
    { value: 'false', label: 'No' },
  ];
  readonly supplierOptions: readonly UiOption[] = [
    { value: '', label: 'No supplier' },
    ...this.data.suppliers.map((s) => ({ value: s.id, label: s.name })),
  ];
  readonly name = signal(this.data.item?.name ?? '');
  readonly track = signal(String(this.data.item?.trackStock ?? true));
  readonly qty = signal(String(this.data.item?.quantityInStock ?? 0));
  readonly reorder = signal(String(this.data.item?.reorderLevel ?? 0));
  readonly cost = signal(String((this.data.item?.costPriceKobo ?? 0) / 100));
  readonly price = signal(String((this.data.item?.priceKobo ?? 0) / 100));
  readonly supplierId = signal(this.data.item?.supplierId ?? '');
  readonly barcode = signal(this.data.item?.barcode ?? '');
  readonly submitting = signal(false);
  readonly error = signal('');

  close(value: MenuItem | undefined): void {
    this.ref.close(value);
  }

  onTrack(value: string): void {
    this.track.set(value);
  }

  submit(event: Event): void {
    event.preventDefault();
    if (this.submitting()) return;
    if (!this.name().trim()) {
      this.error.set('Name is required.');
      return;
    }
    const qty = Number(this.qty());
    if (qty < 0) {
      this.error.set('Quantity must be zero or more.');
      return;
    }
    const tracked = this.track() === 'true';
    const payload: any = {
      name: this.name().trim(),
      trackStock: tracked,
      priceKobo: Math.round(Number(this.price()) * 100),
      supplierId: this.supplierId() || null,
      barcode: this.barcode() || undefined,
    };
    if (tracked) {
      payload.quantityInStock = qty;
      payload.reorderLevel = Number(this.reorder());
      payload.costPriceKobo = Math.round(Number(this.cost()) * 100);
    }
    this.submitting.set(true);
    this.error.set('');
    const request = this.data.item
      ? this.api.update(this.data.item.id, payload)
      : this.api.create(payload);
    request.pipe(finalize(() => this.submitting.set(false))).subscribe({
      next: (item) => this.close(item),
      error: (err) =>
        this.error.set(
          showApiErrorToast(err, err?.status === 400 ? 'Invalid input.' : 'Could not save item.'),
        ),
    });
  }
}

export interface InventoryRestockDialogData {
  readonly item: MenuItem;
}

@Component({
  selector: 'app-inventory-restock-dialog',
  imports: [UiButtonComponent, UiDialogComponent, UiFormFieldComponent, UiInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="'Restock ' + data.item.name">
      <app-ui-form-field label="Quantity added" for="restock-qty" [required]="true">
        <app-ui-input
          id="restock-qty"
          type="number"
          [value]="quantity()"
          (valueChange)="quantity.set($event)"
        />
      </app-ui-form-field>
      <app-ui-form-field label="Cost price (₦)" for="restock-cost">
        <app-ui-input
          id="restock-cost"
          type="number"
          [value]="cost()"
          (valueChange)="cost.set($event)"
        />
      </app-ui-form-field>
      <app-ui-form-field label="Barcode" for="restock-barcode">
        <app-ui-input
          id="restock-barcode"
          [value]="barcode()"
          (valueChange)="barcode.set($event)"
        />
      </app-ui-form-field>
      @if (error()) {
        <p class="inv-error" role="alert">{{ error() }}</p>
      }
      <div dialog-actions class="inv-actions">
        <app-ui-button variant="secondary" (click)="close(undefined)">Cancel</app-ui-button>
        <app-ui-button [disabled]="submitting()" [loading]="submitting()" (click)="submit()"
          >Restock</app-ui-button
        >
      </div>
    </app-ui-dialog>
  `,
  styles: `
    .inv-error {
      margin: 0;
      padding: 8px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .inv-actions {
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
export class InventoryRestockDialogComponent {
  readonly data = inject<InventoryRestockDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef<MenuItem | undefined>);
  private readonly api = inject(InventoryApiService);
  readonly quantity = signal('');
  readonly cost = signal('');
  readonly barcode = signal('');
  readonly error = signal('');
  /** Blocks a second restock while one is in flight (#38). */
  readonly submitting = signal(false);

  close(value: MenuItem | undefined): void {
    this.ref.close(value);
  }

  submit(): void {
    if (this.submitting()) return;
    const quantity = Number(this.quantity());
    if (!(quantity > 0)) {
      this.error.set('Quantity must be greater than zero.');
      return;
    }
    const payload: RestockRequest = {
      added_quantity: quantity,
      cost_price_kobo: Math.round(Number(this.cost()) * 100),
      barcode: this.barcode() || undefined,
    };
    this.submitting.set(true);
    this.error.set('');
    this.api
      .restock(this.data.item.id, payload)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (item) => this.close(item),
        error: (err: unknown) => this.error.set(showApiErrorToast(err, 'Could not restock item.')),
      });
  }
}

@Component({
  selector: 'app-inventory-movements-dialog',
  imports: [MoneyComponent, UiButtonComponent, UiDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="'Stock movements — ' + data.item.name">
      @for (movement of movements(); track movement.id) {
        <div class="inv-move">
          <span
            >{{ movementWord(movement.type)
            }}{{ movement.notes ? ': ' + movement.notes : '' }}</span
          >
          <span class="num">
            {{ movement.quantityChange > 0 ? '+' : '' }}{{ movement.quantityChange }}
            @if (movement.costAtPurchaseKobo) {
              <app-money [kobo]="movement.costAtPurchaseKobo" />
            }
          </span>
        </div>
      } @empty {
        <p>No stock movements yet.</p>
      }
      <div dialog-actions><app-ui-button (click)="close()">Close</app-ui-button></div>
    </app-ui-dialog>
  `,
  styles: `
    .inv-move {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      padding: 8px 0;
      border-bottom: 1px solid var(--line);
      font-size: var(--fs-sm);
    }
    .inv-move:last-child {
      border-bottom: 0;
    }
    .inv-move .num {
      font-weight: 700;
      color: var(--accent-text);
    }
    p {
      color: var(--muted);
    }
  `,
})
export class InventoryMovementsDialogComponent {
  movementWord(type: string): string {
    const words: Record<string, string> = {
      purchase: 'Restocked',
      order_consumption: 'Sold',
      waste: 'Wasted',
      transfer: 'Moved',
      void_reversal: 'Put back after a cancelled order',
      manual_adjustment: 'Corrected',
    };
    return words[type] ?? type.replaceAll('_', ' ');
  }

  readonly data = inject<{ item: MenuItem }>(DIALOG_DATA);
  private readonly ref = inject(DialogRef);
  private readonly api = inject(InventoryApiService);
  readonly movements = signal<readonly StockMovement[]>([]);

  constructor() {
    this.api.getMovements(this.data.item.id).subscribe({
      next: (rows) => this.movements.set(rows ?? []),
      error: () => this.movements.set([]),
    });
  }

  close(): void {
    this.ref.close();
  }
}

export interface InventoryTrackingDialogData {
  readonly item: MenuItem;
}

@Component({
  selector: 'app-inventory-tracking-dialog',
  imports: [UiButtonComponent, UiDialogComponent, UiFormFieldComponent, UiInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="'Start tracking ' + data.item.name">
      <app-ui-form-field label="Quantity in stock" for="track-qty">
        <app-ui-input
          id="track-qty"
          type="number"
          [value]="qty()"
          (valueChange)="qty.set($event)"
        />
      </app-ui-form-field>
      <app-ui-form-field label="Warn me when stock falls to" for="track-reorder">
        <app-ui-input
          id="track-reorder"
          type="number"
          [value]="reorder()"
          (valueChange)="reorder.set($event)"
        />
      </app-ui-form-field>
      @if (error()) {
        <p class="inv-error" role="alert">{{ error() }}</p>
      }
      <div dialog-actions class="inv-actions">
        <app-ui-button variant="secondary" (click)="close(undefined)">Cancel</app-ui-button>
        <app-ui-button [disabled]="submitting()" [loading]="submitting()" (click)="submit()"
          >Start Tracking</app-ui-button
        >
      </div>
    </app-ui-dialog>
  `,
  styles: `
    .inv-error {
      margin: 0;
      padding: 8px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .inv-actions {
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
export class InventoryTrackingDialogComponent {
  readonly data = inject<InventoryTrackingDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef<MenuItem | undefined>);
  private readonly api = inject(InventoryApiService);
  readonly qty = signal('0');
  readonly reorder = signal('0');
  readonly error = signal('');
  /** Blocks a second start-tracking request while one is in flight (#38). */
  readonly submitting = signal(false);

  close(value: MenuItem | undefined): void {
    this.ref.close(value);
  }

  submit(): void {
    if (this.submitting()) return;
    const quantityInStock = Number(this.qty());
    const reorderLevel = Number(this.reorder());
    if (quantityInStock < 0 || reorderLevel < 0) {
      this.error.set('Values must be zero or more.');
      return;
    }
    this.submitting.set(true);
    this.error.set('');
    this.api
      .update(this.data.item.id, {
        trackStock: true,
        quantityInStock,
        reorderLevel,
        costPriceKobo: this.data.item.costPriceKobo ?? 0,
      })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (item) => this.close(item),
        error: (err: unknown) =>
          this.error.set(showApiErrorToast(err, 'Could not start tracking.')),
      });
  }
}

@Component({
  selector: 'app-inventory',
  imports: [
    MoneyComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiEmptyStateComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Inventory</h1>
        <p>Track stock levels and movements.</p>
      </div>
      <div class="inv-head-actions">
        <app-ui-button variant="secondary" (click)="goTo('/inventory/audit')"
          >Stock check</app-ui-button
        >
        <app-ui-button variant="secondary" (click)="goTo('/inventory/reconcile')"
          >Count stock</app-ui-button
        >
        <app-ui-button variant="secondary" (click)="goTo('/inventory/daily-tally')"
          >Daily Tally</app-ui-button
        >
        <app-ui-button
          variant="secondary"
          size="sm"
          [attr.aria-pressed]="lowStockOnly()"
          (click)="toggleLowStockOnly()"
          >{{ lowStockOnly() ? 'All Items' : 'Low stock only' }}</app-ui-button
        >
        <app-ui-button variant="secondary" [loading]="isLoading()" (click)="refresh()"
          >Refresh</app-ui-button
        >
        <app-ui-button (click)="openCreateModal()">Add Item</app-ui-button>
      </div>
    </div>

    @if (isLoading()) {
      <section class="card inv-loading" aria-busy="true">
        @for (line of [0, 1, 2]; track line) {
          <app-ui-skeleton height="56px" />
        }
      </section>
    } @else {
      <section class="card inv-card">
        <div class="table-wrap">
          <table class="table inv-table">
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col" class="num">Quantity</th>
                <th scope="col" class="num">Cost price</th>
                <th scope="col" class="num">Selling price</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (item of filteredItems(); track item.id) {
                <tr class="inv-row">
                  <td>
                    <span class="inv-row__name">
                      <strong>{{ item.name }}</strong>
                      <small class="muted">{{ item.category }}</small>
                    </span>
                  </td>
                  <td class="num">{{ item.quantityInStock }}</td>
                  <td class="num"><app-money [kobo]="item.costPriceKobo || 0" /></td>
                  <td class="num"><app-money [kobo]="item.priceKobo" /></td>
                  <td>
                    @if (item.trackStock && lowStock(item)) {
                      <app-ui-badge tone="bad" [dot]="true">Low stock</app-ui-badge>
                    } @else {
                      <app-ui-badge tone="good" [dot]="true">In stock</app-ui-badge>
                    }
                  </td>
                  <td>
                    <div class="row-actions inv-row__actions">
                      <app-ui-button
                        variant="warning"
                        icon="refresh"
                        size="sm"
                        (click)="openRestockModal(item)"
                        >Restock</app-ui-button
                      >
                      <app-ui-button
                        variant="info"
                        icon="clock"
                        size="sm"
                        (click)="viewMovements(item)"
                        >History</app-ui-button
                      >
                      <app-ui-button
                        variant="secondary"
                        icon="edit"
                        size="sm"
                        (click)="openEditModal(item)"
                        >Edit</app-ui-button
                      >
                      <app-ui-button
                        variant="danger"
                        icon="trash"
                        size="sm"
                        [disabled]="deletingIds().has(item.id)"
                        [loading]="deletingIds().has(item.id)"
                        (click)="deleteItem(item)"
                        >Delete</app-ui-button
                      >
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6">
                    <app-ui-empty-state
                      title="No inventory items"
                      message="Add an item to start tracking stock."
                    />
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      @if (untracked().length) {
        <section class="card inv-untracked">
          <header>
            <strong>Untracked items</strong>
            <app-ui-button variant="secondary" size="sm" (click)="toggleUntracked()"
              >Show/Hide</app-ui-button
            >
          </header>
          @if (showUntracked()) {
            @for (item of untracked(); track item.id) {
              <div class="inv-untracked-row">
                <span>{{ item.name }}</span>
                <app-ui-button size="sm" (click)="startTracking(item)"
                  >Start Tracking</app-ui-button
                >
              </div>
            }
          }
        </section>
      }
    }
  `,
  styles: `
    .inv-head-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
    }
    .inv-loading {
      display: grid;
      gap: 10px;
      padding: 16px;
    }
    .inv-card {
      overflow: hidden;
      border-radius: var(--r-lg);
      box-shadow: var(--shadow);
    }
    .inv-table {
      min-width: 900px;
    }
    .inv-table thead th {
      background: var(--card);
      box-shadow: inset 0 -1px 0 var(--line);
      text-transform: uppercase;
      letter-spacing: 0.04em;
      font-size: var(--fs-2xs);
    }
    .inv-row td {
      padding: 12px 14px;
      vertical-align: middle;
    }
    .inv-row:hover td {
      background: var(--card-2);
    }
    .inv-row td.num {
      text-align: right;
      white-space: nowrap;
    }
    .inv-row td:nth-child(4) {
      color: var(--accent-text);
      font-weight: 700;
    }
    .inv-row__name {
      display: grid;
      gap: 4px;
      min-width: 0;
    }
    .inv-row__name strong {
      font-size: var(--fs-md);
      letter-spacing: -0.01em;
    }
    .inv-untracked-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      padding: 10px 0;
      border-bottom: 1px solid var(--line);
    }
    .inv-untracked-row:last-child {
      border-bottom: 0;
    }
    .inv-row__actions {
      gap: 8px;
      justify-content: flex-end;
      flex-wrap: wrap;
    }
    .inv-untracked {
      display: grid;
      gap: 8px;
      padding: 16px;
      border-radius: var(--r-lg);
      background: var(--card-2);
      box-shadow: var(--shadow-sm);
    }
    .inv-untracked header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }
    @media (max-width: 720px) {
      .inv-untracked-row {
        align-items: flex-start;
      }
      .inv-row__actions {
        justify-content: flex-start;
      }
    }
  `,
})
export class InventoryComponent implements OnInit {
  private readonly api = inject(InventoryApiService);
  private readonly suppliersApi = inject(SuppliersApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);

  readonly items = signal<readonly MenuItem[]>([]);
  readonly suppliers = signal<readonly { id: string; name: string }[]>([]);
  readonly untracked = signal<readonly MenuItem[]>([]);
  readonly showUntracked = signal(false);
  readonly isLoading = signal(true);
  readonly lowStockOnly = signal(false);
  /** Items with a delete request in flight (#38). */
  readonly deletingIds = signal<ReadonlySet<string>>(new Set());
  readonly filteredItems = computed(() =>
    this.lowStockOnly() ? this.items().filter((item) => this.lowStock(item)) : this.items(),
  );

  ngOnInit(): void {
    this.loadInventory();
    this.suppliersApi.list().subscribe({
      next: (rows) => this.suppliers.set(rows as any),
      error: (err: unknown) =>
        this.toasts.toast(
          showApiErrorToast(err, 'Could not load suppliers. The supplier list will be empty.'),
          { warn: true },
        ),
    });
  }

  loadInventory(): void {
    this.isLoading.set(true);
    const request = this.lowStockOnly() ? this.api.getAlerts() : this.api.list();
    request.subscribe({
      next: (rows) => {
        this.items.set(rows ?? []);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.isLoading.set(false);
        const fallback = this.lowStockOnly()
          ? 'Could not load stock alerts'
          : 'Could not load inventory items';
        this.toasts.toast(showApiErrorToast(err, fallback), { warn: true });
      },
    });
  }

  toggleLowStockOnly(): void {
    this.lowStockOnly.update((value) => !value);
    this.loadInventory();
  }

  refresh(): void {
    this.loadInventory();
  }

  goTo(path: string): void {
    void this.router.navigateByUrl(path);
  }

  lowStock(item: MenuItem): boolean {
    return item.quantityInStock <= item.reorderLevel;
  }

  openCreateModal(): void {
    this.dialogs
      .open(InventoryItemDialogComponent, { item: null, suppliers: this.suppliers() })
      .closed.subscribe((value) => {
        const item = value as MenuItem | undefined;
        if (item) this.items.update((list) => [...list, item]);
      });
  }

  openEditModal(item: MenuItem): void {
    this.dialogs
      .open(InventoryItemDialogComponent, { item, suppliers: this.suppliers() })
      .closed.subscribe((value) => {
        const updated = value as MenuItem | undefined;
        if (updated) this.items.update((list) => list.map((i) => (i.id === item.id ? updated : i)));
      });
  }

  openRestockModal(item: MenuItem): void {
    this.dialogs.open(InventoryRestockDialogComponent, { item }).closed.subscribe((value) => {
      const updated = value as MenuItem | undefined;
      if (updated) this.items.update((list) => list.map((i) => (i.id === item.id ? updated : i)));
    });
  }

  viewMovements(item: MenuItem): void {
    this.dialogs.open(InventoryMovementsDialogComponent, { item });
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
        this.api
          .removeById(item.id)
          .pipe(finalize(() => this.deletingIds.update((ids) => withoutId(ids, item.id))))
          .subscribe({
            next: () => this.items.update((list) => list.filter((i) => i.id !== item.id)),
            error: (err) =>
              this.toasts.toast(showApiErrorToast(err, 'Could not delete item'), { warn: true }),
          });
      });
  }

  toggleUntracked(): void {
    this.showUntracked.update((value) => !value);
    if (this.showUntracked() && this.untracked().length === 0) this.loadUntrackedItems();
  }

  loadUntrackedItems(): void {
    this.api.getUntrackedItems().subscribe({
      next: (rows) => this.untracked.set(rows ?? []),
      error: (err: unknown) => {
        this.untracked.set([]);
        this.toasts.toast(showApiErrorToast(err, 'Could not load untracked items'), {
          warn: true,
        });
      },
    });
  }

  startTracking(item: MenuItem): void {
    void this.dialogs
      .confirm({
        title: 'Start tracking?',
        message: `Track stock for ${item.name}?`,
        confirmLabel: 'Continue',
      })
      .then((confirmed) => {
        if (!confirmed) return;
        this.dialogs.open(InventoryTrackingDialogComponent, { item }).closed.subscribe((value) => {
          const updated = value as MenuItem | undefined;
          if (updated) {
            this.untracked.update((list) => list.filter((i) => i.id !== item.id));
            this.items.update((list) => [...list, updated]);
          }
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
