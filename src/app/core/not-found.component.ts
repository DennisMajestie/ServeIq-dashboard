import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="not-found">
      <h1>Page not found</h1>
      <p>The page you are looking for does not exist.</p>
      <a class="btn btn--primary" routerLink="/dashboard">Go to dashboard</a>
    </section>
  `,
  styles: `
    .not-found {
      min-height: 320px;
      display: grid;
      align-content: center;
      justify-items: start;
      gap: 12px;
    }
    h1 {
      margin: 0;
      font-size: var(--fs-3xl);
      color: var(--ink);
    }
    p {
      margin: 0;
      color: var(--muted);
    }
  `,
})
export class NotFoundComponent {}
