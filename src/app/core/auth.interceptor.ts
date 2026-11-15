import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthTokenStoreService } from '../services/auth-token-store.service';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const tokenStore = inject(AuthTokenStoreService);
  const isLogin = request.url.endsWith('/auth/login');
  const token = tokenStore.token();
  const outgoing = token && !isLogin ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request;
  return next(outgoing).pipe(catchError((error: unknown) => {
    if (!isLogin && error instanceof HttpErrorResponse && error.status === 401) tokenStore.expire();
    return throwError(() => error);
  }));
};
