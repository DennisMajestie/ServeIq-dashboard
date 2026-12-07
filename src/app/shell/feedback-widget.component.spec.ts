import { Dialog } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ENVIRONMENT_CONFIG } from '@ombria/shared';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../environments/environment';
import { FeedbackService } from '../core/feedback.service';
import { FeedbackWidgetComponent } from './feedback-widget.component';

describe('FeedbackWidgetComponent', () => {
  let tick: () => void;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FeedbackWidgetComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ENVIRONMENT_CONFIG, useValue: environment },
      ],
    }).compileComponents();
    tick = () => TestBed.inject(ApplicationRef).tick();
  });

  afterEach(() => {
    TestBed.inject(Dialog).closeAll();
  });

  it('opens a CDK dialog, guards double submit, and submits feedback', async () => {
    const feedbackService = TestBed.inject(FeedbackService);
    const pending$ = new Subject<unknown>();
    const submitSpy = vi.spyOn(feedbackService, 'submit').mockReturnValue(pending$);

    const fixture = TestBed.createComponent(FeedbackWidgetComponent);
    fixture.detectChanges();

    const fab = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.fb-fab');
    fab?.click();
    tick();
    await new Promise((resolve) => setTimeout(resolve, 0));
    tick();

    const dialog = document.querySelector('.ui-dialog[role="dialog"]');
    expect(dialog).toBeTruthy();

    const textarea = dialog?.querySelector<HTMLTextAreaElement>('textarea');
    expect(textarea).toBeTruthy();
    if (textarea) {
      textarea.value = 'Menu filter does not clear';
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    }
    tick();

    const submitBtn = dialog?.querySelectorAll<HTMLElement>('[role="button"]')[1];
    submitBtn?.click();
    submitBtn?.click();
    expect(submitSpy).toHaveBeenCalledTimes(1);
    expect(submitSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'bug',
        message: 'Menu filter does not clear',
      }),
    );

    pending$.next({ ok: true });
    pending$.complete();
    tick();
    expect(dialog?.textContent).toContain('Thank you! Your feedback has been sent.');
  });

  it('surfaces an error message when submission fails', async () => {
    const feedbackService = TestBed.inject(FeedbackService);
    vi.spyOn(feedbackService, 'submit').mockReturnValue(throwError(() => new Error('500')));

    const fixture = TestBed.createComponent(FeedbackWidgetComponent);
    fixture.detectChanges();
    fixture.componentInstance.open();
    tick();
    await new Promise((resolve) => setTimeout(resolve, 0));
    tick();

    const dialog = document.querySelector('.ui-dialog[role="dialog"]');
    const textarea = dialog?.querySelector<HTMLTextAreaElement>('textarea');
    if (textarea) {
      textarea.value = 'Broken button';
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    }
    tick();

    dialog?.querySelectorAll<HTMLElement>('[role="button"]')[1]?.click();
    tick();
    expect(dialog?.textContent).toContain('Failed to send. Please try again.');
    vi.spyOn(feedbackService, 'submit').mockReturnValue(of({}));
  });
});
