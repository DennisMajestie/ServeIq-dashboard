import { DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { FeedbackPayload, FeedbackService } from '../core/feedback.service';
import { UiButtonComponent } from '../ui/button.component';
import { UiDialogComponent } from '../ui/dialog.component';
import { DialogService } from '../ui/dialog.service';
import { UiFormFieldComponent } from '../ui/form-field.component';
import { UiIconComponent } from '../ui/icon.component';
import { UiOption, UiSelectComponent } from '../ui/select.component';
import { UiTextareaComponent } from '../ui/textarea.component';

const CATEGORY_OPTIONS: readonly UiOption[] = [
  { value: 'bug', label: 'Bug' },
  { value: 'feature', label: 'Feature Request' },
  { value: 'ux', label: 'UX Improvement' },
  { value: 'performance', label: 'Performance' },
  { value: 'other', label: 'Other' },
];

@Component({
  selector: 'app-feedback-dialog',
  imports: [
    UiDialogComponent,
    UiFormFieldComponent,
    UiSelectComponent,
    UiTextareaComponent,
    UiButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Send Feedback">
      <form class="fb-form" (submit)="submit($event)" novalidate>
        <app-ui-form-field label="Category" for="fb-category">
          <app-ui-select
            id="fb-category"
            [options]="categories"
            [value]="category()"
            [disabled]="sending()"
            (valueChange)="onCategoryChange($event)"
          />
        </app-ui-form-field>

        <app-ui-form-field label="Message" for="fb-message" [required]="true">
          <app-ui-textarea
            id="fb-message"
            [rows]="4"
            placeholder="Describe the issue or suggestion..."
            [value]="message()"
            [disabled]="sending()"
            (valueChange)="message.set($event)"
          />
        </app-ui-form-field>

        @if (sent()) {
          <p class="fb-msg fb-msg--ok" role="status">Thank you! Your feedback has been sent.</p>
        } @else if (sendError()) {
          <p class="fb-msg fb-msg--err" role="alert">{{ sendError() }}</p>
        }

        <div dialog-actions class="fb-actions">
          <app-ui-button variant="secondary" type="button" (click)="close()">Cancel</app-ui-button>
          <app-ui-button
            type="button"
            [disabled]="sending() || !message().trim()"
            [loading]="sending()"
            (click)="submit($event)"
          >
            {{ sending() ? 'Sending...' : 'Send' }}
          </app-ui-button>
        </div>
      </form>
    </app-ui-dialog>
  `,
  styles: `
    .fb-form {
      display: grid;
      gap: 14px;
      min-width: min(380px, 80vw);
    }
    .fb-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 4px;
    }
    .fb-msg {
      margin: 0;
      padding: 10px 12px;
      border-radius: var(--r-sm);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .fb-msg--ok {
      color: var(--good);
      background: var(--good-soft);
    }
    .fb-msg--err {
      color: var(--bad);
      background: var(--bad-soft);
    }
  `,
})
export class FeedbackDialogComponent {
  private readonly feedback = inject(FeedbackService);
  private readonly ref = inject(DialogRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly categories = CATEGORY_OPTIONS;
  readonly category = signal<FeedbackPayload['category']>('bug');
  readonly message = signal('');
  readonly sending = signal(false);
  readonly sent = signal(false);
  readonly sendError = signal('');

  private closeTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.closeTimer !== null) clearTimeout(this.closeTimer);
    });
  }

  onCategoryChange(value: string): void {
    this.category.set(value as FeedbackPayload['category']);
  }

  close(): void {
    this.ref.close();
  }

  submit(event: Event): void {
    event.preventDefault();
    const trimmed = this.message().trim();
    if (this.sending() || !trimmed) return;

    this.sending.set(true);
    this.sendError.set('');
    this.sent.set(false);

    const payload: FeedbackPayload = {
      category: this.category(),
      message: trimmed,
      url: window.location.href,
      userAgent: navigator.userAgent,
    };

    this.feedback.submit(payload).subscribe({
      next: () => {
        this.sending.set(false);
        this.sent.set(true);
        this.message.set('');
        this.closeTimer = setTimeout(() => this.close(), 2500);
      },
      error: () => {
        this.sending.set(false);
        this.sendError.set('Failed to send. Please try again.');
      },
    });
  }
}

@Component({
  selector: 'app-feedback-widget',
  imports: [UiIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="fb-fab pane"
      aria-label="Send Feedback"
      title="Send Feedback"
      (click)="open()"
    >
      <app-ui-icon name="edit" [size]="20" />
    </button>
  `,
  styles: `
    .fb-fab {
      position: fixed;
      right: 22px;
      bottom: 22px;
      z-index: 45;
      width: 48px;
      height: 48px;
      border: 1px solid color-mix(in oklab, var(--accent) 40%, var(--accent-ink));
      border-radius: var(--r-full);
      background: var(--accent);
      color: var(--accent-ink);
      display: grid;
      place-items: center;
      cursor: pointer;
      box-shadow: var(--shadow-lg);
      transition:
        transform var(--ease) 0.18s,
        background var(--ease) 0.18s;
    }
    .fb-fab:hover {
      transform: translateY(-2px);
      background: var(--accent-hi);
    }
    @media (max-width: 760px) {
      .fb-fab {
        right: 14px;
        bottom: calc(82px + env(safe-area-inset-bottom));
      }
    }
  `,
})
export class FeedbackWidgetComponent {
  private readonly dialogs = inject(DialogService);

  open(): void {
    this.dialogs.open(FeedbackDialogComponent, {});
  }
}
