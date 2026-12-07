import { provideHttpClient } from '@angular/common/http';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ENVIRONMENT_CONFIG } from '@ombria/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../environments/environment';
import { PermissionDirective } from './permission.directive';
import { PermissionService } from './permission.service';

@Component({
  imports: [PermissionDirective],
  template: `
    <span *appPermission="'allowed'">visible</span>
    <span *appPermission="'denied'">hidden</span>
  `,
})
class HostComponent {}

describe('PermissionDirective', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideHttpClient(), { provide: ENVIRONMENT_CONFIG, useValue: environment }],
    }).compileComponents();
  });

  it('renders only views whose permission is held', async () => {
    const permissions = TestBed.inject(PermissionService);
    const spy = vi
      .spyOn(permissions, 'hasPermission')
      .mockImplementation((code) => code === 'allowed');
    const fixture = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('visible');
    expect(text).not.toContain('hidden');
    expect(spy).toHaveBeenCalled();
  });
});
