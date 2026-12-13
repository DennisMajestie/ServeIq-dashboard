import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { UiButtonComponent } from '../../ui/button.component';
import { UiFileUploadComponent } from '../../ui/file-upload.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';
import { SettingsFormService } from './settings-form.service';

@Component({
  selector: 'app-settings-branding',
  imports: [UiButtonComponent, UiFileUploadComponent, UiFormFieldComponent, UiInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="set-section">
      <h2>Branding</h2>
      <div class="set-card">
        <app-ui-file-upload
          accept="image/*"
          hint="PNG, JPG or WebP. Max 2MB"
          (filesChange)="pick($event)"
        />
        @if (preview()) {
          <img class="set-logo" [src]="preview()" alt="Business logo" />
        }
        <app-ui-form-field label="Primary colour" for="brand-primary">
          <app-ui-input
            id="brand-primary"
            type="color"
            [value]="primary()"
            (valueChange)="primary.set($event)"
          />
        </app-ui-form-field>
        <app-ui-form-field label="Accent colour" for="brand-accent">
          <app-ui-input
            id="brand-accent"
            type="color"
            [value]="accent()"
            (valueChange)="accent.set($event)"
          />
        </app-ui-form-field>
        <app-ui-button
          [disabled]="settings.saving()"
          [loading]="settings.saving() || settings.uploading()"
          (click)="save()"
          >Save Branding</app-ui-button
        >
      </div>
    </div>
  `,
  styles: `
    .set-section {
      display: grid;
      gap: var(--gap);
    }
    .set-card {
      display: grid;
      gap: 16px;
      padding: 20px;
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: var(--r-lg);
      box-shadow: var(--shadow-sm);
    }
    h2 {
      margin: 0;
      font-size: var(--fs-2xl);
      font-weight: 700;
      color: var(--ink);
      letter-spacing: -0.02em;
    }
    .set-logo {
      max-width: 160px;
      max-height: 80px;
      object-fit: contain;
      padding: 12px;
      background: var(--well);
      border: 1px solid var(--line);
      border-radius: var(--r-md);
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
