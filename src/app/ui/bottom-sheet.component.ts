import { A11yModule } from '@angular/cdk/a11y';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';

@Component({
  selector: 'app-ui-bottom-sheet',
  imports: [A11yModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="ui-sheet"
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="heading()"
      cdkTrapFocus
    >
      <span class="ui-sheet__handle" aria-hidden="true"></span>
      <h2>{{ heading() }}</h2>
      <div class="ui-sheet__body"><ng-content /></div>
    </div>
  `,
  styles: `
    .ui-sheet {
      padding: 8px 20px 20px;
    }
    .ui-sheet__handle {
      display: block;
      width: 44px;
      height: 4px;
      margin: 0 auto 14px;
      border-radius: var(--r-full);
      background: var(--line-2);
    }
    h2 {
      margin: 0 0 12px;
      font-size: var(--fs-lg);
      color: var(--ink);
    }
    .ui-sheet__body {
      color: var(--muted);
    }
  `,
})
export class UiBottomSheetComponent {
  /** Sheet heading, also used as the accessible name. */
  readonly title = input('');
  private readonly ref = inject(DialogRef);
  private readonly data = inject<{ title?: string }>(DIALOG_DATA, { optional: true });

  readonly heading = () => this.title() || this.data?.title || 'Details';

  close(): void {
    this.ref.close();
  }
}
