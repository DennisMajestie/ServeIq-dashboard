import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { AuthService, NotificationsApiService, UserApiService } from '@ombria/shared';
import { interval } from 'rxjs';
import { filter } from 'rxjs/operators';
import { BranchContextService } from '../core/branch-context.service';
import { FinderComponent } from '../core/finder.component';
import { MotionService } from '../core/motion.service';
import {
  NavContext,
  getMobileTabsForContext,
  getNavItemsForContext,
  navItemForPath,
} from '../core/nav.config';
import { OverlaysComponent } from '../core/overlays.component';
import { PermissionService } from '../core/permission.service';
import { SubscriptionService } from '../core/subscription.service';
import { ThemeService } from '../core/theme.service';
import { UiService } from '../core/ui.service';
import { DialogService } from '../ui/dialog.service';
import { FeedbackWidgetComponent } from './feedback-widget.component';
import { HeaderComponent } from './header.component';
import { MobileTabbarComponent } from './mobile-tabbar.component';
import { SidebarComponent } from './sidebar.component';
import { SubscriptionBannerComponent } from './subscription-banner.component';

export interface ShellProfile {
  readonly fullName?: string;
  readonly role?: string;
  readonly avatarUrl?: string;
}

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    SidebarComponent,
    HeaderComponent,
    MobileTabbarComponent,
    SubscriptionBannerComponent,
    FeedbackWidgetComponent,
    FinderComponent,
    OverlaysComponent,
  ],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly motion = inject(MotionService);
  private readonly authService = inject(AuthService);
  private readonly userApi = inject(UserApiService);
  private readonly notificationsApi = inject(NotificationsApiService);
  private readonly dialogs = inject(DialogService);
  readonly branchContext = inject(BranchContextService);
  readonly permissionService = inject(PermissionService);
  readonly subService = inject(SubscriptionService);
  readonly theme = inject(ThemeService);
  readonly ui = inject(UiService);

  private readonly mainView = viewChild<ElementRef<HTMLElement>>('mainView');

  readonly activeId = signal('dashboard');
  readonly title = signal('Dashboard');
  readonly rail = signal(false);
  readonly mobileNavOpen = signal(false);
  readonly impersLoading = signal(false);
  readonly hasNotifications = signal(false);
  readonly unreadCount = signal(0);
  readonly notifLoading = signal(true);
  readonly profile = signal<ShellProfile>({
    fullName: 'Admin',
    role: this.readRoleFromStorage(),
  });

  readonly currentRole = computed(() => {
    const pRole = this.profile().role;
    return (pRole || this.permissionService.getRole() || '').toLowerCase();
  });

  readonly navContext = computed<NavContext>(() => {
    // Depend on permissionsLoaded so nav updates when async /auth/me permissions arrive
    this.permissionService.permissionsLoaded();
    return {
      role: this.currentRole(),
      hasPermission: (code) => this.permissionService.hasPermission(code),
    };
  });

  readonly sidebarItems = computed(() =>
    getNavItemsForContext(this.navContext(), { sidebarOnly: true }),
  );

  readonly mobileTabs = computed(() => getMobileTabsForContext(this.navContext()));

  readonly homePath = computed(() => {
    const role = this.currentRole();
    if (role === 'super_admin') return '/admin/dashboard';
    if (role === 'rider') return '/delivery';
    return '/dashboard';
  });

  readonly roleLabel = computed(() => {
    const role = this.currentRole();
    if (role === 'owner') return 'Owner';
    if (role === 'super_admin') return 'Super Admin';
    if (role === 'rider') return 'Rider';
    if (this.permissionService.hasPermission('create_staff')) return 'Manager';
    if (role === 'supervisor') return 'Supervisor';
    if (role === 'chef') return 'Chef';
    return 'Staff';
  });

  readonly canViewNotifications = computed(() => {
    this.permissionService.permissionsLoaded();
    return this.permissionService.hasPermission('view_notifications');
  });

  constructor() {
    effect(() => {
      const items = getNavItemsForContext(this.navContext());
      this.ui.setFinderItems(
        items.map((item) => ({
          id: item.id,
          label: item.label,
          detail: 'Page',
          path: item.path,
          icon: item.icon,
        })),
      );
    });

    let savedRail = false;
    try {
      savedRail = localStorage.getItem('shell:rail') === '1';
    } catch {
      savedRail = false;
    }
    if (savedRail) this.rail.set(true);
    this.applyRail();

    this.updateRouteMeta(this.router.url);
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => {
        this.updateRouteMeta(event.urlAfterRedirects);
        this.ui.closePopovers();
        this.mobileNavOpen.set(false);
        this.playPageMotion();
      });
  }

  ngAfterViewInit(): void {
    this.motion.intro(this.host.nativeElement);
    this.playPageMotion();
  }

  ngOnDestroy(): void {
    this.motion.destroy();
  }

  private playPageMotion(): void {
    const main = this.mainView()?.nativeElement;
    if (main) this.motion.entrance(main);
  }

  ngOnInit(): void {
    this.permissionService.loadPermissions();
    this.subService.load();

    this.userApi
      .getMe()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (user) => {
          const raw = user as unknown as Record<string, unknown>;
          let apiRole = (user?.role || '') as string;
          if (apiRole === 'superadmin') apiRole = 'super_admin';
          const role = apiRole || this.readRoleFromStorage();
          this.profile.set({
            fullName: user?.fullName || 'Admin',
            role,
            avatarUrl:
              user?.avatarUrl || (typeof raw?.['avatar_url'] === 'string' ? raw['avatar_url'] : ''),
          });
        },
        error: () => {
          const cachedRole = this.readRoleFromStorage();
          if (cachedRole) {
            this.profile.update((p) => ({ ...p, role: cachedRole }));
          }
        },
      });

    if (this.currentRole() !== 'super_admin') {
      this.branchContext.loadBranches();
    }

    this.pollNotifications();
    interval(30000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.pollNotifications());
  }

  toggleRail(): void {
    this.rail.update((value) => !value);
    this.applyRail();
  }

  toggleMobileNav(): void {
    this.mobileNavOpen.update((open) => !open);
  }

  closeMobileNav(): void {
    this.mobileNavOpen.set(false);
  }

  openNotifications(): void {
    void this.router.navigate(['/notifications']);
  }

  impersonating(): string | null {
    try {
      return localStorage.getItem('impersonating');
    } catch {
      return null;
    }
  }

  stopImpersonating(): void {
    this.impersLoading.set(true);
    this.authService.stopImpersonating();
    this.permissionService.refresh();
    this.permissionService.loadPermissions();
    this.branchContext.syncFromStorage();
    this.impersLoading.set(false);
    void this.router.navigate(['/admin/dashboard']);
  }

  async logout(): Promise<void> {
    const confirmed = await this.dialogs.confirm({
      title: 'Logout?',
      message: 'You will be redirected to the login screen.',
        confirmLabel: 'Yes, logout',
        cancelLabel: 'Cancel',
        tone: 'primary',
    });
    if (confirmed) {
      this.authService.logout();
      void this.router.navigate(['/login']);
    }
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest?.('input, textarea, select, [contenteditable], [role="slider"]')) return;
    if (event.key === 'Escape') {
      this.ui.closePopovers();
      this.ui.tooltip.set(null);
      this.ui.shortcutsOpen.set(false);
      this.mobileNavOpen.set(false);
      if (this.ui.paletteOpen()) this.ui.togglePalette(false);
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.ui.togglePalette();
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === '/') {
      event.preventDefault();
      this.ui.togglePalette(true);
    } else if (event.key === '?') {
      event.preventDefault();
      this.ui.shortcutsOpen.set(true);
    } else if (event.key === '[' && window.innerWidth >= 1280) {
      event.preventDefault();
      this.toggleRail();
    } else if (event.key.toLowerCase() === 't') {
      this.theme.toggle();
    }
  }

  private pollNotifications(): void {
    this.notificationsApi
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          const rows = Array.isArray(data) ? data : [];
          const unread = rows.filter(
            (n) => !(n.isRead ?? (n as unknown as { is_read?: boolean }).is_read),
          ).length;
          this.unreadCount.set(unread);
          this.hasNotifications.set(unread > 0);
          this.notifLoading.set(false);
        },
        error: () => {
          this.notifLoading.set(false);
        },
      });
  }

  private updateRouteMeta(url: string): void {
    const item = navItemForPath(url);
    this.activeId.set(item?.activeParentId ?? item?.id ?? '');
    this.title.set(item?.label ?? 'Not found');
  }

  private readRoleFromStorage(): string {
    try {
      const role = localStorage.getItem('userRole') || '';
      return role === 'superadmin' ? 'super_admin' : role;
    } catch {
      return '';
    }
  }

  private applyRail(): void {
    document.documentElement.classList.toggle('is-rail', this.rail());
    try {
      localStorage.setItem('shell:rail', this.rail() ? '1' : '0');
    } catch {
      return;
    }
  }
}
