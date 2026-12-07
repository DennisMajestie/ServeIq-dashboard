import { Injectable, signal } from '@angular/core';

export interface FinderItem {
  readonly id: string;
  readonly label: string;
  readonly detail: string;
  readonly path: string;
  readonly icon: string;
}

export type PopoverKind = 'account' | null;

@Injectable({ providedIn: 'root' })
export class UiService {
  readonly paletteOpen = signal(false);
  readonly paletteQuery = signal('');
  readonly activeIndex = signal(0);
  readonly popover = signal<PopoverKind>(null);
  readonly tooltip = signal<{
    readonly text: string;
    readonly x: number;
    readonly y: number;
  } | null>(null);
  readonly shortcutsOpen = signal(false);

  private items: readonly FinderItem[] = [];

  setFinderItems(items: readonly FinderItem[]): void {
    this.items = items;
  }

  filteredFinder(): readonly FinderItem[] {
    const query = this.paletteQuery().trim().toLowerCase();
    if (!query) return this.items.slice(0, 8);
    return this.items
      .filter((item) => `${item.label} ${item.detail}`.toLowerCase().includes(query))
      .slice(0, 8);
  }

  togglePalette(force?: boolean): void {
    this.paletteOpen.set(force ?? !this.paletteOpen());
    if (this.paletteOpen()) {
      this.paletteQuery.set('');
      this.activeIndex.set(0);
    }
    this.popover.set(null);
  }

  togglePopover(kind: PopoverKind): void {
    this.popover.update((current) => (current === kind ? null : kind));
    this.tooltip.set(null);
  }

  closePopovers(): void {
    this.popover.set(null);
  }
}
