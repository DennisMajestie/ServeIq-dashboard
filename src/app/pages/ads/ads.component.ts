import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Ad, AdsApiService, UploadApiService } from '@ombria/shared';
import { firstValueFrom } from 'rxjs';
import { ToastService } from '../../core/toast.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiCheckboxComponent } from '../../ui/checkbox.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { DialogService } from '../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { UiFileUploadComponent } from '../../ui/file-upload.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

export interface AdDialogData {
  readonly ad: Ad | null;
}

@Component({
  selector: 'app-ad-dialog',
  imports: [
    UiButtonComponent,
    UiCheckboxComponent,
    UiDialogComponent,
    UiFileUploadComponent,
    UiFormFieldComponent,
    UiInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="isEdit ? 'Edit Ad' : 'New Ad'">
      <form class="ad-form" (submit)="save($event)">
        @if (error()) {
          <p class="ad-error" role="alert">{{ error() }}</p>
        }

        <app-ui-form-field label="Title" for="ad-title">
          <app-ui-input
            id="ad-title"
            placeholder="e.g. Happy Hour Special"
            [value]="title()"
            (valueChange)="title.set($event)"
          />
        </app-ui-form-field>

        <app-ui-form-field label="Image">
          <app-ui-file-upload
            accept="image/jpeg,image/png,image/webp"
            [multiple]="!isEdit"
            [hint]="isEdit ? 'PNG, JPEG, or WebP' : 'PNG, JPEG, or WebP — select multiple to upload several cards'"
            (filesChange)="onFilesSelected($event)"
          />
          @if (imagePreviews().length) {
            <div class="ad-previews">
              @for (src of imagePreviews(); track $index) {
                <img [src]="src" alt="Ad preview" class="ad-preview" />
              }
            </div>
          }
        </app-ui-form-field>

        <app-ui-form-field label="Link URL (optional)" for="ad-link">
          <app-ui-input
            id="ad-link"
            type="url"
            placeholder="https://example.com/offer"
            [value]="linkUrl()"
            (valueChange)="linkUrl.set($event)"
          />
        </app-ui-form-field>

        <app-ui-form-field label="Sort Order" for="ad-order">
          <app-ui-input
            id="ad-order"
            type="number"
            [value]="sortOrder()"
            (valueChange)="sortOrder.set($event)"
          />
        </app-ui-form-field>

        @if (isEdit) {
          <app-ui-checkbox id="ad-active" label="Active" [(checked)]="isActive" />
        }

        <div class="ad-actions">
          <app-ui-button variant="secondary" (click)="close()">Cancel</app-ui-button>
          <app-ui-button [disabled]="submitting()" [loading]="submitting()" (click)="save($event)">
            {{ submitting() ? 'Saving...' : 'Save' }}
          </app-ui-button>
        </div>
      </form>
    </app-ui-dialog>
  `,
  styles: `
    .ad-form {
      display: grid;
      gap: 12px;
      min-width: min(440px, 86vw);
    }
    .ad-error {
      margin: 0;
      padding: 8px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .ad-previews {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 8px;
    }
    .ad-preview {
      max-width: 160px;
      max-height: 110px;
      border-radius: var(--r-sm);
      object-fit: cover;
      border: 1px solid var(--line);
    }
    .ad-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 4px;
    }
  `,
})
export class AdDialogComponent {
  private readonly ref = inject(DialogRef<Ad | Ad[] | undefined>);
  private readonly data = inject<AdDialogData>(DIALOG_DATA, { optional: true }) ?? { ad: null };
  private readonly adsApi = inject(AdsApiService);
  private readonly uploadService = inject(UploadApiService);
  private readonly toasts = inject(ToastService);

  readonly isEdit = !!this.data.ad;
  readonly title = signal(this.data.ad?.title ?? '');
  readonly linkUrl = signal(this.data.ad?.linkUrl ?? '');
  readonly sortOrder = signal(String(this.data.ad?.sortOrder ?? 0));
  readonly isActive = signal(this.data.ad ? this.data.ad.isActive !== false : true);
  readonly imagePreviews = signal<readonly string[]>([]);
  readonly error = signal('');
  readonly submitting = signal(false);

  private selectedFiles: readonly File[] = [];

  onFilesSelected(files: readonly File[]): void {
    const chosen = this.isEdit ? files.slice(0, 1) : files;
    this.selectedFiles = chosen;
    if (!chosen.length) {
      this.imagePreviews.set([]);
      return;
    }
    this.imagePreviews.set(new Array(chosen.length).fill(''));
    chosen.forEach((file, index) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const previews = [...this.imagePreviews()];
        previews[index] = (e.target?.result as string) ?? '';
        this.imagePreviews.set(previews);
      };
      reader.readAsDataURL(file);
    });
  }

  close(): void {
    this.ref.close(undefined);
  }

  private async uploadOne(file: File): Promise<string> {
    const uploaded = await firstValueFrom(this.uploadService.uploadFile(file));
    if (!uploaded?.url) throw new Error('No image URL returned');
    return uploaded.url;
  }

  private createOne(payload: {
    title: string;
    image_url?: string;
    link_url?: string;
    sort_order?: number;
  }): Promise<Ad> {
    return firstValueFrom(this.adsApi.create(payload));
  }

  async save(event: Event): Promise<void> {
    event.preventDefault();
    if (this.submitting()) return;

    const trimmedTitle = this.title().trim();
    const numericSort = Number(this.sortOrder() || 0);
    const baseSort = Number.isNaN(numericSort) ? 0 : numericSort;
    const link = this.linkUrl().trim();
    const files = this.selectedFiles;
    const bulk = !this.isEdit && files.length > 1;

    if (!bulk && !trimmedTitle) {
      this.error.set('Title is required');
      return;
    }

    this.submitting.set(true);
    this.error.set('');

    if (bulk) {
      const created: Ad[] = [];
      try {
        for (let i = 0; i < files.length; i += 1) {
          const imageUrl = await this.uploadOne(files[i]);
          const fallback = files[i].name.replace(/\.[^.]+$/, '') || `Card ${i + 1}`;
          const saved = await this.createOne({
            title: trimmedTitle ? `${trimmedTitle} ${i + 1}` : fallback,
            image_url: imageUrl,
            link_url: link || undefined,
            sort_order: baseSort + i,
          });
          created.push(saved);
        }
        this.submitting.set(false);
        this.toasts.toast(`${created.length} Ads Created`);
        this.ref.close(created);
      } catch (err: any) {
        this.submitting.set(false);
        const message = err?.error?.message || 'Failed to upload all cards';
        this.error.set(message);
        if (created.length) {
          this.toasts.toast(`Created ${created.length} of ${files.length} cards`, { warn: true });
          this.ref.close(created);
        }
      }
      return;
    }

    let imageUrl = this.data.ad?.imageUrl || '';
    if (files[0]) {
      try {
        imageUrl = await this.uploadOne(files[0]);
      } catch {
        this.error.set('Failed to upload image');
        this.submitting.set(false);
        return;
      }
    }

    if (this.data.ad) {
      this.adsApi
        .update(this.data.ad.id, {
          title: trimmedTitle,
          image_url: imageUrl || undefined,
          link_url: link || undefined,
          is_active: this.isActive(),
          sort_order: baseSort,
        })
        .subscribe({
          next: (updated) => {
            this.submitting.set(false);
            this.toasts.toast('Ad Updated');
            this.ref.close(updated);
          },
          error: (err: { error?: { message?: string } }) => {
            this.submitting.set(false);
            this.error.set(err?.error?.message || 'Failed to update ad');
          },
        });
      return;
    }

    this.adsApi
      .create({
        title: trimmedTitle,
        image_url: imageUrl || undefined,
        link_url: link || undefined,
        sort_order: baseSort,
      })
      .subscribe({
        next: (saved) => {
          this.submitting.set(false);
          this.toasts.toast('Ad Created');
          this.ref.close(saved);
        },
        error: (err: { error?: { message?: string } }) => {
          this.submitting.set(false);
          this.error.set(err?.error?.message || 'Failed to create ad');
        },
      });
  }
}

@Component({
  selector: 'app-ads',
  imports: [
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
        <h1>Advertisements</h1>
        <p>Promote offers and announcements on the marketing landing page and customer tracking pages.</p>
      </div>
      <div class="phead__actions">
        <app-ui-button (click)="openCreateModal()">
          <app-ui-icon name="plus" [size]="16" />
          New Ad
        </app-ui-button>
      </div>
    </div>

    <section class="card">
      @if (isLoading()) {
        <div class="ads-loading" aria-busy="true">
          @for (item of [0, 1, 2]; track item) {
            <app-ui-skeleton height="44px" />
          }
        </div>
      } @else if (ads().length === 0) {
        <app-ui-empty-state
          icon="info"
          title="No Advertisements Yet"
          hint="Create ads to promote offers and announcements on customer tracking pages."
        />
      } @else {
        <div class="ads-head">
          <h2>All Advertisements</h2>
        </div>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Image</th>
                <th>Title</th>
                <th>Scope</th>
                <th>Status</th>
                <th>Sort Order</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (ad of ads(); track ad.id) {
                <tr>
                  <td>
                    @if (ad.imageUrl) {
                      <img [src]="ad.imageUrl" [alt]="ad.title" class="ad-thumb" />
                    } @else {
                      <div class="ad-thumb ad-thumb--empty" aria-hidden="true">
                        <app-ui-icon name="grid" [size]="18" />
                      </div>
                    }
                  </td>
                  <td>
                    <strong>{{ ad.title }}</strong>
                  </td>
                  <td class="muted">{{ ad.branchId ? 'Branch' : 'All Branches' }}</td>
                  <td>
                    <app-ui-badge [tone]="ad.isActive === false ? 'bad' : 'good'">
                      {{ ad.isActive === false ? 'Inactive' : 'Active' }}
                    </app-ui-badge>
                  </td>
                  <td class="num muted">{{ ad.sortOrder }}</td>
                  <td>
                    <div class="row-actions">
                      <app-ui-button
                        variant="secondary"
                        size="sm"
                        aria-label="Edit"
                        (click)="openEditModal(ad)"
                      >
                        <app-ui-icon name="edit" [size]="15" />
                        Edit
                      </app-ui-button>
                      <app-ui-button
                        variant="danger"
                        size="sm"
                        aria-label="Delete"
                        (click)="deleteAd(ad)"
                        [loading]="busyIds().has(ad.id)"
                        [disabled]="busyIds().has(ad.id)"
                      >
                        <app-ui-icon name="trash" [size]="15" />
                        Delete
                      </app-ui-button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
  styles: `
    .ads-loading {
      display: grid;
      gap: 10px;
    }
    .ads-head {
      margin-bottom: 14px;
    }
    .ads-head h2 {
      margin: 0;
      font-size: var(--fs-lg);
    }
    .table-scroll {
      overflow-x: auto;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: var(--fs-md);
    }
    th,
    td {
      padding: 10px 12px;
      border-bottom: 1px solid var(--line);
      text-align: left;
    }
    th {
      color: var(--muted);
      font-weight: 600;
    }
    .ad-thumb {
      width: 48px;
      height: 48px;
      border-radius: var(--r-sm);
      object-fit: cover;
      display: block;
    }
    .ad-thumb--empty {
      display: grid;
      place-items: center;
      background: var(--well);
      color: var(--muted);
      border: 1px solid var(--line);
    }
    .row-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
  `,
})
export class AdsComponent implements OnInit {
  private readonly adsApi = inject(AdsApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  /** Ids of ads with a delete request in flight (double-click guard). */
  readonly busyIds = signal<ReadonlySet<string>>(new Set());

  readonly ads = signal<Ad[]>([]);
  readonly isLoading = signal(true);

  ngOnInit(): void {
    this.loadAds();
  }

  loadAds(): void {
    this.isLoading.set(true);
    this.adsApi.getAll().subscribe({
      next: (data) => {
        this.ads.set(Array.isArray(data) ? data : []);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.toasts.toast('Failed to load advertisements', { warn: true });
      },
    });
  }

  openCreateModal(): void {
    const ref = this.dialogs.open(AdDialogComponent, { ad: null });
    ref.closed.subscribe((saved) => {
      if (Array.isArray(saved)) {
        this.ads.update((list) => [...list, ...(saved as Ad[])]);
      } else if (saved) {
        this.ads.update((list) => [...list, saved as Ad]);
      }
    });
  }

  openEditModal(ad: Ad): void {
    const ref = this.dialogs.open(AdDialogComponent, { ad });
    ref.closed.subscribe((updated) => {
      const nextAd = updated as Ad | undefined;
      if (nextAd) {
        this.ads.update((list) => list.map((a) => (a.id === nextAd.id ? nextAd : a)));
      }
    });
  }

  async deleteAd(ad: Ad): Promise<void> {
    // Guard against concurrent deletes for the same ad (double-click).
    if (this.busyIds().has(ad.id)) return;
    const confirmed = await this.dialogs.confirm({
      title: 'Delete Ad',
      message: `Are you sure you want to delete "${ad.title}"? This cannot be undone.`,
      confirmLabel: 'Delete',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (!confirmed) return;
    if (this.busyIds().has(ad.id)) return;
    this.busyIds.update((set) => new Set(set).add(ad.id));

    this.adsApi.remove(ad.id).subscribe({
      next: () => {
        this.busyIds.update((set) => {
          const next = new Set(set);
          next.delete(ad.id);
          return next;
        });
        this.ads.update((list) => list.filter((a) => a.id !== ad.id));
        this.toasts.toast('Ad Deleted');
      },
      error: () => {
        this.busyIds.update((set) => {
          const next = new Set(set);
          next.delete(ad.id);
          return next;
        });
        this.toasts.toast('Delete Failed', { warn: true });
      },
    });
  }
}
