import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BranchesApiService, Business, BusinessApiService, ENVIRONMENT_CONFIG, Table } from '@ombria/shared';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { TableQrDialogComponent, qrPrintSheet } from './table-qr-dialog.component';

const table = (id: string, tableNumber: string): Table => ({
  id,
  branchId: 'br-1',
  tableNumber,
  capacity: 4,
  status: 'available',
});

describe('qrPrintSheet', () => {
  it('prints a card per table and leaves out codes that failed', () => {
    const html = qrPrintSheet(
      [
        { table: table('t1', '4'), image: 'data:image/png;base64,AA' },
        { table: table('t2', '5'), image: '' },
      ],
      'Mama <b>Put</b>',
    );
    expect(html).toContain('Table 4');
    expect(html).not.toContain('Table 5');
    expect(html).toContain('Mama &lt;b&gt;Put&lt;/b&gt;');
  });
});

describe('TableQrDialogComponent', () => {
  it('loads a code for every table and reports the ones that fail', async () => {
    await TestBed.configureTestingModule({
      imports: [TableQrDialogComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
        { provide: DialogRef, useValue: { close: vi.fn() } },
        { provide: DIALOG_DATA, useValue: { tables: [table('t1', '4'), table('t2', '5')] } },
      ],
    }).compileComponents();
    vi.spyOn(TestBed.inject(BusinessApiService), 'getBusiness').mockReturnValue(
      of({ name: 'Mama Put' } as Business),
    );
    const generate = vi
      .spyOn(TestBed.inject(BranchesApiService), 'generateTableQrCode')
      .mockImplementation((_branch, id) =>
        id === 't1'
          ? of(new Blob(['png'], { type: 'image/png' }))
          : throwError(() => ({ status: 500 })),
      );
    const fixture = TestBed.createComponent(TableQrDialogComponent);
    fixture.detectChanges();
    await vi.waitFor(() => expect(fixture.componentInstance.loading()).toBe(false));
    fixture.detectChanges();

    expect(generate).toHaveBeenCalledWith('br-1', 't1');
    expect(fixture.componentInstance.codes().map((c) => !!c.image)).toEqual([true, false]);
    expect((fixture.nativeElement as HTMLElement).querySelector('[role=alert]')).not.toBeNull();
  });
});
