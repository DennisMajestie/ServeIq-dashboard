import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Permission, Role, RolesApiService, showApiErrorToast } from '@ombria/shared';
import { finalize } from 'rxjs';
import { PermissionService } from '../../core/permission.service';
import { ToastService } from '../../core/toast.service';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiAlertComponent } from '../../ui/alert.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiCheckboxComponent } from '../../ui/checkbox.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

@Component({
  selector: 'app-roles',
  imports: [
    UiAlertComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiCheckboxComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Roles &amp; Permissions</h1>
        <p>Choose what each role is allowed to do.</p>
      </div>
    </div>

    @if (isLoading()) {
      <section class="card rol-loading" aria-busy="true">
        @for (line of [0, 1, 2]; track line) {
          <app-ui-skeleton height="48px" />
        }
      </section>
    } @else if (loadError(); as message) {
      <app-ui-alert tone="bad" title="Could not load roles">
        {{ message }}
        <app-ui-button
          alertAction
          variant="secondary"
          size="sm"
          icon="refresh"
          [loading]="isLoading()"
          (click)="loadData()"
          >Try Again</app-ui-button
        >
      </app-ui-alert>
    } @else {
      <div class="rol-grid">
        <aside class="card rol-roles">
          @for (role of roles(); track role.id) {
            <button
              type="button"
              class="rol-role"
              [class.rol-role--active]="selectedRole()?.id === role.id"
              (click)="selectRole(role)"
            >
              <strong>{{ role.name }}</strong>
              @if (isSystemRole(role)) {
                <app-ui-badge tone="neutral">System</app-ui-badge>
              }
            </button>
          }
        </aside>

        <section class="card rol-matrix">
          @if (selectedRole(); as role) {
            <header>
              <strong>{{ role.name }}</strong>
              <app-ui-button
                [disabled]="isOwnerRole() || isSaving()"
                [loading]="isSaving()"
                (click)="saveRole()"
              >
                {{ isSaving() ? 'Saving...' : 'Save Permissions' }}
              </app-ui-button>
            </header>
            @for (group of categories(); track group.name) {
              <article class="rol-category">
                <h3>{{ group.name }}</h3>
                @for (permission of group.permissions; track permission.id) {
                  <div class="rol-permission">
                    <app-ui-checkbox
                      [id]="'rol-' + permission.id"
                      [label]="permission.name"
                      [checked]="hasPermission(permission.id)"
                      [disabled]="isOwnerRole() || isSaving()"
                      (checkedChange)="togglePermission(permission.id)"
                    />
                    <span class="muted">{{ permission.description }}</span>
                  </div>
                }
              </article>
            }
          }
        </section>
      </div>
    }
  `,
  styles: `
    .rol-loading {
      display: grid;
      gap: 10px;
      padding: var(--pad);
    }
    .rol-grid {
      display: grid;
      grid-template-columns: minmax(200px, 1fr) minmax(0, 3fr);
      gap: var(--gap);
      align-items: start;
    }
    .rol-roles {
      display: grid;
      gap: 8px;
    }
    .rol-role {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      padding: 12px 14px;
      border: 1px solid var(--line);
      border-radius: var(--r-md);
      background: var(--card);
      color: var(--ink);
      cursor: pointer;
      text-align: left;
      transition:
        box-shadow 0.18s var(--ease),
        border-color 0.18s var(--ease);
    }
    .rol-role:hover {
      border-color: var(--line-2);
      box-shadow: var(--shadow-sm);
    }
    .rol-role--active {
      border-color: var(--accent);
      background: var(--accent-soft);
      color: var(--accent-text);
      box-shadow: var(--shadow-sm);
    }
    .rol-matrix {
      display: grid;
      gap: 12px;
      padding: var(--pad);
      box-shadow: var(--shadow-sm);
    }
    .rol-matrix > header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--line);
    }
    .rol-matrix > header strong {
      font-size: var(--fs-lg);
      color: var(--ink);
    }
    .rol-category {
      display: grid;
      gap: 8px;
      padding: 14px 0;
      border-top: 1px solid var(--line);
    }
    .rol-category h3 {
      margin: 0;
      color: var(--accent-text);
      font-size: var(--fs-md);
    }
    .rol-permission {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      padding: 8px 10px;
      border-radius: var(--r-sm);
      background: var(--well);
      font-size: var(--fs-sm);
    }
    @media (max-width: 800px) {
      .rol-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class RolesComponent implements OnInit {
  private readonly api = inject(RolesApiService);
  private readonly permissionsService = inject(PermissionService);
  private readonly toasts = inject(ToastService);
  readonly roles = signal<readonly Role[]>([]);
  readonly allPermissions = signal<readonly Permission[]>([]);
  readonly selectedRole = signal<Role | null>(null);
  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  /** Set when the role list fails to load, so a failure is not shown as an empty screen (#53). */
  readonly loadError = signal<string | null>(null);
  readonly isOwnerRole = computed(() => this.selectedRole()?.name === 'Owner');
  readonly categories = computed(() => {
    const groups = new Map<string, Permission[]>();
    for (const permission of this.allPermissions()) {
      const name = permission.category || 'General';
      groups.set(name, [...(groups.get(name) ?? []), permission]);
    }
    return [...groups].map(([name, permissions]) => ({ name, permissions }));
  });

  ngOnInit(): void {
    this.permissionsService.loadPermissions().subscribe();
    this.loadData();
  }

  loadData(): void {
    this.isLoading.set(true);
    this.loadError.set(null);
    this.api.listRoles().subscribe({
      next: (roles) => {
        this.roles.set(roles ?? []);
        this.selectedRole.set(roles?.[0] ?? null);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.loadError.set(showApiErrorToast(err, 'The server did not respond.'));
        this.isLoading.set(false);
      },
    });
    this.api.listPermissions().subscribe({
      next: (permissions) => this.allPermissions.set(permissions ?? []),
      error: (err) =>
        this.toasts.toast(showApiErrorToast(err, 'Could not load the permission list'), {
          warn: true,
        }),
    });
  }

  selectRole(role: Role): void {
    this.selectedRole.set(role);
  }

  isSystemRole(role: Role): boolean {
    return !!(role.is_system || (role as any).isSystem);
  }

  hasPermission(id: string): boolean {
    return this.selectedRole()?.permissions.some((permission) => permission.id === id) ?? false;
  }

  togglePermission(id: string): void {
    if (this.isOwnerRole()) return;
    const role = this.selectedRole();
    if (!role) return;
    const exists = role.permissions.some((permission) => permission.id === id);
    const permission = this.allPermissions().find((item) => item.id === id);
    const permissions = exists
      ? role.permissions.filter((item) => item.id !== id)
      : permission
        ? [...role.permissions, permission]
        : role.permissions;
    this.selectedRole.set({ ...role, permissions });
    this.roles.update((list) =>
      list.map((item) => (item.id === role.id ? { ...item, permissions } : item)),
    );
  }

  saveRole(): void {
    const role = this.selectedRole();
    if (!role || this.isOwnerRole() || this.isSaving()) return;
    this.isSaving.set(true);
    this.api
      .updateRolePermissions(
        role.id,
        role.permissions.map((permission) => permission.id),
      )
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: () => this.toasts.toast('Permissions saved'),
        error: (err) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not save permissions'), { warn: true }),
      });
  }
}
