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
      border-radius: var(--r-sm);
      border: 1px solid transparent;
      font: inherit;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition:
        background var(--ease) 0.18s,
        color var(--ease) 0.18s;
    }
    :host([disabled]) {
      opacity: 0.55;
      cursor: not-allowed;
    }
    :host(:focus-visible) {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }
    .ui-btn--sm {
      height: 30px;
      padding: 0 10px;
      gap: 6px;
      border-radius: 9px;
      font-size: var(--fs-xs);
    }
    .ui-btn--md {
      height: 40px;
      padding: 0 16px;
      font-size: var(--fs-md);
    }
    .ui-btn--lg {
      height: 48px;
      padding: 0 22px;
      font-size: var(--fs-lg);
    }
    :host(:hover):not([disabled]) {
      box-shadow: 0 4px 12px -6px var(--accent-glow);
      border-color: var(--line-2);
    }
    .ui-btn--primary {
      background: var(--accent);
      color: var(--accent-ink);
    }
    .ui-btn--secondary {
      background: var(--card);
      color: var(--ink);
      border-color: var(--line);
    }
    .ui-btn--ghost {
      background: transparent;
      color: var(--ink);
    }
    .ui-btn--danger {
      background: var(--bad-soft);
      color: var(--bad);
      border-color: var(--bad-soft);
    }
    .ui-btn--success {
      background: var(--good-soft);
      color: var(--good);
      border-color: var(--good-soft);
    }
    .ui-btn--warning {
      background: var(--warn-soft);
      color: var(--warn);
      border-color: var(--warn-soft);
    }
    .ui-btn--info {
      background: var(--info-soft);
      color: var(--info);
      border-color: var(--info-soft);
    }
    .ui-btn--brand {
      background: var(--brand);
      color: var(--brand-ink);
      border-color: var(--brand);
      box-shadow: 0 6px 14px -8px var(--brand);
    }
    .ui-btn--brand:hover:not([disabled]) {
      background: var(--brand-deep);
      border-color: var(--brand-deep);
    }
    :host(.ui-btn--sm.ui-btn--secondary),
    :host(.ui-btn--sm.ui-btn--danger),
    :host(.ui-btn--sm.ui-btn--success),
    :host(.ui-btn--sm.ui-btn--warning),
    :host(.ui-btn--sm.ui-btn--info) {
      background: transparent;
      color: var(--ink);
      border-color: transparent;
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
      width: 34px;
      height: 34px;
      padding: 0;
      border: 1.5px solid currentColor;
      border-radius: var(--r-full);
      background: transparent;
    }
    :host(.icon-action.ui-btn--success) {
      border-color: var(--good);
    }
    :host(.icon-action.ui-btn--info) {
      border-color: var(--info);
    }
    :host(.icon-action.ui-btn--warning) {
      border-color: var(--warn);
    }
    :host(.icon-action.ui-btn--danger) {
      border-color: var(--bad);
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
