import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CheckoutApiService, PaymentAttention, showApiErrorToast } from '@ombria/shared';
import { finalize } from 'rxjs';
import { ToastService } from '../../core/toast.service';
import { UiButtonComponent } from '../../ui/button.component';
import { UiInputComponent } from '../../ui/input.component';
import { MoneyComponent } from '../../ui/money.component';

/** Online payments a person must sort out. Shows nothing when there are none. */
@Component({
  selector: 'app-payment-attention',
  imports: [DatePipe, MoneyComponent, UiButtonComponent, UiInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (failed()) {
      <section class="card attention" role="alert">
        <p>We could not check for online payments that need attention.</p>
        <div>
          <app-ui-button size="sm" variant="secondary" (click)="load(branchId())"
            >Try again</app-ui-button
          >
        </div>
      </section>
    } @else if (rows().length) {
      <section class="card attention" aria-labelledby="attention-title">
        <h2 id="attention-title">
          {{ rows().length }} online payment{{ rows().length === 1 ? ' needs' : 's need' }}
          attention
        </h2>
        <p class="muted">
          The money reached your account, but it did not match the bill. Sort each one out, then say
          what you did.
        </p>
        @for (row of rows(); track row.id) {
          <article>
            <strong>
              {{ row.place || 'Unknown table' }}: <app-money [kobo]="row.paidAmountKobo" /> from
              {{ row.payerName || 'a guest' }}
            </strong>
            <p>{{ row.advice }}</p>
            <p class="muted">
              Bill: <app-money [kobo]="row.expectedAmountKobo" /> ({{
                row.billPaid ? 'paid' : 'not paid'
              }}). {{ row.providerLabel }}, reference {{ row.providerReference || row.reference }},
              {{ row.at | date: 'd MMM, HH:mm' }}
            </p>
            <div class="attention__done">
              <app-ui-input
                [id]="'attention-note-' + row.id"
                placeholder="What did you do? For example: refunded ₦500 in OPay"
                [attr.aria-label]="'What did you do about ' + (row.place || row.reference)"
                [value]="notes()[row.id] || ''"
                [disabled]="busy() === row.id"
                (valueChange)="setNote(row.id, $event)"
              />
              <app-ui-button
                size="sm"
                [disabled]="!canResolve(row.id) || !!busy()"
                [loading]="busy() === row.id"
                (click)="resolve(row)"
                >Mark as sorted</app-ui-button
              >
            </div>
          </article>
        }
      </section>
    }
  `,
  styles: `
    .attention {
      display: grid;
      gap: 12px;
      margin-bottom: var(--gap);
      border-color: var(--warn);
    }
    .attention h2 {
      margin: 0;
      font-size: var(--fs-lg);
    }
    .attention p {
      margin: 0;
      font-size: var(--fs-sm);
      line-height: 1.5;
      overflow-wrap: anywhere;
    }
    .attention article {
      display: grid;
      gap: 6px;
      padding: 12px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--well);
    }
    .attention__done {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      margin-top: 4px;
    }
    .attention__done app-ui-input {
      flex: 1 1 240px;
    }
  `,
})
export class PaymentAttentionComponent {
  private readonly api = inject(CheckoutApiService);
  private readonly toasts = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly branchId = input.required<string>();
  readonly rows = signal<readonly PaymentAttention[]>([]);
  readonly failed = signal(false);
  readonly notes = signal<Record<string, string>>({});
  readonly busy = signal('');

  constructor() {
    effect(() => {
      const id = this.branchId();
      untracked(() => {
        this.rows.set([]);
        if (id) this.load(id);
      });
    });
  }

  load(branchId: string): void {
    this.failed.set(false);
    this.api
      .attention(branchId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        // The branch may have been switched while this was loading.
        next: (rows) => branchId === this.branchId() && this.rows.set(rows ?? []),
        error: () => branchId === this.branchId() && this.failed.set(true),
      });
  }

  setNote(id: string, note: string): void {
    this.notes.update((notes) => ({ ...notes, [id]: note }));
  }

  canResolve(id: string): boolean {
    return (this.notes()[id] ?? '').trim().length >= 3;
  }

  resolve(row: PaymentAttention): void {
    if (this.busy() || !this.canResolve(row.id)) return;
    this.busy.set(row.id);
    this.api
      .resolve(this.branchId(), row.id, this.notes()[row.id].trim())
      .pipe(finalize(() => this.busy.set('')))
      .subscribe({
        next: () => {
          this.rows.update((rows) => rows.filter((r) => r.id !== row.id));
          this.toasts.toast('Marked as sorted');
        },
        error: (err) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not save. Try again.'), { warn: true }),
      });
  }
}
