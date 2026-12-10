import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ENVIRONMENT_CONFIG } from '@ombria/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../environments/environment';
import { UiService } from './ui.service';
import { FinderComponent } from './finder.component';

describe('FinderComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FinderComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  it('offers quick actions filtered by the palette query', () => {
    const fixture = TestBed.createComponent(FinderComponent);
    const ui = TestBed.inject(UiService);
    fixture.detectChanges();

    expect(fixture.componentInstance.quickEntries().map((entry) => entry.id)).toContain(
      'quick-order-queue',
    );

    ui.paletteQuery.set('kds');
    fixture.detectChanges();
    expect(fixture.componentInstance.quickEntries().map((entry) => entry.id)).toEqual([
      'quick-kds',
    ]);
  });
});
