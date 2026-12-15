import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Bill, MenuItem, Tab } from '@ombria/shared';
import { itemTotalKobo, isCharged } from '../../core/bill-estimate';
import { CurrencyContextService } from '../../core/currency-context.service';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { MoneyComponent } from '../../ui/money.component';
import { printReceipt } from './bill-print';

export interface BillReceiptDialogData {
  readonly bill: Bill;
  readonly tab: Tab;
  readonly source: 'receipt' | 'generated' | 'computed';
  readonly waiterName: string;
  readonly menuItems: MenuItem[];
  readonly tableNumber?: string;
}

interface ReceiptItem {
  readonly name: string;
  readonly qty: number;
  readonly priceKobo: number;
}

@Component({
  selector: 'app-bill-receipt-dialog',
  imports: [MoneyComponent, UiButtonComponent, UiDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="title">
      <div class="brc">
        <p class="brc__id">
          <strong>Bill number:</strong>
          <code>{{ truncatedId }}</code>
          <app-ui-button
            variant="ghost"
            size="sm"
            aria-label="Copy bill number"
            title="Copy bill number"
            [loading]="copying()"
            (click)="copyId()"
          >
            {{ copied() ? 'Copied' : 'Copy' }}
          </app-ui-button>
        </p>
        <p><strong>Table:</strong> {{ placeText }}</p>
        <p><strong>Status:</strong> {{ statusText }}</p>
        <p><strong>Type:</strong> {{ sourceText }}</p>

        @if (allItems().length) {
          <div class="brc__items">
            <strong>Items ({{ allItems().length }}):</strong>
            @for (item of visibleItems(); track $index) {
              <div class="brc__item">
                <span>{{ item.name }} x{{ item.qty }}</span>
                <span class="num"><app-money [kobo]="item.priceKobo" /></span>
              </div>
            }
            @if (moreCount() > 0) {
              <p class="brc__more">+{{ moreCount() }} more</p>
            }
          </div>
        }

        <div class="brc__totals">
          <div>
            <span>Subtotal</span><span class="num"><app-money [kobo]="bill.subtotalKobo" /></span>
          </div>
          <div>
            <span>Service charge</span>
            <span class="num"><app-money [kobo]="bill.serviceChargeKobo || 0" /></span>
          </div>
          <div>
            <span>VAT</span>
            <span class="num"><app-money [kobo]="bill.taxKobo || 0" /></span>
          </div>
          @if (bill.deliveryFeeKobo) {
            <div>
              <span>Delivery</span>
              <span class="num"><app-money [kobo]="bill.deliveryFeeKobo" /></span>
            </div>
          }
          @if (bill.discountKobo) {
            <div class="brc__discount">
              <span>Discount</span>
              <span class="num">-<app-money [kobo]="bill.discountKobo" /></span>
            </div>
          }
          <div class="brc__total">
            <span>Total</span>
            <span class="num"><app-money [kobo]="bill.totalKobo" /></span>
          </div>
        </div>

        <p><strong>Served by:</strong> {{ waiterName }}</p>
        <p class="brc__powered">Powered by ServeIQ Inc</p>
      </div>
      <div dialog-actions class="brc__actions">
        <app-ui-button variant="secondary" (click)="shareOnWhatsApp()"
          >Share on WhatsApp</app-ui-button
        >
        <app-ui-button variant="secondary" (click)="close()">Close</app-ui-button>
        <app-ui-button (click)="print()">Print</app-ui-button>
      </div>
    </app-ui-dialog>
  `,
  styles: `
    .brc {
      display: grid;
      gap: 10px;
      min-width: min(440px, 84vw);
      padding: var(--gap);
      border: 1px solid var(--line);
      border-radius: var(--r-lg);
      background: var(--well);
      font-size: var(--fs-sm);
      text-align: left;
    }
    .brc p {
      margin: 0;
    }
    .brc__id {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }
    .brc__id code {
      padding: 2px 8px;
      border-radius: var(--r-sm);
      background: var(--card);
      font-size: var(--fs-xs);
      color: var(--muted);
    }
    .brc__items {
      display: grid;
      gap: 4px;
      margin: var(--gap) 0;
    }
    .brc__item {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 8px 10px;
      border-radius: var(--r-sm);
      background: var(--card);
      color: var(--ink-2);
    }
    .brc__more {
      text-align: center;
      color: var(--muted);
      font-size: var(--fs-xs);
    }
    .brc__totals {
      display: grid;
      gap: 6px;
      margin: var(--gap) 0;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
    .brc__totals > div {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 4px 0;
    }
    .brc__discount .num {
      color: var(--warn);
    }
    .brc__total {
      margin-top: 6px;
      padding: 10px 12px;
      border-radius: var(--r-sm);
      background: var(--accent-soft);
      font-size: var(--fs-lg);
      font-weight: 700;
      color: var(--accent-text);
    }
    .brc__powered {
      text-align: center;
      color: var(--muted);
      font-size: var(--fs-xs);
    }
    .brc__actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      flex-wrap: wrap;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
    .brc__actions app-ui-button {
      min-height: 38px;
    }
  `,
})
export class BillReceiptDialogComponent {
  private readonly ref = inject(DialogRef);
  private readonly currency = inject(CurrencyContextService);
  readonly data = inject<BillReceiptDialogData>(DIALOG_DATA);

  readonly bill = this.data.bill;
  readonly tab = this.data.tab;
  readonly waiterName = this.data.waiterName;
  readonly title = this.data.source === 'computed' ? 'Estimated Bill' : 'Bill Summary';
  readonly sourceText =
    this.data.source === 'computed'
      ? 'Estimate (no bill made yet)'
      : this.bill.paidAt
        ? 'Receipt'
        : 'Bill';
  readonly statusText = this.bill.paidAt
    ? 'Paid on ' + new Date(String(this.bill.paidAt)).toLocaleDateString()
    : 'Not paid yet';
  readonly placeText =
    this.tab.tabType === 'takeaway' ? 'Takeaway' : this.data.tableNumber || 'Not set';
  readonly fullBillId = this.bill.id || this.tab.id;
  readonly truncatedId =
    this.fullBillId.length > 13
      ? this.fullBillId.slice(0, 8) + '...' + this.fullBillId.slice(-4)
      : this.fullBillId;

  readonly copied = signal(false);
  readonly copying = signal(false);

  private readonly allItems = computed<ReceiptItem[]>(() =>
    (this.bill.orderItems || []).filter(isCharged).map((item) => ({
      name: this.getItemName(item),
      qty: item.quantity || 1,
      priceKobo: itemTotalKobo(item),
    })),
  );
  readonly visibleItems = computed(() => this.allItems().slice(0, 5));
  readonly moreCount = computed(() => Math.max(0, this.allItems().length - 5));

  close(): void {
    this.ref.close();
  }

  async copyId(): Promise<void> {
    if (this.copying()) return;
    this.copying.set(true);
    try {
      await navigator.clipboard.writeText(this.fullBillId);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 1500);
    } catch {
      this.copied.set(false);
    } finally {
      this.copying.set(false);
    }
  }

  print(): void {
    printReceipt(this.title, this.receiptLines());
  }

  shareOnWhatsApp(): void {
    const text = this.receiptLines('*').join('\n');
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  }

  /** `mark` wraps headings; WhatsApp shows text between asterisks in bold. */
  private receiptLines(mark = ''): string[] {
    const money = (kobo: number | undefined) => this.currency.formatKobo(Number(kobo) || 0);
    return [
      `${mark}${this.bill.paidAt ? 'Receipt' : this.title}${mark}`,
      `Table: ${this.placeText}`,
      `Status: ${this.statusText}`,
      '',
      `${mark}Items:${mark}`,
      ...this.allItems().map((item) => `${item.name} x${item.qty} — ${money(item.priceKobo)}`),
      '',
      `Subtotal: ${money(this.bill.subtotalKobo)}`,
      `Service charge: ${money(this.bill.serviceChargeKobo)}`,
      `VAT: ${money(this.bill.taxKobo)}`,
      ...(this.bill.deliveryFeeKobo ? [`Delivery: ${money(this.bill.deliveryFeeKobo)}`] : []),
      ...(this.bill.discountKobo ? [`Discount: -${money(this.bill.discountKobo)}`] : []),
      `${mark}Total: ${money(this.bill.totalKobo)}${mark}`,
      '',
      `Served by: ${this.waiterName}`,
      'Powered by ServeIQ Inc',
    ];
  }

  private getItemName(item: any): string {
    const name = item.menuItemName || item.menu_item_name || '';
    if (name) return name;
    const id = item.menuItemId ?? item.menu_item_id ?? '';
    if (!id) return 'Item';
    const found = this.data.menuItems.find((m) => m.id === id);
    return found?.name || 'Item';
  }
}
