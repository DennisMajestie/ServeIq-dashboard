import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ENVIRONMENT_CONFIG } from '@ombria/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../environments/environment';
import { MoneyComponent } from './money.component';

describe('MoneyComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MoneyComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
  });

  it('formats integer kobo through the currency context', () => {
    const fixture = TestBed.createComponent(MoneyComponent);
    fixture.componentRef.setInput('kobo', 123456);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('1,234.56');
    expect(text).not.toContain('123456');
  });

  it('renders a placeholder for null and NaN and supports explicit currency overrides', () => {
    const fixture = TestBed.createComponent(MoneyComponent);
    fixture.componentRef.setInput('kobo', null);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('—');
    fixture.componentRef.setInput('kobo', Number.NaN);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('—');

    fixture.componentRef.setInput('kobo', 2500);
    fixture.componentRef.setInput('currency', 'USD');
    fixture.detectChanges();
    const usdText = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(usdText).toContain('$');
    expect(usdText).toContain('25.00');
  });
});
