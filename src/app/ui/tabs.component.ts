import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map, startWith } from 'rxjs/operators';

export interface UiTabItem {
  readonly id: string;
  readonly label: string;
  readonly path?: string;
}

@Component({
  selector: 'app-ui-tabs',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="ui-tabs" role="tablist" [attr.aria-label]="label()" (keydown)="onKey($event)">
      <span
        class="ui-tabs__indicator"
        [style.width.%]="items().length ? 100 / items().length : 100"
        [style.transform]="'translateX(' + activeIndex() * 100 + '%)'"
      ></span>
      @for (item of items(); track item.id) {
        @if (item.path) {
          <a
            class="ui-tabs__tab"
            role="tab"
            [routerLink]="item.path"
            [attr.aria-current]="activeId() === item.id ? 'page' : null"
            [attr.tabindex]="activeId() === item.id ? 0 : -1"
            [id]="'uitab-' + item.id"
            >{{ item.label }}</a
          >
        } @else {
          <button
            type="button"
            class="ui-tabs__tab"
            role="tab"
            [attr.aria-selected]="activeId() === item.id"
            [attr.tabindex]="activeId() === item.id ? 0 : -1"
            [id]="'uitab-' + item.id"
            (click)="selectLocal(item.id)"
          >
            {{ item.label }}
          </button>
        }
      }
    </nav>
  `,
  styles: `
    .ui-tabs {
      position: relative;
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: 1fr;
      border-bottom: 1px solid var(--line);
    }
    .ui-tabs__tab {
      padding: 12px 8px;
      text-align: center;
      color: var(--muted);
      text-decoration: none;
      font-size: var(--fs-md);
      font-weight: 600;
      background: transparent;
      border: 0;
      cursor: pointer;
      transition: color var(--ease) 0.18s;
    }
    .ui-tabs__tab:hover {
      color: var(--ink);
    }
    .ui-tabs__tab[aria-current='page'],
    .ui-tabs__tab[aria-selected='true'] {
      color: var(--accent-text);
    }
    .ui-tabs__tab:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: -2px;
    }
    .ui-tabs__indicator {
      position: absolute;
      bottom: 0;
      left: 0;
      height: 2px;
      background: var(--accent);
      transition: transform 0.28s var(--ease);
      pointer-events: none;
    }
    /* On a phone the row scrolls, so the sliding marker gives way to one on the tab. */
    @media (max-width: 720px) {
      .ui-tabs {
        grid-auto-columns: minmax(max-content, 1fr);
        overflow-x: auto;
        scrollbar-width: none;
      }
      .ui-tabs__tab {
        padding-inline: 14px;
        white-space: nowrap;
      }
      .ui-tabs__indicator {
        display: none;
      }
      .ui-tabs__tab[aria-current='page'],
      .ui-tabs__tab[aria-selected='true'] {
        box-shadow: inset 0 -2px 0 var(--accent);
      }
    }
  `,
})
export class UiTabsComponent {
  /** Tabs to render; supply `path` for routed tabs or bind `active` for local tabs. */
  readonly items = input.required<readonly UiTabItem[]>();
  /** Accessible label for the tablist. */
  readonly label = input('Sections');
  /** Two-way bound active tab id when using non-routed local tabs. */
  readonly active = model<string | null>(null);

  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map(() => this.router.url),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  readonly activeId = computed(() => {
    const local = this.active();
    if (local) return local;
    const items = this.items();
    const hasPaths = items.some((item) => !!item.path);
    if (!hasPaths) return items[0]?.id ?? '';
    const path = this.url().split('?')[0];
    return (
      items.find((item) => item.path && (path === item.path || path.startsWith(`${item.path}/`)))
        ?.id ??
      items[0]?.id ??
      ''
    );
  });

  readonly activeIndex = computed(() =>
    Math.max(
      0,
      this.items().findIndex((item) => item.id === this.activeId()),
    ),
  );

  selectLocal(id: string): void {
    this.active.set(id);
  }

  onKey(event: KeyboardEvent): void {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const items = this.items();
    if (!items.length) return;
    const delta = event.key === 'ArrowRight' ? 1 : -1;
    const next = (this.activeIndex() + delta + items.length) % items.length;
    const item = items[next];
    if (!item) return;
    if (item.path) void this.router.navigateByUrl(item.path);
    else this.active.set(item.id);
  }
}
