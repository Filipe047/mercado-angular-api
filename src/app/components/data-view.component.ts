import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { CustomerStoreService } from "../services/customer-store.service";
import {
  ProductCatalogService,
  type NewProductDraft,
} from "../services/product-catalog.service";
import { PurchaseStoreService } from "../services/purchase-store.service";
import { SupplierStoreService } from "../services/supplier-store.service";
import type {
  Customer,
  PageKey,
  Product,
  StockMovement,
  StockMovementCreate,
  Supplier,
} from "../models";
import { MercadoApiService } from "../services/mercado-api.service";
import { OverviewStoreService } from "../services/overview-store.service";
import { DemandForecastService } from "../services/demand-forecast.service";
import { formatKwanza } from "../utils/currency";

interface DataRow {
  id: string;
  title: string;
  subtitle: string;
  cells: string[];
  badge: string;
  badgeTone: string;
  icon?: string;
  tone?: string;
  imageUrl?: string | null;
}
interface DataConfig {
  title: string;
  description: string;
  eyebrow: string;
  columns: string[];
  countLabel: string;
  rows: DataRow[];
}
interface SupplierDraft {
  name: string;
  category: string;
  contact: string;
  email: string;
  leadTime: number;
  active: boolean;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule],
  selector: "app-data-view",
  standalone: true,
  styleUrl: "./data-view.component.css",
  templateUrl: "./data-view.component.html",
})
export class DataViewComponent {
  private readonly customerStore = inject(CustomerStoreService);
  readonly catalog = inject(ProductCatalogService);
  private readonly purchaseStore = inject(PurchaseStoreService);
  private readonly supplierStore = inject(SupplierStoreService);
  private readonly api = inject(MercadoApiService);
  private readonly overview = inject(OverviewStoreService);
  private readonly forecast = inject(DemandForecastService);
  readonly page = input.required<PageKey>();
  readonly query = signal("");
  readonly filterOptions = computed(() => {
    if (this.page() === "purchases")
      return [
        { value: "Todos", label: "Todas" },
        { value: "Concluída", label: "Concluídas" },
        { value: "Em revisão", label: "Em revisão" },
      ];
    if (this.page() === "stock")
      return [
        { value: "Todos", label: "Todos" },
        { value: "Repor", label: "Repor" },
        { value: "Saudável", label: "Saudável" },
      ];
    if (this.page() === "customers")
      return [
        { value: "Todos", label: "Todos" },
        { value: "Ativo", label: "Ativos" },
        { value: "Novo", label: "Novos" },
      ];
    if (this.page() === "suppliers")
      return [
        { value: "Todos", label: "Todos" },
        { value: "Ativo", label: "Ativos" },
        { value: "Inativo", label: "Inativos" },
      ];
    return [
      { value: "Todos", label: "Todos" },
      { value: "Ativo", label: "Ativos" },
    ];
  });
  readonly filter = linkedSignal({
    source: () => this.page(),
    computation: () => "Todos",
  });
  readonly customerFormOpen = signal(false);
  readonly registeredCustomer = signal<Customer | null>(null);
  readonly customerError = signal("");
  readonly customerSubmitting = signal(false);
  readonly productFormOpen = signal(false);
  readonly registeredProduct = signal<Product | null>(null);
  readonly productError = signal("");
  readonly productSubmitting = signal(false);
  readonly supplierFormOpen = signal(false);
  readonly registeredSupplier = signal<Supplier | null>(null);
  readonly supplierError = signal("");
  readonly supplierSubmitting = signal(false);
  readonly movementFormOpen = signal(false);
  readonly registeredMovement = signal<StockMovement | null>(null);
  readonly movementError = signal("");
  readonly movementSubmitting = signal(false);
  readonly movementTypes = ["Entrada", "Perda", "Devolução"] as const;
  draft = { name: "", email: "", phone: "", marketingOptIn: false };
  productDraft: NewProductDraft = this.emptyProductDraft();
  supplierDraft: SupplierDraft = this.emptySupplierDraft();
  movementDraft: StockMovementCreate & {
    date: string;
    supplier: string;
    reason: string;
  } = this.emptyMovementDraft();

