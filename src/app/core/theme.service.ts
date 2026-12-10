import { Injectable, inject, signal } from '@angular/core';
import { MotionService } from './motion.service';

export type ThemeMode = 'dark' | 'light';
const THEME_KEY = 'shell:theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly motion = inject(MotionService);
  readonly mode = signal<ThemeMode>(this.read());

  constructor() {
    this.apply();
  }

  toggle(): void {
    const next: ThemeMode = this.mode() === 'dark' ? 'light' : 'dark';
    this.motion.themeReveal(document.querySelector('.tools__theme'), () => {
      this.mode.set(next);
      this.apply();
    });
  }

  set(mode: ThemeMode): void {
    this.motion.themeReveal(document.querySelector('.tools__theme'), () => {
      this.mode.set(mode);
      this.apply();
    });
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
