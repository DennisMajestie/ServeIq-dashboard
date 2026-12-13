import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  viewChild,
  viewChildren,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MotionService } from '../core/motion.service';
import { NAV_GROUPS, NavItem, getNavItemsForContext } from '../core/nav.config';
import { PermissionService } from '../core/permission.service';

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (mobileOpen()) {
      <div class="side-scrim" aria-hidden="true" (click)="mobileClose.emit()"></div>
    }
    <aside class="side pane" [class.is-mobile-open]="mobileOpen()" aria-label="Primary navigation">
      <div class="side__head">
        <a class="brand" [routerLink]="homePath()" aria-label="ServeIQ home" (click)="onNavClick()">
          <img class="brand__logo" src="/ServeIQ.png" alt="ServeIQ" />
        </a>
        <button
          type="button"
          class="side__fold"
          (click)="railToggle.emit()"
          [attr.aria-label]="rail() ? 'Expand sidebar' : 'Collapse sidebar'"
          [attr.aria-expanded]="!rail()"
          aria-keyshortcuts="["
        >
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3.5" y="4.5" width="17" height="15" rx="3"></rect>
            <path d="M9.5 4.5v15M16 10l-2 2 2 2"></path>
          </svg>
        </button>
        @if (mobileOpen()) {
          <button
            type="button"
            class="side__close ibtn ibtn--sm"
            aria-label="Close navigation menu"
            (click)="mobileClose.emit()"
          >
            ✕
          </button>
        }
      </div>

      <nav class="side__nav" aria-label="Sections">
        <span class="side__pill" #sidePill aria-hidden="true"></span>
        @for (section of sections(); track section.id) {
          <span class="side__label">{{ section.label }}</span>
          @for (item of section.items; track item.id) {
            <a
              #navItem
              class="side__item"
              [routerLink]="item.path"
              [attr.aria-current]="activeId() === item.id ? 'page' : null"
              (click)="onNavClick()"
            >
              <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
                <path [attr.d]="item.icon"></path>
              </svg>
              <span>{{ item.label }}</span>
              @if (item.id === 'notifications' && unreadCount() > 0) {
                <span class="side__count side__count--notify" aria-label="Unread notifications">{{
                  unreadCount()
                }}</span>
              }
            </a>
          }
        }
      </nav>

      <div class="side__foot">
        <button
          type="button"
          class="side__foot-btn side__foot-btn--logout"
          aria-label="Logout"
          (click)="logoutRequested.emit()"
        >
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7v5l3.5 2"></path>
          </svg>
          <span>Logout</span>
        </button>
      </div>
    </aside>
  `,
  styles: `
    .side__head {
      position: sticky;
      top: 0;
      z-index: 3;
      padding: 10px 2px 8px 4px;
      background: var(--panel);
      border-radius: var(--r-md);
    }
    .brand__logo {
      display: block;
      width: 64px;
      height: 64px;
      object-fit: contain;
    }
    :host-context(.is-rail) .brand {
      justify-content: center;
    }
    .side__pill {
      border-radius: 16px;
    }
    .side__item[aria-current='page'] {
      background: transparent;
      color: var(--accent-ink);
      box-shadow: none;
    }
    .side__count--notify {
      flex: none;
      background: var(--bad);
      color: var(--brand-ink);
      box-shadow: none;
      border-radius: 99px;
      font-weight: 700;
      display: grid;
      place-items: center;
      padding: 0 5px;
    }
    :host-context([data-theme='dark']) .side__count--notify {
      color: var(--brand-ink);
    }
    :host-context(.is-rail) .side__item .side__count--notify {
      display: grid;
      position: absolute;
      top: 4px;
      right: 10px;
      width: 18px;
      min-width: 18px;
      height: 18px;
      font-size: var(--fs-2xs);
      box-shadow: 0 0 0 2px var(--panel);
    }
    .side__foot {
      position: sticky;
      bottom: 0;
      z-index: 4;
      margin-top: auto;
      display: flex;
      gap: 8px;
      padding: 8px 0 4px;
      background: transparent;
    }
    .side__foot-btn {
      flex: 1 1 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-width: 0;
      height: 44px;
      padding: 0 10px;
      border: 0;
      border-radius: var(--r-full);
      background: var(--card-2);
      color: var(--ink);
      font: inherit;
      font-size: var(--fs-sm);
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
      transition:
        background 0.15s var(--ease),
        color 0.15s var(--ease);
    }
    .side__foot-btn .ico {
      flex: none;
      width: 18px;
      height: 18px;
    }
    .side__foot-btn span {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .side__foot-btn--logout {
      color: var(--bad);
    }
    .side__foot-btn--logout:hover {
      background: var(--bad-soft);
      color: var(--bad);
    }
    :host-context(.is-rail) .side__foot {
      flex-direction: column;
    }
    :host-context(.is-rail) .side__foot-btn span {
      display: none;
    }
    .side__close {
      display: none;
    }
    .side-scrim {
      display: none;
    }
    @media (max-width: 760px) {
      .side-scrim {
        display: block;
        position: fixed;
        inset: 0;
        z-index: 61;
        background: var(--glass-edge);
        backdrop-filter: blur(2px);
      }
      .side.is-mobile-open {
        display: flex;
        z-index: 62;
        width: min(280px, calc(100vw - 20px));
        top: 10px;
        bottom: 10px;
        left: 10px;
        background: var(--panel);
      }
      .side.is-mobile-open .side__item span,
      .side.is-mobile-open .side__label {
        display: block;
      }
      .side.is-mobile-open .side__item {
        justify-content: flex-start;
        padding: 0 12px;
      }
      .side.is-mobile-open .side__head {
        flex-direction: row;
        padding: 2px 2px 8px 4px;
      }
      .side.is-mobile-open .side__close {
        display: grid;
      }
    }
  `,
})
export class SidebarComponent {
  private readonly permissions = inject(PermissionService);
  private readonly motion = inject(MotionService);
  private readonly injector = inject(Injector);
  private readonly pill = viewChild<ElementRef<HTMLElement>>('sidePill');
  private readonly navItems = viewChildren<ElementRef<HTMLElement>>('navItem');

  readonly activeId = input.required<string>();
  readonly rail = input.required<boolean>();
  readonly mobileOpen = input(false);
  readonly unreadCount = input(0);
  readonly homePath = input('/dashboard');
  readonly items = input<readonly NavItem[] | undefined>(undefined);

  readonly railToggle = output<void>();
  readonly mobileClose = output<void>();
  readonly logoutRequested = output<void>();

  private readonly resolvedItems = computed(() => {
    const provided = this.items();
    if (provided !== undefined) return provided;
    return getNavItemsForContext(
      {
        role: this.permissions.getRole(),
        hasPermission: (code) => this.permissions.hasPermission(code),
      },
      { sidebarOnly: true },
    );
  });

  readonly sections = computed(() => {
    const list = this.resolvedItems();
    return NAV_GROUPS.map((group) => ({
      id: group.id,
      label: group.label,
      items: list.filter((item) => item.group === group.id),
    })).filter((section) => section.items.length > 0);
  });

  private readonly flatItems = computed(() => this.sections().flatMap((section) => section.items));

  constructor() {
    effect(() => {
      const active = this.activeId();
      const items = this.flatItems();
      const elements = this.navItems();
      const pill = this.pill();
      const index = items.findIndex((item) => item.id === active);
      const activeElement = elements[index]?.nativeElement;
      if (!pill || !activeElement) return;
      afterNextRender(
        () => this.motion.spotlight(pill.nativeElement, activeElement),
        { injector: this.injector },
      );
    });
  }

  onNavClick(): void {
    if (this.mobileOpen()) {
      this.mobileClose.emit();
    }
  }
}
