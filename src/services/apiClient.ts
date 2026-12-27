/**
 * Centralized API helper for PaySorter multi-portal requests.
 * Uses HttpOnly cookie sessions (`credentials: 'include'`) and a custom CSRF header.
 * Never stores authentication tokens or passwords in localStorage/sessionStorage.
 */
export async function apiRequest<T>(
  url: string,
  options: RequestInit = {}
): Promise<{ ok: boolean; status: number; data: T }> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'PaySorter-Portal');
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  let data: T;
  try {
    data = (await response.json()) as T;
  } catch {
    data = { ok: false, message: 'Unexpected server response.' } as T;
  }

  return {
    ok: response.ok,
    status: response.status,
    data,
  };
}
