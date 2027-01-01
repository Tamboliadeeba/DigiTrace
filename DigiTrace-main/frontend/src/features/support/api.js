let getHeaders = () => ({});
let base = '/api/support';

// Call once at startup with the same auth your other API calls use.
export function configureSupport(options) {
  if (options.getHeaders) getHeaders = options.getHeaders;
  if (options.base) base = options.base;
}

export async function api(path, method = 'GET', body) {
  const res = await fetch(base + path, {
    method,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...getHeaders() },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error || `Request failed (${res.status}). Try again.`);
  return data;
}
