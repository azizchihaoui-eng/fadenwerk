import {
  formatPrice,
  isWithinReturnWindow,
  shippingCost,
  type OrderStatus,
  type ReturnReason,
  type ReturnStatus,
  type SalesChannel,
} from '@fadenwerk/shared';
import {
  CARRIERS,
  CATEGORY_TREE,
  CHAT_SCRIPTS,
  CITIES,
  COLOURS,
  FIRST_NAMES,
  HUBS,
  LAST_NAMES,
  LINES,
  PALETTES,
  PRODUCT_TEMPLATES,
  REVIEW_TEXT,
  SIZE_RUNS,
  SIZES,
  STAFF,
  STREETS,
  careFor,
  type ChatTopic,
  type Dept,
} from './catalogue-data';
import { createRng, type Rng } from './rng';
import PHOTOS from './product-photos.json' with { type: 'json' };

/** Chosen product photos (see scripts/unsplash.mjs): template name → one entry per colour shown. */
export interface PhotoSet {
  colour: string;
  photos: Array<{ id: string; image: string; alt: string; photographer: string; photographerUrl: string; page: string; source?: 'unsplash' | 'pixabay' }>;
}
const PRODUCT_PHOTOS = PHOTOS as Record<string, PhotoSet[]>;

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export interface GenerateOptions {
  seed?: number;
  /** Reference "now"; orders are generated for the `days` before it. */
  now?: Date;
  days?: number;
  customers?: number;
  /** Product photos per template (defaults to product-photos.json). */
  photos?: Record<string, PhotoSet[]>;
}

type SizeSystem = 'clothing' | 'shoes' | 'one_size';
type ShipmentStatus = 'label_created' | 'in_transit' | 'out_for_delivery' | 'delivered' | 'exception';

export type ProductRow = {
  id: number;
  slug: string;
  name: string;
  description: string;
  department: Dept;
  category_id: number;
  line_id: number;
  size_system: SizeSystem;
  price_cents: number;
  compare_at_cents: number | null;
  material: string;
  origin: string;
  care: string[];
  published: boolean;
  created_at: Date;
};
export type VariantRow = {
  id: number;
  product_id: number;
  colour_id: number;
  size_id: number;
  sku: string;
  stock_on_hand: number;
  stock_reserved: number;
};
export type OrderRow = {
  id: number;
  number: string;
  user_id: number | null;
  email: string;
  channel: SalesChannel;
  status: OrderStatus;
  subtotal_cents: number;
  shipping_cents: number;
  shipping_method: 'standard' | 'express';
  total_cents: number;
  currency: 'EUR';
  shipping_address: { name: string; line1: string; postalCode: string; city: string; country: 'DE' };
  placed_at: Date;
  updated_at: Date;
};
export type OrderItemRow = {
  id: number;
  order_id: number;
  variant_id: number;
  product_name: string;
  colour_name: string;
  size_label: string;
  unit_price_cents: number;
  quantity: number;
};
export type ShipmentRow = {
  id: number;
  order_id: number;
  carrier: string;
  tracking_number: string;
  status: ShipmentStatus;
  shipped_at: Date;
  expected_at: Date;
  delivered_at: Date | null;
};
export type ReturnRow = {
  id: number;
  rma_number: string;
  order_id: number;
  status: ReturnStatus;
  refund_cents: number | null;
  note: string | null;
  created_at: Date;
  updated_at: Date;
};
export type ReturnItemRow = {
  id: number;
  return_id: number;
  order_item_id: number;
  quantity: number;
  reason: ReturnReason;
  comment: string | null;
};

export type PaymentRow = {
  id: number;
  order_id: number;
  provider: 'mock';
  method: 'card' | 'invoice';
  status: 'captured' | 'refunded';
  amount_cents: number;
  card_brand: string | null;
  card_last4: string | null;
  reference: string;
  created_at: Date;
};

/** Seeded customer you can log in as (password set by the seed CLI, see README). */
export const DEMO_CUSTOMER = { email: 'demo@fadenwerk.example', first: 'Mira', name: 'Mira Hoffmann' } as const;

