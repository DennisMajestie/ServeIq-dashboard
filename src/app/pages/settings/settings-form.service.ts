import { Injectable, WritableSignal, inject, signal } from '@angular/core';
import {
  AuthService,
  Branch,
  BranchesApiService,
  Business,
  BusinessApiService,
  Department,
  DepartmentsApiService,
  User,
  UploadApiService,
  UserApiService,
  getCountryByCode,
  showApiErrorToast,
} from '@ombria/shared';
import { finalize } from 'rxjs';
import { BranchContextService } from '../../core/branch-context.service';
import { ToastService } from '../../core/toast.service';

@Injectable({ providedIn: 'root' })
export class SettingsFormService {
  private readonly branchesApi = inject(BranchesApiService);
  private readonly businessApi = inject(BusinessApiService);
  private readonly users = inject(UserApiService);
  private readonly departmentsApi = inject(DepartmentsApiService);
  private readonly uploads = inject(UploadApiService);
  private readonly auth = inject(AuthService);
  private readonly toasts = inject(ToastService);
  private readonly branchContext = inject(BranchContextService);

  readonly branches = signal<readonly Branch[]>([]);
  readonly business = signal<Business | null>(null);
  readonly profile = signal<User | null>(null);
  readonly staff = signal<readonly User[]>([]);
  readonly departments = signal<readonly Department[]>([]);
  readonly kdsEnabled = signal(false);
  readonly kdsBranch = signal('');
  readonly saving = signal(false);
  readonly uploading = signal(false);
  readonly kdsLoading = signal(false);
  readonly sendingCode = signal(false);
  readonly verifying = signal(false);
  /** Ids with a request in flight, used to disable the row action that started it. */
  readonly deletingBranchIds = signal<ReadonlySet<string>>(new Set());
  readonly pinResetIds = signal<ReadonlySet<string>>(new Set());
  readonly statusChangeIds = signal<ReadonlySet<string>>(new Set());

  loadAll(): void {
    this.branchesApi.list().subscribe({
      next: (rows) => this.branches.set(rows ?? []),
      error: (err) => {
        this.branches.set([]);
        this.warn(err, 'Could not load branches');
      },
    });
    this.businessApi.getBusiness().subscribe({
      next: (business) => this.business.set(business),
      error: (err) => this.warn(err, 'Could not load business details'),
    });
    this.users.getMe().subscribe({
      next: (user) => this.profile.set(user as User),
      error: (err) => this.warn(err, 'Could not load your profile'),
    });
    this.users.listStaff().subscribe({
      next: (rows) => this.staff.set(rows ?? []),
      error: (err) => this.warn(err, 'Could not load staff'),
    });
  }

  branchFor(id: string): Branch | undefined {
    return this.branches().find((branch) => branch.id === id) ?? this.branches()[0];
  }

  selectedBranchId(): string {
    return this.branchContext.activeBranchId() || this.branches()[0]?.id || '';
  }

