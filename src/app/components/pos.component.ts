import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CustomerStoreService } from '../services/customer-store.service';
import { ProductCatalogService } from '../services/product-catalog.service';
import { PurchaseStoreService } from '../services/purchase-store.service';
import { OverviewStoreService } from '../services/overview-store.service';
import { DemandForecastService } from '../services/demand-forecast.service';
import type { Customer, Product } from '../models';
import { formatKwanza } from '../utils/currency';

interface CartLine { product: Product; quantity: number; }

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush, imports: [CommonModule, FormsModule], selector: 'app-pos', standalone: true,
  styleUrl: './pos.component.css', templateUrl: './pos.component.html',
})
export class PosComponent {
  private readonly customerStore = inject(CustomerStoreService);
  private readonly catalog = inject(ProductCatalogService);
  private readonly purchaseStore = inject(PurchaseStoreService);
  private readonly overview = inject(OverviewStoreService);
  private readonly forecast = inject(DemandForecastService);
  readonly products = this.catalog.products;
  readonly stock = this.catalog.stock;
  readonly candidate = signal<Customer | null>(null);
  readonly customer = signal<Customer | null>(null);
  readonly saleStarted = signal(false);
  readonly cart = signal<CartLine[]>([]);
  readonly showReceipt = signal(false);
  readonly receiptCode = signal('');
  readonly receiptTotal = signal(0);
  readonly isSaving = signal(false);
  readonly search = signal('');
  readonly productSearch = signal('');
  readonly category = signal('Todos');
  readonly feedback = signal('');
  readonly categories = computed(() => ['Todos', ...new Set(this.products().map((product) => product.category))]);
  readonly subtotal = computed(() => this.cart().reduce((total, line) => total + line.product.price * line.quantity, 0));
  readonly itemCount = computed(() => this.cart().reduce((total, line) => total + line.quantity, 0));
  readonly filteredProducts = computed(() => {
    const search = this.productSearch().toLocaleLowerCase('pt-AO');
    return this.products().filter((product) => {
      const inCategory = this.category() === 'Todos' || product.category === this.category();
      const matches = !search || `${product.name} ${product.id} ${product.category}`.toLocaleLowerCase('pt-AO').includes(search);
      return inCategory && matches;
    });
  });
  readonly searchResults = computed(() => {
    const term = this.search().trim().toLocaleLowerCase('pt-AO');
    if (!term) return [];
    return this.customerStore.customers().filter((customer) =>
      `${customer.name} ${customer.id} ${customer.cardId} ${customer.phone} ${customer.email}`.toLocaleLowerCase('pt-AO').includes(term),
    ).slice(0, 5);
  });

  chooseCustomer(customer: Customer): void { this.candidate.set(customer); }
  confirmCustomer(): void {
    const candidate = this.candidate(); if (!candidate) return;
    this.customer.set(candidate); this.saleStarted.set(true); this.candidate.set(null); this.search.set('');
  }
  startGuestSale(): void { this.customer.set(null); this.saleStarted.set(true); }
  changeCustomer(): void { this.customer.set(null); this.candidate.set(null); this.saleStarted.set(false); this.cart.set([]); }
  initials(name: string): string { return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toLocaleUpperCase('pt-AO'); }

  addProduct(product: Product): void {
    const available = this.quantityAvailable(product);
    const current = this.cart().find((line) => line.product.id === product.id)?.quantity ?? 0;
    if (current >= available) { this.feedback.set('A quantidade não pode ultrapassar o stock disponível.'); return; }
    this.feedback.set('');
    this.cart.update((lines) => {
      const existing = lines.find((line) => line.product.id === product.id);
      return existing ? lines.map((line) => line.product.id === product.id ? { ...line, quantity: line.quantity + 1 } : line) : [...lines, { product, quantity: 1 }];
    });
  }
  addByBarcode(event: Event): void {
    event.preventDefault();
    const code = this.productSearch().trim();
    const record = this.catalog.barcodes().find((item) => item.code === code);
    const product = this.products().find((item) => item.id === record?.productId)
      ?? this.products().find((item) => item.name.toLocaleLowerCase('pt-AO').includes(code.toLocaleLowerCase('pt-AO')));
    if (product) { this.addProduct(product); this.productSearch.set(''); return; }
    this.feedback.set('Não encontrámos este código ou produto.');
  }
  updateQuantity(productId: string, delta: number): void {
    const line = this.cart().find((item) => item.product.id === productId);
    if (delta > 0 && line && line.quantity >= this.quantityAvailable(line.product)) { this.feedback.set('A quantidade não pode ultrapassar o stock disponível.'); return; }
    this.feedback.set('');
    this.cart.update((lines) => lines.map((item) => item.product.id === productId ? { ...item, quantity: item.quantity + delta } : item).filter((item) => item.quantity > 0));
  }
  removeProduct(productId: string): void { this.cart.update((lines) => lines.filter((line) => line.product.id !== productId)); }

  finishSale(): void {
    const cart = this.cart();
    if (!this.saleStarted() || !cart.length || this.isSaving()) return;
    this.isSaving.set(true); this.feedback.set('');
    this.purchaseStore.register({
      customerId: this.customer()?.id ?? null,
      items: cart.map((line) => ({ productId: line.product.id, quantity: line.quantity, price: line.product.price })),
      channel: 'Loja', status: 'Concluída',
    }).subscribe({
      next: (purchase) => {
        this.receiptCode.set(purchase.id);
        this.receiptTotal.set(purchase.total);
        this.showReceipt.set(true);
        this.isSaving.set(false);
        this.forecast.invalidateRecommendations();
        this.overview.load().subscribe({ error: () => undefined });
        this.catalog.load().subscribe({ error: () => undefined });
        this.customerStore.load().subscribe({ error: () => undefined });
        this.forecast.load().subscribe({ error: () => undefined });
      },
      error: (error: unknown) => {
        const status = typeof error === 'object' && error !== null && 'status' in error ? Number((error as { status: unknown }).status) : 0;
        const detail = typeof error === 'object' && error !== null && 'error' in error ? (error as { error?: { detail?: unknown } }).error?.detail : null;
        this.feedback.set(typeof detail === 'string' ? detail : status === 0 ? 'Não foi possível concluir a compra. Verifique a sua ligação e tente novamente.' : 'Não foi possível registar a compra. Verifique os dados e tente novamente.');
        this.isSaving.set(false);
        this.catalog.load().subscribe({ error: () => undefined });
      },
    });
  }
  newSale(): void {
    this.showReceipt.set(false); this.cart.set([]); this.customer.set(null); this.candidate.set(null); this.saleStarted.set(false);
    this.productSearch.set(''); this.search.set(''); this.feedback.set(''); this.receiptTotal.set(0);
  }
  hideBrokenImage(event: Event): void {
    const image = event.target;
    if (image instanceof HTMLImageElement) image.hidden = true;
  }
  money(value: number): string { return formatKwanza(value); }
  quantityAvailable(product: Product): number { return this.stock().find((entry) => entry.productId === product.id)?.onHand ?? 0; }
}
