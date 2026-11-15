import { HttpClient, HttpParams } from "@angular/common/http";
import { Injectable, inject } from "@angular/core";
import { Observable, forkJoin, map } from "rxjs";
import { API_BASE_URL } from "../core/api.config";
import type {
  AnalyticsDashboard,
  AssistantHistoryMessage,
  AssistantResponse,
  BarcodeRecord,
  Customer,
  CustomerCreate,
  CustomerRecommendation,
  LoginResponse,
  MonthlyDemandRecord,
  MonthlyDemandUpsert,
  MonthlyTotal,
  NotificationCampaignCreate,
  NotificationCampaignDraft,
  NotificationCampaignDraftRequest,
  NotificationOut,
  Product,
  ProductCreate,
  ProductForecast,
  Purchase,
  PurchaseCreate,
  StockMovement,
  StockMovementCreate,
  StockRecord,
  StockUpdate,
  StrategicRecommendation,
  Supplier,
} from "../models";

@Injectable({ providedIn: "root" })
export class MercadoApiService {
  private readonly http = inject(HttpClient);
  private readonly base = API_BASE_URL;

  login(email: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.base}/auth/login`, {
      email,
      password,
    });
  }

  customers(q?: string): Observable<Customer[]> {
    let params = new HttpParams();
    if (q) params = params.set("q", q);
    return this.http.get<Customer[]>(`${this.base}/customers`, { params });
  }

  createCustomer(payload: CustomerCreate): Observable<Customer> {
    return this.http.post<Customer>(`${this.base}/customers`, payload);
  }

  updateCustomer(
    customerId: string,
    payload: Partial<CustomerCreate>,
  ): Observable<Customer> {
    return this.http.patch<Customer>(
      `${this.base}/customers/${encodeURIComponent(customerId)}`,
      payload,
    );
  }

  products(): Observable<Product[]> {
    return this.http.get<Product[]>(`${this.base}/products`);
  }

  productCategories(): Observable<string[]> {
    return this.http.get<string[]>(`${this.base}/products/categories`);
  }

  createProduct(payload: ProductCreate): Observable<Product> {
    return this.http.post<Product>(`${this.base}/products`, payload);
  }

  updateProduct(
    productId: string,
    payload: Partial<ProductCreate>,
  ): Observable<Product> {
    return this.http.patch<Product>(
      `${this.base}/products/${encodeURIComponent(productId)}`,
      payload,
    );
  }

  notifications(): Observable<NotificationOut[]> {
    return this.http.get<NotificationOut[]>(`${this.base}/notifications`);
  }

  notificationCalendar(
    startDate: string,
    endDate: string,
  ): Observable<NotificationOut[]> {
    const params = new HttpParams()
      .set("startDate", startDate)
      .set("endDate", endDate);
    return this.http.get<NotificationOut[]>(
      `${this.base}/notifications/calendar`,
      { params },
    );
  }

  createNotificationCampaign(
    payload: NotificationCampaignCreate,
  ): Observable<NotificationOut> {
    return this.http.post<NotificationOut>(
      `${this.base}/notifications/campaigns`,
      payload,
    );
  }

  draftNotificationCampaign(payload: NotificationCampaignDraftRequest): Observable<NotificationCampaignDraft> {
    return this.http.post<NotificationCampaignDraft>(
      `${this.base}/notifications/campaigns/draft`,
      payload,
    );
  }

  approveNotification(notificationId: string): Observable<NotificationOut> {
    return this.http.post<NotificationOut>(
      `${this.base}/notifications/${encodeURIComponent(notificationId)}/approve`,
      {},
    );
  }

  rejectNotification(notificationId: string): Observable<NotificationOut> {
    return this.http.post<NotificationOut>(
      `${this.base}/notifications/${encodeURIComponent(notificationId)}/reject`,
      {},
    );
  }

  retryNotification(notificationId: string): Observable<NotificationOut> {
    return this.http.post<NotificationOut>(
      `${this.base}/notifications/${encodeURIComponent(notificationId)}/retry`,
      { acknowledgePossibleDuplicate: true },
    );
  }

  stock(): Observable<StockRecord[]> {
    return this.http.get<StockRecord[]>(`${this.base}/stock`);
  }
  updateStock(
    productId: string,
    payload: StockUpdate,
  ): Observable<StockRecord> {
    return this.http.patch<StockRecord>(
      `${this.base}/stock/${encodeURIComponent(productId)}`,
      payload,
    );
  }
  barcodes(): Observable<BarcodeRecord[]> {
    return this.http.get<BarcodeRecord[]>(`${this.base}/barcodes`);
  }
  purchases(
    filters: {
      startDate?: string;
      endDate?: string;
      segment?: "registered" | "visitor";
      customerId?: string;
      limit?: number;
    } = {},
  ): Observable<Purchase[]> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters))
      if (value !== undefined) params = params.set(key, String(value));
    return this.http.get<Purchase[]>(`${this.base}/purchases`, { params });
  }
  createPurchase(payload: PurchaseCreate): Observable<Purchase> {
    return this.http.post<Purchase>(`${this.base}/purchases`, payload);
  }
  suppliers(): Observable<Supplier[]> {
    return forkJoin({
      active: this.http.get<Supplier[]>(`${this.base}/suppliers`, {
        params: new HttpParams().set("active", "true"),
      }),
      inactive: this.http.get<Supplier[]>(`${this.base}/suppliers`, {
        params: new HttpParams().set("active", "false"),
      }),
    }).pipe(map(({ active, inactive }) => [...active, ...inactive]));
  }
  createSupplier(payload: Omit<Supplier, "id">): Observable<Supplier> {
    return this.http.post<Supplier>(`${this.base}/suppliers`, payload);
  }
  dashboard(): Observable<AnalyticsDashboard> {
    return this.http.get<AnalyticsDashboard>(
      `${this.base}/analytics/dashboard`,
    );
  }
  forecasts(): Observable<ProductForecast[]> {
    return this.http.get<ProductForecast[]>(`${this.base}/analytics/forecasts`);
  }
  monthlyTotals(): Observable<MonthlyTotal[]> {
    return this.http.get<MonthlyTotal[]>(
      `${this.base}/analytics/monthly-totals`,
    );
  }
  recommendations(): Observable<StrategicRecommendation[]> {
    return this.http.get<StrategicRecommendation[]>(
      `${this.base}/analytics/recommendations`,
    );
  }
  customerRecommendation(
    customerId: string | null,
  ): Observable<CustomerRecommendation> {
    let params = new HttpParams();
    if (customerId) params = params.set("customerId", customerId);
    return this.http.get<CustomerRecommendation>(
      `${this.base}/analytics/customer-recommendation`,
      { params },
    );
  }
  ask(
    question: string,
    customerId?: string | null,
    history: AssistantHistoryMessage[] = [],
  ): Observable<AssistantResponse> {
    return this.http.post<AssistantResponse>(`${this.base}/assistant/ask`, {
      question,
      history,
      ...(customerId ? { customerId } : {}),
    });
  }
  stockMovements(productId?: string): Observable<StockMovement[]> {
    let params = new HttpParams();
    if (productId) params = params.set("productId", productId);
    return this.http.get<StockMovement[]>(`${this.base}/stock/movements`, {
      params,
    });
  }
  createStockMovement(payload: StockMovementCreate): Observable<StockMovement> {
    return this.http.post<StockMovement>(
      `${this.base}/stock/movements`,
      payload,
    );
  }
  monthlyDemand(
    filters: { productId?: string; fromMonth?: string; toMonth?: string } = {},
  ): Observable<MonthlyDemandRecord[]> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters))
      if (value) params = params.set(key, value);
    return this.http.get<MonthlyDemandRecord[]>(`${this.base}/monthly-demand`, {
      params,
    });
  }
  importMonthlyDemand(
    items: MonthlyDemandUpsert[],
  ): Observable<MonthlyDemandRecord[]> {
    return this.http.post<MonthlyDemandRecord[]>(
      `${this.base}/monthly-demand/import`,
      items,
    );
  }
}
