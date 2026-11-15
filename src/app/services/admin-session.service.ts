import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import type { AdminIdentity } from '../models';
import { AuthTokenStoreService } from './auth-token-store.service';
import { MercadoApiService } from './mercado-api.service';

const ADMIN_KEY = 'mercado-api-admin';

@Injectable({ providedIn: 'root' })
export class AdminSessionService {
  private readonly api = inject(MercadoApiService);
  private readonly tokenStore = inject(AuthTokenStoreService);
  readonly currentAdmin = signal<AdminIdentity | null>(this.readSession());

  constructor() {
    this.tokenStore.unauthorized.subscribe(() => {
      this.currentAdmin.set(null);
      if (typeof window !== 'undefined') window.sessionStorage.removeItem(ADMIN_KEY);
    });
  }

  login(email: string, password: string): Observable<AdminIdentity> {
    return this.api.login(email.trim(), password).pipe(tap((response) => {
      this.tokenStore.set(response.accessToken);
      if (typeof window !== 'undefined') window.sessionStorage.setItem(ADMIN_KEY, JSON.stringify(response.admin));
    }), map((response) => response.admin), tap({ error: () => this.logout() }));
  }

  activate(admin: AdminIdentity): void { this.currentAdmin.set(admin); }

  logout(): void {
    this.tokenStore.clear();
    this.currentAdmin.set(null);
    if (typeof window !== 'undefined') window.sessionStorage.removeItem(ADMIN_KEY);
  }

  private readSession(): AdminIdentity | null {
    if (typeof window === 'undefined' || !this.tokenStore.token()) return null;
    try {
      const raw = window.sessionStorage.getItem(ADMIN_KEY);
      if (!raw) return null;
      const value = JSON.parse(raw) as Partial<AdminIdentity>;
      return typeof value.email === 'string' && typeof value.name === 'string' && typeof value.initials === 'string'
        ? { name: value.name, email: value.email, initials: value.initials }
        : null;
    } catch { return null; }
  }
}
