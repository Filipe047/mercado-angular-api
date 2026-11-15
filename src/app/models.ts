export type PageKey =
  | "dashboard"
  | "customers"
  | "purchases"
  | "products"
  | "suppliers"
  | "stock"
  | "recommendations"
  | "notifications"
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

export type NotificationCategory =
  "general_campaign" | "seasonal_campaign" | "extraordinary";
export type NotificationScheduleMode = "fixed" | "dynamic";
export type NotificationStatus =
  | "pending_approval"
  | "scheduled"
  | "sending"
  | "sent"
  | "failed"
  | "cancelled"
  | "predicted";

export interface NotificationOut {
  id: string;
  title: string;
  category: NotificationCategory | string;
  scheduleMode: NotificationScheduleMode;
  scheduledAt: string;
  status: NotificationStatus | string;
  approvalRequired: boolean;
  customerId?: string | null;
  productId?: string | null;
  subject: string;
  body: string;
  createdAt: string;
  triggerDescription?: string | null;
  attemptCount: number;
  lastError?: string | null;
}

export interface NotificationCampaignCreate {
  title: string;
  category: NotificationCategory;
  scheduleMode: "fixed";
  scheduledAt: string;
  subject: string;
  body: string;
}

export interface NotificationCampaignDraftRequest {
  title: string;
  category: NotificationCategory;
  brief: string;
}

export interface NotificationCampaignDraft {
  subject: string;
  body: string;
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
