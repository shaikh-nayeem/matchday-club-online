import { redirect } from '@sveltejs/kit';
import { apiBase, cookieName } from '$lib/server-api';

export async function POST({ cookies, fetch }) {
  const token = cookies.get(cookieName);
  if (token) {
    try {
      await fetch(apiBase() + '/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    } catch {}
  }
  cookies.delete(cookieName, { path: '/' });
  redirect(303, '/login');
}
