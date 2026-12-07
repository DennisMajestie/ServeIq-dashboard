import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ThemeService } from '../core/theme.service';
import { ToastService } from '../core/toast.service';
import { UiBadgeComponent } from '../ui/badge.component';
import { UiBottomSheetComponent } from '../ui/bottom-sheet.component';
import { UiButtonComponent } from '../ui/button.component';
import { UiCheckboxComponent } from '../ui/checkbox.component';
import { UiDateComponent } from '../ui/date.component';
import { UiDateRangeComponent } from '../ui/date-range.component';
import { UiDialogComponent } from '../ui/dialog.component';
import { DialogService } from '../ui/dialog.service';
import { UiEmptyStateComponent } from '../ui/empty-state.component';
import { UiFileUploadComponent } from '../ui/file-upload.component';
import { UiFormFieldComponent } from '../ui/form-field.component';
import { UiIconComponent } from '../ui/icon.component';
import { UiInputComponent } from '../ui/input.component';
import { UiPaginationComponent, type PaginationMeta } from '../ui/pagination.component';
import { UiSelectComponent } from '../ui/select.component';
import { UiSkeletonComponent } from '../ui/skeleton.component';
import { UiStepperComponent } from '../ui/stepper.component';
import { UiSwitchComponent } from '../ui/switch.component';
import { UiTableComponent } from '../ui/table.component';
import { UiTabsComponent } from '../ui/tabs.component';
import { UiTextareaComponent } from '../ui/textarea.component';

