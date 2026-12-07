import { A11yModule } from '@angular/cdk/a11y';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';

@Component({
  selector: 'app-ui-dialog',
  imports: [A11yModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="ui-dialog"
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="heading()"
      cdkTrapFocus
    >
      <div class="ui-dialog__head">
        <h2>{{ heading() }}</h2>
        <button type="button" class="ui-dialog__close" aria-label="Close dialog" (click)="close()">
          ✕
        </button>
      </div>
      <div class="ui-dialog__body"><ng-content /></div>
      <div class="ui-dialog__actions"><ng-content select="[dialog-actions]" /></div>
    </div>
  `,
  styles: `
    .ui-dialog {
      min-width: 300px;
      max-width: 90vw;
    }
    .ui-dialog__head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    h2 {
      margin: 0;
      font-size: var(--fs-xl);
      color: var(--ink);
    }
    .ui-dialog__close {
      background: none;
      border: 0;
      color: var(--muted);
      cursor: pointer;
    }
    .ui-dialog__body {
      margin-top: 12px;
      color: var(--muted);
    }
    .ui-dialog__actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 16px;
    }
    button:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }
  `,
})
export class UiDialogComponent {
  /** Dialog heading, also used as the accessible name. */
  readonly title = input('');
  private readonly ref = inject(DialogRef);
  private readonly data = inject<{ title?: string }>(DIALOG_DATA, { optional: true });

  readonly heading = () => this.title() || this.data?.title || 'Dialog';

  close(): void {
    this.ref.close();
  }
}
