import { Injectable, signal } from '@angular/core';

export type ThemeMode = 'dark' | 'light';
const THEME_KEY = 'shell:theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly mode = signal<ThemeMode>(this.read());

  constructor() {
    this.apply();
  }

  toggle(): void {
    this.mode.update((value) => (value === 'dark' ? 'light' : 'dark'));
    this.apply();
  }

  set(mode: ThemeMode): void {
    this.mode.set(mode);
    this.apply();
  }

  private read(): ThemeMode {
    const forced = new URLSearchParams(location.search).get('theme');
    if (forced === 'light' || forced === 'dark') return forced;
    try {
      return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  }

  private apply(): void {
    const value = this.mode();
    document.documentElement.setAttribute('data-theme', value);
    try {
      localStorage.setItem(THEME_KEY, value);
    } catch {
      return;
    }
  }
}
