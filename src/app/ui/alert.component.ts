import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { UiIconComponent, type IconName } from './icon.component';

export type AlertTone = 'brand' | 'info' | 'good' | 'warn' | 'bad';

const DEFAULT_ICON: Record<AlertTone, IconName> = {
  brand: 'info',
  info: 'info',
  good: 'check',
  warn: 'alert',
  bad: 'alert',
};

/**
 * The one alert/banner used across the dashboard: a tinted card with a ring icon, an optional
 * title, the message as projected content, and optional actions (`<app-ui-button alertAction>`).
 * Text stays in ink/muted for contrast in both themes; only the ring and tint carry the tone.
 */
@Component({
  selector: 'app-ui-alert',
  imports: [UiIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'ui-alert',
    '[attr.data-tone]': 'tone()',
    '[class.ui-alert--compact]': 'compact()',
    '[attr.role]': 'resolvedRole()',
  },
  template: `
    <span class="ui-alert__mark" aria-hidden="true">
      <app-ui-icon [name]="resolvedIcon()" [size]="compact() ? 16 : 20" />
    </span>
    <div class="ui-alert__body">
      @if (title()) {
        <strong class="ui-alert__title">{{ title() }}</strong>
      }
      <div class="ui-alert__message"><ng-content /></div>
    </div>
    <div class="ui-alert__actions"><ng-content select="[alertAction]" /></div>
  `,
  styles: `
    :host {
      --tone: var(--brand);
      --tone-soft: var(--brand-soft);
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      gap: 14px;
      padding: 14px 16px;
      border: 1px solid color-mix(in oklab, var(--tone) 26%, var(--line));
      border-radius: var(--r-md);
      background: linear-gradient(var(--tone-soft), var(--tone-soft)), var(--card);
      color: var(--ink);
    }
    :host([data-tone='info']) {
      --tone: var(--info);
      --tone-soft: var(--info-soft);
    }
    :host([data-tone='good']) {
      --tone: var(--good);
      --tone-soft: var(--good-soft);
    }
    :host([data-tone='warn']) {
      --tone: var(--warn);
      --tone-soft: var(--warn-soft);
    }
    :host([data-tone='bad']) {
      --tone: var(--bad);
      --tone-soft: var(--bad-soft);
    }
    :host(.ui-alert--compact) {
      gap: 10px;
      padding: 10px 12px;
    }
    .ui-alert__mark {
      width: 40px;
      height: 40px;
      flex: none;
      display: grid;
      place-items: center;
      border: 2px solid var(--tone);
      border-radius: var(--r-full);
      background: var(--tone-soft);
      color: var(--tone);
    }
    :host(.ui-alert--compact) .ui-alert__mark {
      width: 30px;
      height: 30px;
      border-width: 1.5px;
    }
    .ui-alert__body {
      display: grid;
      gap: 3px;
      min-width: 0;
    }
    .ui-alert__title {
      font-size: var(--fs-md);
      font-weight: 700;
      color: var(--ink);
    }
    .ui-alert__message {
      font-size: var(--fs-sm);
      line-height: 1.5;
      color: var(--muted);
      overflow-wrap: anywhere;
    }
    .ui-alert__body:not(:has(.ui-alert__title)) .ui-alert__message {
      color: var(--ink);
      font-weight: 500;
    }
    .ui-alert__message ::ng-deep strong {
      color: var(--ink);
    }
    .ui-alert__actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      justify-content: flex-end;
    }
    .ui-alert__actions:empty {
      display: none;
    }
    @media (max-width: 560px) {
      :host {
        grid-template-columns: auto minmax(0, 1fr);
      }
      .ui-alert__actions {
        grid-column: 2 / -1;
        justify-content: flex-start;
      }
    }
  `,
})
export class UiAlertComponent {
  /** Colour family: brand (attention), info, good, warn (partial or degraded), bad (failed). */
  readonly tone = input<AlertTone>('brand');
  /** Optional bold first line. */
  readonly title = input('');
  /** Icon in the ring; defaults by tone. */
  readonly icon = input<IconName | null>(null);
  /** Tighter padding and a smaller ring, for alerts inside cards and forms. */
  readonly compact = input(false, { transform: booleanAttribute });
  /** ARIA role; defaults to `alert` for bad, `status` for warn, none otherwise. */
  readonly role = input<'alert' | 'status' | 'note' | null>(null);

  protected readonly resolvedIcon = computed(() => this.icon() ?? DEFAULT_ICON[this.tone()]);
  protected readonly resolvedRole = computed(() => {
    const role = this.role();
    if (role) return role;
    const tone = this.tone();
    return tone === 'bad' ? 'alert' : tone === 'warn' ? 'status' : null;
  });
}