  readonly config = computed<DataConfig>(() => {
    const page = this.page();
    if (page === "customers")
      return {
        title: "Clientes",
        description: "Consulte os clientes registados na loja.",
        eyebrow: "RELACIONAMENTO",
        columns: [
          "Cartão",
          "Contacto",
          "Visitas",
          "Categoria favorita",
          "Estado",
        ],
        countLabel: "perfis",
        rows: this.customerStore.customers().map((customer) => ({
          id: customer.id,
          title: customer.name,
          subtitle: customer.email,
          cells: [
            customer.cardId,
            customer.phone,
            String(customer.visits),
            customer.favorite,
          ],
          badge: customer.status,
          badgeTone: customer.status === "Ativo" ? "green" : "blue",
        })),
      };
    if (page === "purchases")
      return {
        title: "Compras",
        description: "Consulte todas as compras registadas na loja.",
        eyebrow: "ATIVIDADE DE VENDAS",
        columns: ["Cliente/segmento", "Produtos", "Hora", "Total", "Estado"],
        countLabel: "compras",
        rows: this.purchaseStore.purchases().map((purchase) => ({
          id: purchase.id,
          title: purchase.id,
          subtitle: purchase.date,
          cells: [
            purchase.customerId
              ? (this.customerStore
                  .customers()
                  .find((customer) => customer.id === purchase.customerId)
                  ?.name ?? "Cliente registado")
              : "Cliente avulso",
            `${purchase.items.length} itens`,
            purchase.time,
            formatKwanza(purchase.total),
          ],
          badge: purchase.status,
          badgeTone: purchase.status === "Concluída" ? "green" : "yellow",
        })),
      };
    if (page === "products")
      return {
        title: "Produtos",
        description:
          "Consulte os produtos, os preços em kwanzas e o stock disponível.",
        eyebrow: "CATÁLOGO",
        columns: ["Referência", "Categoria", "Preço", "Disponível", "Estado"],
        countLabel: "produtos",
        rows: this.catalog.products().map((product) => {
          const quantity =
            this.catalog.stock().find((entry) => entry.productId === product.id)
              ?.onHand ?? 0;
          return {
            id: product.id,
            title: product.name,
            subtitle: `${product.unit} · ${this.catalog.barcodeFor(product.id)}`,
            cells: [
              product.id,
              product.category,
              formatKwanza(product.price),
              String(quantity),
            ],
            badge: "Ativo",
            badgeTone: "green",
            icon: product.icon,
            tone: product.tone,
            imageUrl: product.imageUrl,
          };
        }),
      };
    if (page === "suppliers")
      return {
        title: "Fornecedores",
        description:
          "Consulte os fornecedores e os respetivos prazos de entrega.",
        eyebrow: "PARCEIROS",
        columns: ["Código", "Categoria", "Contacto", "Prazo", "Estado"],
        countLabel: "fornecedores",
        rows: this.supplierStore.suppliers().map((supplier) => ({
          id: supplier.id,
          title: supplier.name,
          subtitle: supplier.email,
          cells: [
            supplier.id,
            supplier.category,
            supplier.contact,
            `${supplier.leadTime} dia${supplier.leadTime === 1 ? "" : "s"}`,
          ],
          badge: supplier.active ? "Ativo" : "Inativo",
          badgeTone: supplier.active ? "green" : "gray",
        })),
      };
    return {
      title: "Stock",
      description:
        "Consulte as quantidades disponíveis e os níveis mínimos de stock.",
      eyebrow: "INVENTÁRIO",
      columns: [
        "Referência",
        "Categoria",
        "Stock atual",
        "Stock mínimo",
        "Estado",
      ],
      countLabel: "produtos",
      rows: this.catalog
        .stock()
        .map((entry): DataRow | null => {
          const product = this.catalog
            .products()
            .find((item) => item.id === entry.productId);
          if (!product) return null;
          const critical = entry.onHand <= entry.minimum;
          return {
            id: entry.productId,
            title: product.name,
            subtitle: `${product.unit} · ${entry.unit}`,
            cells: [
              product.id,
              product.category,
              `${entry.onHand} ${entry.unit}`,
              `${entry.minimum} ${entry.unit}`,
            ],
            badge: critical ? "Repor" : "Saudável",
            badgeTone: critical ? "yellow" : "green",
            icon: product.icon,
            tone: product.tone,
          };
        })
        .filter((row): row is DataRow => row !== null),
    };
  });

  readonly visibleRows = computed(() => {
    const term = this.query().trim().toLocaleLowerCase("pt-AO");
    return this.config().rows.filter((row) => {
      const matchesQuery =
        !term ||
        `${row.title} ${row.subtitle} ${row.id} ${row.cells.join(" ")} ${row.badge}`
          .toLocaleLowerCase("pt-AO")
          .includes(term);
      return (
        matchesQuery &&
        (this.filter() === "Todos" || row.badge === this.filter())
      );
    });
  });

