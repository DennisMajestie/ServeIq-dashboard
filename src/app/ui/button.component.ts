import { ChangeDetectionStrategy, Component, ElementRef, input, inject } from '@angular/core';
import { IconName, UiIconComponent } from './icon.component';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'success'
  | 'warning'
  | 'info'
  | 'brand';
export type ButtonSize = 'sm' | 'md' | 'lg';
export type ButtonType = 'button' | 'submit' | 'reset';

@Component({
  selector: 'app-ui-button',
  imports: [UiIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'button',
    tabindex: '0',
    '[class]': '"ui-btn ui-btn--" + variant() + " ui-btn--" + size()',
    '[attr.disabled]': 'disabled() || loading() ? "" : null',
    '[attr.aria-disabled]': 'disabled() || loading() ? "true" : null',
    '[attr.aria-busy]': 'loading()',
    '(click)': 'onClick($event)',
    '(keydown)': 'onKey($event)',
  },
  template: `
    @if (loading()) {
      <span class="ui-btn__spinner" aria-hidden="true"></span>
    } @else if (icon()) {
      <app-ui-icon [name]="icon()!" [size]="iconSize()" aria-hidden="true" />
    }
    <ng-content />
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      border: 1px solid transparent;
      border-radius: var(--r-sm);
      font: inherit;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition:
        background var(--ease) 0.18s,
        color var(--ease) 0.18s,
        border-color var(--ease) 0.18s,
        box-shadow var(--ease) 0.18s,
        transform var(--ease) 0.18s;
    }
    :host([disabled]) {
      opacity: 0.5;
      cursor: not-allowed;
      box-shadow: none;
    }
    :host(:focus-visible) {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }
    :host(:active):not([disabled]) {
      transform: translateY(1px);
    }
    :host(.ui-btn--sm) {
      height: 30px;
      padding: 0 10px;
      gap: 6px;
      border-radius: var(--r-sm);
      font-size: var(--fs-xs);
    }
    :host(.ui-btn--md) {
      height: 40px;
      padding: 0 16px;
      font-size: var(--fs-md);
    }
    :host(.ui-btn--lg) {
      height: 48px;
      padding: 0 22px;
      font-size: var(--fs-lg);
    }
    :host(.ui-btn--primary) {
      background: var(--accent);
      color: var(--accent-ink);
      box-shadow: var(--shadow-sm);
    }
    :host(.ui-btn--primary:hover:not([disabled])) {
      background: var(--accent-hi);
      box-shadow: var(--shadow);
    }
    :host(.ui-btn--secondary) {
      background: var(--card);
      color: var(--ink);
      border-color: var(--line);
      box-shadow: var(--shadow-sm);
    }
    :host(.ui-btn--secondary:hover:not([disabled])) {
      background: var(--card-2);
      border-color: var(--line-2);
    }
    :host(.ui-btn--ghost) {
      background: transparent;
      color: var(--ink);
    }
    :host(.ui-btn--ghost:hover:not([disabled])) {
      background: var(--well);
    }
    :host(.ui-btn--danger) {
      background: var(--bad-soft);
      color: var(--bad);
      border-color: color-mix(in oklab, var(--bad) 22%, var(--bad-soft));
    }
    :host(.ui-btn--danger:hover:not([disabled])) {
      background: color-mix(in oklab, var(--bad) 14%, var(--bad-soft));
      border-color: color-mix(in oklab, var(--bad) 40%, var(--bad-soft));
    }
    :host(.ui-btn--success) {
      background: var(--good-soft);
      color: var(--good);
      border-color: color-mix(in oklab, var(--good) 22%, var(--good-soft));
    }
    :host(.ui-btn--warning) {
      background: var(--warn-soft);
      color: var(--warn);
      border-color: color-mix(in oklab, var(--warn) 22%, var(--warn-soft));
    }
    :host(.ui-btn--info) {
      background: var(--info-soft);
      color: var(--info);
      border-color: color-mix(in oklab, var(--info) 22%, var(--info-soft));
    }
    :host(.ui-btn--brand) {
      background: var(--brand);
      color: var(--brand-ink);
      border-color: var(--brand);
      box-shadow: var(--shadow-sm);
    }
    :host(.ui-btn--brand:hover:not([disabled])) {
      background: var(--brand-deep);
      border-color: var(--brand-deep);
      box-shadow: var(--shadow);
    }
    :host(.ui-btn--sm.ui-btn--secondary),
    :host(.ui-btn--sm.ui-btn--danger),
    :host(.ui-btn--sm.ui-btn--success),
    :host(.ui-btn--sm.ui-btn--warning),
    :host(.ui-btn--sm.ui-btn--info) {
      padding: 0 4px;
      background: transparent;
      color: var(--ink);
      border-color: transparent;
      box-shadow: none;
    }
    :host(.ui-btn--sm.ui-btn--danger) app-ui-icon {
      color: var(--bad);
    }
    :host(.ui-btn--sm.ui-btn--success) app-ui-icon {
      color: var(--good);
    }
    :host(.ui-btn--sm.ui-btn--warning) app-ui-icon {
      color: var(--warn);
    }
    :host(.ui-btn--sm.ui-btn--info) app-ui-icon {
      color: var(--info);
    }
    :host(.icon-action) {
      width: 36px;
      height: 36px;
      padding: 0;
      border-color: transparent;
      border-radius: var(--r-full);
      background: transparent;
      color: var(--muted);
      box-shadow: none;
    }
    :host(.icon-action):hover:not([disabled]) {
      background: var(--well);
      color: var(--accent-text);
      box-shadow: none;
    }
    .ui-btn__spinner {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      border: 2px solid currentColor;
      border-right-color: transparent;
      animation: ui-spin 0.7s linear infinite;
    }
    @keyframes ui-spin {
      to {
        transform: rotate(360deg);
      }
    }
  `,
})
export class UiButtonComponent {
  private readonly el = inject(ElementRef);

  /** Visual style of the button. */
  readonly variant = input<ButtonVariant>('primary');
  /** Height and padding preset. */
  readonly size = input<ButtonSize>('md');
  /** Native button type; submit/reset trigger the parent form. */
  readonly type = input<ButtonType>('button');
  /** Leading inline icon, shown alongside the button text. */
  readonly icon = input<IconName | null>(null);
  /** Size of the leading icon in pixels. */
  readonly iconSize = input(16);
  /** Blocks interaction and applies the disabled state. */
  readonly disabled = input(false);
  /** Shows a spinner, sets aria-busy and blocks interaction. */
  readonly loading = input(false);

  onClick(event: MouseEvent): void {
    if (this.disabled() || this.loading()) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    const t = this.type();
    if (t === 'submit' || t === 'reset') {
      const form = (this.el.nativeElement as HTMLElement).closest('form');
      if (form) {
        event.preventDefault();
        if (t === 'submit') form.requestSubmit();
        else form.reset();
      }
    }
  }

  onKey(event: KeyboardEvent): void {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (this.disabled() || this.loading()) return;
    event.preventDefault();
    (event.currentTarget as HTMLElement).click();
  }
}
