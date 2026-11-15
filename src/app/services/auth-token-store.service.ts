import { Injectable, signal } from '@angular/core';
import { Subject } from 'rxjs';

const TOKEN_KEY = 'mercado-api-access-token';

@Injectable({ providedIn: 'root' })
export class AuthTokenStoreService {
  readonly token = signal<string | null>(this.readToken());
  readonly unauthorized = new Subject<void>();

  set(token: string): void {
    this.token.set(token);
    try { if (typeof window !== 'undefined') window.sessionStorage.setItem(TOKEN_KEY, token); } catch { /* sessão permanece apenas em memória */ }
  }

  clear(): void {
    this.token.set(null);
    try { if (typeof window !== 'undefined') window.sessionStorage.removeItem(TOKEN_KEY); } catch { /* storage pode estar indisponível */ }
  }

  expire(): void { this.clear(); this.unauthorized.next(); }

  private readToken(): string | null {
    if (typeof window === 'undefined') return null;
    try { return window.sessionStorage.getItem(TOKEN_KEY); } catch { return null; }
  }
}