  saveBusiness(payload: Partial<Business>, done: () => void): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.businessApi.updateBusiness(payload).subscribe({
      next: (business) => {
        this.saving.set(false);
        this.business.set(business);
        this.toasts.toast('Settings saved');
        done();
      },
      error: (err) => {
        this.saving.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Could not save settings'), { warn: true });
      },
    });
  }

  saveProfile(fullName: string): void {
    if (!fullName || this.saving()) return;
    this.saving.set(true);
    this.users.updateMe({ fullName }).subscribe({
      next: (user) => {
        this.saving.set(false);
        this.profile.set(user as User);
        this.toasts.toast('Profile updated');
      },
      error: (err) => {
        this.saving.set(false);
        this.toasts.toast(showApiErrorToast(err, 'Could not update profile'), { warn: true });
      },
    });
  }

  applyCountry(code: string, current: Partial<Business>): Partial<Business> {
    const country = getCountryByCode(code);
    return country
      ? { ...current, country: code, currency: country.currency, timezone: country.timezone }
      : current;
  }

  loadKds(branchId: string): void {
    if (!branchId) return;
    this.kdsBranch.set(branchId);
    this.kdsLoading.set(true);
    this.branchesApi.getFeatureFlags(branchId).subscribe({
      next: (flags) => {
        this.kdsEnabled.set(flags['kds_enabled'] === true);
        this.kdsLoading.set(false);
      },
      error: (err) => {
        this.kdsLoading.set(false);
        this.warn(err, 'Could not load kitchen display settings');
      },
    });
    this.departmentsApi.getAll(false, branchId).subscribe({
      next: (rows) => this.departments.set(rows ?? []),
      error: (err) => {
        this.departments.set([]);
        this.warn(err, 'Could not load departments');
      },
    });
  }

  toggleKds(enabled: boolean): void {
    const id = this.kdsBranch();
    if (!id) return;
    this.branchesApi.updateFeatureFlags(id, { kds_enabled: enabled }).subscribe({
      next: () => {
        this.kdsEnabled.set(enabled);
        this.toasts.toast('Kitchen display updated');
      },
      error: (err) =>
        this.toasts.toast(showApiErrorToast(err, 'Could not update kitchen display'), {
          warn: true,
        }),
    });
  }

  saveKdsDepartment(departmentId: string): void {
    const id = this.kdsBranch();
    if (!id) return;
    this.branchesApi
      .updateSettings(id, { kds_default_department_id: departmentId || undefined })
      .subscribe({
        next: () => this.toasts.toast('Default department saved'),
        error: (err) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not save department'), { warn: true }),
      });
  }

  saveBranchSettings(id: string, settings: any, success: string): void {
    if (!id || this.saving()) return;
    this.saving.set(true);
    this.branchesApi
      .updateSettings(id, settings)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.toasts.toast(success),
        error: (err) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not save branch settings'), {
            warn: true,
          }),
      });
  }

  loadBranch(id: string, onLoad: (branch: Branch) => void): void {
    if (!id) return;
    this.branchesApi.getById(id).subscribe({
      next: (branch) => onLoad(branch),
      error: (err) => this.warn(err, 'Could not load branch settings'),
    });
  }

  createBranch(payload: any, done: () => void): void {
    if (!payload.name) return;
    this.branchesApi.create(payload).subscribe({
      next: () => {
        this.toasts.toast('Branch created');
        this.reloadBranches(done);
      },
      error: (err) => {
        this.toasts.toast(showApiErrorToast(err, 'Could not create branch'), { warn: true });
      },
    });
  }

  updateBranch(id: string, payload: any, done: () => void): void {
    this.branchesApi.update(id, payload).subscribe({
      next: () => {
        this.toasts.toast('Branch updated');
        this.reloadBranches(done);
      },
      error: (err) =>
        this.toasts.toast(showApiErrorToast(err, 'Could not update branch'), { warn: true }),
    });
  }

  deleteBranch(id: string, done: () => void): void {
    if (this.deletingBranchIds().has(id)) return;
    this.track(this.deletingBranchIds, id, true);
    this.branchesApi
      .removeBranch(id)
      .pipe(finalize(() => this.track(this.deletingBranchIds, id, false)))
      .subscribe({
        next: () => {
          this.toasts.toast('Branch deleted');
          this.reloadBranches(done);
        },
        error: (err) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not delete branch'), { warn: true }),
      });
  }

  private reloadBranches(done: () => void): void {
    this.branchesApi.list().subscribe({
      next: (rows) => {
        this.branches.set(rows ?? []);
        done();
      },
      error: (err) => this.warn(err, 'Could not reload branches'),
    });
  }

  uploadLogo(file: File, done: (url: string) => void): void {
    if (this.uploading()) return;
    this.uploading.set(true);
    this.uploads
      .uploadFile(file)
      .pipe(finalize(() => this.uploading.set(false)))
      .subscribe({
        next: (result) => done(result.url),
        error: (err) => this.warn(err, 'Could not upload logo. Branding was not saved.'),
      });
  }

  createWaiter(payload: any, done: (pin?: string) => void): void {
    this.users.createWaiter(payload).subscribe({
      next: (user) => {
        this.toasts.toast('Staff member created');
        this.reloadStaff(() => done((user as typeof user & { pin?: string }).pin));
      },
      error: (err) =>
        this.toasts.toast(showApiErrorToast(err, 'Could not create staff member'), { warn: true }),
    });
  }

  /** The backend generates a new 4-digit PIN and returns it for display. */
  resetPin(id: string, done: (pin: string) => void): void {
    if (this.pinResetIds().has(id)) return;
    this.track(this.pinResetIds, id, true);
    this.users
      .resetStaffPin(id, '')
      .pipe(finalize(() => this.track(this.pinResetIds, id, false)))
      .subscribe({
        next: (response) => {
          const pin = response?.pin;
          if (pin) done(pin);
          else this.warn(new Error('No PIN returned'), 'Could not read the new PIN');
        },
        error: (err) => this.warn(err, 'Could not reset PIN'),
      });
  }

  reactivate(id: string, done: () => void): void {
    if (this.statusChangeIds().has(id)) return;
    this.track(this.statusChangeIds, id, true);
    this.users
      .reactivateUser(id)
      .pipe(finalize(() => this.track(this.statusChangeIds, id, false)))
      .subscribe({
        next: () => done(),
        error: (err) => this.warn(err, 'Could not reactivate staff member'),
      });
  }

  deactivate(id: string, done: () => void): void {
    if (this.statusChangeIds().has(id)) return;
    this.track(this.statusChangeIds, id, true);
    this.users
      .deactivateUser(id)
      .pipe(finalize(() => this.track(this.statusChangeIds, id, false)))
      .subscribe({
        next: () => {
          this.toasts.toast('Staff member deactivated');
          this.reloadStaff(done);
        },
        error: (err) => this.warn(err, 'Could not deactivate staff member'),
      });
  }

  private reloadStaff(done: () => void): void {
    this.users.listStaff().subscribe({
      next: (rows) => {
        this.staff.set(rows ?? []);
        done();
      },
      error: (err) => this.warn(err, 'Could not reload staff'),
    });
  }

  updatePassword(password: string, done: () => void): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.users
      .updateMe({ password } as any)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.toasts.toast('Password updated');
          done();
        },
        error: (err) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not update password'), { warn: true }),
      });
  }

  sendCode(done: () => void): void {
    if (this.sendingCode()) return;
    this.sendingCode.set(true);
    this.auth
      .sendVerification()
      .pipe(finalize(() => this.sendingCode.set(false)))
      .subscribe({
        next: () => {
          done();
          this.toasts.toast('Verification code sent');
        },
        error: (err) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not send code'), { warn: true }),
      });
  }

  sendVerification(): void {
    this.auth.sendVerification().subscribe({
      next: () => this.toasts.toast('Verification code sent'),
      error: (err) =>
        this.toasts.toast(showApiErrorToast(err, 'Could not send code'), { warn: true }),
    });
  }

  verifyEmail(otp: string, done: () => void): void {
    if (this.verifying()) return;
    this.verifying.set(true);
    this.auth
      .verifyEmail({ otp })
      .pipe(finalize(() => this.verifying.set(false)))
      .subscribe({
        next: () => {
          this.toasts.toast('Email verified');
          done();
        },
        error: (err) =>
          this.toasts.toast(showApiErrorToast(err, 'Could not verify email'), { warn: true }),
      });
  }

  private warn(err: unknown, fallback: string): void {
    this.toasts.toast(showApiErrorToast(err, fallback), { warn: true });
  }

  private track(ids: WritableSignal<ReadonlySet<string>>, id: string, busy: boolean): void {
    ids.update((current) => {
      const next = new Set(current);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  }
}
