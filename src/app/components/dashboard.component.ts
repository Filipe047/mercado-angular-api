import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import type { PageKey } from '../models';
import { AdminSessionService } from '../services/admin-session.service';
import { CustomerStoreService } from '../services/customer-store.service';
import { ProductCatalogService } from '../services/product-catalog.service';
import { OverviewStoreService } from '../services/overview-store.service';
import { formatKwanza } from '../utils/currency';

interface DailySale { date: string; label: string; total: number; }

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush, imports: [CommonModule], selector: 'app-dashboard', standalone: true,
  styleUrl: './dashboard.component.css', templateUrl: './dashboard.component.html',
})
export class DashboardComponent {
  readonly navigateTo = output<PageKey>();
  private readonly customerStore = inject(CustomerStoreService);
  private readonly catalog = inject(ProductCatalogService);
  private readonly overview = inject(OverviewStoreService);
  private readonly session = inject(AdminSessionService);
  readonly customers = this.customerStore.customers;
  readonly admin = this.session.currentAdmin;
  readonly summary = this.overview.summary;
  readonly purchases = computed(() => this.summary()?.purchases ?? []);
  readonly totalSales = computed(() => this.summary()?.totalSales ?? 0);
  readonly purchasesToday = computed(() => this.summary()?.purchasesToday ?? 0);
  readonly stockAlerts = computed(() => (this.summary()?.stockAlerts ?? [])
    .map((entry) => ({ ...entry, product: this.catalog.products().find((product) => product.id === entry.productId) }))
    .filter((entry): entry is typeof entry & { product: NonNullable<typeof entry.product> } => Boolean(entry.product)).slice(0, 4));
  readonly dailySales = computed<DailySale[]>(() => {
    const now = new Date();
    const purchases = this.overview.weeklyPurchases();
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(now);
      date.setDate(now.getDate() - (6 - index));
      const key = this.dateKey(date);
      return { date: key, label: new Intl.DateTimeFormat('pt-AO', { weekday: 'short' }).format(date).replace('.', ''), total: purchases.filter((purchase) => purchase.date === key).reduce((sum, purchase) => sum + purchase.total, 0) };
    });
  });
  readonly weekTotal = computed(() => this.dailySales().reduce((sum, day) => sum + day.total, 0));
  readonly maxDailySales = computed(() => Math.max(1, ...this.dailySales().map((day) => day.total)));
  readonly todayLabel = new Intl.DateTimeFormat('pt-AO', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  readonly greeting = new Date().getHours() < 12 ? 'Bom dia' : new Date().getHours() < 18 ? 'Boa tarde' : 'Boa noite';

  open(page: PageKey): void { this.navigateTo.emit(page); }
  money(value: number): string { return formatKwanza(value); }
  customerName(customerId: string | null): string { return customerId ? this.customers().find((customer) => customer.id === customerId)?.name ?? 'Cliente registado' : 'Cliente avulso'; }
  customerInitial(customerId: string | null): string { return this.customerName(customerId).charAt(0); }
  stockPercent(current: number, minimum: number): number { return Math.min(100, minimum ? (current / minimum) * 100 : 0); }
  barHeight(value: number): number { return value ? Math.max(4, Math.round((value / this.maxDailySales()) * 100)) : 0; }
  private dateKey(date: Date): string { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
}
