import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '@ombria/shared';

/**
 * Route guard that redirects unauthenticated users to /login.
 * Uses the shared AuthService token check.
 */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const isAuthenticated = auth.isLoggedIn();

  if (isAuthenticated) {
    return true;
  }

  return router.createUrlTree(['/login']);
};
