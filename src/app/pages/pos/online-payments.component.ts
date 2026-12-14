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
import {
  CheckoutApiService,
  CheckoutMode,
  CheckoutProvider,
  showApiErrorToast,
} from '@ombria/shared';
import { finalize } from 'rxjs';
import { ToastService } from '../../core/toast.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiCheckboxComponent } from '../../ui/checkbox.component';
import { DialogService } from '../../ui/dialog.service';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

interface Draft {
  enabled: boolean;
  mode: CheckoutMode;
  keys: Record<string, string>;
}

/** Connects the restaurant's own merchant accounts, one branch at a time. */
@Component({
  selector: 'app-online-payments',
  imports: [
    UiBadgeComponent,
    UiButtonComponent,
    UiCheckboxComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiSelectComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header><strong>Online Payments</strong></header>
    <p class="muted">
      Guests pay on the provider's own page and the bill closes by itself. The money goes straight
      to your account with that provider.
    </p>
    @if (loading()) {
      <app-ui-skeleton height="120px" />
    } @else if (failed()) {
      <p role="alert">We could not load your payment accounts.</p>
      <div>
        <app-ui-button variant="secondary" (click)="load(branchId())">Try again</app-ui-button>
      </div>
    }
    @for (p of providers(); track p.id) {
      <article class="op">
        <div class="op__head">
          <strong>{{ p.label }}</strong>
          <app-ui-badge [tone]="status(p).tone">{{ status(p).text }}</app-ui-badge>
        </div>
        @if (p.hiddenReason) {
          <p role="note">{{ p.hiddenReason }}.</p>
        }
        @for (field of p.fields; track field.key) {
          <app-ui-form-field
            [label]="field.label"
            [for]="'op-' + p.id + '-' + field.key"
            [hint]="field.secret && field.value ? 'Saved. Type a new one only to replace it.' : ''"
          >
            <app-ui-input
              [id]="'op-' + p.id + '-' + field.key"
              [type]="field.secret ? 'password' : 'text'"
              [value]="drafts()[p.id].keys[field.key]"
              [disabled]="!!saving()"
              (valueChange)="setKey(p.id, field.key, $event)"
            />
          </app-ui-form-field>
        }
        <app-ui-form-field label="Mode" [for]="'op-' + p.id + '-mode'">
          <app-ui-select
            [id]="'op-' + p.id + '-mode'"
            [options]="modes"
            [value]="drafts()[p.id].mode"
            [disabled]="!!saving()"
            (valueChange)="change(p.id, { mode: $any($event) })"
          />
        </app-ui-form-field>
        <app-ui-checkbox
          [id]="'op-' + p.id + '-enabled'"
          [label]="'Let guests pay with ' + p.label"
          [checked]="drafts()[p.id].enabled"
          [disabled]="!!saving()"
          (checkedChange)="change(p.id, { enabled: $event })"
        />
        @if (p.notifyUrl; as url) {
          <div class="op__hook">
            <span>Webhook address. Copy it into your {{ p.label }} dashboard:</span>
            <code>{{ url }}</code>
            <app-ui-button size="sm" variant="secondary" (click)="copy(url)"
              >Copy address</app-ui-button
            >
          </div>
        } @else {
          <p role="note">
            The webhook address is not ready, because the server does not know its own public
            address. Contact support.
          </p>
        }
        <div>
          <app-ui-button [disabled]="!!saving()" [loading]="saving() === p.id" (click)="save(p)"
            >Save {{ p.label }}</app-ui-button
          >
        </div>
      </article>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--gap);
    }
    p {
      margin: 0;
      font-size: var(--fs-sm);
      line-height: 1.5;
    }
    .op {
      display: grid;
      gap: 14px;
      padding: 16px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--well);
    }
    .op__head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .op__hook {
      display: grid;
      justify-items: start;
      gap: 8px;
      font-size: var(--fs-sm);
    }
    .op__hook code {
      overflow-wrap: anywhere;
    }
  `,
})
export class OnlinePaymentsComponent {
  private readonly api = inject(CheckoutApiService);
  private readonly toasts = inject(ToastService);
  private readonly dialogs = inject(DialogService);
  private readonly destroyRef = inject(DestroyRef);

  readonly branchId = input.required<string>();
  readonly providers = signal<readonly CheckoutProvider[]>([]);
  readonly drafts = signal<Record<string, Draft>>({});
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly saving = signal('');
  readonly modes: readonly UiOption[] = [
    { value: 'test', label: 'Test: no real money' },
    { value: 'live', label: 'Live: real money' },
  ];

  constructor() {
    effect(() => {
      const id = this.branchId();
      untracked(() => {
        // Never leave one branch's keys on screen for another.
        this.providers.set([]);
        if (id) this.load(id);
      });
    });
  }

  load(branchId: string): void {
    this.loading.set(true);
    this.failed.set(false);
    this.api
      .providers(branchId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          if (branchId !== this.branchId()) return;
          this.drafts.set(Object.fromEntries((rows ?? []).map((p) => [p.id, draftOf(p)])));
          this.providers.set(rows ?? []);
          this.loading.set(false);
        },
        error: () => {
          if (branchId !== this.branchId()) return;
          this.loading.set(false);
          this.failed.set(true);
        },
      });
  }

  status(p: CheckoutProvider): { text: string; tone: 'good' | 'warn' | 'neutral' } {
    if (!p.enabled) return { text: 'Off', tone: 'neutral' };
    return p.mode === 'live' ? { text: 'Live', tone: 'good' } : { text: 'Test', tone: 'warn' };
  }

  change(id: string, part: Partial<Draft>): void {
    this.drafts.update((all) => ({ ...all, [id]: { ...all[id], ...part } }));
  }

  setKey(id: string, key: string, value: string): void {
    this.change(id, { keys: { ...this.drafts()[id].keys, [key]: value } });
  }

  async save(p: CheckoutProvider): Promise<void> {
    if (this.saving()) return;
    const branchId = this.branchId();
    const draft = this.drafts()[p.id];
    // Held from here, so a second tap cannot open a second question.
    this.saving.set(p.id);
    if (draft.enabled && draft.mode === 'live') {
      const sure = await this.dialogs.confirm({
        title: `Take real payments with ${p.label}?`,
        message: `Guests at this branch will pay real money into the ${p.label} account these keys belong to. Check they are yours.`,
        confirmLabel: 'Yes, go live',
        cancelLabel: 'Cancel',
      });
      if (!sure) {
        this.saving.set('');
        return;
      }
    }
    this.api
      .saveProvider(branchId, p.id, draft)
      .pipe(finalize(() => this.saving.set('')))
      .subscribe({
        next: (saved) => {
          this.toasts.toast(`${p.label} saved`);
          if (branchId !== this.branchId()) return;
          this.change(saved.id, draftOf(saved));
          this.providers.update((rows) => rows.map((r) => (r.id === saved.id ? saved : r)));
        },
        error: (err) =>
          this.toasts.toast(showApiErrorToast(err, `Could not save ${p.label}`), { warn: true }),
      });
  }

  async copy(url: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(url);
      this.toasts.toast('Address copied');
    } catch {
      this.toasts.toast('Could not copy. Select the address and copy it yourself.', { warn: true });
    }
  }
}

function draftOf(p: CheckoutProvider): Draft {
  return {
    enabled: p.enabled,
    mode: p.mode,
    keys: Object.fromEntries(p.fields.map((f) => [f.key, f.value])),
  };
}
