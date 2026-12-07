import { Dialog } from '@angular/cdk/dialog';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { UiDialogComponent } from './dialog.component';
import { DialogService } from './dialog.service';

describe('CDK overlays', () => {
  let tick: () => void;

  beforeEach(async () => {
    await TestBed.configureTestingModule({}).compileComponents();
    tick = () => TestBed.inject(ApplicationRef).tick();
  });

  afterEach(() => {
    TestBed.inject(Dialog).closeAll();
  });

  it('opens a dialog with an accessible name and restores focus on close', async () => {
    const service = TestBed.inject(DialogService);
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();

    const ref = service.open(UiDialogComponent, { title: 'Example dialog' });
    tick();
    await new Promise((resolve) => setTimeout(resolve, 0));
    tick();
    const dialog = document.querySelector('.ui-dialog[role="dialog"]');
    expect(dialog?.getAttribute('aria-label')).toBe('Example dialog');
    expect(dialog?.hasAttribute('cdktrapfocus')).toBe(true);
    const last = dialog?.querySelector<HTMLElement>('.ui-dialog__close');
    last?.focus();
    last?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    expect(document.activeElement === last || dialog?.contains(document.activeElement)).toBe(true);

    ref.close();
    tick();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });

  it('resolves confirm only when cancelled', async () => {
    const service = TestBed.inject(DialogService);
    const pending = service.confirm({ title: 'Delete?', message: 'Cannot undo.', tone: 'danger' });
    tick();
    await new Promise((resolve) => setTimeout(resolve, 0));
    tick();
    const buttons = document.querySelectorAll('.cdk-overlay-container [role="button"]');
    expect(buttons.length).toBeGreaterThan(1);
    buttons[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    tick();
    expect(await pending).toBe(false);
  });
});
