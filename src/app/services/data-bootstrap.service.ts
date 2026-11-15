import { Injectable, inject } from '@angular/core';
import { forkJoin, map } from 'rxjs';
import { CustomerStoreService } from './customer-store.service';
import { DemandForecastService } from './demand-forecast.service';
import { OverviewStoreService } from './overview-store.service';
import { ProductCatalogService } from './product-catalog.service';
import { PurchaseStoreService } from './purchase-store.service';
import { SupplierStoreService } from './supplier-store.service';

@Injectable({ providedIn: 'root' })
export class DataBootstrapService {
  private readonly customers = inject(CustomerStoreService);
  private readonly catalog = inject(ProductCatalogService);
  private readonly purchases = inject(PurchaseStoreService);
  private readonly suppliers = inject(SupplierStoreService);
  private readonly overview = inject(OverviewStoreService);
  private readonly forecasts = inject(DemandForecastService);

  loadAll() {
    return forkJoin({
      customers: this.customers.load(),
      catalog: this.catalog.load(),
      purchases: this.purchases.load(),
      suppliers: this.suppliers.load(),
      overview: this.overview.load(),
      forecasts: this.forecasts.load(),
    }).pipe(map(() => undefined));
  }

  clear(): void {
    this.customers.customers.set([]);
    this.catalog.products.set([]);
    this.catalog.categories.set([]);
    this.catalog.stock.set([]);
    this.catalog.barcodes.set([]);
    this.purchases.purchases.set([]);
    this.suppliers.suppliers.set([]);
    this.overview.summary.set(null);
    this.overview.weeklyPurchases.set([]);
    this.forecasts.clear();
  }
}
