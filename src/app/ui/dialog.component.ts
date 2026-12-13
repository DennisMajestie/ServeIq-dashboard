import { A11yModule } from '@angular/cdk/a11y';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';

@Component({
  selector: 'app-ui-dialog',
  imports: [A11yModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.ui-dialog--centered]': 'centered()' },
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
      padding-bottom: 14px;
      border-bottom: 1px solid var(--line);
    }
    h2 {
      margin: 0;
      font-size: var(--fs-xl);
      font-weight: 600;
      color: var(--ink);
    }
    .ui-dialog__close {
      width: 32px;
      height: 32px;
      display: grid;
      place-items: center;
      border: 1px solid var(--line);
      border-radius: var(--r-full);
      background: var(--card);
      color: var(--muted);
      cursor: pointer;
      transition:
        background var(--ease) 0.18s,
        color var(--ease) 0.18s,
        border-color var(--ease) 0.18s;
    }
    .ui-dialog__close:hover {
      background: var(--accent-soft);
      color: var(--accent-text);
      border-color: var(--accent);
    }
    .ui-dialog__body {
      margin-top: 16px;
      padding: 2px;
      color: var(--muted);
    }
    .ui-dialog__actions {
      display: flex;
      align-items: center;
      justify-content: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 18px;
      padding-top: 16px;
      border-top: 1px solid var(--line);
    }
    .ui-dialog__actions > * {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
    button:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }
    :host(.ui-dialog--centered) .ui-dialog__head {
      position: relative;
      justify-content: center;
      text-align: center;
    }
    :host(.ui-dialog--centered) .ui-dialog__close {
      position: absolute;
      right: 0;
      top: 50%;
      transform: translateY(-50%);
    }
    :host(.ui-dialog--centered) .ui-dialog__body {
      text-align: center;
    }
  `,
})
export class UiDialogComponent {
  /** Dialog heading, also used as the accessible name. */
  readonly title = input('');
  /** Centre the heading and body, as used by quick-create dialogs. */
  readonly centered = input(false);
  private readonly ref = inject(DialogRef);
  private readonly data = inject<{ title?: string }>(DIALOG_DATA, { optional: true });

  readonly heading = () => this.title() || this.data?.title || 'Dialog';

  close(): void {
    this.ref.close();
  }
}