  handleAddAction(): void {
    if (this.page() === "customers") this.openCustomerForm();
    if (this.page() === "products") this.openProductForm();
    if (this.page() === "suppliers") this.openSupplierForm();
    if (this.page() === "stock") this.openMovementForm();
  }

  openCustomerForm(): void {
    this.draft = { name: "", email: "", phone: "", marketingOptIn: false };
    this.customerError.set("");
    this.registeredCustomer.set(null);
    this.customerFormOpen.set(true);
  }
  closeCustomerForm(): void {
    this.customerFormOpen.set(false);
    this.registeredCustomer.set(null);
  }
  registerAnother(): void {
    this.draft = { name: "", email: "", phone: "", marketingOptIn: false };
    this.registeredCustomer.set(null);
    this.customerError.set("");
  }
  registerCustomer(): void {
    const name = this.draft.name.trim();
    const email = this.draft.email.trim();
    const phone = this.draft.phone.trim();
    if (
      name.length < 2 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !/^[+]?[0-9][0-9 ().-]{7,}$/.test(phone)
    )
      return;
    if (this.customerSubmitting()) return;
    this.customerSubmitting.set(true);
    this.customerError.set("");
    this.customerStore.register(this.draft).subscribe({
      next: (customer) => {
        this.forecast.invalidateRecommendations();
        this.registeredCustomer.set(customer);
        this.query.set("");
        this.filter.set("Todos");
        this.customerSubmitting.set(false);
      },
      error: (error: unknown) => {
        this.customerError.set(
          this.apiError(error, "Não foi possível guardar o cliente."),
        );
        this.customerSubmitting.set(false);
      },
    });
  }

  openProductForm(): void {
    this.productDraft = this.emptyProductDraft();
    this.registeredProduct.set(null);
    this.productError.set("");
    this.productFormOpen.set(true);
  }
  closeProductForm(): void {
    this.productFormOpen.set(false);
    this.registeredProduct.set(null);
  }
  registerProduct(): void {
    const name = this.productDraft.name.trim();
    const barcode = (this.productDraft.barcode ?? "").trim();
    const imageUrl = (this.productDraft.imageUrl ?? "").trim();
    if (
      name.length < 2 ||
      !Number.isFinite(this.productDraft.price) ||
      this.productDraft.price <= 0 ||
      !this.productDraft.unit.trim() ||
      !Number.isFinite(this.productDraft.onHand) ||
      this.productDraft.onHand < 0 ||
      !Number.isFinite(this.productDraft.minimum) ||
      this.productDraft.minimum < 0
    ) {
      this.productError.set(
        "Preencha nome, unidade, preço e quantidades válidas.",
      );
      return;
    }
    if (imageUrl) {
      let parsedImageUrl: URL;
      try {
        parsedImageUrl = new URL(imageUrl);
      } catch {
        this.productError.set("Introduza um URL de imagem válido com HTTP ou HTTPS.");
        return;
      }
      if (parsedImageUrl.protocol !== "http:" && parsedImageUrl.protocol !== "https:") {
        this.productError.set("O URL da imagem deve começar por http:// ou https://.");
        return;
      }
    }
    const nutritionValues = [
      this.productDraft.nutritionEnergyKcal,
      this.productDraft.nutritionProteinG,
      this.productDraft.nutritionCarbsG,
      this.productDraft.nutritionFatG,
      this.productDraft.nutritionFiberG,
    ];
    if (
      nutritionValues.some(
        (value) => value != null && (!Number.isFinite(value) || value < 0),
      )
    ) {
      this.productError.set(
        "Os valores nutricionais devem ser números não negativos.",
      );
      return;
    }
    if (
      barcode &&
      this.catalog.barcodes().some((entry) => entry.code === barcode)
    ) {
      this.productError.set(
        "Este código de barras já está associado a outro produto.",
      );
      return;
    }
    if (this.productSubmitting()) return;
    this.productSubmitting.set(true);
    this.productError.set("");
    this.catalog.register({ ...this.productDraft, imageUrl: imageUrl || null }).subscribe({
      next: (product) => {
        this.forecast.invalidateRecommendations();
        this.registeredProduct.set(product);
        this.query.set("");
        this.filter.set("Todos");
        this.productSubmitting.set(false);
      },
      error: (error: unknown) => {
        this.productError.set(
          this.apiError(error, "Não foi possível guardar o produto."),
        );
        this.productSubmitting.set(false);
      },
    });
  }

