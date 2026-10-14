import { fail, redirect } from '@sveltejs/kit';
import { apiBase, cookieName } from '$lib/server-api';

export function load({ cookies }) {
  if (cookies.get(cookieName)) redirect(303, '/');
}

export const actions = {
  default: async ({ request, cookies, fetch }) => {
    const form = await request.formData();
    const email = String(form.get('email') || '').trim();
    const password = String(form.get('password') || '');
    let r;
    try {
      r = await fetch(apiBase() + '/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
    } catch {
      return fail(503, { message: 'Club server unavailable. Please try again.', email });
    }
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      return fail(r.status, {
        message: Array.isArray(data.message) ? data.message.join('. ') : data.message || 'Sign in failed.',
        email
      });
    }
    const token = data.token || data.accessToken || data.access_token || data.jwt;
    if (!token) return fail(500, { message: 'Signed in, but no session token was returned.', email });
    cookies.set(cookieName, token, {
      path: '/', httpOnly: true, sameSite: 'lax', secure: true, maxAge: 60 * 60 * 24 * 7
    });
    redirect(303, '/');
  }
};
