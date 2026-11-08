import type { Department } from './catalogue';
import type { StockInfo } from './stock';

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
