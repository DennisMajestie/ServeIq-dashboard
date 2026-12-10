import { Component, ElementRef, ViewChild, effect, inject } from '@angular/core';
import { UiService } from './ui.service';

@Component({
  selector: 'app-overlays',
  template: `
    @if (ui.shortcutsOpen()) {
      <div class="scrim" (click)="closeShortcuts()"></div>
      <div
        #shortcuts
        class="modal"
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
        (keydown)="onShortcutsKey($event)"
      >
        <div class="modal__head">
          <h2>Keyboard shortcuts</h2>
          <button type="button" class="ibtn ibtn--sm" aria-label="Close" (click)="closeShortcuts()">
            ✕
          </button>
        </div>
        <div class="modal__body">
          <div class="lrow">
            <span class="lrow__text"><b>Search</b><small>Open the finder</small></span
            ><span class="kbd">⌘ K</span>
          </div>
          <div class="lrow">
            <span class="lrow__text"><b>Toggle theme</b><small>Light or dark</small></span
            ><span class="kbd">T</span>
          </div>
          <div class="lrow">
            <span class="lrow__text"><b>Fold the sidebar</b><small>Wide screens</small></span
            ><span class="kbd">[</span>
          </div>
          <div class="lrow">
            <span class="lrow__text"
              ><b>Close an overlay</b><small>Popovers and dialogs</small></span
            ><span class="kbd">Esc</span>
          </div>
        </div>
      </div>
    }
    @if (ui.tooltip(); as tip) {
      <span class="tip" [style.left.px]="tip.x" [style.top.px]="tip.y">{{ tip.text }}</span>
    }
  `,
  styles: `
  `,
})
export class OverlaysComponent {
  readonly ui = inject(UiService);

  @ViewChild('shortcuts') private shortcuts?: ElementRef<HTMLElement>;

  private restoreTo: HTMLElement | null = null;

  constructor() {
    effect(() => {
      const open = !!this.ui.popover() || this.ui.shortcutsOpen();
      if (!open) {
        if (this.restoreTo) {
          this.restoreTo.focus({ preventScroll: true });
          this.restoreTo = null;
        }
        return;
      }
      if (this.restoreTo) return;
      this.restoreTo =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      queueMicrotask(() =>
        this.shortcuts?.nativeElement.querySelector<HTMLElement>('button')?.focus(),
      );
    });
  }

  closeShortcuts(): void {
    this.ui.shortcutsOpen.set(false);
  }

  onShortcutsKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeShortcuts();
      return;
    }
    this.trap(event, this.shortcuts?.nativeElement);
  }

  private trap(event: KeyboardEvent, host?: HTMLElement): void {
    if (event.key !== 'Tab' || !host) return;
    const items = Array.from(host.querySelectorAll<HTMLElement>('button, a[href]'));
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
}
