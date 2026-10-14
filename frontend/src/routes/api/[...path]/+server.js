import { apiBase, cookieName } from '$lib/server-api';

async function proxy({ request, params, url, cookies, fetch }) {
  const token = cookies.get(cookieName);
  const headers = new Headers();
  for (const name of ['content-type', 'range']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (token) headers.set('authorization', `Bearer ${token}`);

  const init = { method: request.method, headers };
  if (!['GET', 'HEAD'].includes(request.method)) {
    init.body = await request.arrayBuffer();
  }

  let r;
  try {
    r = await fetch(apiBase() + '/' + params.path + url.search, init);
  } catch {
    return new Response(JSON.stringify({ message: 'Club server unavailable. Please try again.' }), {
      status: 503,
      headers: { 'content-type': 'application/json' }
    });
  }

  const out = new Headers();
  for (const name of ['content-type', 'content-disposition', 'cache-control', 'accept-ranges', 'content-range']) {
    const value = r.headers.get(name);
    if (value) out.set(name, value);
  }
  return new Response(r.body, { status: r.status, headers: out });
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;
