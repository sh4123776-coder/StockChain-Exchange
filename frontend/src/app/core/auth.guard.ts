import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from './auth.service';
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const allowed = () =>
    auth.user()?.passwordChangeRequired && state.url !== '/mot-de-passe'
      ? router.createUrlTree(['/mot-de-passe'])
      : true;
  return auth.isAuthenticated()
    ? allowed()
    : auth.refresh().pipe(
        map(() => allowed()),
        catchError(() => of(router.createUrlTree(['/connexion']))),
      );
};
