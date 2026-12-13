import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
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
  UploadApiService,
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
import { UiAlertComponent } from '../../../ui/alert.component';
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
  matchPhotos,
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
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

interface RowPhoto {
  readonly file: File;
  /** Object URL for the thumbnail; revoked when the photo is replaced or removed. */
  readonly preview: string;
}

/** A photo from a batch drop whose file name matched no dish. */
interface LoosePhoto extends RowPhoto {
  readonly key: number;
}

@Component({
  selector: 'app-menu-bulk-add',
  imports: [
    UiAlertComponent,
    MoneyComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiFileUploadComponent,
  ],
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
        <li><strong>Upload it below</strong> and fix anything marked in red.</li>
        <li>
          <strong>Optional: drop all your food photos at once.</strong> Name each photo after its
          dish (e.g. <em>jollof-rice.jpg</em> for Jollof Rice) and they are matched for you.
        </li>
        <li><strong>Add the items.</strong></li>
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
          <dt>image_url</dt>
          <dd>
            Optional link to a photo already online (https://…). You can also add a photo from your
            device on each row after uploading the file.
          </dd>
        </dl>
        <p class="muted">Up to {{ maxRows }} items per file.</p>
      </details>
    </section>

    @for (problem of fileProblems(); track problem) {
      <app-ui-alert class="bulk-alert" tone="bad">{{ problem }}</app-ui-alert>
    }

    @if (rows().length && !running()) {
      <section class="card bulk-photos">
        <header class="section-head">
          <div>
            <h2>Photos</h2>
            <p class="muted">
              Drop all the photos at once. Each one is matched to the dish with the same name.
            </p>
          </div>
        </header>
        <app-ui-file-upload
          accept="image/*"
          [multiple]="true"
          hint="or drop the photos here"
          (filesChange)="onPhotoBatch($event)"
        />
        @if (photoMessage()) {
          <p class="bulk-run" role="status">{{ photoMessage() }}</p>
        }
        @if (loosePhotos().length) {
          <p class="muted">These photos did not match a dish name. Choose the dish for each:</p>
          <ul class="bulk-loose">
            @for (photo of loosePhotos(); track photo.key) {
              <li>
                <img [src]="photo.preview" [alt]="photo.file.name" />
                <span class="bulk-loose__name">{{ photo.file.name }}</span>
                <select
                  [attr.aria-label]="'Dish for ' + photo.file.name"
                  (change)="assignLoose(photo.key, $any($event.target).value)"
                >
                  <option value="">Assign to dish…</option>
                  @for (row of rowsWithoutPhoto(); track row.id) {
                    <option [value]="row.id">
                      {{ row.draft.name || 'Line ' + row.draft.line }}
                    </option>
                  }
                </select>
                <button type="button" class="bulk-photo__remove" (click)="discardLoose(photo.key)">
                  Discard
                </button>
              </li>
            }
          </ul>
        }
      </section>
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
                <th scope="col">Photo</th>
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
                  <td class="bulk-photo">
                    @if (photoSrc(row); as src) {
                      <img
                        [src]="src"
                        [alt]="'Photo for ' + (row.draft.name || 'line ' + row.draft.line)"
                      />
                    }
                    @if (!locked(row)) {
                      <label class="bulk-photo__pick">
                        <input
                          type="file"
                          accept="image/*"
                          class="sr"
                          (change)="onPhoto(row.id, $event)"
                        />
                        {{ photoSrc(row) ? 'Change' : 'Add photo' }}
                      </label>
                      @if (photos().has(row.id)) {
                        <button
                          type="button"
                          class="bulk-photo__remove"
                          (click)="removePhoto(row.id)"
                        >
                          Remove photo
                        </button>
                      }
                    }
                  </td>
                  <td class="bulk-status">
                    @switch (row.status) {
                      @case ('done') {
                        <app-ui-badge tone="good">Added</app-ui-badge>
                        @if (row.message) {
                          <span class="bulk-msg">{{ row.message }}</span>
                        }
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
      padding-left: 1.3em;
      display: grid;
      gap: 6px;
      font-size: var(--fs-md);
      line-height: 1.5;
    }
    .bulk-steps li::marker {
      color: var(--accent-text);
      font-weight: 700;
    }
    .bulk-start__actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--gap);
    }
    .bulk-guide {
      padding: 12px 14px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--well);
    }
    .bulk-guide summary {
      cursor: pointer;
      color: var(--accent-text);
      font-weight: 700;
    }
    .bulk-guide dl {
      display: grid;
      grid-template-columns: max-content minmax(0, 1fr);
      gap: 6px 16px;
      margin: 10px 0 0;
      font-size: var(--fs-sm);
    }
    .bulk-guide dt {
      font-weight: 700;
      color: var(--ink);
    }
    .bulk-guide dd {
      margin: 0;
      color: var(--muted);
    }
    .bulk-alert {
      margin: 0 0 var(--gap);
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
      padding: 8px 12px;
      border-radius: var(--r-sm);
      background: var(--accent-soft);
      color: var(--ink);
      font-weight: 600;
    }
    .bulk-table thead th {
      position: sticky;
      top: 0;
      z-index: 1;
      background: var(--card);
      box-shadow: inset 0 -1px 0 var(--line);
    }
    .bulk-table td {
      vertical-align: top;
    }
    .bulk-table tbody tr:hover td {
      background: var(--card-2);
    }
    .bulk-row--bad .bulk-input {
      border-color: var(--bad);
      background: var(--bad-soft);
    }
    .bulk-input {
      width: 100%;
      min-width: 80px;
      padding: 6px 8px;
      border: 1px solid var(--line-2);
      border-radius: var(--r-sm);
      background: var(--sheet);
      color: var(--ink);
      font: inherit;
      font-size: var(--fs-sm);
    }
    .bulk-input--wide {
      min-width: 160px;
    }
    .bulk-input:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 1px;
      box-shadow: 0 0 0 3px var(--accent-soft);
    }
    .bulk-photos {
      display: grid;
      gap: 12px;
      margin-bottom: var(--gap);
    }
    .bulk-photos h2 {
      margin: 0;
      font-size: var(--fs-lg);
      letter-spacing: -0.01em;
    }
    .bulk-photos p {
      margin: 0;
    }
    .bulk-loose {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 8px;
    }
    .bulk-loose li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
      padding: 8px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--well);
    }
    .bulk-loose img {
      width: 44px;
      height: 44px;
      object-fit: cover;
      border-radius: var(--r-sm);
      border: 1px solid var(--line);
    }
    .bulk-loose__name {
      min-width: 140px;
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .bulk-loose select {
      padding: 6px 8px;
      border: 1px solid var(--line-2);
      border-radius: var(--r-sm);
      background: var(--sheet);
      color: var(--ink);
      font: inherit;
      font-size: var(--fs-sm);
    }
    .bulk-photo {
      min-width: 110px;
    }
    .bulk-photo img {
      display: block;
      width: 56px;
      height: 56px;
      object-fit: cover;
      border-radius: var(--r-sm);
      border: 1px solid var(--line);
      margin-bottom: 4px;
    }
    .bulk-photo__pick,
    .bulk-photo__remove {
      display: inline-block;
      cursor: pointer;
      font-size: var(--fs-sm);
      color: var(--accent-text);
      font-weight: 700;
      background: none;
      border: 0;
      padding: 0;
    }
    .bulk-photo__pick:hover {
      text-decoration: underline;
    }
    .bulk-photo__pick:focus-within {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }
    .bulk-photo__remove {
      display: block;
      margin-top: 2px;
      color: var(--muted);
    }
    .bulk-status {
      min-width: 160px;
    }
    .bulk-msg {
      display: block;
      margin-top: 4px;
      padding: 2px 8px;
      border-radius: var(--r-full);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
    }
    .bulk-msg.muted {
      background: var(--card-2);
      color: var(--muted);
    }
    .bulk-foot {
      display: flex;
      justify-content: flex-end;
      margin-top: var(--gap);
      padding-top: var(--gap);
      border-top: 1px solid var(--line);
    }
    @media (max-width: 640px) {
      .bulk-guide dl {
        grid-template-columns: 1fr;
        gap: 2px;
      }
      .bulk-guide dd {
        margin-bottom: 6px;
      }
      .bulk-photo,
      .bulk-status {
        min-width: 0;
      }
    }
  `,
})
export class MenuBulkAddComponent implements OnInit, OnDestroy {
  private readonly menuApi = inject(MenuApiService);
  private readonly uploads = inject(UploadApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly branchContext = inject(BranchContextService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);

  readonly maxRows = MAX_ROWS;
  /** Text columns; the image link is shown in the Photo column instead. */
  readonly columns: readonly { field: BulkField; label: string }[] = COLUMNS.filter(
    (c) => c.field !== 'imageUrl',
  ).map((c) => ({
    field: c.field,
    label: COLUMN_LABELS[c.field] + (c.required ? ' *' : ''),
  }));

  readonly rows = signal<readonly BulkRow[]>([]);
  readonly fileProblems = signal<readonly string[]>([]);
  readonly fileError = signal('');
  readonly running = signal(false);
  readonly runMessage = signal('');
  /** Photos picked from the device, by row id. They are uploaded when the row is added. */
  readonly photos = signal<ReadonlyMap<number, RowPhoto>>(new Map());
  /** Batch photos that matched no dish, waiting to be assigned or discarded. */
  readonly loosePhotos = signal<readonly LoosePhoto[]>([]);
  readonly photoMessage = signal('');
  private nextPhotoKey = 1;

  /** Rows that can still take a photo (for the "Assign to dish" lists). */
  readonly rowsWithoutPhoto = computed(() =>
    this.rows().filter((r) => r.status !== 'done' && !this.photos().has(r.id)),
  );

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

  ngOnDestroy(): void {
    this.clearPhotos();
  }

  /** Matches a batch of photos to dishes by file name; the rest wait to be assigned. */
  onPhotoBatch(files: readonly File[]): void {
    if (this.running() || files.length === 0) return;
    const images = files.filter((f) => f.type.startsWith('image/') && f.size <= MAX_PHOTO_BYTES);
    const rejected = files.length - images.length;
    const candidates = this.rows()
      .filter((r) => r.status !== 'done')
      .map((r) => ({ id: r.id, name: r.draft.name }));
    const { matched, unmatched } = matchPhotos(
      images.map((f) => f.name),
      candidates,
    );
    matched.forEach((index, rowId) => {
      const file = images[index];
      this.setPhoto(rowId, { file, preview: URL.createObjectURL(file) });
    });
    this.loosePhotos.update((list) => [
      ...list,
      ...unmatched.map((index) => ({
        key: this.nextPhotoKey++,
        file: images[index],
        preview: URL.createObjectURL(images[index]),
      })),
    ]);
    const parts = [
      `Matched ${matched.size} of ${images.length} photo${images.length === 1 ? '' : 's'}.`,
    ];
    if (unmatched.length) parts.push(`${unmatched.length} need a dish chosen below.`);
    if (rejected) parts.push(`${rejected} skipped (not an image, or larger than 5 MB).`);
    this.photoMessage.set(parts.join(' '));
  }

  assignLoose(key: number, rowIdText: string): void {
    const rowId = Number(rowIdText);
    const photo = this.loosePhotos().find((p) => p.key === key);
    if (!photo || !rowId) return;
    this.loosePhotos.update((list) => list.filter((p) => p.key !== key));
    // The preview URL moves with the photo, so it is not revoked here.
    this.setPhoto(rowId, { file: photo.file, preview: photo.preview });
  }

  discardLoose(key: number): void {
    const photo = this.loosePhotos().find((p) => p.key === key);
    if (photo) URL.revokeObjectURL(photo.preview);
    this.loosePhotos.update((list) => list.filter((p) => p.key !== key));
  }

  /** Thumbnail source: a picked photo first, else the row's image link. */
  photoSrc(row: BulkRow): string {
    const picked = this.photos().get(row.id);
    if (picked) return picked.preview;
    return /^https?:\/\//i.test(row.draft.imageUrl.trim()) ? row.draft.imageUrl.trim() : '';
  }

  onPhoto(id: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.toasts.toast('Choose an image file (JPG, PNG or WebP).', { warn: true });
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      this.toasts.toast('That photo is larger than 5 MB. Choose a smaller one.', { warn: true });
      return;
    }
    this.setPhoto(id, { file, preview: URL.createObjectURL(file) });
  }

  removePhoto(id: number): void {
    this.setPhoto(id, null);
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
    this.clearPhotos();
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
    this.clearPhotos();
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
    this.setPhoto(id, null);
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

  /**
   * Uploads the row's photo (if any), then creates the item. Never errors, so one failure doesn't
   * stop the others. A failed photo upload saves the item without a photo, like the Add Item form.
   */
  private createOne(row: RowView, branchId: string): Observable<boolean> {
    const value = row.check.value!;
    const photo = this.photos().get(row.id);
    let photoNote = '';
    this.patchRow(row.id, (r) => ({ ...r, status: 'saving', message: '' }));

    const imageUrl$: Observable<string | undefined> = photo
      ? this.uploads.uploadFile(photo.file).pipe(
          map((result): string | undefined => result.url),
          catchError((err: unknown) => {
            photoNote = `Saved without the photo: ${showApiErrorToast(err, 'upload failed')}`;
            return of(value.imageUrl);
          }),
        )
      : of(value.imageUrl);

    return imageUrl$.pipe(
      concatMap((imageUrl) => {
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
          ...(imageUrl !== undefined && { imageUrl }),
        };
        return this.menuApi.createItem(payload);
      }),
      map(() => {
        this.patchRow(row.id, (r) => ({ ...r, status: 'done', message: photoNote }));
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

  private setPhoto(id: number, photo: RowPhoto | null): void {
    this.photos.update((current) => {
      const next = new Map(current);
      const old = next.get(id);
      if (old) URL.revokeObjectURL(old.preview);
      if (photo) next.set(id, photo);
      else next.delete(id);
      return next;
    });
  }

  private clearPhotos(): void {
    this.photos().forEach((photo) => URL.revokeObjectURL(photo.preview));
    this.loosePhotos().forEach((photo) => URL.revokeObjectURL(photo.preview));
    this.photos.set(new Map());
    this.loosePhotos.set([]);
    this.photoMessage.set('');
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
  imageUrl: 'Image link',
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
