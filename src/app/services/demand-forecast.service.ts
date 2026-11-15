import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, forkJoin, map, of, tap } from 'rxjs';
import type { CustomerRecommendation, MonthlyTotal, ProductForecast, StrategicRecommendation } from '../models';
import { MercadoApiService } from './mercado-api.service';

@Injectable({ providedIn: 'root' })
export class DemandForecastService {
  private readonly api = inject(MercadoApiService);
  readonly forecasts = signal<ProductForecast[]>([]);
  readonly monthlyTotals = signal<MonthlyTotal[]>([]);
  readonly months = this.monthlyTotals;
  readonly strategicRecommendations = signal<StrategicRecommendation[]>([]);
  readonly recommendationsLoading = signal(false);
  readonly recommendationsLoaded = signal(false);
  readonly recommendationsError = signal('');
  readonly personalized = signal<CustomerRecommendation | null>(null);

  load(): Observable<void> {
    return forkJoin({
      forecasts: this.api.forecasts(),
      months: this.api.monthlyTotals(),
      visitorRecommendation: this.api.customerRecommendation(null),
    }).pipe(tap(({ forecasts, months, visitorRecommendation }) => {
      this.forecasts.set(forecasts);
      this.monthlyTotals.set(months);
      this.personalized.set(visitorRecommendation);
    }), map(() => undefined));
  }

  loadRecommendations(force = false): Observable<void> {
    if (!force && this.recommendationsLoaded()) return of(undefined);
    this.recommendationsLoading.set(true);
    this.recommendationsError.set('');
    return this.api.recommendations().pipe(
      tap((recommendations) => {
        this.strategicRecommendations.set(recommendations);
        this.recommendationsLoaded.set(true);
        this.recommendationsLoading.set(false);
      }),
      map(() => undefined),
      catchError((error: unknown) => {
        this.strategicRecommendations.set([]);
        this.recommendationsError.set(this.friendlyRecommendationsError(error));
        this.recommendationsLoaded.set(true);
        this.recommendationsLoading.set(false);
        return of(undefined);
      }),
    );
  }

  loadPersonalized(customerId: string | null): Observable<CustomerRecommendation> {
    return this.api.customerRecommendation(customerId).pipe(tap((result) => this.personalized.set(result)));
  }

  invalidateRecommendations(): void { this.recommendationsLoaded.set(false); }

  clear(): void {
    this.forecasts.set([]);
    this.monthlyTotals.set([]);
    this.strategicRecommendations.set([]);
    this.recommendationsLoading.set(false);
    this.recommendationsLoaded.set(false);
    this.recommendationsError.set('');
    this.personalized.set(null);
  }

  monthlyLabel(month: string): string {
    return new Intl.DateTimeFormat('pt-AO', { month: 'short' }).format(new Date(`${month}-15T12:00:00`));
  }

  private friendlyRecommendationsError(error: unknown): string {
    const status = typeof error === 'object' && error !== null && 'status' in error
      ? Number((error as { status: unknown }).status)
      : 0;
    if (status === 0) return 'Não foi possível obter as ações sugeridas. Verifique a ligação e tente novamente.';
    if (status === 503) {
      const detail = typeof error === 'object' && error !== null && 'error' in error
        ? (error as { error?: { detail?: unknown } }).error?.detail
        : null;
      if (typeof detail === 'string' && detail.length <= 400) return detail;
      return 'As ações da IA não estão disponíveis neste momento. Tente novamente mais tarde.';
    }
    return 'A IA não conseguiu concluir a análise. Tente novamente.';
  }
}
