import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { UiButtonComponent } from '../../ui/button.component';
import { UiFileUploadComponent } from '../../ui/file-upload.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiInputComponent } from '../../ui/input.component';
import { SettingsFormService } from './settings-form.service';

@Component({
  selector: 'app-settings-branding',
  imports: [
    UiButtonComponent,
    UiFileUploadComponent,
    UiFormFieldComponent,
    UiIconComponent,
    UiInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="set-section">
      <div class="set-card">
        <header class="set-card__head">
          <span class="set-card__icon"><app-ui-icon name="palette" [size]="20" /></span>
          <div class="set-card__title">
            <h2>Business Logo</h2>
            <p>This logo appears on your public menu, receipts and customer-facing screens.</p>
          </div>
        </header>

        <div class="set-logo-row">
          <div class="set-logo-preview">
            @if (preview()) {
              <img [src]="preview()" alt="Business logo" />
            } @else {
              <span class="set-logo-empty">
                <app-ui-icon name="upload" [size]="22" />
                <small>No logo</small>
              </span>
            }
          </div>
          <div class="set-logo-actions">
            <app-ui-file-upload
              accept="image/*"
              hint="PNG, JPG or WebP. Max 2MB."
              (filesChange)="pick($event)"
            />
          </div>
        </div>
      </div>

      <div class="set-card">
        <header class="set-card__head">
          <span class="set-card__icon"><app-ui-icon name="palette" [size]="20" /></span>
          <div class="set-card__title">
            <h2>Brand Colors</h2>
            <p>Pick the primary and accent colors used across your customer-facing surfaces.</p>
          </div>
        </header>

        <div class="set-grid set-grid--2">
          <app-ui-form-field label="Primary color" for="brand-primary">
            <div class="set-color">
              <input
                class="set-color__swatch"
                id="brand-primary"
                type="color"
                [value]="primary()"
                (input)="primary.set($any($event.target).value)"
              />
              <app-ui-input
                type="text"
                [value]="primary()"
                (valueChange)="primary.set($event)"
              />
            </div>
          </app-ui-form-field>
          <app-ui-form-field label="Accent color" for="brand-accent">
            <div class="set-color">
              <input
                class="set-color__swatch"
                id="brand-accent"
                type="color"
                [value]="accent()"
                (input)="accent.set($any($event.target).value)"
              />
              <app-ui-input
                type="text"
                [value]="accent()"
                (valueChange)="accent.set($event)"
              />
            </div>
          </app-ui-form-field>
        </div>
      </div>

      <app-ui-button
        [disabled]="settings.saving()"
        [loading]="settings.saving() || settings.uploading()"
        (click)="save()"
      >
        Save Branding
      </app-ui-button>
    </div>
  `,
  styles: `
    .set-section {
      display: grid;
      gap: var(--gap);
    }
    .set-card {
      display: grid;
      gap: 20px;
      padding: 24px;
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: var(--r-lg);
      box-shadow: var(--shadow-sm);
    }
    .set-card__head {
      display: flex;
      gap: 14px;
      align-items: flex-start;
    }
    .set-card__icon {
      flex: 0 0 auto;
      width: 40px;
      height: 40px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: var(--r-md);
      background: var(--accent-soft);
      color: var(--accent-text);
    }
    .set-card__title h2 {
      margin: 0;
      font-size: var(--fs-xl);
      font-weight: 700;
      color: var(--ink);
      letter-spacing: -0.02em;
    }
    .set-card__title p {
      margin: 6px 0 0;
      color: var(--muted);
      font-size: var(--fs-sm);
      line-height: 1.5;
      max-width: 640px;
    }
    .set-logo-row {
      display: flex;
      align-items: center;
      gap: 20px;
      flex-wrap: wrap;
    }
    .set-logo-preview {
      width: 96px;
      height: 96px;
      flex: 0 0 auto;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      background: var(--well);
      border: 1px solid var(--line);
      border-radius: var(--r-md);
    }
    .set-logo-preview img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
    .set-logo-empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      color: var(--muted);
    }
    .set-logo-empty small {
      font-size: var(--fs-xs);
    }
    .set-logo-actions {
      min-width: 260px;
      flex: 1 1 260px;
    }
    .set-grid {
      display: grid;
      gap: 16px;
    }
    .set-grid--2 {
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    }
    .set-color {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .set-color__swatch {
      width: 44px;
      height: 40px;
      flex: 0 0 auto;
      padding: 2px;
      border: 1px solid var(--line-2);
      border-radius: var(--r-sm);
      background: var(--card);
      cursor: pointer;
      box-shadow: var(--shadow-sm);
    }
    .set-color__swatch::-webkit-color-swatch-wrapper {
      padding: 0;
    }
    .set-color__swatch::-webkit-color-swatch {
      border: none;
      border-radius: 6px;
    }
  `,
})
export class SettingsBrandingComponent {
  readonly settings = inject(SettingsFormService);
  readonly primary = signal('#F97316');
  readonly accent = signal('#d97706');
  readonly preview = signal('');
  private file: File | null = null;

  constructor() {
    effect(() => {
      const business = this.settings.business();
      if (!business) return;
      this.primary.set(business.brandPrimaryColor || '#F97316');
      this.accent.set(business.brandAccentColor || '#d97706');
      this.preview.set(business.logoUrl || '');
    });
  }

  pick(files: readonly File[]): void {
    this.file = files[0] ?? null;
    if (!this.file) return;
    const reader = new FileReader();
    reader.onload = () => this.preview.set(String(reader.result ?? ''));
    reader.readAsDataURL(this.file);
  }

  save(): void {
    const finish = (logoUrl?: string) =>
      this.settings.saveBusiness(
        { logoUrl, brandPrimaryColor: this.primary(), brandAccentColor: this.accent() },
        () => undefined,
      );
    if (!this.file) {
      finish();
      return;
    }
    this.settings.uploadLogo(this.file, (url) => finish(url));
  }
}
