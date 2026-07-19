import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { AuthResponse, BankOption, Role, User } from './models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  readonly user = signal<User | null>(null);
  readonly accessToken = signal<string | null>(null);
  readonly isAuthenticated = computed(() => !!this.user() && !!this.accessToken());
  login(email: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>('/api/v1/auth/login', { email, password }, { withCredentials: true })
      .pipe(tap((r) => this.accept(r)));
  }
  banks(): Observable<BankOption[]> {
    return this.http.get<BankOption[]>('/api/v1/auth/banks');
  }
  register(name: string, email: string, password: string, bankId: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(
        '/api/v1/auth/register',
        { name, email, password, bankId },
        { withCredentials: true },
      )
      .pipe(tap((r) => this.accept(r)));
  }
  refresh(): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>('/api/v1/auth/refresh', {}, { withCredentials: true })
      .pipe(tap((r) => this.accept(r)));
  }
  changePassword(currentPassword: string, newPassword: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(
        '/api/v1/auth/change-password',
        { currentPassword, newPassword },
        { withCredentials: true },
      )
      .pipe(tap((response) => this.accept(response)));
  }
  logout(): Observable<void> {
    return this.http.post<void>('/api/v1/auth/logout', {}, { withCredentials: true }).pipe(
      tap(() => {
        this.user.set(null);
        this.accessToken.set(null);
      }),
    );
  }
  roleLabel(role: Role | undefined = this.user()?.role): string {
    return (
      (
        {
          ADMIN: 'Administrateur',
          COMPANY: 'Société',
          BANK: 'Banque',
          CLIENT: 'Investisseur',
        } as Record<string, string>
      )[role ?? ''] ?? ''
    );
  }
  private accept(response: AuthResponse): void {
    this.accessToken.set(response.accessToken);
    this.user.set(response.user);
  }
}
