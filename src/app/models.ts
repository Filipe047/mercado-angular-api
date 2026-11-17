export type PageKey =
  | "dashboard"
  | "customers"
  | "purchases"
  | "products"
  | "suppliers"
  | "stock"
  | "recommendations"
  | "messages"
  | "pos"
  | "chat";

export interface Customer {
  id: string;
  cardId: string;
  name: string;
  email: string;
  phone: string;
  since: string;
  spend: number;
  visits: number;
  favorite: string;
  status: string;
  marketingOptIn: boolean;
  marketingConsentAt?: string | null;
}

export interface CustomerCreate {
  name: string;
  email: string;
  phone: string;
  marketingOptIn?: boolean;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  unit: string;
  icon: string;
  tone: string;
  imageUrl?: string | null;
  nutritionServingSize?: string | null;
  nutritionEnergyKcal?: number | null;
  nutritionProteinG?: number | null;
  nutritionCarbsG?: number | null;
  nutritionFatG?: number | null;
  nutritionFiberG?: number | null;
  nutritionSource?: string | null;
  nutritionVerified: boolean;
  nutritionVerifiedAt?: string | null;
}

export interface ProductCreate {
  name: string;
  category: string;
  price: number;
  unit: string;
  onHand: number;
  minimum: number;
  barcode?: string | null;
  imageUrl?: string | null;
  nutritionServingSize?: string | null;
  nutritionEnergyKcal?: number | null;
  nutritionProteinG?: number | null;
  nutritionCarbsG?: number | null;
  nutritionFatG?: number | null;
  nutritionFiberG?: number | null;
  nutritionSource?: string | null;
  nutritionVerified?: boolean;
}

export interface EligibleCustomer {
  id: string;
  name: string;
  email: string;
}

export interface RecommendedMarketingProduct {
  productId: string;
  name: string;
  category: string;
  unit: string;
  priceKz: number;
  nutritionVerified: boolean;
  nutritionServingSize: string | null;
  energyKcal: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  fiberG: number | null;
}

export interface MarketingMessage {
  id: string;
  customerId: string;
  customerName: string;
  generationBatchId: string;
  status: string;
  subject: string;
  body: string;
  recommendedProducts: RecommendedMarketingProduct[];
  reason: string;
  deliveryBatchId: string | null;
  attemptCount: number;
  maxAttempts: number;
  lastError: string | null;
  createdAt: string;
  sentAt: string | null;
}

export interface MarketingGenerationResponse {
  generationBatchId: string;
  generatedCount: number;
  skippedCount: number;
  messages: MarketingMessage[];
}

export interface MarketingBatchProgress {
  id: string;
  status: string;
  intervalSeconds: number;
  total: number;
  sent: number;
  failed: number;
  queued: number;
  progressPercent: number;
  createdAt: string;
}

export interface MarketingQueueResult {
  deliveryBatchId: string;
  queuedCount: number;
  intervalSeconds: number;
}

export interface BarcodeRecord {
  code: string;
  productId: string;
}
export interface StockRecord {
  productId: string;
  onHand: number;
  minimum: number;
  unit: string;
}
export interface StockUpdate {
  onHand?: number;
  minimum?: number;
  unit?: string;
}
export interface PurchaseItem {
  productId: string;
  quantity: number;
  price: number;
}
export interface Purchase {
  id: string;
  customerId: string | null;
  date: string;
  time: string;
  items: PurchaseItem[];
  total: number;
  channel: string;
  status: string;
}
export interface PurchaseCreate {
  customerId?: string | null;
  items: Array<{ productId: string; quantity: number; price?: number }>;
  channel?: string;
  status?: string;
}
export interface Supplier {
  id: string;
  name: string;
  category: string;
  contact: string;
  email: string;
  leadTime: number;
  active: boolean;
}
export interface StockMovement {
  id: string;
  productId: string;
  quantity: number;
  date: string;
  supplier?: string | null;
  reason?: string | null;
  type: "Entrada" | "Perda" | "Devolução";
}
export interface StockMovementCreate {
  productId: string;
  quantity: number;
  type: "Entrada" | "Perda" | "Devolução";
  date?: string;
  supplier?: string | null;
  reason?: string | null;
}
export interface MonthlyDemandRecord {
  month: string;
  productId: string;
  registeredUnits: number;
  visitorUnits: number;
  source: string;
}
export interface MonthlyDemandUpsert {
  month: string;
  productId: string;
  registeredUnits: number;
  visitorUnits: number;
  source?: string;
}
export interface ProductForecast {
  product: Product;
  monthlyUnits: number;
  registeredUnits: number;
  visitorUnits: number;
  averageMonthlyUnits: number;
  trendPercent: number;
  daysOfCover: number;
  onHand: number;
  minimum: number;
  reorderUnits: number;
  confidence: "Baixa" | "Indicativa" | string;
}
export interface MonthlyTotal {
  month: string;
  registeredUnits: number;
  visitorUnits: number;
}
export interface StrategicRecommendation {
  title: string;
  detail: string;
  action: string;
  tone: "amber" | "green" | "blue";
  basis?: string[];
}
export interface CustomerRecommendation {
  customer: Customer | null;
  productName: string;
  reason: string;
}
export interface AnalyticsDashboard {
  totalSales: number;
  purchasesToday: number;
  registeredCustomers: number;
  productsToRestock: number;
  purchases: Purchase[];
  stockAlerts: StockRecord[];
}
export interface AdminIdentity {
  name: string;
  email: string;
  initials: string;
}
export interface LoginResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  admin: AdminIdentity;
}
export interface AssistantHistoryMessage {
  role: "user" | "assistant";
  content: string;
}
export interface AssistantResponse {
  answer: string;
  mode: "rules-demo" | string;
  generatedAt: string;
}
