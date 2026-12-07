import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  it('toggles between dark and light and persists the mode', () => {
    TestBed.configureTestingModule({});
    const service = TestBed.inject(ThemeService);
    const initial = service.mode();
    service.toggle();
    expect(service.mode()).toBe(initial === 'dark' ? 'light' : 'dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe(service.mode());
    expect(localStorage.getItem('shell:theme')).toBe(service.mode());
  });
});
