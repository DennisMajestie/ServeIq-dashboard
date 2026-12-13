import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MobileTabItem, getMobileTabsForContext } from '../core/nav.config';
import { PermissionService } from '../core/permission.service';

@Component({
  selector: 'app-mobile-tabbar',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (resolvedTabs().length) {
      <nav class="tabbar pane" aria-label="Quick navigation">
        @for (tab of resolvedTabs(); track tab.id) {
          @if (tab.opensDrawer) {
            <button
              type="button"
              [attr.aria-expanded]="mobileOpen()"
              [attr.aria-current]="mobileOpen() ? 'page' : null"
              (click)="moreClicked.emit()"
            >
              <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
                <path [attr.d]="tab.icon"></path>
              </svg>
              <span>{{ tab.label }}</span>
            </button>
          } @else {
            <a
              [routerLink]="tab.path"
              [attr.aria-current]="!mobileOpen() && activeId() === tab.id ? 'page' : null"
            >
              <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
                <path [attr.d]="tab.icon"></path>
              </svg>
              <span>{{ tab.label }}</span>
            </a>
          }
        }
      </nav>
    }
  `,
  styles: `
    .tabbar {
      background: var(--card);
      border: 1px solid var(--line);
      box-shadow: var(--shadow);
      -webkit-backdrop-filter: none;
      backdrop-filter: none;
    }
    .tabbar a:hover,
    .tabbar button:hover {
      color: var(--ink);
      background: var(--well);
    }
    .tabbar [aria-current='page'] {
      background: var(--accent);
      color: var(--accent-ink);
      border-radius: var(--r-md);
      box-shadow: var(--shadow-sm);
    }
  `,
})
export class MobileTabbarComponent {
  private readonly permissions = inject(PermissionService);

  readonly activeId = input.required<string>();
  readonly mobileOpen = input(false);
  readonly tabs = input<readonly MobileTabItem[] | undefined>(undefined);
  readonly moreClicked = output<void>();

  readonly resolvedTabs = computed(() => {
    const provided = this.tabs();
    if (provided !== undefined) return provided;
    return getMobileTabsForContext({
      role: this.permissions.getRole(),
      hasPermission: (code) => this.permissions.hasPermission(code),
    });
  });
}
