import { Injectable, inject, signal } from '@angular/core';
import { Branch, BranchesApiService } from '@ombria/shared';

function readStorage(key: string): string {
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    return;
  }
}

@Injectable({ providedIn: 'root' })
export class BranchContextService {
  private readonly branchesApi = inject(BranchesApiService);

  readonly branches = signal<readonly Branch[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly activeBranchId = signal<string>(
    readStorage('branchId') || readStorage('activeBranchId'),
  );
  readonly activeBranchName = signal<string>(readStorage('branchName'));

  loadBranches(): void {
    this.loading.set(true);
    this.error.set(null);
    this.branchesApi.list().subscribe({
      next: (list) => {
        const branches = Array.isArray(list) ? list : [];
        this.branches.set(branches);
        const currentId = this.activeBranchId();
        if (currentId) {
          const match = branches.find((b) => b.id === currentId);
          if (match) {
            this.activeBranchName.set(match.name);
            writeStorage('branchName', match.name);
          }
        }
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.serverMessage || err?.message || 'Failed to load branches');
        this.loading.set(false);
      },
    });
  }

  selectBranch(branchId: string): void {
    const branch = this.branches().find((b) => b.id === branchId);
    const branchName = branch?.name || '';
    this.activeBranchId.set(branchId);
    this.activeBranchName.set(branchName);
    writeStorage('activeBranchId', branchId);
    if (branchId) {
      writeStorage('branchId', branchId);
      writeStorage('branchName', branchName);
    } else {
      writeStorage('branchId', null);
      writeStorage('branchName', null);
    }
  }

  syncFromStorage(): void {
    this.activeBranchId.set(readStorage('branchId') || readStorage('activeBranchId'));
    this.activeBranchName.set(readStorage('branchName'));
  }
}
