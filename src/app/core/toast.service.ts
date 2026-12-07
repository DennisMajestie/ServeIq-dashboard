import { Injectable, signal } from '@angular/core';

export interface ToastItem {
  readonly id: number;
  readonly text: string;
  readonly warn: boolean;
  readonly undo?: () => void;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly items = signal<readonly ToastItem[]>([]);
  private seq = 0;

  toast(text: string, opts: { warn?: boolean; undo?: () => void } = {}): number {
    const id = ++this.seq;
    this.items.update((list) => [...list, { id, text, warn: !!opts.warn, undo: opts.undo }]);
    setTimeout(() => this.dismiss(id), opts.undo ? 5500 : 3200);
    return id;
  }

  dismiss(id: number): void {
    this.items.update((list) => list.filter((item) => item.id !== id));
  }

  undo(id: number): void {
    const item = this.items().find((toast) => toast.id === id);
    item?.undo?.();
    this.dismiss(id);
  }
}
