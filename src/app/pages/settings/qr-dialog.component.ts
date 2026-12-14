import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { BranchesApiService, ENVIRONMENT_CONFIG, showApiErrorToast } from '@ombria/shared';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';

@Component({
  selector: 'app-qr-dialog',
  imports: [UiButtonComponent, UiDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Public Menu QR Code">
      <p class="muted">{{ url }}</p>
      @if (qrUrl()) {
        <img class="set-qr" [src]="qrUrl()" alt="Public menu QR code" />
      } @else if (error()) {
        <p role="alert">{{ error() }}</p>
      } @else {
        <p class="muted">Generating QR code...</p>
      }
      <div dialog-actions><app-ui-button (click)="close()">Close</app-ui-button></div>
    </app-ui-dialog>
  `,
  styles: `
    .set-qr {
      display: block;
      width: 240px;
      height: 240px;
      margin: 0 auto;
      padding: 12px;
      background: var(--serveiq-surface);
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      box-shadow: var(--shadow-sm);
    }
    p {
      overflow-wrap: anywhere;
      font-size: var(--fs-sm);
    }
  `,
})
export class QrDialogComponent implements OnInit, OnDestroy {
  readonly data = inject<{ branchId: string }>(DIALOG_DATA);
  private readonly ref = inject(DialogRef);
  private readonly api = inject(BranchesApiService);
  private readonly env = inject(ENVIRONMENT_CONFIG);
  readonly url = `${this.env.publicMenuBaseUrl}/public/menu/${this.data.branchId}`;
  readonly qrUrl = signal('');
  readonly error = signal('');
  private objectUrl = '';

  ngOnInit(): void {
    this.api.generateQrCode(this.data.branchId).subscribe({
      next: (blob) => {
        this.objectUrl = URL.createObjectURL(blob);
        this.qrUrl.set(this.objectUrl);
      },
      error: (err: unknown) =>
        this.error.set(showApiErrorToast(err, 'Could not make the QR code.')),
    });
  }

  ngOnDestroy(): void {
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
  }

  close(): void {
    this.ref.close();
  }
}
