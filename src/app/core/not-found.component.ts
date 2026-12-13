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
      width: min(520px, 100%);
      margin: 40px auto;
      min-height: 320px;
      display: grid;
      align-content: center;
      justify-items: start;
      gap: 14px;
      padding: 36px;
      border-radius: var(--r-lg);
      background: var(--card);
      border: 1px solid var(--line);
      box-shadow:
        inset 0 3px 0 var(--brand),
        var(--shadow-lg);
    }
    h1 {
      margin: 0;
      font-size: clamp(var(--fs-3xl), 5vw, var(--fs-4xl));
      font-weight: 700;
      letter-spacing: -0.025em;
      line-height: 1.1;
      color: var(--ink);
    }
    p {
      margin: 0;
      color: var(--muted);
      line-height: 1.5;
    }
    .btn--primary {
      height: 44px;
      margin-top: 8px;
      padding: 0 22px;
      border-radius: var(--r-full);
      background: var(--brand);
      color: var(--brand-ink);
      box-shadow: none;
      transition: background var(--ease) 0.18s;
    }
    .btn--primary:hover {
      background: var(--brand-deep);
    }
    @media (max-width: 480px) {
      .not-found {
        margin: 20px auto;
        padding: 28px 20px;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .btn--primary {
        transition: none;
      }
    }
  `,
})
export class NotFoundComponent {}