export interface DemoData {
  meta: Array<{ key: string; value: unknown }>;
  lines: Array<{ id: number; slug: string; name: string; description: string }>;
  categories: Array<{ id: number; slug: string; name: string; parent_id: number | null; sort_order: number }>;
  colours: Array<{ id: number; slug: string; name: string; hex: string }>;
  sizes: Array<{ id: number; system: SizeSystem; code: string; label: string; sort_order: number }>;
  products: ProductRow[];
  product_colours: Array<{ product_id: number; colour_id: number; position: number }>;
  product_images: Array<{
    id: number;
    product_id: number;
    colour_id: number;
    url: string;
    alt: string;
    position: number;
    license: string;
    source: string;
    credit_name: string;
    credit_url: string;
  }>;
  variants: VariantRow[];
  reviews: Array<{ id: number; product_id: number; rating: number; title: string; body: string; author_name: string; created_at: Date }>;
  users: Array<{ id: number; email: string; name: string; password_hash: null; role: string; created_at: Date }>;
  addresses: Array<{ id: number; user_id: number; name: string; line1: string; postal_code: string; city: string; country: 'DE'; is_default: boolean }>;
  orders: OrderRow[];
  order_items: OrderItemRow[];
  order_status_history: Array<{ id: number; order_id: number; from_status: OrderStatus | null; to_status: OrderStatus; changed_by: number | null; changed_at: Date }>;
  shipments: ShipmentRow[];
  shipment_events: Array<{ id: number; shipment_id: number; status: ShipmentStatus; description: string; location: string; occurred_at: Date }>;
  returns: ReturnRow[];
  return_items: ReturnItemRow[];
  chat_conversations: Array<{
    id: number;
    user_id: number | null;
    guest_name: string | null;
    guest_email: string | null;
    order_id: number | null;
    status: 'open' | 'closed';
    assigned_to: number | null;
    created_at: Date;
    last_message_at: Date;
  }>;
  payments: PaymentRow[];
  daily_traffic: Array<{ day: string; channel: SalesChannel; sessions: number }>;
  chat_messages: Array<{ id: number; conversation_id: number; sender: 'customer' | 'staff'; staff_id: number | null; body: string; created_at: Date; read_at: Date | null }>;
}

/** Order of inserts that respects foreign keys. */
export const TABLE_ORDER = [
  'meta',
  'lines',
  'categories',
  'colours',
  'sizes',
  'products',
  'product_colours',
  'product_images',
  'variants',
  'reviews',
  'users',
  'addresses',
  'orders',
  'order_items',
  'order_status_history',
  'shipments',
  'shipment_events',
  'payments',
  'daily_traffic',
  'returns',
  'return_items',
  'chat_conversations',
  'chat_messages',
] as const satisfies ReadonlyArray<keyof DemoData>;

const WEEKDAY_FACTOR = [1.15, 1.1, 0.95, 0.95, 1.0, 0.9, 0.85]; // Sun..Sat
const ORDER_HOUR_WEIGHTS = [1, 0.5, 0.3, 0.2, 0.2, 0.4, 1, 2, 3, 3.5, 3.5, 3.5, 4, 4, 3.5, 3.5, 3.5, 4, 5, 6.5, 7, 6.5, 4.5, 2.5];
const CHAT_HOUR_WEIGHTS = [0, 0, 0, 0, 0, 0, 0.2, 1, 3, 4, 4, 4, 3.5, 4, 4, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5, 0.2];

export const SALE_STARTED_DAYS_AGO = 45;

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function weightedHour(rng: Rng, weights: readonly number[]): number {
  return rng.weighted(weights.map((w, h) => [h, w] as const));
}

/**
 * Builds the complete demo dataset in memory. Pure and deterministic for a given seed and `now`,
 * so it can be unit-tested without a database.
 */
