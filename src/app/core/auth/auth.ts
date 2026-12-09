import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, of, tap, catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LoginRequest, LoginResponse, User } from '../models/user.model';

const ACCESS_KEY = 'access_token';
const REFRESH_KEY = 'refresh_token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  private _accessToken = signal<string | null>(localStorage.getItem(ACCESS_KEY));
  private _refreshToken = signal<string | null>(localStorage.getItem(REFRESH_KEY));
  private _currentUser = signal<User | null>(null);
  private _loading = signal(false);

  readonly accessToken = this._accessToken.asReadonly();
  readonly refreshToken = this._refreshToken.asReadonly();
  readonly currentUser = this._currentUser.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly isAuthenticated = computed(() => !!this._accessToken());

  readonly permissions = computed<Set<string>>(() => {
    const user = this._currentUser();
    if (!user) return new Set<string>();
    return new Set(user.permissions.map((p) => p.codename));
  });

  login(payload: LoginRequest): Observable<LoginResponse> {
    this._loading.set(true);
    return this.http.post<LoginResponse>(`${environment.apiUrl}/token/`, payload).pipe(
      tap({
        next: (res) => {
          this.setTokens(res.access, res.refresh);
          this.loadMe();
          this._loading.set(false);
        },
        error: () => {
          this._loading.set(false);
        },
      }),
    );
  }

  loadMe(): void {
    this.http.get<User>(`${environment.apiUrl}/users/me/`).subscribe({
      next: (u) => this._currentUser.set(u),
      error: () => this.logout(),
    });
  }

  ensureUserLoaded(): Observable<User | null> {
    if (this._currentUser()) {
      return of(this._currentUser());
    }
    if (!this._accessToken()) {
      return of(null);
    }
    return this.http.get<User>(`${environment.apiUrl}/users/me/`).pipe(
      tap((u) => this._currentUser.set(u)),
      catchError(() => {
        this.logout();
        return of(null);
      }),
    );
  }

  refreshPermissions(): void {
    this.http.get<User>(`${environment.apiUrl}/users/me/`).subscribe({
      next: (u) => this._currentUser.set(u),
    });
  }

  refresh(): Observable<{ access: string }> {
    const refresh = this._refreshToken();
    if (!refresh) return throwError(() => new Error('Brak refresh tokena'));
    return this.http.post<{ access: string }>(`${environment.apiUrl}/token/refresh/`, { refresh }).pipe(
      tap((res) => {
        this._accessToken.set(res.access);
        localStorage.setItem(ACCESS_KEY, res.access);
      }),
      catchError((err) => {
        this.logout();
        return throwError(() => err);
      }),
    );
  }

  logout(): void {
    this._accessToken.set(null);
    this._refreshToken.set(null);
    this._currentUser.set(null);
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    this.router.navigate(['/login']);
  }

  hasPermission(codename: string): boolean {
    return this.permissions().has(codename);
  }

  hasGroup(name: string): boolean {
    return this._currentUser()?.groups.some((g) => g.name === name) ?? false;
  }

  private setTokens(access: string, refresh: string): void {
    this._accessToken.set(access);
    this._refreshToken.set(refresh);
    localStorage.setItem(ACCESS_KEY, access);
    localStorage.setItem(REFRESH_KEY, refresh);
  }
}
