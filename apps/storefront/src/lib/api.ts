import 'server-only';
import { cookies } from 'next/headers';
import type {
  Address,
  CategoryNode,
  OrderDetail,
  OrderSummary,
  ProductDetail,
  ProductListResponse,
  SessionUser,
  ShopDepartment,
} from '@fadenwerk/shared';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';

export class ApiUnavailableError extends Error {}

/** Server-side fetch from the API, cached briefly by Next. Returns null on 404. */
async function get<T>(path: string, revalidate = 30): Promise<T | null> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/v1${path}`, { next: { revalidate } });
  } catch (error) {
    throw new ApiUnavailableError(`The shop API at ${API_URL} is not reachable. Is it running? (npm run dev:api)`, { cause: error });
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API ${path} answered ${res.status}`);
  return (await res.json()) as T;
}

export function toSearch(params: Record<string, string | number | boolean | string[] | undefined>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) continue;
    sp.set(key, Array.isArray(value) ? value.join(',') : String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export async function getProducts(params: Record<string, string | number | boolean | string[] | undefined>) {
  return (await get<ProductListResponse>(`/products${toSearch(params)}`))!;
}

export function getProduct(slug: string) {
  return get<ProductDetail>(`/products/${encodeURIComponent(slug)}`);
}

export async function getCategories(department?: ShopDepartment) {
  return (await get<CategoryNode[]>(`/categories${toSearch({ department })}`, 300)) ?? [];
}

// ---------- Signed-in requests (forward the shopper's cookies, never cached) ----------

export class NotSignedInError extends Error {}

async function getWithSession<T>(path: string): Promise<T | null> {
  const cookieHeader = (await cookies()).toString();
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/v1${path}`, { headers: { cookie: cookieHeader }, cache: 'no-store' });
  } catch (error) {
    throw new ApiUnavailableError(`The shop API at ${API_URL} is not reachable.`, { cause: error });
  }
  if (res.status === 401) throw new NotSignedInError();
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API ${path} answered ${res.status}`);
  return (await res.json()) as T;
}

/** The signed-in customer, or null. Never throws, so it's safe in the layout. */
export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    return await getWithSession<SessionUser>('/auth/me');
  } catch {
    return null;
  }
}

export const getMyOrders = () => getWithSession<OrderSummary[]>('/account/orders');
export const getMyAddresses = () => getWithSession<Address[]>('/account/addresses');

/** An order for its owner, or for a guest holding the token from the confirmation link. */
export function getOrder(number: string, token?: string) {
  return getWithSession<OrderDetail>(`/orders/${encodeURIComponent(number)}${toSearch({ token })}`).catch((error) => {
    if (error instanceof NotSignedInError) return null;
    throw error;
  });
}
