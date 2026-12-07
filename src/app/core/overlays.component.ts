import { Component, ElementRef, ViewChild, effect, inject, input, output } from '@angular/core';
import { Router } from '@angular/router';
import { ThemeService } from './theme.service';
import { UiService } from './ui.service';

@Component({
  selector: 'app-overlays',
  template: `
    @if (ui.popover() === 'account') {
      <div
        #menu
        class="pop menu account-pop"
        role="menu"
        aria-label="Account"
        (keydown)="onKey($event)"
      >
        <span class="menu__label">{{ userName() }} · {{ roleLabel() }}</span>
        <div class="menu__sep"></div>
        <span class="menu__label">Appearance</span>
        <button type="button" role="menuitem" class="menu__item" (click)="setTheme('dark')">
          Dark
        </button>
        <button type="button" role="menuitem" class="menu__item" (click)="setTheme('light')">
          Light
        </button>
        <div class="menu__sep"></div>
        <button type="button" role="menuitem" class="menu__item" (click)="go(homePath())">
          Dashboard
        </button>
        <button type="button" role="menuitem" class="menu__item" (click)="showShortcuts()">
          Keyboard shortcuts <span class="kbd">?</span>
        </button>
        <div class="menu__sep"></div>
        <button
          type="button"
          role="menuitem"
          class="menu__item menu__item--danger"
          (click)="logout()"
        >
          Logout
        </button>
      </div>
    }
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
    .account-pop {
      top: 84px;
      right: 24px;
      background: var(--panel);
      box-shadow: var(--shadow-lg);
      border: 1px solid var(--line);
    }
  `,
})
export class OverlaysComponent {
  readonly ui = inject(UiService);
  private readonly theme = inject(ThemeService);
  private readonly router = inject(Router);

  readonly userName = input('Admin');
  readonly roleLabel = input('Staff');
  readonly homePath = input('/dashboard');
  readonly logoutRequested = output<void>();

  @ViewChild('menu') private menu?: ElementRef<HTMLElement>;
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
      queueMicrotask(() => {
        if (this.menu) this.menu.nativeElement.querySelector<HTMLElement>('button')?.focus();
        else this.shortcuts?.nativeElement.querySelector<HTMLElement>('button')?.focus();
      });
    });
  }

  setTheme(mode: 'dark' | 'light'): void {
    this.theme.set(mode);
    this.ui.closePopovers();
  }

  go(path: string): void {
    this.ui.closePopovers();
    void this.router.navigateByUrl(path);
  }

  showShortcuts(): void {
    this.ui.closePopovers();
    this.ui.shortcutsOpen.set(true);
  }

  closeShortcuts(): void {
    this.ui.shortcutsOpen.set(false);
  }

  logout(): void {
    this.ui.closePopovers();
    this.logoutRequested.emit();
  }

  onShortcutsKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeShortcuts();
      return;
    }
    this.trap(event, this.shortcuts?.nativeElement);
  }

  onKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.ui.closePopovers();
      return;
    }
    if (event.key !== 'Tab' || !this.menu) return;
    this.trap(event, this.menu.nativeElement);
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
