import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs/operators';
import { AuthService } from './auth';

export const permissionGuard = (codename: string): CanActivateFn => {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);

    if (!auth.isAuthenticated()) {
      return router.createUrlTree(['/login']);
    }

    return auth.ensureUserLoaded().pipe(
      map((user) => {
        if (!user) return router.createUrlTree(['/login']);
        if (auth.hasPermission(codename)) return true;
        return router.createUrlTree(['/app/dashboard']);
      }),
    );
  };
};
