/** Browser-side calls. They go to /api on the same origin; Next proxies them to the API. */

export interface ApiFailure {
  ok: false;
  status: number;
  error: string;
  message: string;
  maxQuantity?: number;
  /** Field-level problems from validation (path like "shippingAddress.postalCode"). */
  issues?: Array<{ path: string; message: string }>;
  /** The one field a business error belongs to, e.g. "email" for "already registered". */
  field?: string;
  skus?: string[];
}

export type ApiResult<T> = { ok: true; data: T } | ApiFailure;

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`/api/v1${path}`, {
      ...init,
      credentials: 'same-origin',
      headers: init.body ? { 'content-type': 'application/json', ...init.headers } : init.headers,
    });
    const body = res.status === 204 ? {} : await res.json().catch(() => ({}));
    if (res.ok) return { ok: true, data: body as T };
    return {
      ok: false,
      status: res.status,
      error: body.error ?? 'error',
      message: body.message ?? 'Something went wrong. Please try again.',
      maxQuantity: body.maxQuantity,
      issues: body.issues,
      field: body.field,
      skus: body.skus,
    };
  } catch {
    return { ok: false, status: 0, error: 'network', message: 'You seem to be offline. Check your connection and try again.' };
  }
}