  openSupplierForm(): void {
    this.supplierDraft = this.emptySupplierDraft();
    this.registeredSupplier.set(null);
    this.supplierError.set("");
    this.supplierFormOpen.set(true);
  }
  closeSupplierForm(): void {
    this.supplierFormOpen.set(false);
    this.registeredSupplier.set(null);
  }
  registerSupplier(): void {
    const draft = this.supplierDraft;
    if (
      draft.name.trim().length < 2 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim()) ||
      draft.contact.trim().length < 2 ||
      draft.leadTime < 1
    ) {
      this.supplierError.set(
        "Preencha nome, categoria, contacto, email e prazo de entrega válidos.",
      );
      return;
    }
    if (this.supplierSubmitting()) return;
    this.supplierSubmitting.set(true);
    this.supplierError.set("");
    this.supplierStore
      .register({
        ...draft,
        name: draft.name.trim(),
        category: draft.category.trim(),
        contact: draft.contact.trim(),
        email: draft.email.trim(),
      })
      .subscribe({
        next: (supplier) => {
          this.forecast.invalidateRecommendations();
          this.registeredSupplier.set(supplier);
          this.supplierSubmitting.set(false);
        },
        error: (error: unknown) => {
          this.supplierError.set(
            this.apiError(error, "Não foi possível guardar o fornecedor."),
          );
          this.supplierSubmitting.set(false);
        },
      });
  }

  openMovementForm(): void {
    this.movementDraft = this.emptyMovementDraft();
    if (!this.movementDraft.productId)
      this.movementError.set(
        "Cadastre um produto antes de registar movimentos de stock.",
      );
    else this.movementError.set("");
    this.registeredMovement.set(null);
    this.movementFormOpen.set(true);
  }
  closeMovementForm(): void {
    this.movementFormOpen.set(false);
    this.registeredMovement.set(null);
  }
  registerMovement(): void {
    const draft = this.movementDraft;
    if (
      !draft.productId ||
      !Number.isInteger(draft.quantity) ||
      draft.quantity <= 0 ||
      !draft.type
    ) {
      this.movementError.set(
        "Selecione um produto e uma quantidade inteira maior que zero.",
      );
      return;
    }
    if (this.movementSubmitting()) return;
    this.movementSubmitting.set(true);
    this.movementError.set("");
    this.api
      .createStockMovement({
        ...draft,
        supplier: draft.supplier.trim() || null,
        reason: draft.reason.trim() || null,
      })
      .subscribe({
        next: (movement) => {
          this.forecast.invalidateRecommendations();
          this.registeredMovement.set(movement);
          this.movementSubmitting.set(false);
          this.catalog.load().subscribe({ error: () => undefined });
          this.overview.load().subscribe({ error: () => undefined });
          this.forecast.load().subscribe({ error: () => undefined });
        },
        error: (error: unknown) => {
          this.movementError.set(
            this.apiError(error, "Não foi possível registar o movimento."),
          );
          this.movementSubmitting.set(false);
        },
      });
  }

  barcodeFor(productId: string): string {
    return this.catalog.barcodeFor(productId);
  }
  money(value: number): string {
    return formatKwanza(value);
  }

  onProductImageError(event: Event): void {
    const image = event.currentTarget as HTMLImageElement;
    image.hidden = true;
    const fallback = image.nextElementSibling as HTMLElement | null;
    if (fallback) fallback.hidden = false;
  }

  private emptyMovementDraft(): StockMovementCreate & {
    date: string;
    supplier: string;
    reason: string;
  } {
    return {
      productId: this.catalog.products()[0]?.id ?? "",
      type: "Entrada",
      quantity: 1,
      date: this.today(),
      supplier: "",
      reason: "",
    };
  }
  private today(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }
  private emptyProductDraft(): NewProductDraft {
    return {
      name: "",
      category: "Mercearia",
      price: 0,
      unit: "un",
      onHand: 0,
      minimum: 0,
      barcode: "",
      imageUrl: "",
      nutritionServingSize: "",
      nutritionEnergyKcal: null,
      nutritionProteinG: null,
      nutritionCarbsG: null,
      nutritionFatG: null,
      nutritionFiberG: null,
      nutritionSource: "",
      nutritionVerified: false,
    };
  }
  private emptySupplierDraft(): SupplierDraft {
    return {
      name: "",
      category: "Mercearia",
      contact: "",
      email: "",
      leadTime: 3,
      active: true,
    };
  }
  private apiError(error: unknown, fallback: string): string {
    if (typeof error === "object" && error !== null && "error" in error) {
      const body = (error as { error?: { detail?: unknown } }).error;
      if (typeof body?.detail === "string") return body.detail;
    }
    return fallback;
  }
}
