import { Injectable, inject, signal } from "@angular/core";
import { Observable, map, tap } from "rxjs";
import type { Customer } from "../models";
import { MercadoApiService } from "./mercado-api.service";

export interface NewCustomerDraft {
  name: string;
  email: string;
  phone: string;
  marketingOptIn?: boolean;
}

@Injectable({ providedIn: "root" })
export class CustomerStoreService {
  private readonly api = inject(MercadoApiService);
  readonly customers = signal<Customer[]>([]);

  load(): Observable<void> {
    return this.api.customers().pipe(
      tap((items) => this.customers.set(items)),
      map(() => undefined),
    );
  }

  register(draft: NewCustomerDraft): Observable<Customer> {
    return this.api
      .createCustomer({
        name: draft.name.trim(),
        email: draft.email.trim(),
        phone: draft.phone.trim(),
        marketingOptIn: draft.marketingOptIn ?? false,
      })
      .pipe(
        tap((customer) =>
          this.customers.update((items) => [
            customer,
            ...items.filter((item) => item.id !== customer.id),
          ]),
        ),
      );
  }

  search(query: string): Observable<Customer[]> {
    return this.api.customers(query);
  }
}
