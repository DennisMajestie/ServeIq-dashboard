import {
  Component,
  DestroyRef,
  ElementRef,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { ShellSearchResult, ShellSearchService } from './shell-search.service';
import { UiService } from './ui.service';

interface PaletteEntry {
  readonly id: string;
  readonly kind: 'page' | 'record';
  readonly label: string;
  readonly detail: string;
  readonly path: string;
  readonly icon: string;
}

const QUICK_ACTIONS: readonly Omit<PaletteEntry, 'kind'>[] = [
  {
    id: 'quick-open-shift',
    label: 'Open Shift',
    detail: 'Quick action',
    path: '/shifts',
    icon: 'M12 3.5v8M7 6.3a7 7 0 1 0 10 0',
  },
  {
    id: 'quick-order-queue',
    label: 'Order Queue',
    detail: 'Quick action',
    path: '/order-queue',
    icon: 'M6 4h12v16l-2-1.5L14 20l-2-1.5L10 20l-2-1.5L6 20zM9 9h6M9 13h4',
  },
  {
    id: 'quick-kds',
    label: 'Kitchen Display',
    detail: 'Quick action',
    path: '/kds',
    icon: 'M4 5h16v14H4zM8 9h8M8 13h5',
  },
  {
    id: 'quick-add-item',
    label: 'Add Menu Item',
    detail: 'Quick action',
    path: '/menu',
    icon: 'M12 5v14M5 12h14',
  },
  {
    id: 'quick-waiter-calls',
    label: 'Waiter Calls',
    detail: 'Quick action',
    path: '/waiter-calls',
    icon: 'M6 16h12l-1.5-2.5V10a4.5 4.5 0 1 0-9 0v3.5zM10 19a2 2 0 0 0 4 0',
  },
];

const RECORD_ICONS: Record<ShellSearchResult['type'], string> = {
  table: 'M4 7h16v4H4zM6 11v8M18 11v8M9 11v4h6v-4',
  staff: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20a8 8 0 0 1 16 0',
  order: 'M6 4h12v16l-2-1.5L14 20l-2-1.5L10 20l-2-1.5L6 20zM9 9h6M9 13h4',
};

@Component({
  selector: 'app-finder',
  template: `
    @if (ui.paletteOpen()) {
      <div class="scrim" (click)="close()"></div>
      <div
        #dialog
        class="finder"
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        (keydown)="onKey($event)"
      >
        <div class="finder__in">
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5"></circle>
            <path d="m16 16 4 4"></path>
          </svg>
          <input
            #input
            type="text"
            role="combobox"
            aria-label="Search pages, tables, tabs, or staff"
            placeholder="Search pages, tables, tabs, or staff…"
            aria-controls="finder-results"
            [value]="ui.paletteQuery()"
            [attr.aria-activedescendant]="activeId()"
            (input)="onInput($event)"
          />
          <span class="kbd">esc</span>
        </div>
        <div id="finder-results" class="finder__list" role="listbox">
          @if (pageEntries().length) {
            <span class="finder__group">Pages</span>
            @for (item of pageEntries(); track item.id; let i = $index) {
              <button
                type="button"
                class="finder__item"
                role="option"
                [id]="'fh-' + item.id"
                [attr.aria-selected]="i === ui.activeIndex()"
                (pointermove)="ui.activeIndex.set(i)"
                (click)="run(item)"
              >
                <span class="finder__ico">
                  <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
                    <path [attr.d]="item.icon"></path>
                  </svg>
                </span>
                <span class="cell__text">
                  <b>{{ item.label }}</b>
                  <small>{{ item.detail }}</small>
                </span>
              </button>
            }
          }

          @if (quickEntries().length) {
            <span class="finder__group">Quick actions</span>
            @for (item of quickEntries(); track item.id; let i = $index) {
              @let idx = pageEntries().length + i;
              <button
                type="button"
                class="finder__item"
                role="option"
                [id]="'fh-' + item.id"
                [attr.aria-selected]="idx === ui.activeIndex()"
                (pointermove)="ui.activeIndex.set(idx)"
                (click)="run(item)"
              >
                <span class="finder__ico">
                  <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
                    <path [attr.d]="item.icon"></path>
                  </svg>
                </span>
                <span class="cell__text">
                  <b>{{ item.label }}</b>
                  <small>{{ item.detail }}</small>
                </span>
              </button>
            }
          }

          @if (recordEntries().length) {
            <span class="finder__group">Tables, Tabs &amp; Staff</span>
            @for (item of recordEntries(); track item.id; let i = $index) {
              @let idx = pageEntries().length + quickEntries().length + i;
              <button
                type="button"
                class="finder__item"
                role="option"
                [id]="'fh-' + item.id"
                [attr.aria-selected]="idx === ui.activeIndex()"
                (pointermove)="ui.activeIndex.set(idx)"
                (click)="run(item)"
              >
                <span class="finder__ico">
                  <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
                    <path [attr.d]="item.icon"></path>
                  </svg>
                </span>
                <span class="cell__text">
                  <b>{{ item.label }}</b>
                  <small>{{ item.detail }}</small>
                </span>
              </button>
            }
          } @else if (searchingRecords()) {
            <span class="finder__group">Searching records…</span>
          }

          @if (!allEntries().length && !searchingRecords()) {
            <span class="finder__group">No matches</span>
          }
        </div>
        <div class="finder__foot">
          <span>↑↓ to navigate</span>
          <span>↵ to select</span>
          <span>esc to close</span>
        </div>
      </div>
    }
  `,
})
export class FinderComponent {
  readonly ui = inject(UiService);
  private readonly router = inject(Router);
  private readonly searchService = inject(ShellSearchService);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('input') private input?: ElementRef<HTMLInputElement>;
  @ViewChild('dialog') private dialog?: ElementRef<HTMLElement>;

  private restoreTo: HTMLElement | null = null;
  private readonly query$ = new Subject<string>();

  readonly recordResults = signal<readonly ShellSearchResult[]>([]);
  readonly searchingRecords = signal(false);

  readonly pageEntries = computed<readonly PaletteEntry[]>(() =>
    this.ui.filteredFinder().map((item) => ({
      id: item.id,
      kind: 'page',
      label: item.label,
      detail: item.detail,
      path: item.path,
      icon: item.icon,
    })),
  );

  readonly quickEntries = computed<readonly PaletteEntry[]>(() => {
    const query = this.ui.paletteQuery().trim().toLowerCase();
    return QUICK_ACTIONS.filter(
      (action) =>
        !query ||
        action.label.toLowerCase().includes(query) ||
        action.path.toLowerCase().includes(query),
    ).map((action) => ({ ...action, kind: 'page' as const }));
  });

  readonly recordEntries = computed<readonly PaletteEntry[]>(() =>
    this.recordResults().map((item) => ({
      id: item.id,
      kind: 'record',
      label: item.label,
      detail: item.subtitle,
      path: item.route,
      icon: RECORD_ICONS[item.type],
    })),
  );

  readonly allEntries = computed<readonly PaletteEntry[]>(() => [
    ...this.pageEntries(),
    ...this.quickEntries(),
    ...this.recordEntries(),
  ]);

  readonly activeId = computed(() => {
    const item = this.allEntries()[this.ui.activeIndex()];
    return item ? `fh-${item.id}` : undefined;
  });

  constructor() {
    this.searchService
      .connectSearch(this.query$)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((results) => {
        this.searchingRecords.set(false);
        this.recordResults.set(results);
      });

    effect(() => {
      if (!this.ui.paletteOpen()) {
        this.recordResults.set([]);
        this.searchingRecords.set(false);
        this.query$.next('');
        if (this.restoreTo) {
          this.restoreTo.focus({ preventScroll: true });
          this.restoreTo = null;
        }
        return;
      }
      this.restoreTo =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      queueMicrotask(() => this.input?.nativeElement.focus({ preventScroll: true }));
    });
  }

  onInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.ui.paletteQuery.set(value);
    this.ui.activeIndex.set(0);
    if (value.trim().length < 2) {
      this.searchingRecords.set(false);
      this.recordResults.set([]);
    } else {
      this.searchingRecords.set(true);
    }
    this.query$.next(value);
  }

  onKey(event: KeyboardEvent): void {
    const items = this.allEntries();
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.close();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.ui.activeIndex.set(
        items.length ? Math.min(items.length - 1, this.ui.activeIndex() + 1) : 0,
      );
      this.scrollActive();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.ui.activeIndex.set(items.length ? Math.max(0, this.ui.activeIndex() - 1) : 0);
      this.scrollActive();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const item = items[this.ui.activeIndex()];
      if (item) this.run(item);
    } else if (event.key === 'Tab') {
      this.trapFocus(event);
    }
  }

  run(item: PaletteEntry): void {
    this.close();
    void this.router.navigateByUrl(item.path);
  }

  close(): void {
    this.ui.togglePalette(false);
  }

  private trapFocus(event: KeyboardEvent): void {
    const host = this.dialog?.nativeElement;
    if (!host) return;
    const focusable = Array.from(
      host.querySelectorAll<HTMLElement>('input, button:not([disabled])'),
    );
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  private scrollActive(): void {
    document.getElementById(this.activeId() ?? '')?.scrollIntoView({ block: 'nearest' });
  }
}
