import { Injectable, inject, signal } from '@angular/core';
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

  readonly branches = signal<readonly Branch[]>([]);
  readonly business = signal<Business | null>(null);
  readonly profile = signal<User | null>(null);
  readonly staff = signal<readonly User[]>([]);
  readonly departments = signal<readonly Department[]>([]);
  readonly kdsEnabled = signal(false);
  readonly kdsBranch = signal('');
  readonly saving = signal(false);
  readonly kdsLoading = signal(false);

  loadAll(): void {
    this.branchesApi.list().subscribe({
      next: (rows) => this.branches.set(rows ?? []),
      error: () => this.branches.set([]),
    });
    this.businessApi.getBusiness().subscribe({ next: (business) => this.business.set(business) });
    this.users.getMe().subscribe({ next: (user) => this.profile.set(user as User) });
    this.users.listStaff().subscribe({ next: (rows) => this.staff.set(rows ?? []) });
  }

  branchFor(id: string): Branch | undefined {
    return this.branches().find((branch) => branch.id === id) ?? this.branches()[0];
  }

  selectedBranchId(): string {
    return localStorage.getItem('activeBranchId') || this.branches()[0]?.id || '';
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
      error: () => this.kdsLoading.set(false),
    });
    this.departmentsApi.getAll(false, branchId).subscribe({
      next: (rows) => this.departments.set(rows ?? []),
      error: () => this.departments.set([]),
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
    if (!id) return;
    this.branchesApi.updateSettings(id, settings).subscribe({
      next: () => this.toasts.toast(success),
      error: (err) =>
        this.toasts.toast(showApiErrorToast(err, 'Could not save branch settings'), { warn: true }),
    });
  }

  loadBranch(id: string, onLoad: (branch: Branch) => void): void {
    if (!id) return;
    this.branchesApi.getById(id).subscribe({
      next: (branch) => onLoad(branch),
      error: () => undefined,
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
    this.branchesApi.removeBranch(id).subscribe({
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
      error: () => undefined,
    });
  }

  uploadLogo(file: File, done: (url: string) => void): void {
    this.uploads
      .uploadFile(file)
      .subscribe({ next: (result) => done(result.url), error: () => undefined });
  }

  createWaiter(payload: any, done: () => void): void {
    this.users.createWaiter(payload).subscribe({
      next: () => {
        this.toasts.toast('Staff member created');
        this.reloadStaff(done);
      },
      error: (err) =>
        this.toasts.toast(showApiErrorToast(err, 'Could not create staff member'), { warn: true }),
    });
  }

  resetPin(id: string, done: (pin: string) => void): void {
    this.users.resetStaffPin(id, '').subscribe({
      next: () => done('0000'),
      error: () => this.toasts.toast('Could not reset PIN', { warn: true }),
    });
  }

  reactivate(id: string, done: () => void): void {
    this.users.reactivateUser(id).subscribe({
      next: () => done(),
      error: () => this.toasts.toast('Could not reactivate staff member', { warn: true }),
    });
  }

  deactivate(id: string, done: () => void): void {
    this.users.deactivateUser(id).subscribe({
      next: () => {
        this.toasts.toast('Staff member deactivated');
        this.reloadStaff(done);
      },
      error: () => this.toasts.toast('Could not deactivate staff member', { warn: true }),
    });
  }

  private reloadStaff(done: () => void): void {
    this.users.listStaff().subscribe({
      next: (rows) => {
        this.staff.set(rows ?? []);
        done();
      },
      error: () => undefined,
    });
  }

  updatePassword(password: string, done: () => void): void {
    this.users.updateMe({ password } as any).subscribe({
      next: () => {
        this.toasts.toast('Password updated');
        done();
      },
      error: (err) =>
        this.toasts.toast(showApiErrorToast(err, 'Could not update password'), { warn: true }),
    });
  }

  sendCode(done: () => void): void {
    this.auth.sendVerification().subscribe({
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
    this.auth.verifyEmail({ otp }).subscribe({
      next: () => {
        this.toasts.toast('Email verified');
        done();
      },
      error: (err) =>
        this.toasts.toast(showApiErrorToast(err, 'Could not verify email'), { warn: true }),
    });
  }
}
