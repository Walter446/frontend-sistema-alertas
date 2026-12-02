import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { SessionService } from '../services/session.service';

const AUTH_BYPASS_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const session = inject(SessionService);
  const authService = inject(AuthService);
  const router = inject(Router);

  const isAuthBypass = AUTH_BYPASS_PATHS.some((path) => request.url.includes(path));
  const token = session.accessToken;
  const authRequest =
    token && !isAuthBypass
      ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : request;

  return next(authRequest).pipe(
    catchError((error: unknown) => {
      if (
        !(error instanceof HttpErrorResponse) ||
        error.status !== 401 ||
        isAuthBypass ||
        !token
      ) {
        return throwError(() => error);
      }

      if (!session.refreshToken) {
        session.clear();
        void router.navigate(['/login']);
        return throwError(() => error);
      }

      return authService.refresh().pipe(
        switchMap((refreshed) => {
          const nextToken = refreshed.accessToken ?? session.accessToken;
          if (!nextToken) {
            session.clear();
            void router.navigate(['/login']);
            return throwError(() => error);
          }
          return next(
            request.clone({ setHeaders: { Authorization: `Bearer ${nextToken}` } })
          );
        }),
        catchError((refreshErr) => {
          session.clear();
          void router.navigate(['/login']);
          return throwError(() => refreshErr);
        })
      );
    })
  );
};
