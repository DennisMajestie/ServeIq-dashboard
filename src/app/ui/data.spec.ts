import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastService } from '../core/toast.service';
import { UiPaginationComponent } from './pagination.component';
import { UiTableComponent } from './table.component';

describe('UI data components', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UiTableComponent, UiPaginationComponent],
    }).compileComponents();
  });

  it('sorts rows on header activation and reports aria-sort', () => {
    const fixture = TestBed.createComponent(UiTableComponent);
    fixture.componentRef.setInput('columns', [
      { key: 'name', label: 'Name', sortable: true },
      { key: 'total', label: 'Total', sortable: true, align: 'right' },
    ]);
    fixture.componentRef.setInput('rows', [
      { name: 'Beta', total: 8 },
      { name: 'Alpha', total: 12 },
    ]);
    fixture.detectChanges();
    const header = (fixture.nativeElement as HTMLElement).querySelector(
      'th button',
    ) as HTMLButtonElement;
    header.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.sort()?.dir).toBe('asc');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('th')?.getAttribute('aria-sort'),
    ).toBe('ascending');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('tbody tr td')?.textContent,
    ).toContain('Alpha');
  });

  it('shows loading and error states instead of rows', () => {
    const fixture = TestBed.createComponent(UiTableComponent);
    fixture.componentRef.setInput('columns', [{ key: 'name', label: 'Name' }]);
    fixture.componentRef.setInput('rows', []);
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('[aria-busy="true"]')).toBeTruthy();
    fixture.componentRef.setInput('loading', false);
    fixture.componentRef.setInput('error', 'Request failed');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Request failed');
  });

  it('emits row actions', () => {
    const fixture = TestBed.createComponent(UiTableComponent);
    fixture.componentRef.setInput('columns', [{ key: 'name', label: 'Name' }]);
    fixture.componentRef.setInput('rows', [{ name: 'One' }]);
    fixture.componentRef.setInput('actionLabel', 'Open');
    fixture.detectChanges();
    const emitted = vi.fn();
    fixture.componentInstance.rowAction.subscribe(emitted);
    (
      (fixture.nativeElement as HTMLElement).querySelector('.ui-table__action') as HTMLButtonElement
    ).click();
    expect(emitted).toHaveBeenCalledWith({ name: 'One' });
  });

  it('reads backend pagination meta and emits page changes', () => {
    const fixture = TestBed.createComponent(UiPaginationComponent);
    fixture.componentRef.setInput('meta', { page: 2, per_page: 20, total: 57, total_pages: 3 });
    fixture.detectChanges();
    expect(fixture.componentInstance.totalPages()).toBe(3);
    expect(fixture.componentInstance.pages()).toEqual([1, 2, 3]);
    const emitted = vi.fn();
    fixture.componentInstance.pageChange.subscribe(emitted);
    const pages = (fixture.nativeElement as HTMLElement).querySelectorAll('.ui-pagination__page');
    pages[2].dispatchEvent(new Event('click'));
    expect(emitted).toHaveBeenCalledWith(3);
  });

  it('supports toast undo without touching the DOM', () => {
    TestBed.configureTestingModule({});
    const toasts = TestBed.inject(ToastService);
    const undo = vi.fn();
    const id = toasts.toast('Deleted', { undo });
    expect(toasts.items().length).toBe(1);
    toasts.undo(id);
    expect(undo).toHaveBeenCalledOnce();
    expect(toasts.items().length).toBe(0);
  });
});