export function generateDemoData(options: GenerateOptions = {}): DemoData {
  const seed = options.seed ?? 42;
  const now = options.now ?? new Date();
  const days = options.days ?? 182;
  const customerCount = options.customers ?? 1800;
  const productPhotos = options.photos ?? PRODUCT_PHOTOS;
  const rng = createRng(seed);
  const nowMs = now.getTime();
  const at = (ms: number) => new Date(ms);

  const out: DemoData = {
    meta: [
      {
        key: 'demo_data',
        value: {
          generated: true,
          seed,
          generatedAt: now.toISOString(),
          note: 'Demo data: all products, customers, orders and chats are invented.',
        },
      },
    ],
    lines: [],
    categories: [],
    colours: [],
    sizes: [],
    products: [],
    product_colours: [],
    product_images: [],
    variants: [],
    reviews: [],
    users: [],
    addresses: [],
    orders: [],
    order_items: [],
    order_status_history: [],
    shipments: [],
    shipment_events: [],
    returns: [],
    return_items: [],
    chat_conversations: [],
    payments: [],
    daily_traffic: [],
    chat_messages: [],
  };

  // ---------- Reference data ----------
  const lineBySlug = new Map<string, (typeof out.lines)[number]>();
  LINES.forEach((l, i) => {
    const row = { id: i + 1, ...l };
    out.lines.push(row);
    lineBySlug.set(l.slug, row);
  });

  const categoryId = new Map<string, number>();
  const groupOfCategory = new Map<string, 'clothing' | 'shoes' | 'accessories'>();
  const blurbOf = new Map<string, string>();
  CATEGORY_TREE.forEach((group, gi) => {
    const id = out.categories.length + 1;
    out.categories.push({ id, slug: group.slug, name: group.name, parent_id: null, sort_order: gi });
    categoryId.set(group.slug, id);
  });
  CATEGORY_TREE.forEach((group) => {
    group.children.forEach((child, ci) => {
      const id = out.categories.length + 1;
      out.categories.push({ id, slug: child.slug, name: child.name, parent_id: categoryId.get(group.slug)!, sort_order: ci });
      categoryId.set(child.slug, id);
      groupOfCategory.set(child.slug, group.slug);
      blurbOf.set(child.slug, child.blurb);
    });
  });

  const colourBySlug = new Map<string, { id: number; name: string; code: string }>();
  COLOURS.forEach((c, i) => {
    out.colours.push({ id: i + 1, slug: c.slug, name: c.name, hex: c.hex });
    colourBySlug.set(c.slug, { id: i + 1, name: c.name, code: c.code });
  });

  const sizeByKey = new Map<string, { id: number; label: string }>();
  (Object.keys(SIZES) as SizeSystem[]).forEach((system) => {
    SIZES[system].forEach((s, i) => {
      const id = out.sizes.length + 1;
      out.sizes.push({ id, system, code: s.code, label: s.label, sort_order: i });
      sizeByKey.set(`${system}:${s.code}`, { id, label: s.label });
    });
  });

  // ---------- Products, variants, stock ----------
  type ProductMeta = {
    row: ProductRow;
    popularity: number;
    variants: Array<{ id: number; colourName: string; sizeLabel: string }>;
    isShoe: boolean;
  };
  const products: ProductMeta[] = [];
  const saleStartMs = nowMs - SALE_STARTED_DAYS_AGO * DAY;

  for (const template of PRODUCT_TEMPLATES) {
    for (const dept of template.depts) {
      const id = out.products.length + 1;
      const group = groupOfCategory.get(template.category);
      if (!group) throw new Error(`Unknown category ${template.category}`);
      const sizeSystem: SizeSystem = group === 'clothing' ? 'clothing' : group === 'shoes' ? 'shoes' : 'one_size';
      const line = lineBySlug.get(template.line)!;

      const onSale = rng.chance(0.2);
      const regular = template.price * 100;
      const price = onSale ? Math.round(template.price * rng.pick([0.7, 0.75, 0.8])) * 100 : regular;
      const isNew = rng.chance(0.13);
      const createdAt = isNew ? nowMs - rng.float(1, 28) * DAY : nowMs - rng.float(60, 420) * DAY;

      const row: ProductRow = {
        id,
        slug: slugify(template.name) + (template.depts.length > 1 ? `-${dept}` : ''),
        name: template.name,
        description:
          `${blurbOf.get(template.category)} Made in ${template.origin} from ${template.material}. ` +
          `From the ${line.name} line: ${line.description.split(': ')[1]}`,
        department: dept,
        category_id: categoryId.get(template.category)!,
        line_id: line.id,
        size_system: sizeSystem,
        price_cents: price,
        compare_at_cents: onSale ? regular : null,
        material: template.material,
        origin: template.origin,
        care: careFor(template.material),
        published: true,
        created_at: at(createdAt),
      };
      out.products.push(row);

      // Products with photos come in exactly the colours the photos show; the rest get a random palette.
      // The random draw happens either way, so adding photos never shifts the data of other products.
      const photoSets = productPhotos[template.name];
      const palette = PALETTES[template.palette ?? template.line]!;
      const colourCount = rng.weighted([[1, 25], [2, 40], [3, 25], [4, 10]] as const);
      const randomColours = rng.sample(palette, colourCount);
      const colours = photoSets?.length ? photoSets.map((set) => set.colour) : randomColours;
      const sizeCodes =
        sizeSystem === 'one_size'
          ? ['OS']
          : SIZE_RUNS[sizeSystem][dept === 'unisex' ? 'women' : dept];

      const meta: ProductMeta = {
        row,
        popularity: (0.05 + rng.next() ** 2) * (onSale ? 1.4 : 1) * (isNew ? 1.3 : 1),
        variants: [],
        isShoe: group === 'shoes',
      };

      // Stock comes from the product's own random stream: how many colours it has can't shift other products
      const stockRng = createRng(Math.imul(seed ^ 0x9e3779b9, id + 1));
      colours.forEach((slug, position) => {
        const colour = colourBySlug.get(slug);
        if (!colour) throw new Error(`Unknown colour "${slug}" for ${template.name}`);
        out.product_colours.push({ product_id: id, colour_id: colour.id, position });
        photoSets?.find((set) => set.colour === slug)?.photos.forEach((photo, photoPosition) => {
          out.product_images.push({
            id: out.product_images.length + 1,
            product_id: id,
            colour_id: colour.id,
            url: photo.image,
            // The manifest's alt texts are written for the shop (product, colour, what's shown); fall back to the name
            alt: photo.alt || `${template.name} in ${colour.name.toLowerCase()}`,
            position: photoPosition,
            license: photo.source === 'pixabay' ? 'Pixabay Content License' : 'Unsplash License',
            source: photo.page,
            credit_name: photo.photographer,
            credit_url: photo.photographerUrl,
          });
        });
        sizeCodes.forEach((code, si) => {
          const size = sizeByKey.get(`${sizeSystem}:${code}`)!;
          const roll = stockRng.next();
          let onHand = roll < 0.07 ? 0 : roll < 0.19 ? stockRng.int(1, 3) : stockRng.int(4, 30);
          const edgeSize = sizeCodes.length > 1 && (si === 0 || si === sizeCodes.length - 1);
          if (edgeSize && onHand > 3) onHand = Math.max(4, Math.round(onHand * 0.6));
          const variantId = out.variants.length + 1;
          out.variants.push({
            id: variantId,
            product_id: id,
            colour_id: colour.id,
            size_id: size.id,
            sku: `FW${String(id).padStart(4, '0')}-${colour.code}-${code}`,
            stock_on_hand: onHand,
            stock_reserved: 0,
          });
          meta.variants.push({ id: variantId, colourName: colour.name, sizeLabel: size.label });
        });
      });
      products.push(meta);
    }
  }

  // Cumulative popularity for weighted product picks
  const cumulative: number[] = [];
  products.reduce((sum, p) => {
    cumulative.push(sum + p.popularity);
    return sum + p.popularity;
  }, 0);
  const totalPopularity = cumulative[cumulative.length - 1]!;
  const pickProduct = (atMs: number): ProductMeta | null => {
    for (let attempt = 0; attempt < 12; attempt++) {
      const roll = rng.next() * totalPopularity;
      let lo = 0;
      let hi = cumulative.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cumulative[mid]! < roll) lo = mid + 1;
        else hi = mid;
      }
      const product = products[lo]!;
      if (product.row.created_at.getTime() <= atMs) return product;
    }
    return null;
  };
  const priceAt = (p: ProductRow, atMs: number) =>
    p.compare_at_cents !== null && atMs < saleStartMs ? p.compare_at_cents : p.price_cents;

  // ---------- Reviews ----------
  for (const p of products) {
    const createdMs = p.row.created_at.getTime();
    if (nowMs - createdMs < 3 * DAY) continue;
    const count = Math.min(14, Math.round(p.popularity * 16 * rng.float(0.2, 1)));
    for (let i = 0; i < count; i++) {
      const rating = rng.weighted([[5, 45], [4, 32], [3, 13], [2, 6], [1, 4]] as const);
      const band = rating >= 4 ? 'high' : rating === 3 ? 'mid' : 'low';
      const [title, body] = rng.pick(REVIEW_TEXT[band]);
      out.reviews.push({
        id: out.reviews.length + 1,
        product_id: p.row.id,
        rating,
        title,
        body,
        author_name: `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)[0]}.`,
        created_at: at(rng.float(createdMs + 3 * DAY, nowMs)),
      });
    }
  }

  // ---------- People ----------
  const staffIds: Record<string, number[]> = { admin: [], support: [], warehouse: [], viewer: [] };
  for (const s of STAFF) {
    const id = out.users.length + 1;
    out.users.push({ id, email: s.email, name: s.name, password_hash: null, role: s.role, created_at: at(nowMs - 600 * DAY) });
    staffIds[s.role]!.push(id);
  }
  const supportIds = staffIds.support!;
  const warehouseId = staffIds.warehouse![0]!;

  type Customer = { id: number; first: string; name: string; email: string; createdMs: number; address: OrderRow['shipping_address'] };
  const makeAddress = (name: string): OrderRow['shipping_address'] => {
    const city = rng.pick(CITIES);
    return {
      name,
      line1: `${rng.pick(STREETS)} ${rng.int(1, 140)}`,
      postalCode: `${city.postal}${String(rng.int(100, 999))}`,
      city: city.city,
      country: 'DE',
    };
  };
  const customers: Customer[] = [];
  const usedEmails = new Set<string>();
  for (let i = 0; i < customerCount; i++) {
    const demo = i === 0;
    const first: string = demo ? DEMO_CUSTOMER.first : rng.pick(FIRST_NAMES);
    const last = rng.pick(LAST_NAMES);
    const name = demo ? DEMO_CUSTOMER.name : `${first} ${last}`;
    let email: string = demo ? DEMO_CUSTOMER.email : `${slugify(first)}.${slugify(last)}@example.com`;
    for (let n = 2; usedEmails.has(email); n++) email = `${slugify(first)}.${slugify(last)}${n}@example.com`;
    usedEmails.add(email);
    const id = out.users.length + 1;
    const createdMs = demo ? nowMs - 500 * DAY : nowMs - rng.float(1, 540) * DAY;
    const address = makeAddress(name);
    out.users.push({ id, email, name, password_hash: null, role: 'customer', created_at: at(createdMs) });
    out.addresses.push({
      id: out.addresses.length + 1,
      user_id: id,
      name,
      line1: address.line1,
      postal_code: address.postalCode,
      city: address.city,
      country: 'DE',
      is_default: true,
    });
    customers.push({ id, first, name, email, createdMs, address });
  }
  const pickCustomer = (atMs: number): Customer | null => {
    for (let attempt = 0; attempt < 8; attempt++) {
      // Skewed towards the start of the list, so some customers order again and again
      const c = customers[Math.floor(customers.length * rng.next() ** 1.6)]!;
      if (c.createdMs <= atMs) return c;
    }
    return null;
  };
  const customerById = new Map(customers.map((c) => [c.id, c]));

  // ---------- Orders, deliveries, returns ----------
  const history = (orderId: number, from: OrderStatus | null, to: OrderStatus, ms: number, by: number | null) =>
    out.order_status_history.push({ id: out.order_status_history.length + 1, order_id: orderId, from_status: from, to_status: to, changed_by: by, changed_at: at(ms) });

  const startDayMs = Math.floor((nowMs - days * DAY) / DAY) * DAY;
  for (let d = 0; ; d++) {
    const dayStart = startDayMs + d * DAY;
    if (dayStart > nowMs) break;
    const progress = Math.min(1, d / days);
    let expected = (40 + 28 * progress) * WEEKDAY_FACTOR[new Date(dayStart).getUTCDay()]! * rng.float(0.85, 1.15);
    if (dayStart >= saleStartMs - DAY && dayStart < saleStartMs + 3 * DAY) expected *= 1.8;
    const times = Array.from({ length: Math.round(expected) }, () => dayStart + weightedHour(rng, ORDER_HOUR_WEIGHTS) * HOUR + rng.int(0, HOUR - 1))
      .filter((t) => t <= nowMs)
      .sort((a, b) => a - b);

    for (const placedMs of times) {
      const lines: Array<{ product: ProductMeta; variant: ProductMeta['variants'][number]; price: number; qty: number }> = [];
      const itemCount = rng.weighted([[1, 55], [2, 28], [3, 12], [4, 5]] as const);
      const seen = new Set<number>();
      for (let i = 0; i < itemCount; i++) {
        const product = pickProduct(placedMs);
        if (!product || seen.has(product.row.id)) continue;
        seen.add(product.row.id);
        lines.push({ product, variant: rng.pick(product.variants), price: priceAt(product.row, placedMs), qty: rng.chance(0.08) ? 2 : 1 });
      }
      if (lines.length === 0) continue;

      const orderId = out.orders.length + 1;
      const customer = rng.chance(0.3) ? null : pickCustomer(placedMs);
      const guestFirst = rng.pick(FIRST_NAMES);
      const guestLast = rng.pick(LAST_NAMES);
      const address = customer ? customer.address : makeAddress(`${guestFirst} ${guestLast}`);
      const subtotal = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
      const shippingMethod = rng.chance(0.12) ? 'express' : 'standard';
      const shipping = shippingCost(shippingMethod, subtotal);

      const order: OrderRow = {
        id: orderId,
        number: `FW-${10000 + orderId}`,
        user_id: customer?.id ?? null,
        email: customer?.email ?? `${slugify(guestFirst)}.${slugify(guestLast)}.${orderId}@example.net`,
        channel: rng.weighted([['web', 43], ['mobile_web', 33], ['marketplace', 16], ['social', 8]] as const),
        status: 'paid',
        subtotal_cents: subtotal,
        shipping_cents: shipping,
        shipping_method: shippingMethod,
        total_cents: subtotal + shipping,
        currency: 'EUR',
        shipping_address: address,
        placed_at: at(placedMs),
        updated_at: at(placedMs),
      };
      out.orders.push(order);
      const items: OrderItemRow[] = lines.map((l) => {
        const item: OrderItemRow = {
          id: out.order_items.length + 1,
          order_id: orderId,
          variant_id: l.variant.id,
          product_name: l.product.row.name,
          colour_name: l.variant.colourName,
          size_label: l.variant.sizeLabel,
          unit_price_cents: l.price,
          quantity: l.qty,
        };
        out.order_items.push(item);
        return item;
      });
      history(orderId, null, 'paid', placedMs, null);
      const byCard = rng.chance(0.82);
      out.payments.push({
        id: out.payments.length + 1,
        order_id: orderId,
        provider: 'mock',
        method: byCard ? 'card' : 'invoice',
        status: 'captured',
        amount_cents: order.total_cents,
        card_brand: byCard ? rng.weighted([['visa', 60], ['mastercard', 35], ['amex', 5]] as const) : null,
        card_last4: byCard ? String(rng.int(0, 9999)).padStart(4, '0') : null,
        reference: `mock_${orderId.toString(36)}${rng.int(100000, 999999)}`,
        created_at: at(placedMs),
      });

      // Cancelled before packing
      if (rng.chance(0.03)) {
        const cancelMs = placedMs + rng.float(0.5, 8) * HOUR;
        if (cancelMs <= nowMs) {
          order.status = 'cancelled';
          order.updated_at = at(cancelMs);
          history(orderId, 'paid', 'cancelled', cancelMs, rng.chance(0.5) ? rng.pick(supportIds) : null);
        }
        continue;
      }

      const packedMs = placedMs + rng.float(3, 20) * HOUR;
      const shippedMs = packedMs + rng.float(2, 18) * HOUR;
      const late = rng.chance(0.05);
      const deliveredMs = shippedMs + (late ? rng.float(4.5, 9) : rng.float(0.8, 2.8)) * DAY;
      const expectedMs = shippedMs + 3 * DAY;

      if (packedMs <= nowMs) {
        order.status = 'packed';
        order.updated_at = at(packedMs);
        history(orderId, 'paid', 'packed', packedMs, warehouseId);
      }
      if (shippedMs <= nowMs) {
        order.status = 'shipped';
        order.updated_at = at(shippedMs);
        history(orderId, 'packed', 'shipped', shippedMs, warehouseId);

        const carrier = rng.weighted(CARRIERS.map((c) => [c, c.weight] as const));
        const shipmentId = out.shipments.length + 1;
        const events: Array<[ShipmentStatus, string, string, number]> = [
          ['label_created', `Label created, handed to ${carrier.name}`, 'Fadenwerk warehouse, Hamburg', shippedMs],
          ['in_transit', 'Parcel is on its way', rng.pick(HUBS), shippedMs + rng.float(4, 10) * HOUR],
        ];
        if (late) events.push(['in_transit', 'Delayed at sorting centre', rng.pick(HUBS), shippedMs + rng.float(2.2, 3) * DAY]);
        events.push(['out_for_delivery', 'Out for delivery', address.city, deliveredMs - rng.float(2, 6) * HOUR]);
        events.push(['delivered', 'Delivered', address.city, deliveredMs]);

        const happened = events.filter((e) => e[3] <= nowMs);
        const lastEvent = happened[happened.length - 1]!;
        const delivered = deliveredMs <= nowMs;
        out.shipments.push({
          id: shipmentId,
          order_id: orderId,
          carrier: carrier.name,
          tracking_number: `${carrier.prefix}${String(700000000 + orderId * 7 + rng.int(0, 6))}DE`,
          status: lastEvent[0],
          shipped_at: at(shippedMs),
          expected_at: at(expectedMs),
          delivered_at: delivered ? at(deliveredMs) : null,
        });
        for (const [status, description, location, ms] of happened) {
          out.shipment_events.push({ id: out.shipment_events.length + 1, shipment_id: shipmentId, status, description, location, occurred_at: at(ms) });
        }

        if (delivered) {
          order.status = 'delivered';
          order.updated_at = at(deliveredMs);
          history(orderId, 'shipped', 'delivered', deliveredMs, null);
          maybeReturn(order, items, lines.some((l) => l.product.isShoe), deliveredMs);
        }
      }
    }
  }

  function maybeReturn(order: OrderRow, items: OrderItemRow[], hasShoes: boolean, deliveredMs: number) {
    if (!rng.chance(hasShoes ? 0.25 : 0.17)) return;
    const requestedMs = deliveredMs + rng.float(0.5, 21) * DAY;
    if (requestedMs > nowMs || !isWithinReturnWindow(at(deliveredMs), at(requestedMs))) return;

    const returned = items.filter(() => rng.chance(0.75));
    if (returned.length === 0) returned.push(rng.pick(items));

    const receivedMs = requestedMs + rng.float(2, 5) * DAY;
    const inspectedMs = receivedMs + rng.float(0.5, 2.5) * DAY;
    const resolvedMs = inspectedMs + rng.float(0.2, 1.5) * DAY;
    const rejected = rng.chance(0.07);

    let status: ReturnStatus = 'requested';
    let updatedMs = requestedMs;
    if (receivedMs <= nowMs) [status, updatedMs] = ['received', receivedMs];
    if (inspectedMs <= nowMs) [status, updatedMs] = ['inspected', inspectedMs];
    if (resolvedMs <= nowMs) [status, updatedMs] = [rejected ? 'rejected' : 'refunded', resolvedMs];

    const returnId = out.returns.length + 1;
    const refund = returned.reduce((sum, item) => sum + item.unit_price_cents * item.quantity, 0);
    out.returns.push({
      id: returnId,
      rma_number: `RMA-${20000 + returnId}`,
      order_id: order.id,
      status,
      refund_cents: status === 'refunded' ? refund : null,
      note: status === 'rejected' ? 'Item shows signs of wear; returned to customer.' : null,
      created_at: at(requestedMs),
      updated_at: at(updatedMs),
    });
    for (const item of returned) {
      const reason: ReturnReason = hasShoes
        ? rng.weighted([['too_small', 34], ['too_big', 26], ['changed_mind', 14], ['quality', 8], ['not_as_pictured', 8], ['arrived_late', 3], ['wrong_item', 2], ['other', 5]] as const)
        : rng.weighted([['too_small', 22], ['too_big', 20], ['changed_mind', 22], ['not_as_pictured', 13], ['quality', 9], ['arrived_late', 4], ['wrong_item', 3], ['other', 7]] as const);
      out.return_items.push({ id: out.return_items.length + 1, return_id: returnId, order_item_id: item.id, quantity: item.quantity, reason, comment: null });
    }

    // A full refund closes the order as refunded; partial refunds leave it delivered.
    if (status === 'refunded' && returned.length === items.length) {
      order.status = 'refunded';
      order.updated_at = at(resolvedMs);
      history(order.id, 'delivered', 'refunded', resolvedMs, rng.pick(supportIds));
      const payment = out.payments.find((p) => p.order_id === order.id);
      if (payment) payment.status = 'refunded';
    }
  }

  // ---------- Visits (for the conversion KPI) ----------
  // Visits per day and channel, so orders ÷ visits lands around 2–3 %. Marketplace converts best.
  const ordersPerDayChannel = new Map<string, number>();
  for (const o of out.orders) {
    const key = `${o.placed_at.toISOString().slice(0, 10)}|${o.channel}`;
    ordersPerDayChannel.set(key, (ordersPerDayChannel.get(key) ?? 0) + 1);
  }
  const RATE: Record<SalesChannel, [number, number]> = {
    web: [0.024, 0.032],
    mobile_web: [0.016, 0.024],
    marketplace: [0.04, 0.055],
    social: [0.009, 0.014],
  };
  for (let dayMs = startDayMs; dayMs <= nowMs; dayMs += DAY) {
    const day = new Date(dayMs).toISOString().slice(0, 10);
    for (const channel of ['web', 'mobile_web', 'marketplace', 'social'] as const) {
      const orders = ordersPerDayChannel.get(`${day}|${channel}`) ?? 0;
      const [lo, hi] = RATE[channel];
      out.daily_traffic.push({ day, channel, sessions: Math.max(orders, Math.round(orders / rng.float(lo, hi))) });
    }
  }

  // ---------- Stock reservations ----------
  // Paid and packed orders haven't left the warehouse: their units are reserved (DESIGN: reserved at
  // checkout, consumed on shipping, released on cancel). Make sure enough is on hand to cover them.
  const openOrders = new Set(out.orders.filter((o) => o.status === 'paid' || o.status === 'packed').map((o) => o.id));
  const reservedByVariant = new Map<number, number>();
  for (const item of out.order_items) {
    if (openOrders.has(item.order_id)) reservedByVariant.set(item.variant_id, (reservedByVariant.get(item.variant_id) ?? 0) + item.quantity);
  }
  for (const v of out.variants) {
    const reserved = reservedByVariant.get(v.id) ?? 0;
    v.stock_reserved = reserved;
    if (v.stock_on_hand < reserved) v.stock_on_hand = reserved;
  }

  // ---------- Live chat ----------
  const orderTimes = out.orders.map((o) => o.placed_at.getTime());
  const findOrderBefore = (ms: number, maxAgeDays: number): OrderRow | null => {
    // orders are sorted by placed_at; binary search the window [ms - maxAge, ms - 30min]
    const lowMs = ms - maxAgeDays * DAY;
    const highMs = ms - 0.5 * HOUR;
    const lowerBound = (target: number) => {
      let lo = 0;
      let hi = orderTimes.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (orderTimes[mid]! < target) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    };
    const from = lowerBound(lowMs);
    const to = lowerBound(highMs);
    if (to <= from) return null;
    return out.orders[rng.int(from, to - 1)]!;
  };

  const topics = Object.entries(CHAT_SCRIPTS).map(([topic, s]) => [topic as ChatTopic, s.weight] as const);
  for (let d = 0; ; d++) {
    const dayStart = startDayMs + d * DAY;
    if (dayStart > nowMs) break;
    const count = rng.int(2, 5) + (d / days > 0.7 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const createdMs = dayStart + weightedHour(rng, CHAT_HOUR_WEIGHTS) * HOUR + rng.int(0, HOUR - 1);
      if (createdMs > nowMs) continue;
      const topic = rng.weighted(topics);
      const script = CHAT_SCRIPTS[topic];

      let order: OrderRow | null = null;
      let userId: number | null = null;
      let firstName: string;
      let guestName: string | null = null;
      let guestEmail: string | null = null;

      if (script.needsOrder) {
        order = findOrderBefore(createdMs, topic === 'change_address' ? 0.5 : 25);
        if (!order) continue;
        const owner = order.user_id ? customerById.get(order.user_id) : undefined;
        if (owner) {
          userId = owner.id;
          firstName = owner.first;
        } else {
          guestName = order.shipping_address.name;
          guestEmail = order.email;
          firstName = guestName.split(' ')[0]!;
        }
      } else if (rng.chance(0.55)) {
        const c = pickCustomer(createdMs);
        if (!c) continue;
        userId = c.id;
        firstName = c.first;
      } else {
        firstName = rng.pick(FIRST_NAMES);
        guestName = `${firstName} ${rng.pick(LAST_NAMES)}`;
        guestEmail = rng.chance(0.6) ? `${slugify(guestName).replace('-', '.')}@example.net` : null;
      }

      const product = rng.pick(products).row;
      const fill = (text: string) =>
        text
          .replaceAll('{name}', firstName)
          .replaceAll('{order}', order?.number ?? '')
          .replaceAll('{product}', product.name.toLowerCase())
          .replaceAll('{size}', product.size_system === 'shoes' ? '42' : 'M')
          .replaceAll('{amount}', formatPrice(order ? order.subtotal_cents : 0));

      const recent = nowMs - createdMs < 36 * HOUR;
      const open = recent && rng.chance(0.55);
      let lines = [...script.lines];
      if (open) {
        // Leave the conversation waiting on a staff reply
        const cut = lines[2]?.[0] === 'c' && rng.chance(0.4) ? 3 : 1;
        lines = lines.slice(0, cut);
      }
      const assigned = open && lines.length === 1 && rng.chance(0.5) ? null : rng.pick(supportIds);

      const conversationId = out.chat_conversations.length + 1;
      let t = createdMs;
      const messages: DemoData['chat_messages'] = [];
      for (const [who, text] of lines) {
        if (t > nowMs) break;
        messages.push({
          id: 0,
          conversation_id: conversationId,
          sender: who === 'c' ? 'customer' : 'staff',
          staff_id: who === 's' ? assigned : null,
          body: fill(text),
          created_at: at(t),
          read_at: null,
        });
        t += rng.float(0.5, 6) * 60 * 1000;
      }
      if (messages.length === 0) continue;
      // Customer messages are read once staff replied after them, or once the chat is closed
      messages.forEach((m, idx) => {
        const answered = messages.slice(idx + 1).some((n) => n.sender === 'staff');
        if (m.sender === 'customer' && (answered || !open)) m.read_at = at(m.created_at.getTime() + 60 * 1000);
        if (m.sender === 'staff') m.read_at = at(m.created_at.getTime() + 2 * 60 * 1000);
      });
      out.chat_conversations.push({
        id: conversationId,
        user_id: userId,
        guest_name: userId ? null : guestName,
        guest_email: userId ? null : guestEmail,
        order_id: order?.id ?? null,
        status: open ? 'open' : 'closed',
        assigned_to: assigned,
        created_at: at(createdMs),
        last_message_at: messages[messages.length - 1]!.created_at,
      });
      for (const m of messages) out.chat_messages.push({ ...m, id: out.chat_messages.length + 1 });
    }
  }

  return out;
}