@Component({
  selector: 'app-gallery',
  imports: [
    UiBadgeComponent,
    UiButtonComponent,
    UiCheckboxComponent,
    UiDateComponent,
    UiDateRangeComponent,
    UiEmptyStateComponent,
    UiFileUploadComponent,
    UiFormFieldComponent,
    UiIconComponent,
    UiInputComponent,
    UiPaginationComponent,
    UiSelectComponent,
    UiSkeletonComponent,
    UiStepperComponent,
    UiSwitchComponent,
    UiTableComponent,
    UiTabsComponent,
    UiTextareaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="gallery">
      <h1>UI kit gallery</h1>
      <div class="gallery__controls">
        <app-ui-button variant="secondary" size="sm" (click)="theme.toggle()"
          >Toggle theme</app-ui-button
        >
        @for (size of widths; track size) {
          <app-ui-button
            [variant]="width() === size ? 'primary' : 'secondary'"
            size="sm"
            (click)="width.set(size)"
            >{{ size }}</app-ui-button
          >
        }
      </div>

      <div class="gallery__frame" [style.max-width]="widths[widthIndex()]">
        <section>
          <h2>Primitives</h2>
          <div class="row">
            <app-ui-icon name="home" [size]="24" />
            <app-ui-button>Primary</app-ui-button>
            <app-ui-button variant="secondary">Secondary</app-ui-button>
            <app-ui-button variant="ghost">Ghost</app-ui-button>
            <app-ui-button variant="danger">Danger</app-ui-button>
            <app-ui-button [loading]="true">Loading</app-ui-button>
            <app-ui-badge tone="good" [dot]="true">Active</app-ui-badge>
            <app-ui-badge tone="warn">Pending</app-ui-badge>
            <app-ui-badge tone="bad">Failed</app-ui-badge>
          </div>
          <app-ui-skeleton width="180px" height="12px" />
          <app-ui-tabs [items]="tabs" label="Gallery tabs" />
          <app-ui-stepper [steps]="steps" [active]="1" />
          <app-ui-empty-state
            title="No records"
            message="Create a record to get started."
            icon="grid"
          />
        </section>

        <section>
          <h2>Data</h2>
          <app-ui-table
            [columns]="columns"
            [rows]="rows"
            [loading]="loading()"
            [error]="error()"
            actionLabel="Open"
            (rowAction)="toasts.toast('Row action')"
          />
          <div class="row">
            <app-ui-button variant="ghost" size="sm" (click)="loading.set(!loading())"
              >Toggle loading</app-ui-button
            >
            <app-ui-button
              variant="ghost"
              size="sm"
              (click)="error.set(error() ? '' : 'Request failed')"
              >Toggle error</app-ui-button
            >
          </div>
          <app-ui-pagination [meta]="meta" (pageChange)="toasts.toast('Page ' + $event)" />
        </section>

        <section>
          <h2>Overlays</h2>
          <div class="row">
            <app-ui-button (click)="openDialog()">Open dialog</app-ui-button>
            <app-ui-button variant="secondary" (click)="confirm()">Confirm</app-ui-button>
            <app-ui-button variant="ghost" (click)="openSheet()">Bottom sheet</app-ui-button>
          </div>
        </section>

        <section>
          <h2>Forms</h2>
          <form class="form" (submit)="onSubmit($event)">
            <app-ui-form-field
              label="Name"
              for="g-name"
              [required]="true"
              [error]="nameError()"
              hint="Used on receipts"
            >
              <app-ui-input
                id="g-name"
                [value]="name()"
                (valueChange)="name.set($event)"
                [error]="nameError()"
              />
            </app-ui-form-field>
            <app-ui-form-field label="Role" for="g-role">
              <app-ui-select
                id="g-role"
                [value]="role()"
                [options]="options"
                (valueChange)="role.set($event)"
              />
            </app-ui-form-field>
            <app-ui-form-field label="Notes" for="g-notes">
              <app-ui-textarea id="g-notes" [value]="notes()" (valueChange)="notes.set($event)" />
            </app-ui-form-field>
            <app-ui-form-field label="Start date" for="g-date">
              <app-ui-date id="g-date" [value]="date()" (valueChange)="date.set($event)" />
            </app-ui-form-field>
            <app-ui-date-range
              [start]="from()"
              [end]="to()"
              (startChange)="from.set($event)"
              (endChange)="to.set($event)"
            />
            <app-ui-checkbox
              label="Send email"
              [checked]="email()"
              (checkedChange)="email.set($event)"
            />
            <app-ui-switch
              label="Enabled"
              [checked]="enabled()"
              (checkedChange)="enabled.set($event)"
            />
            <app-ui-file-upload (filesChange)="toasts.toast($event.length + ' file(s) selected')" />
            <app-ui-button type="submit">Save</app-ui-button>
          </form>
        </section>
      </div>
    </div>
  `,
  styles: `
    .gallery {
      display: grid;
      gap: 16px;
      padding: 20px;
    }
    h1 {
      margin: 0;
      font-size: var(--fs-2xl);
      color: var(--ink);
    }
    h2 {
      margin: 0 0 12px;
      font-size: var(--fs-lg);
      color: var(--ink);
    }
    .gallery__controls,
    .row {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .gallery__frame {
      width: 100%;
      margin: 0 auto;
      display: grid;
      gap: 20px;
    }
    section {
      display: grid;
      gap: 12px;
      padding: 16px;
      border-radius: var(--r-md);
      background: var(--card);
    }
    .form {
      display: grid;
      gap: 14px;
    }
  `,
})
export class GalleryComponent {
  readonly theme = inject(ThemeService);
  readonly toasts = inject(ToastService);
  private readonly dialogs = inject(DialogService);

  readonly widths = ['390px', '768px', '1280px'];
  readonly width = signal(new URLSearchParams(location.search).get('width') ?? '768px');
  readonly widthIndex = () => Math.max(0, this.widths.indexOf(this.width()));

  readonly tabs = [
    { id: 'one', label: 'Overview', path: '/gallery' },
    { id: 'two', label: 'Activity', path: '/gallery' },
    { id: 'three', label: 'Settings', path: '/gallery' },
  ];
  readonly steps = [
    { id: 'details', label: 'Details' },
    { id: 'review', label: 'Review' },
    { id: 'done', label: 'Done' },
  ];
  readonly options = [
    { value: '', label: 'None' },
    { value: 'owner', label: 'Owner' },
    { value: 'manager', label: 'Manager' },
  ];
  readonly columns = [
    { key: 'name', label: 'Name', sortable: true },
    { key: 'status', label: 'Status', sortable: true },
    {
      key: 'total',
      label: 'Total',
      sortable: true,
      align: 'right' as const,
      format: (value: unknown) => String(value),
    },
  ];
  readonly rows = [
    { name: 'Alpha', status: 'Active', total: 1200 },
    { name: 'Beta', status: 'Pending', total: 850 },
    { name: 'Gamma', status: 'Active', total: 2400 },
  ];
  readonly meta: PaginationMeta = { page: 2, per_page: 20, total: 57, total_pages: 3 };

  readonly loading = signal(false);
  readonly error = signal('');
  readonly name = signal('');
  readonly nameError = signal('');
  readonly role = signal('owner');
  readonly notes = signal('');
  readonly date = signal('');
  readonly from = signal('');
  readonly to = signal('');
  readonly email = signal(false);
  readonly enabled = signal(true);

  openDialog(): void {
    this.dialogs.open(UiDialogComponent, { title: 'Example dialog' });
  }

  async confirm(): Promise<void> {
    const ok = await this.dialogs.confirm({
      title: 'Delete record?',
      message: 'This cannot be undone.',
      tone: 'danger',
    });
    this.toasts.toast(ok ? 'Confirmed' : 'Cancelled');
  }

  openSheet(): void {
    this.dialogs.openBottomSheet(UiBottomSheetComponent, { title: 'Quick actions' });
  }

  onSubmit(event: Event): void {
    event.preventDefault();
    this.nameError.set(this.name().trim() ? '' : 'Name is required');
    if (!this.nameError()) this.toasts.toast('Saved');
  }
}
