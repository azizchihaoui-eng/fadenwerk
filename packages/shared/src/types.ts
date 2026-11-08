import type { Department } from './catalogue';
import type { StockInfo } from './stock';
import type { OrderStatus, SalesChannel } from './orders';
import type { OverviewPeriod, Permission, ShipmentStatus, StaffRole } from './admin';

/** API response shapes shared by the API and both frontends. All prices are integer cents. */

export interface ColourRef {
  slug: string;
  name: string;
  hex: string;
}

export interface ProductImage {
  url: string;
  alt: string;
  width: number | null;
  height: number | null;
  /** Photographer credit (photos are free stock photos, credited as their licence and the API guidelines ask). */
  credit?: { name: string; url: string; page: string } | null;
}

export interface ImageCredit {
  product: string;
  productSlug: string;
  photographer: string;
  photographerUrl: string;
  page: string;
  license: string;
}

export interface ProductCard {
  id: number;
  slug: string;
  name: string;
  department: Department;
  category: string;
  line: string;
  price: number;
  compareAt: number | null;
  discountPercent: number | null;
  colours: ColourRef[];
  isNew: boolean;
  stock: StockInfo;
  image: ProductImage | null;
}

export interface FacetOption {
  value: string;
  label: string;
  count: number;
  /** Colour swatch, for colour facets. */
  hex?: string;
  /** Size system ("clothing" | "shoes"), so clothing and shoe sizes can be shown as separate groups. */
  group?: string;
}

export interface CartLine {
  sku: string;
  productSlug: string;
  name: string;
  category: string;
  colour: ColourRef;
  size: string;
  price: number;
  compareAt: number | null;
  quantity: number;
  lineTotal: number;
  /** Highest quantity that can be chosen right now (stock and the per-line limit). */
  maxQuantity: number;
  /** Set when stock dropped below the quantity in the bag since it was added. */
  problem: 'out_of_stock' | 'not_enough_stock' | null;
  image: ProductImage | null;
}

export interface Cart {
  lines: CartLine[];
  itemCount: number;
  subtotal: number;
  shipping: number;
  total: number;
  /** Cents still needed for free delivery; 0 once reached. */
  freeShippingRemaining: number;
}

// ---------- Accounts & orders ----------

export interface SessionUser {
  id: number;
  name: string;
  email: string;
  role: 'customer' | 'admin' | 'support' | 'warehouse';
}

export interface Address {
  id: number;
  name: string;
  line1: string;
  line2: string | null;
  postalCode: string;
  city: string;
  country: string;
  isDefault: boolean;
}

export interface OrderItem {
  id: number;
  productSlug: string;
  name: string;
  category: string;
  colour: string;
  colourHex: string;
  size: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  /** Units that can still be returned (0 once returned or outside the window). */
  returnable: number;
}

export interface OrderReturn {
  rmaNumber: string;
  status: 'requested' | 'received' | 'inspected' | 'refunded' | 'rejected';
  createdAt: string;
  updatedAt: string;
  refund: number | null;
  /** Shown to the customer when a return is rejected. */
  note: string | null;
  items: Array<{ name: string; colour: string; size: string; quantity: number; reason: string; unitPrice: number }>;
}

export interface OrderSummary {
  number: string;
  placedAt: string;
  status: OrderStatus;
  total: number;
  itemCount: number;
  preview: Array<{ name: string; category: string; colourHex: string }>;
}

export interface TrackingEvent {
  status: string;
  description: string;
  location: string | null;
  occurredAt: string;
}

export interface OrderDetail {
  number: string;
  placedAt: string;
  status: OrderStatus;
  email: string;
  shippingMethod: 'standard' | 'express';
  payment: { method: 'card' | 'invoice'; brand: string | null; last4: string | null };
  subtotal: number;
  shipping: number;
  total: number;
  shippingAddress: { name: string; line1: string; line2?: string; postalCode: string; city: string; country: string };
  items: OrderItem[];
  /** When each status was reached, for the tracking thread. */
  history: Array<{ status: OrderStatus; at: string }>;
  shipment: {
    carrier: string;
    trackingNumber: string;
    status: string;
    shippedAt: string;
    expectedAt: string;
    deliveredAt: string | null;
    events: TrackingEvent[];
  } | null;
  /** Last day a return can be started, once delivered. */
  returnDeadline: string | null;
  returns: OrderReturn[];
}

export interface PlaceOrderResponse {
  number: string;
  /** Lets a guest open their confirmation and tracking page. */
  accessToken: string;
  total: number;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  database: 'ok' | 'down';
  demoData: boolean;
  time: string;
}

export interface ProductFacets {
  sizes: FacetOption[];
  colours: FacetOption[];
  lines: FacetOption[];
  price: { min: number; max: number } | null;
}

