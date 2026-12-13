import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { UiButtonComponent } from './button.component';

@Component({
  selector: 'app-ui-file-upload',
  imports: [UiButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(dragover)': 'onDragOver($event)',
    '(drop)': 'onDrop($event)',
  },
  template: `
    <div class="ui-upload" [class.is-over]="over()">
      <input
        #fileInput
        type="file"
        [attr.accept]="accept() || null"
        [multiple]="multiple()"
        [disabled]="disabled()"
        (change)="pick(fileInput)"
      />
      <app-ui-button
        variant="secondary"
        size="sm"
        [disabled]="disabled()"
        (click)="fileInput.click()"
        >Choose files</app-ui-button
      >
      <span>{{ hint() }}</span>
    </div>
    @if (error()) {
      <small class="ui-upload__error" role="alert">{{ error() }}</small>
    }
  `,
  styles: `
    .ui-upload {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      padding: 16px;
      border: 1px dashed var(--line-2);
      border-radius: var(--r-md);
      background: var(--well);
      color: var(--muted);
      font-size: var(--fs-md);
      transition:
        background var(--ease) 0.18s,
        border-color var(--ease) 0.18s;
    }
    .ui-upload:hover {
      border-color: var(--line);
    }
    .ui-upload.is-over {
      border-color: var(--accent);
      background: var(--accent-soft);
      color: var(--accent-text);
    }
    input {
      position: absolute;
      width: 1px;
      height: 1px;
      opacity: 0;
      pointer-events: none;
    }
    .ui-upload__error {
      color: var(--bad);
      font-size: var(--fs-sm);
    }
  `,
})
export class UiFileUploadComponent {
  /** Comma-separated accepted file types. */
  readonly accept = input('');
  /** Allows multiple files. */
  readonly multiple = input(false);
  /** Disables the picker. */
  readonly disabled = input(false);
  /** Hint text next to the picker. */
  readonly hint = input('or drop files here');
  /** Validation message. */
  readonly error = input('');

  /** Emits the selected files; no upload request is made. */
  readonly filesChange = output<readonly File[]>();

  readonly over = signal(false);

  pick(input: HTMLInputElement): void {
    this.filesChange.emit(Array.from(input.files ?? []));
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.over.set(true);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.over.set(false);
    this.filesChange.emit(Array.from(event.dataTransfer?.files ?? []));
  }
}
