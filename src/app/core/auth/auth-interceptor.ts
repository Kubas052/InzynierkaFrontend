import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { BehaviorSubject, throwError } from 'rxjs';
import { catchError, filter, switchMap, take } from 'rxjs/operators';
import { AuthService } from './auth';

let isRefreshing = false;
const refreshQueue$ = new BehaviorSubject<string | null>(null);

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.accessToken();

  const authReq = token ? addToken(req, token) : req;

  return next(authReq).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status !== 401 || req.url.includes('/token/')) {
        return throwError(() => err);
      }

      if (isRefreshing) {
        return refreshQueue$.pipe(
          filter((t): t is string => !!t),
          take(1),
          switchMap((newToken) => next(addToken(req, newToken))),
        );
      }

      isRefreshing = true;
      refreshQueue$.next(null);

      return auth.refresh().pipe(
        switchMap((res) => {
          isRefreshing = false;
          refreshQueue$.next(res.access);
          return next(addToken(req, res.access));
        }),
        catchError((refreshErr) => {
          isRefreshing = false;
          refreshQueue$.next(null);
          return throwError(() => refreshErr);
        }),
      );
    }),
  );
};

function addToken(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
}
