import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { UiFormFieldComponent } from './form-field.component';
import { UiCheckboxComponent } from './checkbox.component';
import { UiDateComponent } from './date.component';
import { UiDateRangeComponent } from './date-range.component';
import { UiFileUploadComponent } from './file-upload.component';
import { UiInputComponent } from './input.component';
import { UiSelectComponent } from './select.component';
import { UiSwitchComponent } from './switch.component';
import { UiTextareaComponent } from './textarea.component';

describe('UI form fields', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        UiFormFieldComponent,
        UiInputComponent,
        UiSelectComponent,
        UiTextareaComponent,
        UiCheckboxComponent,
        UiSwitchComponent,
        UiDateComponent,
        UiDateRangeComponent,
        UiFileUploadComponent,
      ],
    }).compileComponents();
  });

  it('sets aria-invalid and renders the validation message', () => {
    const fixture = TestBed.createComponent(UiInputComponent);
    fixture.componentRef.setInput('id', 'email');
    fixture.componentRef.setInput('error', 'Email is required');
    fixture.detectChanges();
    const input = (fixture.nativeElement as HTMLElement).querySelector('input') as HTMLInputElement;
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Email is required');
  });

  it('renders select options and updates the model', () => {
    const fixture = TestBed.createComponent(UiSelectComponent);
    fixture.componentRef.setInput('options', [
      { value: 'a', label: 'Alpha' },
      { value: 'b', label: 'Beta' },
    ]);
    fixture.detectChanges();
    const select = (fixture.nativeElement as HTMLElement).querySelector(
      'select',
    ) as HTMLSelectElement;
    expect(select.options.length).toBe(2);
    select.value = 'b';
    select.dispatchEvent(new Event('change'));
    expect(fixture.componentInstance.value()).toBe('b');
  });

  it('exposes switch state through aria-checked', () => {
    const fixture = TestBed.createComponent(UiSwitchComponent);
    fixture.componentRef.setInput('label', 'Enabled');
    fixture.detectChanges();
    const button = (fixture.nativeElement as HTMLElement).querySelector(
      '[role="switch"]',
    ) as HTMLButtonElement;
    expect(button.getAttribute('aria-checked')).toBe('false');
    button.click();
    expect(fixture.componentInstance.checked()).toBe(true);
  });

  it('renders checkbox, textarea and date controls', () => {
    const checkbox = TestBed.createComponent(UiCheckboxComponent);
    checkbox.componentRef.setInput('label', 'Agree');
    checkbox.detectChanges();
    expect(
      (checkbox.nativeElement as HTMLElement).querySelector('input[type="checkbox"]'),
    ).toBeTruthy();

    const textarea = TestBed.createComponent(UiTextareaComponent);
    textarea.detectChanges();
    expect((textarea.nativeElement as HTMLElement).querySelector('textarea')).toBeTruthy();

    const date = TestBed.createComponent(UiDateComponent);
    date.detectChanges();
    expect((date.nativeElement as HTMLElement).querySelector('input[type="date"]')).toBeTruthy();
  });

  it('renders a date range and a file upload without calling an API', () => {
    const range = TestBed.createComponent(UiDateRangeComponent);
    range.detectChanges();
    expect((range.nativeElement as HTMLElement).querySelectorAll('input[type="date"]').length).toBe(
      2,
    );

    const upload = TestBed.createComponent(UiFileUploadComponent);
    upload.detectChanges();
    expect((upload.nativeElement as HTMLElement).querySelector('input[type="file"]')).toBeTruthy();
  });
});
