import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { UiBadgeComponent } from './badge.component';
import { UiButtonComponent } from './button.component';
import { UiEmptyStateComponent } from './empty-state.component';
import { UiIconComponent } from './icon.component';
import { UiSkeletonComponent } from './skeleton.component';
import { UiStepperComponent } from './stepper.component';
import { UiTabsComponent } from './tabs.component';

describe('UI primitives', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        UiIconComponent,
        UiButtonComponent,
        UiBadgeComponent,
        UiEmptyStateComponent,
        UiSkeletonComponent,
        UiTabsComponent,
        UiStepperComponent,
      ],
      providers: [
        provideRouter([
          { path: 'one', children: [] },
          { path: 'two', children: [] },
        ]),
      ],
    }).compileComponents();
  });

  it('renders an inline SVG icon from the named set', () => {
    const fixture = TestBed.createComponent(UiIconComponent);
    fixture.componentRef.setInput('name', 'check');
    fixture.componentRef.setInput('size', 24);
    fixture.detectChanges();
    const svg = fixture.nativeElement.querySelector('svg') as SVGElement;
    expect(svg.getAttribute('width')).toBe('24');
    expect(svg.querySelector('path')?.getAttribute('d')).toContain('4.5');
  });

  it('applies button variant, size and disabled state', () => {
    const fixture = TestBed.createComponent(UiButtonComponent);
    fixture.componentRef.setInput('variant', 'danger');
    fixture.componentRef.setInput('size', 'lg');
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.classList.contains('ui-btn--danger')).toBe(true);
    expect(host.classList.contains('ui-btn--lg')).toBe(true);
    expect(host.hasAttribute('disabled')).toBe(true);
  });

  it('renders badge tones, empty state and skeleton', () => {
    const badge = TestBed.createComponent(UiBadgeComponent);
    badge.componentRef.setInput('tone', 'good');
    badge.detectChanges();
    expect((badge.nativeElement as HTMLElement).classList.contains('ui-badge--good')).toBe(true);

    const empty = TestBed.createComponent(UiEmptyStateComponent);
    empty.componentRef.setInput('title', 'No rows');
    empty.detectChanges();
    expect((empty.nativeElement as HTMLElement).textContent).toContain('No rows');

    const skeleton = TestBed.createComponent(UiSkeletonComponent);
    skeleton.componentRef.setInput('circle', true);
    skeleton.detectChanges();
    expect(
      (skeleton.nativeElement as HTMLElement).querySelector('.ui-skeleton--circle'),
    ).toBeTruthy();
  });

  it('marks the current tab and moves with arrow keys', async () => {
    const fixture = TestBed.createComponent(UiTabsComponent);
    fixture.componentRef.setInput('items', [
      { id: 'one', label: 'One', path: '/one' },
      { id: 'two', label: 'Two', path: '/two' },
    ]);
    fixture.detectChanges();
    const tabs = (fixture.nativeElement as HTMLElement).querySelectorAll('[role="tab"]');
    expect(tabs.length).toBe(2);
    expect(tabs[0].getAttribute('aria-current')).toBe('page');
    fixture.componentInstance.onKey(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    await fixture.whenStable();
    expect(tabs[1].getAttribute('aria-current')).toBe('page');
  });

  it('marks the active step', () => {
    const fixture = TestBed.createComponent(UiStepperComponent);
    fixture.componentRef.setInput('steps', [
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B' },
    ]);
    fixture.componentRef.setInput('active', 1);
    fixture.detectChanges();
    const steps = (fixture.nativeElement as HTMLElement).querySelectorAll('[aria-current="step"]');
    expect(steps.length).toBe(1);
    expect(steps[0].textContent).toContain('B');
  });
});
