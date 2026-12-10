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
  showApiErrorToast,
} from '@ombria/shared';
import {
  Observable,
  catchError,
  concatMap,
  finalize,
  from,
  map,
  mergeMap,
  of,
  tap,
  toArray,
} from 'rxjs';
import { BranchContextService } from '../../../core/branch-context.service';
import { downloadCsv } from '../../../core/csv-export';
import { ToastService } from '../../../core/toast.service';
import { UiBadgeComponent } from '../../../ui/badge.component';
import { UiButtonComponent } from '../../../ui/button.component';
import { UiFileUploadComponent } from '../../../ui/file-upload.component';
import { MoneyComponent } from '../../../ui/money.component';
import {
  BulkField,
  BulkRowDraft,
  COLUMNS,
  MAX_ROWS,
  RowCheck,
  checkRow,
  emptyDraft,
  parseMenuCsv,
  templateCsv,
} from './menu-csv';

type RowStatus = 'idle' | 'saving' | 'done' | 'failed';

interface BulkRow {
  readonly id: number;
  readonly draft: BulkRowDraft;
  readonly include: boolean;
  readonly status: RowStatus;
  /** Backend message for a failed row. */
  readonly message: string;
}

interface RowView extends BulkRow {
  readonly check: RowCheck;
  /** Set when the name already exists on the menu or earlier in the file. */
  readonly duplicate: string;
}

/** Items created at the same time; keeps the backend and slow connections comfortable. */
const CONCURRENCY = 3;
const MAX_FILE_BYTES = 1024 * 1024;

