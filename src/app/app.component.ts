import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { ChatComponent } from './components/chat.component';
import { DashboardComponent } from './components/dashboard.component';
import { DataViewComponent } from './components/data-view.component';
import { LoginComponent } from './components/login.component';
import { NotificationsComponent } from './components/notifications.component';
import { PosComponent } from './components/pos.component';
import { RecommendationsComponent } from './components/recommendations.component';
import { AdminSessionService } from './services/admin-session.service';
import { DataBootstrapService } from './services/data-bootstrap.service';
import type { AdminIdentity, PageKey } from './models';

type AppPageKey = PageKey | 'notifications';
type ColorTheme = 'dark' | 'light';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DashboardComponent, PosComponent, ChatComponent, DataViewComponent, LoginComponent, RecommendationsComponent, NotificationsComponent],
  selector: 'app-root', standalone: true, styleUrl: './app.component.css', templateUrl: './app.component.html',
})
export class App implements OnInit {
  readonly adminSession = inject(AdminSessionService);
  private readonly dataBootstrap = inject(DataBootstrapService);
  readonly activePage = signal<AppPageKey>('dashboard');
  readonly theme = signal<ColorTheme>(this.readThemePreference());
  readonly isLoading = signal(false);
  readonly loadError = signal('');
  readonly pageNames: Record<AppPageKey, string> = {
    dashboard: 'Visão geral', customers: 'Clientes', purchases: 'Compras', products: 'Produtos',
    suppliers: 'Fornecedores', stock: 'Stock', recommendations: 'Previsões e recomendações', pos: 'Caixa', chat: 'Assistente IA',
    notifications: 'Notificações',
  };
  readonly primaryNav: { key: AppPageKey; label: string; icon: string }[] = [{ key: 'dashboard', label: 'Visão geral', icon: 'grid' }];
  readonly operationsNav: { key: AppPageKey; label: string; icon: string }[] = [
    { key: 'customers', label: 'Clientes', icon: 'users' }, { key: 'purchases', label: 'Compras', icon: 'receipt' },
    { key: 'products', label: 'Produtos', icon: 'box' }, { key: 'suppliers', label: 'Fornecedores', icon: 'truck' },
    { key: 'stock', label: 'Stock', icon: 'chart' },
  ];

  ngOnInit(): void {
    this.applyTheme(this.theme());
    if (this.adminSession.currentAdmin()) this.loadData();
  }

  handleLogin(admin: AdminIdentity): void { this.isLoading.set(true); this.adminSession.activate(admin); this.loadData(); }

  loadData(): void {
    this.isLoading.set(true);
    this.loadError.set('');
    this.dataBootstrap.loadAll().subscribe({
      next: () => this.isLoading.set(false),
      error: (error: unknown) => { this.isLoading.set(false); this.loadError.set(this.errorMessage(error)); },
    });
  }

  navigate(page: AppPageKey): void { this.activePage.set(page); }
  showDashboard(): void { this.activePage.set('dashboard'); }
  toggleTheme(): void {
    const nextTheme: ColorTheme = this.theme() === 'dark' ? 'light' : 'dark';
    this.theme.set(nextTheme);
    this.applyTheme(nextTheme);
    try { localStorage.setItem('mercado-color-theme', nextTheme); } catch { /* A preferência visual é opcional. */ }
  }

  logout(): void {
    this.adminSession.logout(); this.dataBootstrap.clear(); this.activePage.set('dashboard'); this.loadError.set('');
  }

  private readThemePreference(): ColorTheme {
    try { return localStorage.getItem('mercado-color-theme') === 'dark' ? 'dark' : 'light'; }
    catch { return 'light'; }
  }

  private applyTheme(theme: ColorTheme): void {
    if (typeof document !== 'undefined') document.documentElement.dataset['theme'] = theme;
  }

  private errorMessage(error: unknown): string {
    const status = typeof error === 'object' && error !== null && 'status' in error ? Number((error as { status: unknown }).status) : 0;
    if (status === 0) return 'Não foi possível carregar os dados da loja. Verifique a sua ligação e tente novamente.';
    if (status === 401 || status === 403) return 'A sua sessão terminou. Entre novamente para continuar.';
    return 'Não foi possível carregar os dados da loja agora. Tente novamente.';
  }
}
