import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BranchesApiService, BusinessApiService, Table, showApiErrorToast } from '@ombria/shared';
import { Observable, catchError, concatMap, from, map, of, switchMap } from 'rxjs';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';

export interface TableQrDialogData {
  readonly tables: readonly Table[];
}

export interface TableQr {
  readonly table: Table;
  /** PNG as a data URL, or '' when the code could not be made. */
  readonly image: string;
}

/** The sheet to print: one card per table, to be cut out and put on the tables. */
export function qrPrintSheet(codes: readonly TableQr[], businessName: string): string {
  const escape = (text: string): string =>
    text.replace(
      /[&<>"']/g,
      (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!,
    );
  const cards = codes
    .filter((code) => code.image)
    .map(
      (code) => `<section>
        ${businessName ? `<p>${escape(businessName)}</p>` : ''}
        <img src="${code.image}" alt="">
        <h1>Table ${escape(String(code.table.tableNumber))}</h1>
        <p>Scan to see the menu</p>
      </section>`,
    )
    .join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Table QR codes</title>
    <style>
      @page { margin: 12mm; }
      body { margin: 0; font-family: system-ui, sans-serif; text-align: center;
             display: grid; grid-template-columns: 1fr 1fr; gap: 8mm; }
      section { break-inside: avoid; border: 1px dashed; padding: 6mm; }
      img { width: 60mm; height: 60mm; }
      h1 { margin: 2mm 0; font-size: 20pt; }
      p { margin: 0; font-size: 12pt; }
    </style></head><body>${cards}</body></html>`;
}

@Component({
  selector: 'app-table-qr-dialog',
  imports: [UiButtonComponent, UiDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="title">
      <p class="muted tqr-intro">
        Put each code on its own table. Guests who scan it see the menu and can call a waiter to that
        table.
      </p>
      @if (error()) {
        <p class="tqr-error" role="alert">{{ error() }}</p>
      }
      <div class="tqr-list" [class.tqr-list--one]="data.tables.length === 1">
        @for (code of codes(); track code.table.id) {
          <figure class="tqr">
            @if (code.image) {
              <img [src]="code.image" [alt]="'QR code for table ' + code.table.tableNumber" />
            } @else {
              <span class="muted">Not available</span>
            }
            <figcaption>Table {{ code.table.tableNumber }}</figcaption>
            @if (code.image) {
              <a [href]="code.image" [download]="'table-' + code.table.tableNumber + '-qr.png'"
                >Download</a
              >
            }
          </figure>
        }
      </div>
      @if (loading()) {
        <p class="muted" role="status">
          Making codes: {{ codes().length }} of {{ data.tables.length }}
        </p>
      }
      <div dialog-actions class="tqr-actions">
        <app-ui-button variant="secondary" (click)="close()">Close</app-ui-button>
        <app-ui-button [disabled]="loading() || !ready()" (click)="print()">Print</app-ui-button>
      </div>
    </app-ui-dialog>
  `,
  styles: `
    .tqr-intro {
      margin: 0 0 12px;
      font-size: var(--fs-sm);
    }
    .tqr-error {
      color: var(--bad);
      font-size: var(--fs-sm);
    }
    .tqr-list {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
      gap: 12px;
      width: min(560px, 84vw);
      max-height: 56vh;
      overflow-y: auto;
    }
    .tqr-list--one {
      grid-template-columns: minmax(0, 240px);
      justify-content: center;
    }
    .tqr {
      display: grid;
      gap: 6px;
      justify-items: center;
      margin: 0;
      padding: 10px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      font-size: var(--fs-sm);
    }
    .tqr img {
      width: 100%;
      height: auto;
    }
    .tqr figcaption {
      font-weight: 600;
      color: var(--ink);
    }
    .tqr a {
      color: var(--accent);
    }
    .tqr-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
  `,
})
export class TableQrDialogComponent implements OnInit {
  readonly data = inject<TableQrDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef);
  private readonly api = inject(BranchesApiService);
  private readonly businessApi = inject(BusinessApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly title =
    this.data.tables.length === 1
      ? `Table ${this.data.tables[0].tableNumber} QR Code`
      : 'Table QR Codes';
  readonly codes = signal<readonly TableQr[]>([]);
  readonly error = signal('');
  readonly loading = signal(true);
  /** Printed above each code. Left off when it can't be loaded. */
  private readonly businessName = signal('');
  readonly ready = computed(() => this.codes().some((code) => code.image));

  ngOnInit(): void {
    this.businessApi
      .getBusiness()
      .pipe(
        catchError(() => of(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((business) => this.businessName.set(business?.name ?? ''));
    // One at a time, so a large floor does not trip the request limit.
    from(this.data.tables)
      .pipe(
        concatMap((table) => this.load(table)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (code) => this.codes.update((list) => [...list, code]),
        complete: () => this.loading.set(false),
      });
  }

  private load(table: Table): Observable<TableQr> {
    return this.api.generateTableQrCode(table.branchId, table.id).pipe(
      switchMap(toDataUrl),
      map((image) => ({ table, image })),
      catchError((err: unknown) => {
        this.error.set(showApiErrorToast(err, 'Some QR codes could not be made. Try again.'));
        return of({ table, image: '' });
      }),
    );
  }

  /** Prints from a hidden frame, so only the cards are on the page. */
  print(): void {
    const frame = document.createElement('iframe');
    frame.style.display = 'none';
    frame.srcdoc = qrPrintSheet(this.codes(), this.businessName());
    frame.onload = () => {
      const view = frame.contentWindow;
      if (!view) return;
      view.onafterprint = () => frame.remove();
      view.focus();
      view.print();
    };
    document.body.appendChild(frame);
  }

  close(): void {
    this.ref.close();
  }
}

function toDataUrl(blob: Blob): Observable<string> {
  return new Observable<string>((observer) => {
    const reader = new FileReader();
    reader.onload = () => {
      observer.next(String(reader.result ?? ''));
      observer.complete();
    };
    reader.onerror = () => observer.error(reader.error);
    reader.readAsDataURL(blob);
  });
}
