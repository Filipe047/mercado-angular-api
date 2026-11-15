import { Injectable, inject, signal } from "@angular/core";
import { Observable, forkJoin, map, switchMap, tap } from "rxjs";
import type {
  BarcodeRecord,
  Product,
  ProductCreate,
  StockRecord,
  StockUpdate,
} from "../models";
import { MercadoApiService } from "./mercado-api.service";

export type NewProductDraft = ProductCreate;

@Injectable({ providedIn: "root" })
export class ProductCatalogService {
  private readonly api = inject(MercadoApiService);
  readonly products = signal<Product[]>([]);
  readonly categories = signal<string[]>([]);
  readonly stock = signal<StockRecord[]>([]);
  readonly barcodes = signal<BarcodeRecord[]>([]);

  load(): Observable<void> {
    return forkJoin({
      products: this.api.products(),
      categories: this.api.productCategories(),
      stock: this.api.stock(),
      barcodes: this.api.barcodes(),
    }).pipe(
      tap(({ products, categories, stock, barcodes }) => {
        this.products.set(products);
        this.categories.set(categories);
        this.stock.set(stock);
        this.barcodes.set(barcodes);
      }),
      map(() => undefined),
    );
  }

  register(draft: NewProductDraft): Observable<Product> {
    const payload: ProductCreate = {
      name: draft.name.trim(),
      category: draft.category.trim(),
      price: draft.price,
      unit: draft.unit.trim(),
      onHand: draft.onHand,
      minimum: draft.minimum,
      barcode: (draft.barcode ?? "").trim() || null,
      imageUrl: (draft.imageUrl ?? "").trim() || null,
      nutritionServingSize: draft.nutritionServingSize?.trim() || null,
      nutritionEnergyKcal: draft.nutritionEnergyKcal ?? null,
      nutritionProteinG: draft.nutritionProteinG ?? null,
      nutritionCarbsG: draft.nutritionCarbsG ?? null,
      nutritionFatG: draft.nutritionFatG ?? null,
      nutritionFiberG: draft.nutritionFiberG ?? null,
      nutritionSource: draft.nutritionSource?.trim() || null,
      nutritionVerified: draft.nutritionVerified ?? false,
    };
    return this.api
      .createProduct(payload)
      .pipe(switchMap((product) => this.load().pipe(map(() => product))));
  }

  updateStock(
    productId: string,
    payload: StockUpdate,
  ): Observable<StockRecord> {
    return this.api.updateStock(productId, payload).pipe(
      tap((updated) =>
        this.stock.update((items) =>
          items.map((item) =>
            item.productId === productId ? updated : item,
          ),
        ),
      ),
    );
  }

  barcodeFor(productId: string): string {
    return (
      this.barcodes().find((entry) => entry.productId === productId)?.code ??
      "—"
    );
  }
}