@Component({
  selector: 'app-menu-bulk-add',
  imports: [MoneyComponent, UiBadgeComponent, UiButtonComponent, UiFileUploadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Bulk Add Menu Items</h1>
        <p>Add many items at once from a CSV file. Check every row before anything is saved.</p>
      </div>
      <div class="phead__actions">
        <app-ui-button variant="secondary" (click)="goToMenu()">Back to Menu</app-ui-button>
      </div>
    </div>

    <section class="card bulk-start">
      <ol class="bulk-steps">
        <li>
          <strong>Download the template</strong> and fill it in with Excel or Google Sheets.
          Required: name, category, price and unit. Prices are in naira, e.g. 3500.
        </li>
        <li><strong>Save it as CSV</strong> (File → Save as / Download → .csv).</li>
        <li><strong>Upload it below</strong>, fix anything marked in red, then add the items.</li>
      </ol>
      <div class="bulk-start__actions">
        <app-ui-button variant="secondary" (click)="downloadTemplate()"
          >Download Template</app-ui-button
        >
        <app-ui-file-upload
          accept=".csv,text/csv"
          hint="or drop the CSV file here"
          [disabled]="running()"
          [error]="fileError()"
          (filesChange)="onFiles($event)"
        />
      </div>
      <details class="bulk-guide">
        <summary>Column guide</summary>
        <dl>
          <dt>name, category, price, unit</dt>
          <dd>Required. New categories and units are created for you.</dd>
          <dt>prep_type</dt>
          <dd>
            "cook" (goes to the kitchen) or "instant" (served straight away, e.g. drinks). Blank
            means cook.
          </dd>
          <dt>cost_price</dt>
          <dd>What one unit costs you, in naira. Needed to see profit per dish.</dd>
          <dt>track_stock, quantity_in_stock, reorder_level</dt>
          <dd>Fill these to track stock. Giving a quantity turns tracking on.</dd>
          <dt>barcode</dt>
          <dd>Optional.</dd>
        </dl>
        <p class="muted">Up to {{ maxRows }} items per file.</p>
      </details>
    </section>

    @for (problem of fileProblems(); track problem) {
      <p class="bulk-notice" role="alert">{{ problem }}</p>
    }

    @if (rows().length) {
      <section class="card">
        <header class="section-head bulk-head">
          <div class="bulk-counts" aria-live="polite">
            <app-ui-badge tone="good">{{ counts().ready }} ready</app-ui-badge>
            @if (counts().invalid) {
              <app-ui-badge tone="bad">{{ counts().invalid }} to fix</app-ui-badge>
            }
            @if (counts().skipped) {
              <app-ui-badge tone="neutral">{{ counts().skipped }} skipped</app-ui-badge>
            }
            @if (counts().done) {
              <app-ui-badge tone="good">{{ counts().done }} added</app-ui-badge>
            }
            @if (counts().failed) {
              <app-ui-badge tone="bad">{{ counts().failed }} failed</app-ui-badge>
            }
          </div>
          <div class="row-actions">
            <app-ui-button variant="secondary" [disabled]="running()" (click)="addEmptyRow()"
              >Add Row</app-ui-button
            >
            <app-ui-button variant="secondary" [disabled]="running()" (click)="clear()"
              >Clear</app-ui-button
            >
            @if (counts().failed) {
              <app-ui-button
                variant="secondary"
                [disabled]="running()"
                [loading]="running()"
                (click)="retryFailed()"
                >Retry Failed</app-ui-button
              >
            }
            <app-ui-button
              [disabled]="running() || counts().ready === 0"
              [loading]="running()"
              (click)="addItems()"
            >
              {{ running() ? 'Adding…' : 'Add ' + counts().ready + ' Items' }}
            </app-ui-button>
          </div>
        </header>

        @if (runMessage()) {
          <p class="bulk-run" role="status">{{ runMessage() }}</p>
        }

        <div class="table-wrap">
          <table class="table bulk-table">
            <thead>
              <tr>
                <th scope="col"><span class="sr">Include</span></th>
                <th scope="col">Line</th>
                @for (col of columns; track col.field) {
                  <th scope="col">{{ col.label }}</th>
                }
                <th scope="col">Status</th>
                <th scope="col"><span class="sr">Remove</span></th>
              </tr>
            </thead>
            <tbody>
              @for (row of view(); track row.id) {
                <tr [class.bulk-row--bad]="row.include && row.check.errors.length">
                  <td>
                    <input
                      type="checkbox"
                      [checked]="row.include"
                      [disabled]="locked(row)"
                      [attr.aria-label]="'Include line ' + row.draft.line"
                      (change)="setInclude(row.id, $any($event.target).checked)"
                    />
                  </td>
                  <td class="num muted">{{ row.draft.line }}</td>
                  @for (col of columns; track col.field) {
                    <td>
                      <input
                        class="bulk-input"
                        [class.bulk-input--wide]="col.field === 'name'"
                        [value]="row.draft[col.field]"
                        [disabled]="locked(row)"
                        [attr.aria-label]="col.label + ', line ' + row.draft.line"
                        (change)="edit(row.id, col.field, $any($event.target).value)"
                      />
                    </td>
                  }
                  <td class="bulk-status">
                    @switch (row.status) {
                      @case ('done') {
                        <app-ui-badge tone="good">Added</app-ui-badge>
                      }
                      @case ('saving') {
                        <app-ui-badge tone="info">Saving…</app-ui-badge>
                      }
                      @case ('failed') {
                        <app-ui-badge tone="bad">Failed</app-ui-badge>
                        <span class="bulk-msg">{{ row.message }}</span>
                      }
                      @default {
                        @if (!row.include) {
                          <app-ui-badge tone="neutral">Skipped</app-ui-badge>
                          @if (row.duplicate) {
                            <span class="bulk-msg muted">{{ row.duplicate }}</span>
                          }
                        } @else if (row.check.errors.length) {
                          <app-ui-badge tone="bad">Fix</app-ui-badge>
                          <span class="bulk-msg">{{ row.check.errors.join(' ') }}</span>
                        } @else {
                          <app-ui-badge [tone]="row.duplicate ? 'warn' : 'good'"
                            >Ready</app-ui-badge
                          >
                          @if (row.check.value; as v) {
                            <span class="bulk-msg muted"><app-money [kobo]="v.priceKobo" /></span>
                          }
                          @if (row.duplicate) {
                            <span class="bulk-msg muted">{{ row.duplicate }}</span>
                          }
                        }
                      }
                    }
                  </td>
                  <td>
                    <app-ui-button
                      variant="ghost"
                      size="sm"
                      [disabled]="locked(row)"
                      [attr.aria-label]="'Remove line ' + row.draft.line"
                      (click)="remove(row.id)"
                      >Remove</app-ui-button
                    >
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        @if (counts().done && !running()) {
          <footer class="bulk-foot">
            <app-ui-button (click)="goToMenu()">Go to Menu</app-ui-button>
          </footer>
        }
      </section>
    }
  `,
  styles: `
    .bulk-start {
      display: grid;
      gap: var(--gap);
      margin-bottom: var(--gap);
    }
    .bulk-steps {
      margin: 0;
      padding-left: 1.2em;
      display: grid;
      gap: 6px;
      font-size: var(--fs-md);
    }
    .bulk-start__actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--gap);
    }
    .bulk-guide summary {
      cursor: pointer;
      font-weight: 600;
    }
    .bulk-guide dl {
      display: grid;
      grid-template-columns: max-content 1fr;
      gap: 6px 16px;
      font-size: var(--fs-sm);
    }
    .bulk-guide dt {
      font-weight: 600;
    }
    .bulk-guide dd {
      margin: 0;
    }
    .bulk-notice {
      margin: 0 0 var(--gap);
      padding: 10px 14px;
      border-radius: var(--r-md);
      background: var(--bad-soft);
      color: var(--bad);
      font-weight: 600;
    }
    .bulk-head {
      flex-wrap: wrap;
      gap: var(--gap);
    }
    .bulk-counts {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .bulk-run {
      margin: 0 0 var(--gap);
      font-weight: 600;
    }
    .bulk-table td {
      vertical-align: top;
    }
    .bulk-input {
      width: 100%;
      min-width: 80px;
      padding: 6px 8px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: transparent;
      color: inherit;
      font: inherit;
      font-size: var(--fs-sm);
    }
    .bulk-input--wide {
      min-width: 160px;
    }
    .bulk-input:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 1px;
    }
    .bulk-row--bad .bulk-input {
      border-color: var(--bad);
    }
    .bulk-status {
      min-width: 160px;
    }
    .bulk-msg {
      display: block;
      margin-top: 4px;
      font-size: var(--fs-sm);
      color: var(--bad);
    }
    .bulk-msg.muted {
      color: var(--muted);
    }
    .bulk-foot {
      display: flex;
      justify-content: flex-end;
      margin-top: var(--gap);
    }
  `,
})
export class MenuBulkAddComponent implements OnInit {
  private readonly menuApi = inject(MenuApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly branchContext = inject(BranchContextService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);

  readonly maxRows = MAX_ROWS;
  readonly columns: readonly { field: BulkField; label: string }[] = COLUMNS.map((c) => ({
    field: c.field,
    label: COLUMN_LABELS[c.field] + (c.required ? ' *' : ''),
  }));

  readonly rows = signal<readonly BulkRow[]>([]);
  readonly fileProblems = signal<readonly string[]>([]);
  readonly fileError = signal('');
  readonly running = signal(false);
  readonly runMessage = signal('');

  /** Names already on the menu (lower case), and the category/unit names that exist. */
  private readonly existingNames = signal<ReadonlySet<string>>(new Set());
  private readonly existingCategories = signal<readonly string[]>([]);
  private readonly existingUnits = signal<readonly string[]>([]);
  private nextId = 1;

  readonly view = computed<readonly RowView[]>(() => {
    const existing = this.existingNames();
    const seen = new Set<string>();
    return this.rows().map((row) => {
      const key = row.draft.name.trim().toLowerCase();
      let duplicate = '';
      if (key && existing.has(key) && row.status !== 'done') duplicate = 'Already on the menu.';
      else if (key && seen.has(key) && row.include) duplicate = 'Same name earlier in the file.';
      if (key && row.include) seen.add(key);
      return { ...row, check: checkRow(row.draft), duplicate };
    });
  });

  readonly counts = computed(() => {
    const c = { ready: 0, invalid: 0, skipped: 0, done: 0, failed: 0 };
    for (const row of this.view()) {
      if (row.status === 'done') c.done++;
      else if (row.status === 'failed') c.failed++;
      else if (!row.include) c.skipped++;
      else if (row.check.errors.length) c.invalid++;
      else c.ready++;
    }
    return c;
  });

  ngOnInit(): void {
    this.menuApi.getAllItems().subscribe({
      next: (items) =>
        this.existingNames.set(new Set((items ?? []).map((i) => i.name.trim().toLowerCase()))),
      error: (err: unknown) =>
        this.toasts.toast(
          showApiErrorToast(err, 'Could not load the current menu, so duplicates are not checked'),
          { warn: true },
        ),
    });
    this.menuApi.getCategories().subscribe({
      next: (rows) => this.existingCategories.set((rows ?? []).map((c) => c.name)),
      error: (err: unknown) =>
        this.toasts.toast(showApiErrorToast(err, 'Could not load categories'), { warn: true }),
    });
    this.menuApi.getUnits().subscribe({
      next: (rows) => this.existingUnits.set((rows ?? []).map((u) => u.name)),
      error: (err: unknown) =>
        this.toasts.toast(showApiErrorToast(err, 'Could not load units'), { warn: true }),
    });
  }

  downloadTemplate(): void {
    downloadCsv('serveiq-menu-template.csv', templateCsv());
  }

  onFiles(files: readonly File[]): void {
    const file = files[0];
    if (!file || this.running()) return;
    this.fileError.set('');
    if (!/\.csv$/i.test(file.name)) {
      this.fileError.set('Choose a .csv file. In Excel or Google Sheets, save or download as CSV.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      this.fileError.set('The file is larger than 1 MB. Split it into smaller files.');
      return;
    }
    void file.text().then(
      (text) => this.load(text),
      () => this.fileError.set('The file could not be read. Save it again as CSV and retry.'),
    );
  }

  /** Replaces the table with the rows from a CSV text. */
  load(text: string): void {
    const parsed = parseMenuCsv(text);
    this.fileProblems.set(parsed.problems);
    this.runMessage.set('');
    const existing = this.existingNames();
    this.rows.set(
      parsed.rows.map((draft) => ({
        id: this.nextId++,
        draft,
        // Items already on the menu are skipped unless the owner ticks them back in.
        include: !existing.has(draft.name.trim().toLowerCase()),
        status: 'idle',
        message: '',
      })),
    );
  }

  addEmptyRow(): void {
    const last = this.rows().reduce((max, r) => Math.max(max, r.draft.line), 1);
    this.rows.update((rows) => [
      ...rows,
      {
        id: this.nextId++,
        draft: emptyDraft(last + 1),
        include: true,
        status: 'idle',
        message: '',
      },
    ]);
  }

  clear(): void {
    this.rows.set([]);
    this.fileProblems.set([]);
    this.runMessage.set('');
  }

  edit(id: number, field: BulkField, value: string): void {
    this.patchRow(id, (row) => ({
      ...row,
      draft: { ...row.draft, [field]: value },
      status: row.status === 'failed' ? 'idle' : row.status,
      message: row.status === 'failed' ? '' : row.message,
    }));
  }

  setInclude(id: number, include: boolean): void {
    this.patchRow(id, (row) => ({ ...row, include }));
  }

  remove(id: number): void {
    this.rows.update((rows) => rows.filter((r) => r.id !== id));
  }

  locked(row: BulkRow): boolean {
    return this.running() || row.status === 'done' || row.status === 'saving';
  }

  addItems(): void {
    const ids = this.view()
      .filter((r) => r.status === 'idle' && r.include && r.check.value)
      .map((r) => r.id);
    this.run(ids);
  }

  retryFailed(): void {
    const ids = this.view()
      .filter((r) => r.status === 'failed' && r.include && r.check.value)
      .map((r) => r.id);
    this.run(ids);
  }

  goToMenu(): void {
    void this.router.navigateByUrl('/menu');
  }

  private run(ids: readonly number[]): void {
    if (this.running() || ids.length === 0) return;
    this.running.set(true);
    this.runMessage.set('');
    const wanted = new Set(ids);
    const targets = this.view().filter((r) => wanted.has(r.id) && r.check.value);

    this.resolveBranchId()
      .pipe(
        concatMap((branchId) => {
          if (!branchId) {
            throw new Error('No branch found. Choose a branch in the header and try again.');
          }
          return this.ensureCategoriesAndUnits(targets).pipe(map(() => branchId));
        }),
        concatMap((branchId) =>
          from(targets).pipe(
            mergeMap((row) => this.createOne(row, branchId), CONCURRENCY),
            toArray(),
          ),
        ),
        finalize(() => this.running.set(false)),
      )
      .subscribe({
        next: (results) => {
          const added = results.filter(Boolean).length;
          const failed = results.length - added;
          this.runMessage.set(
            failed
              ? `Added ${added} of ${results.length} items. ${failed} failed; see the reason on ` +
                  'each row, fix it if needed, then use Retry Failed.'
              : `Added ${added} item${added === 1 ? '' : 's'} to the menu.`,
          );
          if (added) this.rememberAdded();
        },
        error: (err: unknown) => {
          const message = showApiErrorToast(err, 'Could not start adding items.');
          this.runMessage.set(`Nothing was added. ${message}`);
          this.toasts.toast(message, { warn: true });
        },
      });
  }

  /** Creates one item; never errors, so one failure doesn't stop the others. */
  private createOne(row: RowView, branchId: string): Observable<boolean> {
    const value = row.check.value!;
    const payload: CreateMenuItemRequest = {
      branchId,
      name: value.name,
      category: this.canonical(value.category, this.existingCategories()),
      priceKobo: value.priceKobo,
      unit: this.canonical(value.unit, this.existingUnits()),
      prepType: value.prepType,
      ...(value.costPriceKobo !== undefined && { costPriceKobo: value.costPriceKobo }),
      ...(value.trackStock !== undefined && { trackStock: value.trackStock }),
      ...(value.quantityInStock !== undefined && { quantityInStock: value.quantityInStock }),
      ...(value.reorderLevel !== undefined && { reorderLevel: value.reorderLevel }),
      ...(value.barcode !== undefined && { barcode: value.barcode }),
    };
    this.patchRow(row.id, (r) => ({ ...r, status: 'saving', message: '' }));
    return this.menuApi.createItem(payload).pipe(
      map(() => {
        this.patchRow(row.id, (r) => ({ ...r, status: 'done', message: '' }));
        return true;
      }),
      catchError((err: unknown) => {
        const message = showApiErrorToast(err, 'Could not add this item.');
        this.patchRow(row.id, (r) => ({ ...r, status: 'failed', message }));
        return of(false);
      }),
    );
  }

  /** Creates each new category and unit once, before the items that use them. */
  private ensureCategoriesAndUnits(rows: readonly RowView[]): Observable<unknown> {
    const newCategories = missing(
      rows.map((r) => r.check.value!.category),
      this.existingCategories(),
    );
    const newUnits = missing(
      rows.map((r) => r.check.value!.unit),
      this.existingUnits(),
    );
    const calls: Observable<unknown>[] = [
      ...newCategories.map((name) =>
        this.menuApi
          .createCategory(name)
          .pipe(tap(() => this.existingCategories.update((list) => [...list, name]))),
      ),
      ...newUnits.map((name) =>
        this.menuApi
          .createUnit(name)
          .pipe(tap(() => this.existingUnits.update((list) => [...list, name]))),
      ),
    ];
    return calls.length
      ? from(calls).pipe(
          concatMap((call) => call),
          toArray(),
        )
      : of([]);
  }

  private resolveBranchId(): Observable<string> {
    const active = this.branchContext.activeBranchId();
    if (active) return of(active);
    return this.branchesApi.list().pipe(map((branches) => branches[0]?.id ?? ''));
  }

  /** Uses the existing spelling of a category or unit when only the case differs. */
  private canonical(name: string, existing: readonly string[]): string {
    return existing.find((e) => e.toLowerCase() === name.toLowerCase()) ?? name;
  }

  /** Added items count as "on the menu" for duplicate checks on later rows. */
  private rememberAdded(): void {
    const added = this.rows()
      .filter((r) => r.status === 'done')
      .map((r) => r.draft.name.trim().toLowerCase());
    this.existingNames.update((set) => new Set([...set, ...added]));
  }

  private patchRow(id: number, change: (row: BulkRow) => BulkRow): void {
    this.rows.update((rows) => rows.map((r) => (r.id === id ? change(r) : r)));
  }
}

const COLUMN_LABELS: Record<BulkField, string> = {
  name: 'Name',
  category: 'Category',
  price: 'Price (₦)',
  unit: 'Unit',
  prepType: 'Prep',
  costPrice: 'Cost (₦)',
  trackStock: 'Track stock',
  quantityInStock: 'Stock',
  reorderLevel: 'Reorder at',
  barcode: 'Barcode',
};

/** Names (deduplicated, case-insensitive) that are not in the existing list. */
function missing(names: readonly string[], existing: readonly string[]): string[] {
  const known = new Set(existing.map((e) => e.toLowerCase()));
  const result: string[] = [];
  for (const name of names) {
    const key = name.toLowerCase();
    if (!known.has(key)) {
      known.add(key);
      result.push(name);
    }
  }
  return result;
}
