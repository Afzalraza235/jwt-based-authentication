import {
  HttpInterceptorFn,
  HttpRequest,
  HttpHandlerFn,
  HttpErrorResponse
} from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError, BehaviorSubject, filter, take } from 'rxjs';
import { TokenService } from '../services/token.service';
import { AuthService } from '../services/auth.service';
import { Router } from '@angular/router';

// 🔁 Shared state for refresh control
let isRefreshing = false;
const refreshTokenSubject = new BehaviorSubject<string | null>(null);

export const authInterceptor: HttpInterceptorFn = (req: HttpRequest<any>, next: HttpHandlerFn) => {
  const tokenService = inject(TokenService);
  const router = inject(Router);
  const authService = inject(AuthService);

  const token = tokenService.getToken();
  const authReq = addToken(req, token);

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {

      const isAuthRequest =
        req.url.includes('/refresh') ||
        req.url.includes('/login') ||
        req.url.includes('/register');

      if (error.status === 401 && !isAuthRequest) {
        return handle401Error(req, next, tokenService, authService, router);
      }

      return throwError(() => error);
    })
  );
};

// ✅ Attach token
function addToken(req: HttpRequest<any>, token: string | null): HttpRequest<any> {
  if (token) {
    return req.clone({
      setHeaders: { Authorization: `Bearer ${token}` },
      withCredentials: true
    });
  }
  return req;
}

// 🔥 Handle 401 with queue system
function handle401Error(
  req: HttpRequest<any>,
  next: HttpHandlerFn,
  tokenService: TokenService,
  authService: AuthService,
  router: Router
) {

  if (!isRefreshing) {
    isRefreshing = true;
    refreshTokenSubject.next(null);

    return authService.refreshToken().pipe(
      switchMap((res: any) => {
        isRefreshing = false;

        const newToken = res.accessToken;
        tokenService.setToken(newToken);
        refreshTokenSubject.next(newToken);

        // Retry original request
        return next(addToken(req, newToken));
      }),
      catchError((err) => {
        isRefreshing = false;

        tokenService.removeToken();
        router.navigate(['/login']);

        return throwError(() => err);
      })
    );
  }

  // ⏳ Wait for ongoing refresh
  return refreshTokenSubject.pipe(
    filter((token) => token !== null),
    take(1),
    switchMap((token) => {
      return next(addToken(req, token));
    })
  );
}