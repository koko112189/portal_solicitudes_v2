import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

function isPublicAuthRequest(url: string): boolean {
  return (
    url.includes('/approvals/auth/login')
    || url.includes('/approvals/auth/register')
    || url.includes('/approvals/auth/recover-password')
    || url.includes('/approvals/auth/refresh')
    || url.includes('/approvals/auth/logout')
  );
}

function addAuthorizationHeader(req: Parameters<HttpInterceptorFn>[0], token: string) {
  return req.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`,
    },
  });
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);

  if (isPublicAuthRequest(req.url)) {
    return next(req);
  }

  const sendRequest = () => {
    const token = auth.getAccessToken();
    const authorizedReq = token ? addAuthorizationHeader(req, token) : req;

    return next(authorizedReq).pipe(
      catchError((error: HttpErrorResponse) => {
        if (error.status === 401) {
          return auth.refreshAccessToken().pipe(
            switchMap(refreshed => {
              if (!refreshed) {
                auth.handleSessionExpired();
                return throwError(() => error);
              }

              const newToken = auth.getAccessToken();
              if (!newToken) {
                auth.handleSessionExpired();
                return throwError(() => error);
              }

              return next(addAuthorizationHeader(req, newToken));
            }),
          );
        }

        return throwError(() => error);
      }),
    );
  };

  if (auth.isAccessTokenExpired()) {
    return auth.refreshAccessToken().pipe(
      switchMap(refreshed => {
        if (!refreshed) {
          auth.handleSessionExpired();
          return throwError(() => new Error('La sesión expiró.'));
        }

        return sendRequest();
      }),
    );
  }

  return sendRequest();
};
