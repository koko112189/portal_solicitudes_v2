import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, of, shareReplay, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApproverAuthResponse, ApproverUser } from '../models/api.models';
import { TenantService } from './tenant.service';
import { getJwtClaim, getJwtExpirationMs } from '../utils/jwt.utils';

const ACCESS_TOKEN_KEY = 'approvals_access_token';
const REFRESH_TOKEN_KEY = 'approvals_refresh_token';
const TOKEN_EXPIRES_AT_KEY = 'approvals_token_expires_at';
const USER_KEY = 'approvals_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly tenant = inject(TenantService);

  readonly currentUser = signal<ApproverUser | null>(this.readUser());

  private sessionTimer: ReturnType<typeof setTimeout> | null = null;
  private refreshInFlight: Observable<boolean> | null = null;

  constructor() {
    this.restoreSessionMonitor();
  }

  isAuthenticated(): boolean {
    return !!this.getAccessToken() && !this.isAccessTokenExpired();
  }

  isAccessTokenExpired(): boolean {
    const token = this.getAccessToken();
    if (!token) {
      return true;
    }

    const expiresAt = this.getAccessTokenExpiresAt();
    if (expiresAt) {
      return Date.now() >= expiresAt;
    }

    const jwtExpiration = getJwtExpirationMs(token);
    return jwtExpiration ? Date.now() >= jwtExpiration : false;
  }

  getAccessToken(): string | null {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  }

  getRefreshToken(): string | null {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  }

  persistSession(response: ApproverAuthResponse): void {
    localStorage.setItem(ACCESS_TOKEN_KEY, response.accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, response.refreshToken);
    localStorage.setItem(USER_KEY, JSON.stringify(response.approver));

    const tenantCode = getJwtClaim(response.accessToken, 'tid');
    if (tenantCode) {
      this.tenant.setTenantCode(tenantCode);
    }

    const jwtExpiration = getJwtExpirationMs(response.accessToken);
    const calculatedExpiration = Date.now() + response.expiresInSeconds * 1000;
    const expiresAt = jwtExpiration
      ? Math.min(jwtExpiration, calculatedExpiration)
      : calculatedExpiration;

    localStorage.setItem(TOKEN_EXPIRES_AT_KEY, String(expiresAt));
    this.currentUser.set(response.approver);
    this.scheduleAutoLogout(Math.max(0, expiresAt - Date.now()));
  }

  refreshAccessToken(): Observable<boolean> {
    const refreshToken = this.getRefreshToken();
    if (!refreshToken) {
      return of(false);
    }

    if (!this.refreshInFlight) {
      this.refreshInFlight = this.http
        .post<ApproverAuthResponse>(`${environment.apiUrl}/api/v1/approvals/auth/refresh`, { refreshToken })
        .pipe(
          tap(response => this.persistSession(response)),
          map(() => true),
          catchError(() => of(false)),
          finalize(() => {
            this.refreshInFlight = null;
          }),
          shareReplay(1),
        );
    }

    return this.refreshInFlight;
  }

  logout(): void {
    const refreshToken = this.getRefreshToken();
    if (refreshToken) {
      this.http
        .post(`${environment.apiUrl}/api/v1/approvals/auth/logout`, { refreshToken })
        .subscribe({ error: () => undefined });
    }

    this.clearSession();
    void this.router.navigate(['/login']);
  }

  handleSessionExpired(): void {
    this.clearSession();
    void this.router.navigate(['/login'], { queryParams: { sessionExpired: '1' } });
  }

  private restoreSessionMonitor(): void {
    const token = this.getAccessToken();
    if (!token) {
      return;
    }

    if (this.isAccessTokenExpired()) {
      this.refreshAccessToken().subscribe(refreshed => {
        if (!refreshed) {
          this.handleSessionExpired();
        }
      });
      return;
    }

    const remaining = (this.getAccessTokenExpiresAt() ?? 0) - Date.now();
    if (remaining > 0) {
      this.scheduleAutoLogout(remaining);
    }
  }

  private getAccessTokenExpiresAt(): number | null {
    const stored = localStorage.getItem(TOKEN_EXPIRES_AT_KEY);
    if (!stored) {
      const token = this.getAccessToken();
      return token ? getJwtExpirationMs(token) : null;
    }

    const parsed = Number.parseInt(stored, 10);
    return Number.isNaN(parsed) ? null : parsed;
  }

  private scheduleAutoLogout(delayMs: number): void {
    this.clearSessionTimer();
    this.sessionTimer = setTimeout(() => {
      this.refreshAccessToken().subscribe(refreshed => {
        if (!refreshed) {
          this.handleSessionExpired();
        }
      });
    }, delayMs);
  }

  private clearSession(): void {
    this.clearSessionTimer();
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(TOKEN_EXPIRES_AT_KEY);
    localStorage.removeItem(USER_KEY);
    this.tenant.clearTenantCode();
    this.currentUser.set(null);
  }

  private clearSessionTimer(): void {
    if (this.sessionTimer) {
      clearTimeout(this.sessionTimer);
      this.sessionTimer = null;
    }
  }

  private readUser(): ApproverUser | null {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) {
      return null;
    }

    try {
      return JSON.parse(raw) as ApproverUser;
    } catch {
      return null;
    }
  }
}
