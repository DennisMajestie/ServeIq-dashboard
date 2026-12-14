import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export const ICON_PATHS = {
  home: 'M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-4v-6h-5v6h-4A1.5 1.5 0 0 1 4 19z',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm5 15 4 4',
  plus: 'M12 5v14M5 12h14',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6 6 18',
  cloche:
    'M12 4.2a1.2 1.2 0 0 0 0 2.4 1.2 1.2 0 0 0 0-2.4M4 15.6a8 8 0 0 1 16 0M2.5 15.6h19M5 18.6h14',
  edit: 'M4 20h4l10-10-4-4L4 16zM14 6l4 4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  key: 'M14.5 7.5a3.5 3.5 0 1 0-3.4 4.3L9.5 13.4M11 11 4 18v2h3l7-7M14.5 9h.01',
  power: 'M12 3.5v8M7 6.3a7 7 0 1 0 10 0',
  refresh: 'M20 11a8 8 0 1 0-2.3 6.5M20 5v6h-6',
  ban: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM5.8 5.8l12.4 12.4',
  chevronRight: 'm9 6 6 6-6 6',
  chevronLeft: 'm15 6-6 6 6 6',
  arrowUp: 'm7 14 5-5 5 5',
  arrowDown: 'm7 10 5 5 5-5',
  alert: 'M12 3.5 2.5 20h19zM12 9v5M12 17h.01',
  info: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 11v5M12 8h.01',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20a8 8 0 0 1 16 0',
  card: 'M3.5 6.5h17v11h-17zM3.5 10h17',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  calendar: 'M5 5.5h14v14H5zM8 3.5v4M16 3.5v4M5 9.5h14',
  delivery:
    'M3 16h11V6H3zM14 9h4l3 3v4h-7zM7 18.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM17.5 18.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  palette:
    'M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.5 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.1 0-.9.7-1.7 1.5-1.7H16a5 5 0 0 0 5-5c0-4.4-4-8-9-8zM7.5 12a1 1 0 1 1 0-2 1 1 0 0 1 0 2zM10 8.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2zM14.5 8.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2z',
  clock: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7v5l3.5 2',
  trophy:
    'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M9 20h6M10 18h4',
  medal: 'M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM8 14l-2 7 6-3 6 3-2-7',
  star: 'm12 3 2.7 5.7 6.3.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.3-.9z',
  upload: 'M12 16V4M7 9l5-5 5 5M4 16v3.5h16V16',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z',
  eyeOff:
    'M3 3l18 18M9.5 5.5C10.3 5.2 11.1 5 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3.2 4M6.6 6.6A17 17 0 0 0 2.5 12S6 19 12 19c1.8 0 3.4-.5 4.7-1.3M12 14a2 2 0 0 1-2-2',
} as const;

export type IconName = keyof typeof ICON_PATHS;

@Component({
  selector: 'app-ui-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      class="ico"
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path [attr.d]="path()" />
    </svg>
  `,
})
export class UiIconComponent {
  /** Name of the inline SVG icon to draw. */
  readonly name = input.required<IconName>();
  /** Rendered width and height in pixels. */
  readonly size = input(18);

  readonly path = () => ICON_PATHS[this.name()];
}
