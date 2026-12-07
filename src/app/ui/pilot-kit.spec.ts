import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ENVIRONMENT_CONFIG } from '@ombria/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../environments/environment';
import { UiChartComponent, readChartThemeTokens } from './chart.component';
import { UiTableComponent } from './table.component';
import { UiTabsComponent } from './tabs.component';
import { UiTimelineComponent } from './timeline.component';

describe('UI chart, timeline and extended kit', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UiChartComponent, UiTimelineComponent, UiTableComponent, UiTabsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  it('reads CSS theme tokens and renders chart canvas without throwing in JSDOM', () => {
    document.documentElement.style.setProperty('--ink', '#111111');
    const tokens = readChartThemeTokens();
    expect(tokens.ink).toBe('#111111');
    expect(tokens.palette.length).toBe(6);

    const fixture = TestBed.createComponent(UiChartComponent);
    fixture.componentRef.setInput('type', 'bar');
    fixture.componentRef.setInput('labels', ['10AM', '11AM']);
    fixture.componentRef.setInput('datasets', [{ label: 'Orders', data: [4, 7] }]);
    fixture.componentRef.setInput('ariaLabel', 'Orders by hour');
    fixture.detectChanges();

    const canvas = (fixture.nativeElement as HTMLElement).querySelector('canvas');
    expect(canvas?.getAttribute('aria-label')).toBe('Orders by hour');
  });

  it('renders timeline items with money and falls back to empty state', () => {
    const fixture = TestBed.createComponent(UiTimelineComponent);
    fixture.componentRef.setInput('items', []);
    fixture.componentRef.setInput('emptyTitle', 'No events');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No events');

    fixture.componentRef.setInput('items', [
      {
        id: 'ev-1',
        title: 'Bill paid',
        timestamp: '2026-03-01',
        subtitle: 'Main',
        tone: 'good',
        badge: 'paid',
        amountKobo: 250000,
      },
    ]);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Bill paid');
    expect(text).toContain('paid');
    expect(text).toContain('2,500.00');
  });

  it('supports badge/money columns and multiple row actions in UiTableComponent', () => {
    const fixture = TestBed.createComponent(UiTableComponent);
    fixture.componentRef.setInput('columns', [
      { key: 'name', label: 'Name' },
      {
        key: 'active',
        label: 'Status',
        kind: 'badge',
        format: (v: unknown) => (v ? 'Active' : 'Inactive'),
        badgeTone: (v: unknown) => (v ? 'good' : 'neutral'),
      },
      { key: 'totalKobo', label: 'Total', kind: 'money', align: 'right' },
    ]);
    fixture.componentRef.setInput('rows', [{ name: 'Kitchen', active: true, totalKobo: 12500 }]);
    fixture.componentRef.setInput('actions', [
      { id: 'edit', label: 'Edit' },
      { id: 'delete', label: 'Delete', tone: 'danger' },
    ]);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.ui-badge--good')?.textContent).toContain('Active');
    expect(host.textContent).toContain('125.00');

    let emitted: { action: string; row: Record<string, unknown> } | undefined;
    fixture.componentInstance.rowActionItem.subscribe((ev) => (emitted = ev));
    host.querySelector<HTMLButtonElement>('.ui-table__action--danger')?.click();
    expect(emitted?.action).toBe('delete');
  });

  it('supports local non-routed tab switching in UiTabsComponent', () => {
    const fixture = TestBed.createComponent(UiTabsComponent);
    fixture.componentRef.setInput('items', [
      { id: 'overview', label: 'Overview' },
      { id: 'visits', label: 'Visits' },
    ]);
    fixture.detectChanges();

    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
      'button[role="tab"]',
    );
    expect(buttons.length).toBe(2);
    expect(buttons[0].getAttribute('aria-selected')).toBe('true');

    buttons[1].click();
    fixture.detectChanges();
    expect(fixture.componentInstance.active()).toBe('visits');
    expect(buttons[1].getAttribute('aria-selected')).toBe('true');
  });
});
