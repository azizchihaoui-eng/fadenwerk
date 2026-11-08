/** Browser-side calls. They go to /api on the same origin; Next proxies them to the API. */

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string; message: string; maxQuantity?: number };

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`/api/v1${path}`, {
      ...init,
      credentials: 'same-origin',
      headers: init.body ? { 'content-type': 'application/json', ...init.headers } : init.headers,
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true, data: body as T };
    return {
      ok: false,
      status: res.status,
      error: body.error ?? 'error',
      message: body.message ?? 'Something went wrong. Please try again.',
      maxQuantity: body.maxQuantity,
    };
  } catch {
    return { ok: false, status: 0, error: 'network', message: 'You seem to be offline. Check your connection and try again.' };
  }
}
