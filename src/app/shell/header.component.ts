import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { Subject } from 'rxjs';
import { BranchContextService } from '../core/branch-context.service';
import { ShellSearchResult, ShellSearchService } from '../core/shell-search.service';
import { ThemeService } from '../core/theme.service';
import { UiService } from '../core/ui.service';
import { UiIconComponent } from '../ui/icon.component';

@Component({
  selector: 'app-header',
  imports: [RouterLink, UiIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="top">
      <div class="top__bar pane">
        <button
          type="button"
          class="ibtn ibtn--sm mobile-menu-btn"
          aria-label="Open navigation menu"
          (click)="mobileMenuToggle.emit()"
        >
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16"></path>
          </svg>
        </button>

        <a class="mark mark--top" [routerLink]="homePath()" aria-label="ServeIQ home">
          <img class="mark__logo" src="/ServeIQ.png" alt="ServeIQ" />
        </a>

        <span class="top__title">{{ title() }}</span>

        <div class="search-wrap">
          <div class="top__search search-box">
            <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5"></circle>
              <path d="m16 16 4 4"></path>
            </svg>
            <input
              type="search"
              class="search-input"
              aria-label="Search orders, tables, or staff"
              placeholder="Search orders, tables, or staff..."
              [value]="searchQuery()"
              (input)="onSearchInput($event)"
              (focus)="onSearchFocus()"
              (blur)="onSearchBlur()"
              (keydown.escape)="closeSearchDropdown()"
            />
            <button
              type="button"
              class="kbd palette-trigger"
              aria-label="Open command palette"
              (click)="ui.togglePalette(true)"
            >
              ⌘K
            </button>
          </div>

          <button
            type="button"
            class="ibtn mobile-search-btn"
            aria-label="Search pages and records"
            (click)="ui.togglePalette(true)"
          >
            <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5"></circle>
              <path d="m16 16 4 4"></path>
            </svg>
          </button>

          @if (showDropdown()) {
            <div class="search-dropdown pane" role="listbox" aria-label="Search results">
              @if (searching()) {
                <div class="search-empty">Searching…</div>
              } @else {
                @for (item of searchResults(); track item.id) {
                  <button
                    type="button"
                    class="search-item"
                    role="option"
                    aria-selected="false"
                    (mousedown)="$event.preventDefault()"
                    (click)="navigateToResult(item)"
                  >
                    <app-ui-icon
                      [name]="
                        item.type === 'table' ? 'grid' : item.type === 'staff' ? 'user' : 'card'
                      "
                      [size]="16"
                    />
                    <span class="search-item__text">
                      <b>{{ item.label }}</b>
                      <small>{{ item.subtitle }}</small>
                    </span>
                  </button>
                } @empty {
                  <div class="search-empty">No results found</div>
                }
              }
            </div>
          }
        </div>

        <div class="tools">
          @if (!isSuperAdmin() && branchContext.branches().length > 0) {
            <label class="sr" for="header-branch-select">Active branch</label>
            <select
              id="header-branch-select"
              class="branch-select"
              aria-label="Active branch"
              [value]="branchContext.activeBranchId()"
              (change)="onBranchSelect($event)"
            >
              <option value="">All Branches</option>
              @for (branch of branchContext.branches(); track branch.id) {
                <option [value]="branch.id">{{ branch.name }}</option>
              }
            </select>
          }

          <button
            type="button"
            class="side__fold desktop-fold"
            (click)="railToggle.emit()"
            aria-label="Toggle sidebar"
            aria-keyshortcuts="["
          >
            <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3.5" y="4.5" width="17" height="15" rx="3"></rect>
              <path d="M9.5 4.5v15M16 10l-2 2 2 2"></path>
            </svg>
          </button>

          @if (canViewNotifications()) {
            <button
              type="button"
              class="ibtn"
              aria-label="Notifications"
              [attr.aria-busy]="notifLoading() ? 'true' : null"
              (click)="notificationsClick.emit()"
            >
              <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 16h12l-1.5-2.5V10a4.5 4.5 0 1 0-9 0v3.5zM10 19a2 2 0 0 0 4 0"></path>
              </svg>
              @if (!notifLoading() && hasNotifications()) {
                <span class="ibtn__badge" aria-label="Unread notifications"></span>
              }
            </button>
          }

          <button
            type="button"
            class="ibtn tools__theme"
            (click)="theme.toggle()"
            [attr.aria-label]="theme.mode() === 'dark' ? 'Switch to light' : 'Switch to dark'"
          >
            @if (theme.mode() === 'dark') {
              <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="4"></circle>
                <path
                  d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"
                ></path>
              </svg>
            } @else {
              <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z"></path>
              </svg>
            }
          </button>

        </div>
      </div>
    </header>
  `,
  styles: `
    .mobile-menu-btn,
    .mobile-search-btn {
      display: none;
    }
    .search-wrap {
      position: relative;
      flex: 1;
      max-width: 420px;
      min-width: 0;
    }
    .search-box {
      width: 100%;
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: var(--r-full);
      box-shadow: var(--shadow-sm);
      transition:
        border-color var(--ease) 0.18s,
        box-shadow var(--ease) 0.18s;
    }
    .search-box:focus-within {
      border-color: var(--accent);
      box-shadow: 0 0 0 3px var(--accent-soft);
    }
    .search-input {
      flex: 1;
      min-width: 0;
      border: 0;
      background: transparent;
      color: var(--ink);
      font: inherit;
    }
    .search-input::placeholder {
      color: var(--muted);
    }
    .search-input:focus-visible {
      outline: none;
    }
    .palette-trigger {
      cursor: pointer;
    }
    .palette-trigger:hover {
      background: var(--accent-soft);
      color: var(--accent-text);
    }
    .search-dropdown {
      position: absolute;
      top: calc(100% + 8px);
      left: 0;
      right: 0;
      z-index: 65;
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      box-shadow: var(--shadow-lg);
      padding: 6px;
      max-height: 320px;
      overflow-y: auto;
    }
    .search-item {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px;
      border-radius: var(--r-sm);
      text-align: left;
      color: var(--ink);
    }
    .search-item:hover,
    .search-item:focus-visible {
      background: var(--well);
    }
    .search-item:hover app-ui-icon,
    .search-item:focus-visible app-ui-icon {
      color: var(--accent-text);
    }
    .search-item__text {
      display: grid;
      min-width: 0;
    }
    .search-item__text b {
      font-size: var(--fs-md);
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .search-item__text small {
      font-size: var(--fs-xs);
      color: var(--muted);
    }
    .search-empty {
      padding: 12px;
      text-align: center;
      font-size: var(--fs-sm);
      color: var(--muted);
    }
    .tools {
      margin-left: auto;
    }
    .tools .ibtn {
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: var(--r-full);
      box-shadow: var(--shadow-sm);
      color: var(--muted);
      transition:
        background var(--ease) 0.18s,
        color var(--ease) 0.18s,
        border-color var(--ease) 0.18s;
    }
    .tools .ibtn:hover {
      background: var(--accent-soft);
      color: var(--accent-text);
      border-color: var(--accent);
    }
    .tools__theme {
      background: var(--serveiq-black);
      border-color: var(--serveiq-black);
      color: var(--serveiq-white);
    }
    .tools__theme:hover {
      background: var(--serveiq-charcoal);
      border-color: var(--serveiq-charcoal);
      color: var(--serveiq-white);
    }
    [data-theme='dark'] .tools__theme {
      background: var(--accent);
      border-color: var(--accent);
      color: var(--serveiq-black);
    }
    .branch-select {
      height: 38px;
      max-width: 180px;
      padding: 0 12px;
      border-radius: var(--r-full);
      border: 1px solid var(--line);
      background: var(--card);
      color: var(--ink);
      font-size: var(--fs-sm);
      font-weight: 600;
      box-shadow: var(--shadow-sm);
      transition:
        border-color var(--ease) 0.18s,
        box-shadow var(--ease) 0.18s;
    }
    .branch-select:hover {
      border-color: var(--accent);
    }
    .branch-select:focus-visible {
      outline: none;
      border-color: var(--accent);
      box-shadow: 0 0 0 3px var(--accent-soft);
    }
    .desktop-fold {
      display: none;
    }
    @media (max-width: 760px) {
      .mobile-menu-btn,
      .mobile-search-btn {
        display: grid;
      }
      .search-wrap {
        flex: none;
      }
      .search-box {
        display: none;
      }
      .branch-select {
        max-width: 120px;
        height: 34px;
        font-size: var(--fs-xs);
      }
    }
  `,
})
export class HeaderComponent {
  readonly title = input.required<string>();
  readonly homePath = input('/dashboard');
  readonly isSuperAdmin = input(false);
  readonly hasNotifications = input(false);
  readonly notifLoading = input(false);
  readonly canViewNotifications = input(false);

  readonly railToggle = output<void>();
  readonly mobileMenuToggle = output<void>();
  readonly notificationsClick = output<void>();
  readonly branchChanged = output<string>();

  readonly theme = inject(ThemeService);
  readonly ui = inject(UiService);
  readonly branchContext = inject(BranchContextService);
  private readonly searchService = inject(ShellSearchService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly searchQuery = signal('');
  readonly searchResults = signal<readonly ShellSearchResult[]>([]);
  readonly searching = signal(false);
  readonly showDropdown = signal(false);

  private readonly query$ = new Subject<string>();
  private blurTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.blurTimer !== null) clearTimeout(this.blurTimer);
    });

    this.searchService
      .connectSearch(this.query$)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((results) => {
        this.searching.set(false);
        this.searchResults.set(results);
        this.showDropdown.set(this.searchQuery().trim().length >= 2);
      });
  }

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value);
    if (value.trim().length < 2) {
      this.searching.set(false);
      this.searchResults.set([]);
      this.showDropdown.set(false);
    } else {
      this.searching.set(true);
      this.showDropdown.set(true);
    }
    this.query$.next(value);
  }

  onSearchFocus(): void {
    if (this.searchQuery().trim().length >= 2) {
      this.showDropdown.set(true);
    }
  }

  onSearchBlur(): void {
    if (this.blurTimer !== null) clearTimeout(this.blurTimer);
    this.blurTimer = setTimeout(() => {
      this.showDropdown.set(false);
    }, 200);
  }

  closeSearchDropdown(): void {
    this.showDropdown.set(false);
  }

  navigateToResult(item: ShellSearchResult): void {
    this.showDropdown.set(false);
    this.searchQuery.set('');
    this.searchResults.set([]);
    this.query$.next('');
    void this.router.navigate([item.route]);
  }

  onBranchSelect(event: Event): void {
    const branchId = (event.target as HTMLSelectElement).value;
    this.branchContext.selectBranch(branchId);
    this.branchChanged.emit(branchId);
  }
}
