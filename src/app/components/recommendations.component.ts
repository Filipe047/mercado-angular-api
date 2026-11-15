import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DemandForecastService } from '../services/demand-forecast.service';
import { CustomerStoreService } from '../services/customer-store.service';
import { ProductCatalogService } from '../services/product-catalog.service';
import { MercadoApiService } from '../services/mercado-api.service';
import type { MonthlyDemandUpsert } from '../models';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush, imports: [FormsModule], selector: 'app-recommendations', standalone: true,
  styleUrl: './recommendations.component.css', templateUrl: './recommendations.component.html',
})
export class RecommendationsComponent implements OnInit {
  private readonly forecastService = inject(DemandForecastService);
  private readonly customerStore = inject(CustomerStoreService);
  private readonly catalog = inject(ProductCatalogService);
  private readonly api = inject(MercadoApiService);
  readonly forecasts = this.forecastService.forecasts;
  readonly months = this.forecastService.monthlyTotals;
  readonly recommendations = this.forecastService.strategicRecommendations;
  readonly recommendationsLoading = this.forecastService.recommendationsLoading;
  readonly recommendationsError = this.forecastService.recommendationsError;
  readonly customers = this.customerStore.customers;
  readonly products = this.catalog.products;
  readonly selectedCustomerId = signal('');
  readonly personalized = this.forecastService.personalized;
  readonly customerRecommendationError = signal('');
  readonly importOpen = signal(false);
  readonly importError = signal('');
  readonly importSuccess = signal('');
  readonly isImporting = signal(false);
  readonly maxMonthlyVolume = computed(() => Math.max(1, ...this.months().map((item) => item.registeredUnits + item.visitorUnits)));
  importDraft: MonthlyDemandUpsert = { month: this.currentMonth(), productId: '', registeredUnits: 0, visitorUnits: 0, source: 'pos-import' };

  ngOnInit(): void { this.forecastService.loadRecommendations().subscribe(); }
  refreshRecommendations(): void { this.forecastService.loadRecommendations(true).subscribe(); }
  barHeight(value: number): number { return Math.max(5, Math.round((value / this.maxMonthlyVolume()) * 100)); }
  monthLabel(month: string): string { return this.forecastService.monthlyLabel(month); }
  selectCustomer(value: string): void {
    this.selectedCustomerId.set(value);
    this.customerRecommendationError.set('');
    this.forecastService.loadPersonalized(value || null).subscribe({ error: () => this.customerRecommendationError.set('Não foi possível carregar esta recomendação. Tente novamente.') });
  }
  openImport(): void {
    this.importDraft = { month: this.currentMonth(), productId: this.products()[0]?.id ?? '', registeredUnits: 0, visitorUnits: 0, source: 'pos-import' };
    this.importError.set(''); this.importSuccess.set(''); this.importOpen.set(true);
  }
  closeImport(): void { this.importOpen.set(false); }
  submitImport(): void {
    const item = this.importDraft;
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(item.month) || !item.productId || !Number.isInteger(item.registeredUnits) || item.registeredUnits < 0 || !Number.isInteger(item.visitorUnits) || item.visitorUnits < 0) {
      this.importError.set('Indique mês, produto e quantidades inteiras não negativas.'); return;
    }
    if (this.isImporting()) return;
    this.isImporting.set(true); this.importError.set(''); this.importSuccess.set('');
    this.api.importMonthlyDemand([{ ...item, source: item.source || 'pos-import' }]).subscribe({
      next: () => {
        this.importSuccess.set('Registo mensal guardado. As previsões estão a ser atualizadas.');
        this.isImporting.set(false);
        this.forecastService.load().subscribe({
          next: () => this.forecastService.loadRecommendations(true).subscribe(),
          error: () => this.importError.set('O histórico foi guardado, mas não foi possível atualizar o painel. Tente novamente.'),
        });
      },
      error: (error: unknown) => {
        const detail = typeof error === 'object' && error !== null && 'error' in error ? (error as { error?: { detail?: unknown } }).error?.detail : null;
        this.importError.set(typeof detail === 'string' ? detail : 'Não foi possível importar o registo mensal.');
        this.isImporting.set(false);
      },
    });
  }
  private currentMonth(): string { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`; }
}
