import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import type { Supplier } from '../models';
import { MercadoApiService } from './mercado-api.service';

@Injectable({ providedIn: 'root' })
export class SupplierStoreService {
  private readonly api = inject(MercadoApiService);
  readonly suppliers = signal<Supplier[]>([]);
  load(): Observable<void> { return this.api.suppliers().pipe(tap((items) => this.suppliers.set(items)), map(() => undefined)); }
  register(payload: Omit<Supplier, 'id'>): Observable<Supplier> {
    return this.api.createSupplier(payload).pipe(tap((supplier) => this.suppliers.update((items) => [supplier, ...items])));
  }
}
