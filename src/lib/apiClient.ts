/** Small fetch wrapper used by the UI. It never hides the HTTP status. */
export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiResult<T> {
  status: number;
  data?: T;
  error?: ApiError;
}

export interface CallOptions {
  /** Acting user. Omit to send no x-user-id header at all. */
  user?: string | null;
  body?: unknown;
}

export async function api<T>(method: string, path: string, { user, body }: CallOptions = {}): Promise<ApiResult<T>> {
  const res = await fetch(path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(user ? { "x-user-id": user } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as { data?: T; error?: ApiError };
  return { status: res.status, ...json };
}

/** Field-level messages from a VALIDATION_ERROR, keyed by field name. */
export function fieldErrors(e?: ApiError): Record<string, string> {
  if (!e || !Array.isArray(e.details)) return {};
  const out: Record<string, string> = {};
  for (const d of e.details as { field: string; message: string }[]) out[d.field] ??= d.message;
  return out;
}
