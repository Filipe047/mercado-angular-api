import { Injectable, inject, signal } from '@angular/core';
import { Observable, forkJoin, map, tap } from 'rxjs';
import type { AnalyticsDashboard, Purchase } from '../models';
import { MercadoApiService } from './mercado-api.service';

@Injectable({ providedIn: 'root' })
export class OverviewStoreService {
  private readonly api = inject(MercadoApiService);
  readonly summary = signal<AnalyticsDashboard | null>(null);
  readonly weeklyPurchases = signal<Purchase[]>([]);

  load(): Observable<void> {
    const end = new Date();
    const start = new Date(end);
    start.setDate(end.getDate() - 6);
    const toDate = (value: Date) => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
    return forkJoin({
      summary: this.api.dashboard(),
      weekly: this.api.purchases({ startDate: toDate(start), endDate: toDate(end), limit: 500 }),
    }).pipe(tap(({ summary, weekly }) => { this.summary.set(summary); this.weeklyPurchases.set(weekly); }), map(() => undefined));
  }
}
