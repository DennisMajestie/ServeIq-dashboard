import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastMotionDirective } from './toast-motion.directive';
import { ToastService } from './toast.service';

@Component({
  selector: 'app-toasts',
  imports: [ToastMotionDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toasts" aria-live="polite" aria-atomic="false">
      @for (toast of toasts.items(); track toast.id) {
        <div class="toast" [class.is-warn]="toast.warn" appToastMotion role="status">
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
            <path
              [attr.d]="
                toast.warn ? 'M12 8v5M12 17h.01M12 3.5 2.5 20h19z' : 'm7 12.5 3.5 3.5L18 8.5'
              "
            ></path>
          </svg>
          <span>{{ toast.text }}</span>
          @if (toast.undo) {
            <button type="button" (click)="toasts.undo(toast.id)">Undo</button>
          }
        </div>
      }
    </div>
  `,
})
export class ToastsComponent {
  readonly toasts = inject(ToastService);
}
