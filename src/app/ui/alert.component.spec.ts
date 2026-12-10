import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AlertTone, UiAlertComponent } from './alert.component';
import { UiButtonComponent } from './button.component';

@Component({
  imports: [UiAlertComponent, UiButtonComponent],
  template: `
    <app-ui-alert [tone]="tone()" [title]="title()" [compact]="compact()">
      Body text
      @if (withAction()) {
        <app-ui-button alertAction size="sm" (click)="clicks = clicks + 1">Try Again</app-ui-button>
      }
    </app-ui-alert>
  `,
})
class HostComponent {
  readonly tone = signal<AlertTone>('brand');
  readonly title = signal('');
  readonly compact = signal(false);
  readonly withAction = signal(false);
  clicks = 0;
}

describe('UiAlertComponent', () => {
  function setup() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const alert = () => fixture.nativeElement.querySelector('app-ui-alert') as HTMLElement;
    return { fixture, host: fixture.componentInstance, alert };
  }

  it('renders the message, and the title only when given', () => {
    const { fixture, host, alert } = setup();
    expect(alert().textContent).toContain('Body text');
    expect(alert().querySelector('.ui-alert__title')).toBeNull();

    host.title.set('Heads up');
    fixture.detectChanges();
    expect(alert().querySelector('.ui-alert__title')?.textContent).toBe('Heads up');
  });

  it('sets the tone and a matching ARIA role', () => {
    const { fixture, host, alert } = setup();
    expect(alert().dataset['tone']).toBe('brand');
    expect(alert().getAttribute('role')).toBeNull();

    host.tone.set('warn');
    fixture.detectChanges();
    expect(alert().getAttribute('role')).toBe('status');

    host.tone.set('bad');
    fixture.detectChanges();
    expect(alert().dataset['tone']).toBe('bad');
    expect(alert().getAttribute('role')).toBe('alert');
  });

  it('projects actions into the action slot', () => {
    const { fixture, host, alert } = setup();
    host.withAction.set(true);
    fixture.detectChanges();
    const button = alert().querySelector('.ui-alert__actions app-ui-button') as HTMLElement;
    expect(button.textContent).toContain('Try Again');
    button.click();
    expect(host.clicks).toBe(1);
  });

  it('toggles the compact layout', () => {
    const { fixture, host, alert } = setup();
    expect(alert().classList).not.toContain('ui-alert--compact');
    host.compact.set(true);
    fixture.detectChanges();
    expect(alert().classList).toContain('ui-alert--compact');
  });
});
