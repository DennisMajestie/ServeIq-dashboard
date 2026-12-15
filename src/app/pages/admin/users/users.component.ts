import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { AdminApiService, AdminUser, showApiErrorToast } from '@ombria/shared';
import { Observable, Subscription, finalize } from 'rxjs';
import { ToastService } from '../../../core/toast.service';
import { UiBadgeComponent } from '../../../ui/badge.component';
import { UiButtonComponent } from '../../../ui/button.component';
import { ConfirmData, DialogService } from '../../../ui/dialog.service';
import { UiEmptyStateComponent } from '../../../ui/empty-state.component';
import { UiFormFieldComponent } from '../../../ui/form-field.component';
import { UiInputComponent } from '../../../ui/input.component';
import { UiOption, UiSelectComponent } from '../../../ui/select.component';
import { UiSkeletonComponent } from '../../../ui/skeleton.component';

/** The most the backend returns; it has no further pages. */
const LIMIT = 100;
const TYPING_MS = 350;

/** Anyone on the platform: find them, turn their account off, or log them out. */
@Component({
  selector: 'app-admin-users',
  imports: [
    DatePipe,
    RouterLink,
    UiBadgeComponent,
    UiButtonComponent,
    UiEmptyStateComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiSelectComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Users</h1>
        <p>Find anyone on the platform, turn their account on or off, or log them out.</p>
      </div>
    </div>

    <section class="card users">
      <div class="filters">
        <app-ui-form-field label="Name or email" for="user-search">
          <app-ui-input
            id="user-search"
            type="search"
            placeholder="Start typing"
            [value]="text()"
            (valueChange)="setText($event)"
          />
        </app-ui-form-field>
        <app-ui-form-field label="Business" for="user-business">
          <app-ui-select
            id="user-business"
            placeholder="All businesses"
            [options]="businessOptions()"
            [value]="businessId()"
            (valueChange)="businessId.set($event); load()"
          />
        </app-ui-form-field>
        <app-ui-form-field label="Role" for="user-role">
          <app-ui-select
            id="user-role"
            placeholder="All roles"
            [options]="roles"
            [value]="role()"
            (valueChange)="role.set($event); load()"
          />
        </app-ui-form-field>
      </div>

      @if (error()) {
        <p role="alert">{{ error() }}</p>
        <div>
          <app-ui-button variant="secondary" (click)="load()">Try again</app-ui-button>
        </div>
      } @else if (loading()) {
        <app-ui-skeleton height="200px" />
      } @else if (!users().length) {
        <app-ui-empty-state title="Nobody found" message="Try a different name or filter." />
      } @else {
        @if (users().length === limit) {
          <p class="muted" role="status">
            Showing the newest {{ limit }}. Search or filter to find someone who is not here.
          </p>
        }
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Person</th>
                <th scope="col">Role</th>
                <th scope="col">Business</th>
                <th scope="col">Joined</th>
                <th scope="col">Account</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (u of users(); track u.id) {
                <tr>
                  <td>
                    <strong>{{ u.fullName }}</strong>
                    <small class="muted">{{ u.email }}</small>
                  </td>
                  <td>{{ roleLabel(u.role) }}</td>
                  <td>{{ businessName(u.businessId) }}</td>
                  <td>{{ u.createdAt | date: 'd MMM y' }}</td>
                  <td>
                    <app-ui-badge [tone]="u.isActive ? 'good' : 'bad'">{{
                      u.isActive ? 'On' : 'Off'
                    }}</app-ui-badge>
                  </td>
                  <td>
                    <div class="actions">
                      <a
                        class="linkbtn"
                        routerLink="/admin/audit-logs"
                        [queryParams]="{ user_id: u.id, user_name: u.fullName }"
                        >View activity</a
                      >
                      <!-- Turning a platform admin off here could lock everyone out. -->
                      @if (u.role !== 'superadmin') {
                        <app-ui-button
                          variant="ghost"
                          size="sm"
                          [disabled]="busyIds().has(u.id)"
                          (click)="logOut(u)"
                          >Log out</app-ui-button
                        >
                        <app-ui-button
                          variant="ghost"
                          size="sm"
                          [disabled]="busyIds().has(u.id)"
                          (click)="toggle(u)"
                          >{{ u.isActive ? 'Turn off' : 'Turn on' }}</app-ui-button
                        >
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
  styles: `
    .users {
      display: grid;
      gap: 16px;
    }
    .filters {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr));
      gap: 12px;
    }
    p {
      margin: 0;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th,
    td {
      padding: 10px 12px;
      border-bottom: 1px solid var(--line);
      text-align: left;
    }
    th {
      color: var(--muted);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    td small {
      display: block;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }
  `,
})
export class UsersComponent implements OnInit {
  private readonly api = inject(AdminApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly limit = LIMIT;
  readonly roles: readonly UiOption[] = [
    'owner',
    'manager',
    'supervisor',
    'waiter',
    'cashier',
    'chef',
    'rider',
    'superadmin',
  ].map((value) => ({ value, label: this.roleLabel(value) }));

  readonly text = signal('');
  readonly businessId = signal('');
  readonly role = signal('');
  readonly users = signal<readonly AdminUser[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly busyIds = signal<ReadonlySet<string>>(new Set());

  private readonly names = signal<ReadonlyMap<string, string>>(new Map());
  readonly businessOptions = computed<UiOption[]>(() =>
    [...this.names()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  );

  private request?: Subscription;
  private typing?: ReturnType<typeof setTimeout>;

  constructor() {
    this.destroyRef.onDestroy(() => clearTimeout(this.typing));
  }

  ngOnInit(): void {
    this.load();
    this.api
      .listAllBusinesses()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => this.names.set(new Map(list.map((b) => [b.id, b.name]))),
        error: (err: unknown) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not load business names.'), {
            warn: true,
          }),
      });
  }

  roleLabel(role: string): string {
    return role === 'superadmin' ? 'Platform admin' : role.charAt(0).toUpperCase() + role.slice(1);
  }

  businessName(id?: string | null): string {
    return (id && this.names().get(id)) || '—';
  }

  setText(value: string): void {
    this.text.set(value);
    clearTimeout(this.typing);
    this.typing = setTimeout(() => this.load(), TYPING_MS);
  }

  load(): void {
    clearTimeout(this.typing);
    // A newer search replaces a slower, older one.
    this.request?.unsubscribe();
    this.loading.set(true);
    this.error.set('');
    this.request = this.api
      .searchUsers({
        q: this.text().trim(),
        business_id: this.businessId(),
        role: this.role(),
        limit: LIMIT,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (users) => {
          this.users.set(users ?? []);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.loading.set(false);
          this.error.set(showApiErrorToast(err, 'Could not load users.'));
        },
      });
  }

  async toggle(user: AdminUser): Promise<void> {
    const turnOn = !user.isActive;
    await this.run(
      user,
      turnOn
        ? null
        : {
            title: `Turn off ${user.fullName}'s account?`,
            message:
              'They are logged out at once and cannot log in until you turn the account on again.',
            confirmLabel: 'Turn off',
            tone: 'danger',
          },
      () => this.api.setUserActive(user.id, turnOn),
      () => {
        this.users.update((list) =>
          list.map((u) => (u.id === user.id ? { ...u, isActive: turnOn } : u)),
        );
        this.toasts.toast(`${user.fullName}'s account is ${turnOn ? 'on' : 'off'}`);
      },
    );
  }

  async logOut(user: AdminUser): Promise<void> {
    await this.run(
      user,
      {
        title: `Log out ${user.fullName}?`,
        message: 'They are logged out on every device. They can log in again.',
        confirmLabel: 'Log out',
      },
      () => this.api.forceLogoutUser(user.id),
      () => this.toasts.toast(`${user.fullName} has been logged out`),
    );
  }

  private async run(
    user: AdminUser,
    question: ConfirmData | null,
    request: () => Observable<unknown>,
    done: () => void,
  ): Promise<void> {
    if (this.busyIds().has(user.id)) return;
    this.setBusy(user.id, true);
    if (question && !(await this.dialogs.confirm(question))) {
      this.setBusy(user.id, false);
      return;
    }
    request()
      .pipe(finalize(() => this.setBusy(user.id, false)))
      .subscribe({
        next: done,
        error: (err: unknown) =>
          this.toasts.toast(showApiErrorToast(err, 'That did not work. Try again.'), {
            warn: true,
          }),
      });
  }

  private setBusy(id: string, busy: boolean): void {
    this.busyIds.update((ids) => {
      const next = new Set(ids);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  }
}
