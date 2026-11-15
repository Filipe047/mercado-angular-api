import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import type { Purchase, PurchaseCreate } from '../models';
import { MercadoApiService } from './mercado-api.service';

@Injectable({ providedIn: 'root' })
export class PurchaseStoreService {
  private readonly api = inject(MercadoApiService);
  readonly purchases = signal<Purchase[]>([]);

  load(): Observable<void> {
    return this.api.purchases({ limit: 100 }).pipe(tap((items) => this.purchases.set(items)), map(() => undefined));
  }

  register(payload: PurchaseCreate): Observable<Purchase> {
    return this.api.createPurchase(payload).pipe(tap((purchase) => this.purchases.update((items) => [purchase, ...items.filter((item) => item.id !== purchase.id)])));
  }
}