export interface ProductListResponse {
  items: ProductCard[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  facets: ProductFacets;
}

export interface SizeAvailability {
  code: string;
  label: string;
  sku: string;
  stock: StockInfo;
}

export interface ProductColourDetail extends ColourRef {
  sizes: SizeAvailability[];
  images: ProductImage[];
}

export interface Review {
  id: number;
  rating: number;
  title: string;
  body: string;
  author: string;
  createdAt: string;
}

export interface ProductDetail extends Omit<ProductCard, 'colours' | 'category' | 'line' | 'image'> {
  description: string;
  material: string;
  origin: string;
  care: string[];
  sizeSystem: 'clothing' | 'shoes' | 'one_size';
  category: { slug: string; name: string; parent: { slug: string; name: string } | null };
  line: { slug: string; name: string; description: string };
  colours: ProductColourDetail[];
  rating: { average: number; count: number } | null;
  reviews: Review[];
  completeTheLook: ProductCard[];
}

export interface CategoryNode {
  slug: string;
  name: string;
  productCount: number;
  children: CategoryNode[];
}

export interface SuggestResponse {
  products: Array<Pick<ProductCard, 'slug' | 'name' | 'category' | 'price' | 'compareAt' | 'image' | 'colours'>>;
  categories: Array<{ slug: string; name: string; productCount: number }>;
  terms: string[];
}

// ---------- Back office ----------

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

export interface StaffUser {
  id: number;
  name: string;
  email: string;
  role: StaffRole;
  permissions: Permission[];
}

/** A number for the chosen period and the same-length period before it. */
export interface Kpi {
  value: number;
  previous: number;
}

export interface OverviewResponse {
  period: OverviewPeriod;
  range: { from: string; to: string };
  kpis: { revenue: Kpi; orders: Kpi; aov: Kpi; conversion: Kpi; returnsRate: Kpi };
  /** One point per day (per hour for "today"); `previous` is the matching point of the previous period. */
  series: Array<{ t: string; revenue: number; previous: number }>;
  byChannel: Array<{ channel: SalesChannel; revenue: number; orders: number; share: number }>;
  returnReasons: Array<{ reason: string; count: number }>;
  lowStock: Array<{ sku: string; product: string; slug: string; colour: string; size: string; available: number }>;
  lateDeliveries: Array<{ number: string; carrier: string; expectedAt: string; daysLate: number }>;
  toFulfil: { paid: number; packed: number };
}

export interface AdminOrderRow {
  number: string;
  placedAt: string;
  customer: { id: number | null; name: string; email: string };
  channel: SalesChannel;
  itemCount: number;
  total: number;
  status: OrderStatus;
  shippingMethod: 'standard' | 'express';
  late: boolean;
}

export interface AdminOrdersResponse extends Paged<AdminOrderRow> {
  statusCounts: Record<OrderStatus, number>;
}

export interface AuditEntry {
  id: number;
  at: string;
  actor: string | null;
  action: string;
  entityType: string;
  entityId: string;
  data: Record<string, unknown>;
}

export interface AdminOrderDetail extends OrderDetail {
  channel: SalesChannel;
  customer: { id: number | null; name: string; email: string; orderCount: number };
  allowedTransitions: OrderStatus[];
  audit: AuditEntry[];
}

export interface InventoryCell {
  size: string;
  sku: string;
  onHand: number;
  reserved: number;
  available: number;
}

export interface InventoryRow {
  productId: number;
  slug: string;
  name: string;
  category: string;
  line: string;
  department: Department;
  sizes: string[];
  colours: Array<{ slug: string; name: string; hex: string; cells: Array<InventoryCell | null> }>;
  totalAvailable: number;
  lowCount: number;
}

export interface InventoryResponse extends Paged<InventoryRow> {
  lowSkus: number;
  soldOutSkus: number;
}

export interface CustomerRow {
  id: number;
  name: string;
  email: string;
  orders: number;
  spent: number;
  lastOrderAt: string | null;
  createdAt: string;
}

export interface CustomerDetail extends CustomerRow {
  addresses: Address[];
  recentOrders: OrderSummary[];
}

export interface DeliveryRow {
  trackingNumber: string;
  carrier: string;
  orderNumber: string;
  city: string;
  status: ShipmentStatus;
  shippedAt: string;
  expectedAt: string;
  deliveredAt: string | null;
  /** Days past the expected date (still on the way, or delivered late); null when on time. */
  daysLate: number | null;
  lastEvent: { description: string; location: string | null; at: string } | null;
}

export interface DeliveriesResponse extends Paged<DeliveryRow> {
  byCarrier: Array<{ carrier: string; onTheWay: number; late: number; deliveredOnTime: number; delivered: number }>;
  statusCounts: Record<ShipmentStatus, number>;
}

export interface AdminReturnRow {
  rmaNumber: string;
  orderNumber: string;
  customerName: string;
  createdAt: string;
  status: OrderReturn['status'];
  units: number;
  value: number;
  reasons: string[];
}

export interface AdminReturnsResponse extends Paged<AdminReturnRow> {
  statusCounts: Record<OrderReturn['status'], number>;
  /** Returned units per reason, last 90 days. */
  reasons: Array<{ reason: string; units: number }>;
}

export interface AdminReturnDetail extends OrderReturn {
  orderNumber: string;
  orderStatus: OrderStatus;
  deliveredAt: string | null;
  customer: { id: number | null; name: string; email: string };
  allowedTransitions: Array<'received' | 'inspected' | 'refunded' | 'rejected'>;
  value: number;
  audit: AuditEntry[];
}
